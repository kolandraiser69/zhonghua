import { describe, expect, it } from 'vitest';
import type { WolfExtra, WolfRole } from '../words.ts';
import { WOLF_EXTRAS, WORD_LANGUAGES } from '../words.ts';
import { clues, type CluesState } from './clues.ts';
import { impostor, type ImpostorState } from './impostor.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';
import { guessesWord, word, WORD_COUNT } from './words.ts';
import { wolves, type WolvesState } from './wolves.ts';

const ids = (n: number) => 'abcdefgh'.slice(0, n).split('');
const room = (n: number, seed = 1): Ctx => {
  const ctx = table(Object.fromEntries(ids(n).map((id) => [id, 0])), rng(seed));
  return { ...ctx, seats: ctx.seats.map((s) => ({ ...s, host: s.id === 'a' })) };
};
const without = (ctx: Ctx, id: string): Ctx => ({ ...ctx, seats: ctx.seats.filter((s) => s.id !== id) });

it('hat in jeder Sprache lauter verschiedene Wörter', () => {
  expect(WORD_COUNT).toBeGreaterThan(100);
  for (const language of WORD_LANGUAGES) {
    const all = Array.from({ length: WORD_COUNT }, (_, i) => word(i, language));
    expect(all.every((w) => w && w === w.trim())).toBe(true);
    expect(new Set(all).size).toBe(WORD_COUNT);
  }
});

