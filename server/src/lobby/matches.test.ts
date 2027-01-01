import { describe, expect, it } from 'vitest';
import { GAMES, type TableView } from 'shared';
import { CHIP_GAMES, GAME_MODULES, outcomeOf } from 'shared/games';
import { Lobbies } from './lobbies.ts';
import { FAIR_MS, Scorer, type MatchReport } from './matches.ts';

const see = (game: string, view: object) => ({ game, key: '', view }) as unknown as TableView;
const seats = (...ids: string[]) => ids.map((id) => ({ id }));
const people = ['a', 'b', 'c'].map((id) => ({ id, account: `konto-${id}` }));

describe('Ergebnis einer Partie', () => {
  it('deutet Teams, Rollen und Remis richtig', () => {
    const wolves = [
      { id: 'a', role: 'wolf', alive: false },
      { id: 'b', role: 'seer', alive: true },
      { id: 'c', role: 'villager', alive: true },
    ];
    const end = (game: string, view: object) => outcomeOf(see(game, view))?.end;
    expect(end('wolves', { phase: 'done', result: 'village', seats: wolves })).toEqual({ winners: ['b', 'c'] });
    expect(end('wolves', { phase: 'done', result: 'wolves', seats: wolves })).toEqual({ winners: ['a'] });
    expect(end('wolves', { phase: 'done', result: 'nobody', seats: wolves })).toBe('draw');
    expect(end('impostor', { phase: 'done', result: 'found', impostor: 'b', seats: seats('a', 'b', 'c') })).toEqual({ winners: ['a', 'c'] });
    expect(end('impostor', { phase: 'done', result: 'escaped', impostor: 'b', seats: seats('a', 'b', 'c') })).toEqual({ winners: ['b'] });
    expect(end('impostor', { phase: 'done', result: 'left', impostor: 'b', seats: seats('a', 'b') })).toBe('void');
    expect(end('clues', { phase: 'done', winner: 1, teams: [{ id: 'a', team: 0 }, { id: 'b', team: 1 }] })).toEqual({ winners: ['b'] });
    expect(end('chess', { white: 'a', black: 'b', result: { winner: null, reason: 'stalemate' } })).toBe('draw');
    expect(end('code', { phase: 'done', seats: seats('a', 'b'), winners: [] })).toEqual({ winners: [] });
    expect(end('lastcard', { phase: 'done', seats: seats('a'), winner: null })).toBe('void');
  });

  it('kennt jedes Spiel, das gerade beginnt, als offen', () => {
    for (const game of GAMES) {
      const lobbies = new Lobbies(() => 1_000);
      const made = lobbies.create({ name: 'A', avatar: 'a' }, 'x', { account: 'konto' });
      if (!made.ok) throw new Error();
      const { lobby, member } = made.data;
      const ids = [member.id];
      for (let i = 0; i < 4; i++) {
        const joined = lobbies.join(lobby.code, { name: 'B', avatar: 'a' });
        if (joined.ok) ids.push(joined.data.member.id);
      }
      lobbies.setGame(lobby, member.id, game);
      const [a, b] = ids;
      const options = [
        {}, { white: a, black: b, minutes: 0 }, { white: a, black: b }, { first: a, second: b }, { sente: a, gote: b }, { black: a, white: b, size: 9 },
        { small: 5, seconds: 0 }, { length: 4 }, { language: 'de' }, { goal: 3, own: false }, { rounds: 5 },
      ];
      const started = options.some((o) => lobbies.startGame(lobby, member.id, o).ok);
      if (!started) continue;
      const view = lobbies.view(lobby, member.id, false).table!;
      const outcome = outcomeOf(view);
      if (outcome) {
        expect(outcome.end, game).toBeNull();
        for (const id of outcome.players) expect(ids, game).toContain(id);
      }
      expect(!outcome || !CHIP_GAMES.has(game), game).toBe(true);
    }
    expect(Object.keys(GAME_MODULES)).toHaveLength(GAMES.length);
  });
});

describe('Scorer', () => {
  it('zählt, wer mitten in der Partie geht, als verloren, und jede Partie nur einmal', () => {
    const s = new Scorer('ludo', 0);
    const view = (ids: string[], phase: string, winner: string | null = null) => () => see('ludo', { phase, seats: seats(...ids), winner });
    expect(s.follow(people, view(['a', 'b', 'c'], 'play'), {}, 1)).toBeNull();
    const first = s.follow(people.slice(0, 2), view(['a', 'b'], 'done', 'a'), {}, 9);
    expect(first).toMatchObject({
      game: 'ludo', players: 3, startedAt: 0, endedAt: 9,
      people: [
        { account: 'konto-a', result: 'win', change: null },
        { account: 'konto-b', result: 'loss', change: null },
        { account: 'konto-c', result: 'loss', change: null },
      ],
    });
    expect(s.follow(people, view(['a', 'b'], 'done', 'a'), {}, 10)).toBeNull();
    s.follow(people, view(['a', 'b'], 'play'), {}, 20);
    expect(s.follow(people, view(['a', 'b'], 'done', 'b'), {}, 30)).toMatchObject({ players: 2, startedAt: 20 });
  });

  it('wertet ein Konto auf zwei Plätzen und Gäste nicht doppelt', () => {
    const s = new Scorer('pairs', 0);
    const both = [{ id: 'a', account: 'x' }, { id: 'b', account: 'x' }, { id: 'c', account: null }];
    const done = s.follow(both, () => see('pairs', { phase: 'done', seats: seats('a', 'b', 'c'), winners: ['b'] }), {}, 1);
    expect(done).toMatchObject({ players: 3, people: [{ account: 'x', result: 'loss' }] });
  });

  it('summiert Chips über den Tisch und meldet beim Schließen', () => {
    const reports: MatchReport[] = [];
    const s = new Scorer('blackjack', 0);
    for (const payouts of [{ a: 50, b: -20 }, { a: -80 }, {}]) s.follow(people, () => see('blackjack', {}), payouts, 1);
    const report = s.close(5);
    if (report) reports.push(report);
    expect(reports[0]?.people).toEqual([
      { account: 'konto-a', result: 'loss', change: -30, fair: false },
      { account: 'konto-b', result: 'loss', change: -20, fair: false },
    ]);
    expect(s.close(6)).toBeNull();
  });

  it('zählt für Trophäen nur, wer lange genug dabei war und selbst gezogen hat', () => {
    const s = new Scorer('chess', 0);
    const view = (result: object | null) => () => see('chess', { white: 'a', black: 'b', result });
    const fair = (now: number) => s.follow(people, view({ winner: 'a', reason: 'mate' }), {}, now)?.people.map((p) => p.fair);
    s.follow(people, view(null), {}, 0);
    for (const id of ['a', 'b', 'a', 'b', 'a']) s.moved(id);
    expect(fair(FAIR_MS)).toEqual([true, false]);
    s.moved('b');
    s.follow(people, view(null), {}, FAIR_MS);
    for (let i = 0; i < 3; i++) for (const id of ['a', 'b']) s.moved(id);
    expect(fair(FAIR_MS + 5_000)).toEqual([false, false]);
  });
});
