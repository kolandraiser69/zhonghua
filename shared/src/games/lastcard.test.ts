import { describe, expect, it } from 'vitest';
import type { LastCardMove, LastCardRules } from '../views.ts';
import { cardPoints, isWild, lastcard, newCards, playable, type LastCardState } from './lastcard.ts';
import { rng, table } from './testing.ts';

const PLAIN: LastCardRules = lastcard.parseOptions({})!;

const chips = (n: number) => Object.fromEntries([...'abcdefgh'].slice(0, n).map((id) => [id, 1000]));
function game(hands: string[], top: string, more: Partial<LastCardState> = {}): LastCardState {
  const { state } = lastcard.start(PLAIN, table(chips(hands.length)))!;
  hands.forEach((h, i) => (state.seats[i]!.hand = h.split(' ')));
  return { ...state, discard: [top], color: top[0] as 'r', turn: 0, pile: Array(20).fill('g1'), ...more };
}
const go = (state: LastCardState, id: string, move: LastCardMove, n = state.seats.length) =>
  lastcard.move(state, id, move, table(chips(n)))?.state ?? null;

describe('Letzte Karte', () => {
  it('hat 108 Karten und gibt sieben', () => {
    expect(newCards()).toHaveLength(108);
    const { state } = lastcard.start(PLAIN, table(chips(8)))!;
    expect(state.seats.every((s) => s.hand.length === 7)).toBe(true);
    expect(state.discard[0]).toMatch(/^[rbgy]\d$/);
    expect(lastcard.start(PLAIN, table(chips(1)))).toBeNull();
  });

  it('erlaubt gleiche Farbe, gleichen Wert und Farbwahl', () => {
    const s = game(['r1 b5 b6 W F', 'g1 g2'], 'r5');
    expect(playable(s, s.seats[0]!.hand)).toEqual(['r1', 'b5', 'W']);
    expect(go(s, 'a', { type: 'play', card: 'b6' })).toBeNull();
    // Vier ziehen nur ohne passende Farbe
    expect(go(s, 'a', { type: 'play', card: 'F', color: 'b' })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'W' })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'W', color: 'b' })).toMatchObject({ color: 'b', turn: 1 });
    expect(go(s, 'b', { type: 'play', card: 'g1' })).toBeNull();
  });

  it('wendet Aktionskarten an', () => {
    const three = (card: string) => game([`${card} r1 r2`, 'g1 g2', 'g3 g4'], 'r5');
    expect(go(three('rS'), 'a', { type: 'play', card: 'rS' })).toMatchObject({ turn: 2 });
    expect(go(three('rR'), 'a', { type: 'play', card: 'rR' })).toMatchObject({ turn: 2, direction: -1 });
    const two = go(three('rD'), 'a', { type: 'play', card: 'rD' })!;
    expect(two.turn).toBe(2);
    expect(two.seats[1]!.hand).toHaveLength(4);
    const four = go(game(['F b1', 'g1', 'g3'], 'r5'), 'a', { type: 'play', card: 'F', color: 'y' })!;
    expect(four).toMatchObject({ turn: 2, color: 'y' });
    expect(four.seats[1]!.hand).toHaveLength(5);
    expect(go(game(['rR r1 r2', 'g1'], 'r5'), 'a', { type: 'play', card: 'rR' })).toMatchObject({ turn: 0 });
  });

  it('lässt nach dem Ziehen nur die gezogene Karte zu', () => {
    const s = game(['r1 b2', 'g1 g2'], 'r5', { pile: ['g1', 'r9'] });
    const drawn = go(s, 'a', { type: 'draw' })!;
    expect(playable(drawn, drawn.seats[0]!.hand)).toEqual(['r9']);
    expect(lastcard.view(drawn, 'a')).toMatchObject({ mayDraw: false, mayPass: true });
    expect(go(drawn, 'a', { type: 'draw' })).toBeNull();
    expect(go(drawn, 'a', { type: 'pass' })).toMatchObject({ turn: 1, drawn: null });
    // Passt sie nicht, ist sofort der Nächste dran.
    expect(go({ ...s, pile: ['g7'] }, 'a', { type: 'draw' })).toMatchObject({ turn: 1, drawn: null });
  });

  it('bestraft eine vergessene Ansage, bis der Nächste handelt', () => {
    const s = game(['r1 b2', 'r3 g2 g4', 'g3 g4'], 'r5');
    const one = go(s, 'a', { type: 'play', card: 'r1' })!;
    expect(lastcard.view(one, 'c').exposed).toBe('a');
    expect(go(one, 'a', { type: 'catch' })).toBeNull();
    expect(go(one, 'c', { type: 'catch' })!.seats[0]!.hand).toHaveLength(3);
    const called = go(one, 'a', { type: 'call' })!;
    expect(go(called, 'c', { type: 'catch' })).toBeNull();
    expect(go(go(one, 'b', { type: 'play', card: 'r3' })!, 'c', { type: 'catch' })).toBeNull();
  });

  it('zählt am Ende die Karten der anderen', () => {
    const end = go(game(['rD', 'g1 W', 'g3 bS'], 'r5', { pile: ['g9', 'g9'] }), 'a', { type: 'play', card: 'rD' })!;
    expect(end).toMatchObject({ phase: 'done', winner: 'a', won: 1 + 50 + 18 + 3 + 20 });
    const next = go(end, 'b', { type: 'next' })!;
    expect(next.seats[0]!.points).toBe(92);
    expect(next.turn).toBe(1);
  });

  it('macht weiter, wenn jemand geht, und endet bei einer Person', () => {
    const s = game(['r1 r2', 'g1 g2', 'g3 g4'], 'r5', { turn: 1 });
    const left = lastcard.sync(s, table({ a: 1, c: 1 })).state;
    expect(left.seats.map((x) => x.id)).toEqual(['a', 'c']);
    expect(lastcard.view(left, 'a').turn).toBe('c');
    const reversed = lastcard.sync({ ...s, direction: -1 }, table({ a: 1, c: 1 })).state;
    expect(lastcard.view(reversed, 'a').turn).toBe('a');
    expect(lastcard.sync(s, table({ a: 1 })).state).toMatchObject({ phase: 'done', winner: null });
  });

  const on = (...names: (keyof LastCardRules)[]) => ({
    rules: { ...PLAIN, ...Object.fromEntries(names.map((n) => [n, true])) },
  });

  it('Stapeln: Strafkarten wandern weiter, bis jemand zieht', () => {
    const s = game(['rD r1 r2', 'bD F r1', 'gD g4 F'], 'r5', on('stack'));
    const one = go(s, 'a', { type: 'play', card: 'rD' })!;
    expect(one).toMatchObject({ turn: 1, pending: 2 });
    expect(playable(one, one.seats[1]!.hand)).toEqual(['bD', 'F']);
    expect(go(one, 'b', { type: 'play', card: 'r1' })).toBeNull();
    const two = go(one, 'b', { type: 'play', card: 'F', color: 'g' })!;
    expect(two).toMatchObject({ turn: 2, pending: 6 });
    // Auf +4 passt keine +2.
    expect(go(two, 'c', { type: 'play', card: 'gD' })).toBeNull();
    const taken = go(two, 'c', { type: 'draw' })!;
    expect(taken).toMatchObject({ turn: 0, pending: 0, events: [{ type: 'draw', id: 'c', count: 6 }] });
    expect(taken.seats[2]!.hand).toHaveLength(9);
    // Als letzte Karte zieht der Nächste sofort.
    expect(go(game(['rD', 'g1'], 'r5', on('stack')), 'a', { type: 'play', card: 'rD' })!.seats[1]!.hand).toHaveLength(3);
  });

  it('Zwischenwerfen: gleiche Zahl oder gleiches Symbol, Farbe egal, danach geht es dort weiter', () => {
    const hands = ['r1 r2', 'g5 g2', 'b5 g3 g4', 'y1 y2'];
    expect(go(game(hands, 'r5'), 'c', { type: 'play', card: 'b5' })).toBeNull();
    const s = game(hands, 'r5', on('jump'));
    expect(go(s, 'c', { type: 'play', card: 'g3' })).toBeNull();
    expect(go(s, 'b', { type: 'play', card: 'b5' })).toBeNull();
    expect(go(s, 'c', { type: 'play', card: 'b5' })).toMatchObject({ turn: 3, color: 'b', events: [{ type: 'jump', id: 'c' }] });
    // Gleiche Farbe allein reicht nicht.
    expect(go(game(['r1 r2', 'r3 g1'], 'r5', on('jump')), 'b', { type: 'play', card: 'r3' })).toBeNull();
    // Aussetzen auf Aussetzen: Das Symbol zählt, und die Karte wirkt.
    const skip = game(['r1 r2', 'g1 g2', 'bS g3', 'y1 y2'], 'rS', on('jump'));
    expect(go(skip, 'c', { type: 'play', card: 'bS' })).toMatchObject({ turn: 0, exposed: 'c' });
    // Farbwahlkarten kann man nicht zwischenwerfen, und immer nur eine Karte.
    expect(go(game(['r1 r2', 'W g1'], 'W', on('jump')), 'b', { type: 'play', card: 'W', color: 'r' })).toBeNull();
    const two = game(['r1 r2', 'g5 b5 g1'], 'r5', on('jump', 'double'));
    expect(go(two, 'b', { type: 'play', card: 'g5', more: ['b5'] })).toBeNull();
  });

  it('Zwischenwerfen auf gestapelte +2 erhöht die Strafe für den Nächsten', () => {
    const s = game(['rD r1 r2', 'g1 g2', 'bD g4 g5', 'y1 y2'], 'r5', on('stack', 'jump'));
    const one = go(s, 'a', { type: 'play', card: 'rD' })!;
    expect(go(one, 'c', { type: 'play', card: 'bD' })).toMatchObject({ turn: 3, pending: 4 });
  });

  it('Doppelt legen: mehrere mit derselben Zahl, auch in verschiedenen Farben', () => {
    const hands = ['r7 b7 y7 b3 r1', 'g1 g2', 'g3 g4', 'b1 b2'];
    const many: LastCardMove = { type: 'play', card: 'r7', more: ['b7', 'y7'] };
    expect(go(game(hands, 'r5'), 'a', many)).toBeNull();
    const s = game(hands, 'r5', on('double'));
    const three = go(s, 'a', many)!;
    // Die zuletzt gelegte Karte liegt oben und bestimmt die Farbe.
    expect(three).toMatchObject({ turn: 1, color: 'y', discard: ['r5', 'r7', 'b7', 'y7'], events: [{ type: 'many', id: 'a', cards: ['r7', 'b7', 'y7'] }] });
    expect(three.seats[0]!.hand).toEqual(['b3', 'r1']);
    // Die erste muss passen, alle brauchen denselben Wert, und man muss sie haben.
    expect(go(s, 'a', { type: 'play', card: 'b7', more: ['r7'] })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'r7', more: ['b3'] })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'r7', more: ['g7'] })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'r7', more: ['b7', 'b7'] })).toBeNull();
    expect(go(game(['W W r1', 'g1'], 'r5', on('double')), 'a', { type: 'play', card: 'W', more: ['W'], color: 'b' })).toBeNull();
    // Mit den letzten Karten gewinnt man.
    expect(go(game(['r7 b7', 'g1'], 'r5', on('double')), 'a', { type: 'play', card: 'r7', more: ['b7'] })!.winner).toBe('a');
  });

  it('Doppelt legen: Aktionskarten wirken alle', () => {
    const s = game(['rS bS rD gD rR yR r1', 'g1 g2', 'g3 g4', 'b1 b2'], 'r5', on('double'));
    expect(go(s, 'a', { type: 'play', card: 'rS', more: ['bS'] })!.turn).toBe(3);
    expect(go(s, 'a', { type: 'play', card: 'rD', more: ['gD'] })!.seats[1]!.hand).toHaveLength(6);
    // Zweimal wenden hebt sich auf.
    expect(go(s, 'a', { type: 'play', card: 'rR', more: ['yR'] })).toMatchObject({ turn: 1, direction: 1 });
  });

  it('Sieben tauscht, Null reicht weiter', () => {
    const s = game(['r7 r0 r1', 'g1', 'b1 b2'], 'r5', on('sevenZero'));
    expect(go(s, 'a', { type: 'play', card: 'r7' })).toBeNull();
    expect(go(s, 'a', { type: 'play', card: 'r7', target: 'a' })).toBeNull();
    const seven = go(s, 'a', { type: 'play', card: 'r7', target: 'b' })!;
    expect(seven.seats.map((x) => x.hand.length)).toEqual([1, 2, 2]);
    expect(seven.exposed).toBe('a');
    const zero = go(s, 'a', { type: 'play', card: 'r0' })!;
    expect(zero.seats.map((x) => x.hand)).toEqual([['b1', 'b2'], ['r7', 'r1'], ['g1']]);
    expect(go(game(['r7', 'g1'], 'r5', on('sevenZero')), 'a', { type: 'play', card: 'r7' })!.winner).toBe('a');
  });

  it('Ziehen, bis es passt', () => {
    const s = game(['b2', 'g1'], 'r5', { ...on('drawUntil'), pile: ['g1', 'r9', 'g3', 'g4'] });
    const drawn = go(s, 'a', { type: 'draw' })!;
    expect(drawn).toMatchObject({ drawn: 'r9', turn: 0, events: [{ type: 'draw', id: 'a', count: 3 }] });
  });

  it('spielt viele Runden zu Ende, ohne Karten zu verlieren oder zu verraten', () => {
    const random = rng(42);
    for (let g = 0; g < 96; g++) {
      const players = 2 + (g % 7);
      const ctx = table(chips(players), random);
      // Jede Kombination der Sonderregeln kommt vor.
      const on = (bit: number) => ((g >> bit) & 1) === 1;
      const rules = { stack: on(0), jump: on(1), double: on(2), sevenZero: on(3), drawUntil: on(4) };
      let state = lastcard.start(rules, ctx)!.state;
      const all = [...newCards()].sort().join();
      for (let i = 0; state.phase === 'play'; i++) {
        if (i > 5000) throw new Error('kein Ende');
        const top = state.discard.at(-1)!;
        const same = (c: string) => !isWild(c) && !isWild(top) && c[1] === top[1];
        const jumper = rules.jump ? state.seats.find((s, i) => i !== state.turn && s.hand.some(same)) : undefined;
        const seat = jumper ?? state.seats[state.turn]!;
        const { id, hand } = seat;
        const v = lastcard.view(state, id);
        const cards = jumper ? hand.filter(same) : playable(state, hand);
        const card = cards[random(cards.length || 1)];
        const alike = card && !isWild(card) ? hand.filter((c) => c[1] === card[1] && !isWild(c)) : [];
        if (card) alike.splice(alike.indexOf(card), 1);
        const more = rules.double && !jumper ? alike.slice(0, random(3)) : [];
        const move: LastCardMove = card
          ? {
              type: 'play',
              card,
              ...(isWild(card) ? { color: 'rbgy'[random(4)] as 'r' } : {}),
              ...(more.length ? { more } : {}),
              target: state.seats.find((s) => s.id !== id)!.id,
            }
          : { type: v.mayDraw ? 'draw' : 'pass' };
        state = lastcard.move(state, id, move, ctx)!.state;
        expect([...state.pile, ...state.discard, ...state.seats.flatMap((s) => s.hand)].sort().join()).toBe(all);
      }
      const view = lastcard.view(state, 'zuschauer');
      expect(view.hand).toEqual([]);
      expect(JSON.stringify(view)).not.toContain('pile');
      expect(state.won).toBe(state.seats.flatMap((s) => s.hand).reduce((n, c) => n + cardPoints(c), 0));
    }
  });
});