describe('Wortnetz', () => {
  const ctx = room(4);
  const begun = (): CluesState => clues.move(clues.start({ language: 'de' }, ctx)!.state, 'a', { type: 'begin' }, ctx)!.state;
  const roleOf = (s: CluesState, team: 0 | 1, spy: boolean) => s.teams.find((t) => t.team === team && t.spy === spy)!.id;
  const cell = (s: CluesState, owner: unknown) => s.owners.findIndex((o, i) => o === owner && !s.open[i]);

  it('verteilt Teams und lässt nur den Host beginnen', () => {
    expect(clues.start({ language: 'de' }, room(3))).toBeNull();
    let state = clues.start({ language: 'de' }, ctx)!.state;
    expect(clues.view(state, 'a').mayBegin).toBe(true);
    expect(clues.move(state, 'b', { type: 'begin' }, ctx)).toBeNull();
    const spy = roleOf(state, 0, true);
    const rest = roleOf(state, 0, false);
    state = clues.move(state, rest, { type: 'join', team: 0, spy: true }, ctx)!.state;
    expect(state.teams.filter((t) => t.team === 0 && t.spy).map((t) => t.id)).toEqual([rest]);
    state = clues.move(state, spy, { type: 'join', team: 1, spy: false }, ctx)!.state;
    expect(clues.move(state, 'a', { type: 'begin' }, ctx)).toBeNull();
  });

  it('zeigt den Plan nur den beiden, die Hinweise geben', () => {
    const state = begun();
    expect(state.owners.filter((o) => o === state.turn)).toHaveLength(9);
    for (const { id, spy } of state.teams) {
      const owners = clues.view(state, id).cards.map((c) => c.owner);
      expect(owners.every((o) => (spy ? o !== null : o === null))).toBe(true);
    }
    expect(clues.view(state, 'zuschauer').cards.every((c) => c.owner === null)).toBe(true);
  });

  it('lehnt Hinweise ab, die ein Wort vom Tisch enthalten', () => {
    const state = begun();
    const spy = roleOf(state, state.turn, true);
    const hint = (text: string) => clues.move(state, spy, { type: 'clue', word: text, count: 2 }, ctx);
    const known = word(state.rows[0]!, 'de');
    expect(hint(known.toUpperCase())).toBeNull();
    expect(hint(`${known}haus`)).toBeNull();
    expect(hint('zwei Wörter')).toBeNull();
    expect(hint('Xylofon')).not.toBeNull();
    expect(clues.move(state, roleOf(state, state.turn, false), { type: 'clue', word: 'Xylofon', count: 2 }, ctx)).toBeNull();
  });

  it('gibt bei Treffern einen Versuch mehr als angesagt und wechselt bei Fehlern', () => {
    let state = begun();
    const { turn } = state;
    const guesser = roleOf(state, turn, false);
    state = clues.move(state, roleOf(state, turn, true), { type: 'clue', word: 'Xylofon', count: 1 }, ctx)!.state;
    expect(clues.move(state, guesser, { type: 'pass' }, ctx)).toBeNull();
    state = clues.move(state, guesser, { type: 'guess', at: cell(state, turn) }, ctx)!.state;
    expect(state).toMatchObject({ phase: 'guess', left: 1 });
    const wrong = clues.move(state, guesser, { type: 'guess', at: cell(state, 'neutral') }, ctx)!.state;
    expect(wrong).toMatchObject({ phase: 'clue', turn: 1 - turn });
    const right = clues.move(state, guesser, { type: 'guess', at: cell(state, turn) }, ctx)!.state;
    expect(right).toMatchObject({ phase: 'clue', turn: 1 - turn });
    const bomb = clues.move(state, guesser, { type: 'guess', at: cell(state, 'bomb') }, ctx)!.state;
    expect(bomb).toMatchObject({ phase: 'done', winner: 1 - turn, reason: 'bomb' });
    expect(clues.view(bomb, guesser).cards.every((c) => c.owner !== null)).toBe(true);
    const again = clues.move(bomb, 'b', { type: 'next' }, ctx)!.state;
    expect(again.phase).toBe('teams');
    expect(clues.view(again, 'a')).toMatchObject({ cards: [], mayBegin: true });
  });

  it('zeigt allen, was jemand vom ratenden Team im Auge hat', () => {
    let state = begun();
    const { turn } = state;
    const [spy, guesser] = [roleOf(state, turn, true), roleOf(state, turn, false)];
    const at = cell(state, turn);
    expect(clues.move(state, guesser, { type: 'mark', at }, ctx)).toBeNull();
    state = clues.move(state, spy, { type: 'clue', word: 'Xylofon', count: 3 }, ctx)!.state;
    expect(clues.move(state, spy, { type: 'mark', at }, ctx)).toBeNull();
    expect(clues.move(state, roleOf(state, turn === 0 ? 1 : 0, false), { type: 'mark', at }, ctx)).toBeNull();
    const marked = clues.move(state, guesser, { type: 'mark', at }, ctx)!.state;
    expect(clues.key(marked)).toBe(clues.key(state));
    for (const id of [...ids(4), 'zuschauer']) expect(clues.view(marked, id).marks).toEqual({ [guesser]: at });
    expect(clues.move(marked, guesser, { type: 'mark', at: null }, ctx)!.state.marks).toEqual({});
    const opened = clues.move(marked, guesser, { type: 'guess', at }, ctx)!.state;
    expect(opened.marks).toEqual({});
    expect(clues.move(opened, guesser, { type: 'mark', at }, ctx)).toBeNull();
    expect(clues.move(clues.move(opened, guesser, { type: 'mark', at: cell(opened, turn) }, ctx)!.state, guesser, { type: 'pass' }, ctx)!.state.marks).toEqual({});
  });

  it('gewinnt mit dem letzten Wort und endet, wenn ein Team zu klein wird', () => {
    let state = begun();
    const { turn } = state;
    state = clues.move(state, roleOf(state, turn, true), { type: 'clue', word: 'Xylofon', count: 9 }, ctx)!.state;
    expect(clues.sync(state, without(ctx, roleOf(state, turn, false))).state).toMatchObject({ winner: 1 - turn, reason: 'left' });
    while (state.phase === 'guess') state = clues.move(state, roleOf(state, turn, false), { type: 'guess', at: cell(state, turn) }, ctx)!.state;
    expect(state).toMatchObject({ winner: turn, reason: 'words' });
  });
});

