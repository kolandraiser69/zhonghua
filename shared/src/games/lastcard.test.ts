import { describe, expect, it } from 'vitest';
import type { LastCardMove } from '../views.ts';
import { cardPoints, isWild, lastcard, newCards, type LastCardState } from './lastcard.ts';
import { rng, table } from './testing.ts';

const chips = (n: number) => Object.fromEntries([...'abcdefgh'].slice(0, n).map((id) => [id, 1000]));
function game(hands: string[], top: string, more: Partial<LastCardState> = {}): LastCardState {
  const { state } = lastcard.start({}, table(chips(hands.length)))!;
  hands.forEach((h, i) => (state.seats[i]!.hand = h.split(' ')));
  return { ...state, discard: [top], color: top[0] as 'r', turn: 0, pile: Array(20).fill('g1'), ...more };
}
const go = (state: LastCardState, id: string, move: LastCardMove, n = state.seats.length) =>
  lastcard.move(state, id, move, table(chips(n)))?.state ?? null;

describe('Letzte Karte', () => {
  it('hat 108 Karten und gibt sieben', () => {
    expect(newCards()).toHaveLength(108);
    const { state } = lastcard.start({}, table(chips(8)))!;
    expect(state.seats.every((s) => s.hand.length === 7)).toBe(true);
    expect(state.discard[0]).toMatch(/^[rbgy]\d$/);
    expect(lastcard.start({}, table(chips(1)))).toBeNull();
  });

  it('erlaubt gleiche Farbe, gleichen Wert und Farbwahl', () => {
    const s = game(['r1 b5 b6 W F', 'g1 g2'], 'r5');
    expect(lastcard.view(s, 'a').playable).toEqual(['b5', 'r1', 'W'].sort((x, y) => 'r1b5W'.indexOf(x) - 'r1b5W'.indexOf(y)));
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
    expect(lastcard.view(drawn, 'a')).toMatchObject({ playable: ['r9'], mayDraw: false, mayPass: true });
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

  it('spielt viele Runden zu Ende, ohne Karten zu verlieren oder zu verraten', () => {
    const random = rng(42);
    for (let g = 0; g < 60; g++) {
      const players = 2 + (g % 7);
      const ctx = table(chips(players), random);
      let state = lastcard.start({}, ctx)!.state;
      const all = [...newCards()].sort().join();
      for (let i = 0; state.phase === 'play'; i++) {
        if (i > 5000) throw new Error('kein Ende');
        const id = state.seats[state.turn]!.id;
        const v = lastcard.view(state, id);
        const card = v.playable[random(v.playable.length || 1)];
        const move: LastCardMove = card
          ? { type: 'play', card, ...(isWild(card) ? { color: 'rbgy'[random(4)] as 'r' } : {}) }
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