describe('Impostor', () => {
  const ctx = room(4, 7);
  const start = () => impostor.start({ language: 'de' }, ctx)!.state;
  const toVote = () => {
    let state = start();
    state = lap(state, 'x');
    return call(state, 4);
  };
  const lap = (state: ImpostorState, tag: string) => {
    for (let i = 0; i < 4; i++) state = impostor.move(state, state.seats[state.at]!.id, { type: 'hint', word: `Hinweis${tag}${i}` }, ctx)!.state;
    return state;
  };
  /** Alle entscheiden, die ersten `yes` wollen abstimmen. */
  const call = (state: ImpostorState, yes: number) => state.seats.reduce((s, { id }, i) => impostor.move(s, id, { type: 'call', vote: i < yes }, ctx)!.state, state);
  const vote = (state: ImpostorState, votes: Record<string, string>) =>
    Object.entries(votes).reduce((s, [id, target]) => impostor.move(s, id, { type: 'vote', id: target }, ctx)!.state, state);
  const groupOf = (state: ImpostorState) => state.seats.map((s) => s.id).filter((id) => id !== state.impostor);

  it('verrät dem Impostor und Zuschauern das Wort nicht', () => {
    const state = start();
    const secret = word(state.row, 'de');
    for (const id of [...ids(4), 'zuschauer']) {
      const text = JSON.stringify(impostor.view(state, id));
      expect(text.includes(`"${secret}"`)).toBe(groupOf(state).includes(id));
      expect(impostor.view(state, id).impostor).toBeNull();
    }
  });

  it('nimmt Hinweise der Reihe nach und lehnt das Wort selbst ab, außer beim Impostor', () => {
    const state = start();
    const first = state.seats[0]!.id;
    const secret = word(state.row, 'de');
    const hint = (impostorId: string, text: string) => impostor.move({ ...state, impostor: impostorId }, first, { type: 'hint', word: text }, ctx);
    expect(impostor.move(state, state.seats[1]!.id, { type: 'hint', word: 'egal' }, ctx)).toBeNull();
    expect(hint(state.seats[1]!.id, secret)).toBeNull();
    expect(hint(first, secret)).not.toBeNull();
    expect(toVote().phase).toBe('vote');
  });

  it('lässt den Erwischten raten und zählt die Punkte', () => {
    const state = toVote();
    const [x, y, z] = groupOf(state) as [string, string, string];
    const caught = vote(state, { [x]: state.impostor, [y]: state.impostor, [z]: x, [state.impostor]: x });
    // Zwei zu zwei: Gleichstand, der Impostor entkommt.
    expect(caught).toMatchObject({ phase: 'done', result: 'escaped' });
    expect(caught.seats.find((s) => s.id === state.impostor)!.points).toBe(2);

    const found = vote(state, { [x]: state.impostor, [y]: state.impostor, [z]: state.impostor, [state.impostor]: x });
    expect(found.phase).toBe('guess');
    expect(impostor.move(found, x, { type: 'guess', word: 'Quark' }, ctx)).toBeNull();
    expect(impostor.move(found, state.impostor, { type: 'guess', word: word(found.row, 'de') }, ctx)!.state.result).toBe('guessed');
    const wrong = impostor.move(found, state.impostor, { type: 'guess', word: 'Quark' }, ctx)!.state;
    expect(impostor.view(wrong, x).guess).toBe('Quark');
    expect(wrong.result).toBe('found');
    expect(wrong.seats.map((s) => s.points).sort()).toEqual([0, 1, 1, 1]);
    const next = impostor.move(wrong, x, { type: 'next' }, ctx)!.state;
    expect(next).toMatchObject({ phase: 'hints', round: 2 });
    expect(next.row).not.toBe(state.row);
  });

  it('fragt nach jeder Runde, ob abgestimmt wird, und hört nach vier Runden auf', () => {
    let state = lap(start(), 'a');
    expect(state).toMatchObject({ phase: 'call', lap: 1 });
    const one = impostor.move(state, 'a', { type: 'call', vote: true }, ctx)!.state;
    expect(impostor.move(one, 'a', { type: 'call', vote: false }, ctx)).toBeNull();
    expect(JSON.stringify(impostor.view(one, 'b'))).not.toContain('call":true');
    expect(call(state, 3).phase).toBe('vote');
    // Zwei zu zwei reicht nicht.
    for (const tag of ['b', 'c', 'd']) state = lap(call(state, 2), tag);
    expect(state).toMatchObject({ phase: 'vote', lap: 4 });
    expect(state.seats.every((s) => s.hints.length === 4)).toBe(true);
  });

  it('versteht den geschriebenen Versuch auch mit Tippfehler, Artikel oder in einer anderen Sprache', () => {
    const row = (text: string) => Array.from({ length: WORD_COUNT }, (_, i) => i).find((i) => word(i, 'de').replace('\u00AD', '') === text)!;
    const says = (text: string, of: string) => guessesWord(text, row(of), 'de');
    expect(says('die flasche', 'Flasche')).toBe(true);
    expect(says('Flashce', 'Flasche')).toBe(true);
    expect(says('Bottiglia', 'Flasche')).toBe(true);
    expect(says('Zaehne', 'Zahn')).toBe(false);
    expect(says('Handschue', 'Handschuh')).toBe(true);
    expect(says('Hand', 'Handschuh')).toBe(false);
    expect(says('Hammer', 'Flasche')).toBe(false);
    for (let i = 0; i < WORD_COUNT; i++) for (const id of WORD_LANGUAGES) expect(guessesWord(word(i, id), i, id), word(i, id)).toBe(true);
  });

  it('hält Stimmen geheim und bricht ab, wenn der Impostor geht', () => {
    const state = toVote();
    const [x, y] = groupOf(state) as [string, string];
    const one = vote(state, { [x]: y });
    expect(impostor.view(one, y).seats.find((s) => s.id === x)).toMatchObject({ voted: true, vote: null });
    expect(impostor.move(one, x, { type: 'vote', id: y }, ctx)).toBeNull();
    expect(impostor.move(one, y, { type: 'vote', id: y }, ctx)).toBeNull();
    expect(impostor.sync(one, without(ctx, state.impostor)).state.result).toBe('left');
  });
});

describe('Werwölfe', () => {
  /** Rollen in fester Reihenfolge ab Person a. */
  const deal = (roles: WolfRole[]): WolvesState => {
    const state = wolves.start({ extras: [] }, room(roles.length))!.state;
    return { ...state, seats: state.seats.map((s, i) => ({ ...s, role: roles[i]! })) };
  };
  const play = (state: WolvesState, moves: [string, object][], ctx = room(state.seats.length)): WolvesState =>
    moves.reduce((s, [id, move]) => {
      const step = wolves.move(s, id, wolves.parseMove(move)!, ctx);
      expect(step, `${id} ${JSON.stringify(move)}`).not.toBeNull();
      return step!.state;
    }, state);
  const sleep = { type: 'sleep' };
  const pick = (id: string) => ({ type: 'pick', id });
  const vote = (id: string | null) => ({ type: 'vote', id });
  const V: WolfRole = 'villager';

  it('prüft Personenzahl und Rollen', () => {
    expect(wolves.start({ extras: [] }, room(4))).toBeNull();
    expect(wolves.start({ extras: [...WOLF_EXTRAS] }, room(6))).toBeNull();
    expect(wolves.parseOptions({ extras: ['seer', 'seer'] })).toBeNull();
    expect(wolves.parseOptions({ extras: ['wolf'] })).toBeNull();
    const roles = wolves.start({ extras: [...WOLF_EXTRAS] }, room(8))!.state.seats.map((s) => s.role);
    expect(roles.sort()).toEqual([...WOLF_EXTRAS, 'wolf', 'wolf'].sort());
  });

  it('verrät niemandem mehr als erlaubt', () => {
    const state = deal(['wolf', 'wolf', 'seer', 'witch', V, V, V]);
    const known = (id: string) => wolves.view(state, id).seats.flatMap((s) => (s.role ? [s.id] : []));
    expect(known('a')).toEqual(['a', 'b']);
    expect(known('c')).toEqual(['c']);
    expect(known('zuschauer')).toEqual([]);
    const picked = play(state, [['a', pick('e')], ['c', pick('a')]]);
    expect(wolves.view(picked, 'b').me!.picks).toEqual({ a: 'e' });
    expect(wolves.view(picked, 'c').me).toMatchObject({ seen: [{ id: 'a', role: 'wolf' }], picks: {}, acted: true });
    // Fremde Sichten ändern sich durch die Nacht nicht.
    expect(wolves.view(picked, 'e')).toEqual(wolves.view(state, 'e'));
    expect(wolves.key(picked)).toBe(wolves.key(state));
  });

  it('wartet, bis sich die Werwölfe einig sind und alle schlafen', () => {
    let state = deal(['wolf', 'wolf', V, V, V, V, V]);
    state = play(state, [['a', pick('c')], ['b', pick('d')], ...'cdefg'.split('').map((id): [string, object] => [id, sleep])]);
    expect(state.phase).toBe('night');
    expect(wolves.move(state, 'a', { type: 'pick', id: 'b' }, room(7))).toBeNull();
    state = play(state, [['a', pick('d')]]);
    expect(state).toMatchObject({ phase: 'day', news: ['d'] });
    expect(wolves.view(state, 'c').seats[3]).toMatchObject({ alive: false, role: V });
    expect(wolves.view(state, 'd').seats.every((s) => s.role)).toBe(true);
  });

  it('schützt mit Beschützer und Hexe, Gift tötet zusätzlich', () => {
    const night = (target: string, extra: [string, object][] = []): [string, object][] => [
      ['a', pick(target)], ...extra, ['c', sleep], ['d', sleep], ['e', sleep], ['f', sleep],
    ];
    const start = deal(['wolf', 'guard', 'witch', V, V, V]);
    let state = play(start, night('d', [['b', pick('d')]]));
    expect(state.phase).toBe('witch');
    expect(wolves.view(state, 'c').me!.victim).toBe('d');
    expect(wolves.view(state, 'd').me!.victim).toBeNull();
    state = play(state, [['c', { type: 'brew', heal: false, poison: null }]]);
    expect(state).toMatchObject({ phase: 'day', news: [] });

    const healed = play(play(start, night('d', [['b', pick('b')]])), [['c', { type: 'brew', heal: true, poison: 'e' }]]);
    expect(healed).toMatchObject({ phase: 'day', news: ['e'], heal: false, poison: false });
    const later = play(healed, [...'abcdf'.split('').map((id): [string, object] => [id, vote(null)]), ['a', { type: 'next' }]]);
    expect(later).toMatchObject({ phase: 'night', day: 2, lastGuarded: 'b' });
    expect(wolves.move(later, 'b', { type: 'pick', id: 'b' }, room(6))).toBeNull();
  });

  it('lässt den Jäger schießen und Liebende gemeinsam sterben', () => {
    let state = deal(['wolf', 'amor', 'hunter', V, V, V, V]);
    state.seats[6]!.role = 'wolf';
    state = play(state, [
      ['b', { type: 'love', ids: ['c', 'd'] }], ['a', pick('d')], ['g', pick('d')], ['c', sleep], ['d', sleep], ['e', sleep], ['f', sleep],
    ]);
    expect(state).toMatchObject({ phase: 'hunter', news: ['d', 'c'] });
    expect(wolves.view(state, 'c')).toMatchObject({ turn: 'c' });
    expect(wolves.view(state, 'c').seats[0]!.role).toBeNull();
    expect(wolves.move(state, 'e', { type: 'shoot', id: 'a' }, room(7))).toBeNull();
    state = play(state, [['c', { type: 'shoot', id: 'a' }]]);
    expect(state).toMatchObject({ phase: 'day', news: ['d', 'c', 'a'] });
  });

  it('zählt Stimmen, bei Gleichstand stirbt niemand', () => {
    const day = play(deal(['wolf', V, V, V, V, V]), [['a', pick('f')], ...'bcdef'.split('').map((id): [string, object] => [id, sleep])]);
    const tie = play(day, [['a', vote('b')], ['b', vote('a')], ['c', vote(null)], ['d', vote(null)], ['e', vote(null)]]);
    expect(tie).toMatchObject({ phase: 'dusk', news: [] });
    expect(wolves.view(tie, 'c').seats[0]!.vote).toBe('b');
    const hit = play(day, [['a', vote('b')], ['b', vote('a')], ['c', vote('a')], ['d', vote(null)], ['e', vote(null)]]);
    expect(hit).toMatchObject({ phase: 'done', result: 'village' });
    const miss = play(day, ['a', 'c', 'd', 'e'].map((id): [string, object] => [id, vote('b')]).concat([['b', vote('a')]]));
    expect(miss.phase).toBe('dusk');
    const partly = play(day, [['a', vote('b')]]);
    expect(wolves.view(partly, 'c').seats[0]).toMatchObject({ voted: true, vote: null });
  });

  it('erkennt alle Siege', () => {
    const end = (roles: WolfRole[], alive: string, lovers: string[] = []) => {
      const state = deal(roles);
      const seats = state.seats.map((s) => ({ ...s, alive: alive.includes(s.id) }));
      return wolves.sync({ ...state, lovers, phase: 'day', seats }, without(room(roles.length), 'e')).state.result;
    };
    const roles: WolfRole[] = ['wolf', V, V, V, V];
    expect(end(roles, 'abe')).toBe('wolves');
    expect(end(roles, 'abe', ['a', 'b'])).toBe('lovers');
    expect(end(roles, 'bce')).toBe('village');
    expect(end(roles, 'abce')).toBeNull();
    expect(end(roles, 'e')).toBe('nobody');
  });

  it('zeigt dem kleinen Mädchen zwei Namen und bestraft Entdeckung', () => {
    let safe = 0;
    let caught = 0;
    for (let seed = 1; seed < 200; seed++) {
      const ctx = room(6, seed);
      const state = play(deal(['wolf', 'girl', V, V, V, V]), [['b', { type: 'peek' }]], ctx);
      const names = wolves.view(state, 'b').me!.peek!;
      expect(names).toHaveLength(2);
      expect(names).toContain('a');
      expect(names).not.toContain('b');
      const day = play(state, [['a', pick('c')], ...'cdef'.split('').map((id): [string, object] => [id, sleep])], ctx);
      if (day.news[0] === 'b') caught++;
      else safe++;
    }
    expect(caught / (caught + safe)).toBeGreaterThan(0.12);
    expect(caught / (caught + safe)).toBeLessThan(0.38);
  });

  it('spielt mit allen Rollen immer zu Ende, auch wenn jemand geht', () => {
    const results = new Set<string | null>();
    for (let seed = 1; seed <= 200; seed++) {
      let ctx = room(8, seed);
      const extras = WOLF_EXTRAS.filter((_, i) => (seed >> i) & 1) as WolfExtra[];
      let state = wolves.start({ extras }, ctx)!.state;
      const any = <T,>(list: readonly T[]) => list[ctx.random(list.length)]!;
      for (let n = 0; n < 5000 && state.phase !== 'done'; n++) {
        if (seed % 5 === 0 && n === 12) {
          ctx = without(ctx, 'c');
          state = wolves.sync(state, ctx).state;
          continue;
        }
        const id = any(ctx.seats).id;
        const to = any(state.seats).id;
        const choices: Record<WolvesState['phase'], object[]> = {
          night: [sleep, pick(to), pick(to), { type: 'peek' }, { type: 'love', ids: [to, id] }],
          witch: [{ type: 'brew', heal: ctx.random(2) === 0, poison: ctx.random(2) ? to : null }],
          hunter: [{ type: 'shoot', id: to }],
          day: [vote(to), vote(null)],
          dusk: [{ type: 'next' }],
          done: [],
        };
        const move = any(choices[state.phase]);
        const parsed = wolves.parseMove(move);
        if (parsed) state = wolves.move(state, id, parsed, ctx)?.state ?? state;
      }
      expect(state.phase, `Spiel ${seed}`).toBe('done');
      results.add(state.result);
    }
    expect(results).toContain('village');
    expect(results).toContain('wolves');
  });
});
