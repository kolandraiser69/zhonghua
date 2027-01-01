import { expect, it } from 'vitest';
import { DRAKE_DECK, drakePoints, drakeRounds, type DrakeCard } from '../drakes.ts';
import { drakeLegal, drakes, drakeWinner, type DrakesState } from './drakes.ts';
import type { Ctx } from './module.ts';
import { rng } from './testing.ts';

const ctx = (n: number, seed = 1): Ctx => ({ now: 0, random: rng(seed), seats: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].slice(0, n).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const start = (n = 3, seed = 1) => drakes.start({ length: 'full' }, ctx(n, seed))!.state;

it('hat 60 Karten und gibt am Ende alle aus', () => {
  expect(new Set(DRAKE_DECK).size).toBe(60);
  expect([3, 4, 5, 6].map((n) => drakeRounds(n, 'full').length)).toEqual([20, 15, 12, 10]);
  for (const n of [3, 4, 5, 6]) expect(drakeRounds(n, 'short').at(-1)).toBe(60 / n);
  expect(drakeRounds(6, 'short')).toEqual([2, 4, 6, 8, 10]);
  for (const n of [2, 7]) expect(drakes.start({ length: 'full' }, ctx(n))).toBeNull();
});

it('kennt den Gewinner jedes Stichs', () => {
  const wins = (cards: DrakeCard[], trump: 'r' | null = 'r') => cards[drakeWinner(cards, trump)];
  expect(wins(['b5', 'b9', 'g13'])).toBe('b9');
  expect(wins(['b5', 'r1', 'b13'])).toBe('r1');
  expect(wins(['b5', 'r1', 'b13'], null)).toBe('b13');
  expect(wins(['r13', 'D2', 'D1'])).toBe('D2');
  expect(wins(['F1', 'g2', 'g7'])).toBe('g7');
  expect(wins(['F3', 'F1', 'F2'])).toBe('F3');
  expect(wins(['F3', 'F1', 'y1'], null)).toBe('y1');
});

it('verlangt Bedienen, lässt aber Drachen und Frösche immer zu', () => {
  const hand: DrakeCard[] = ['b2', 'g4', 'D1', 'F1'];
  expect(drakeLegal(hand, ['b9'])).toEqual(['b2', 'D1', 'F1']);
  expect(drakeLegal(hand, ['F2', 'b9'])).toEqual(['b2', 'D1', 'F1']);
  expect(drakeLegal(hand, ['F2'])).toEqual(hand);
  expect(drakeLegal(hand, ['y9'])).toEqual(hand);
  // Nach einem Drachen als erster Karte ist alles erlaubt, auch wenn danach eine Farbe liegt.
  expect(drakeLegal(hand, ['D4', 'b9'])).toEqual(hand);
});

it('zählt Treffer und Fehler', () => {
  expect([drakePoints(0, 0), drakePoints(3, 3), drakePoints(1, 3), drakePoints(2, 0)]).toEqual([20, 50, -20, -20]);
});

it('lässt bei einem Drachen den Geber die Farbe wählen und spielt beim Frosch ohne Trumpf', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 200; seed++) {
    const s = start(3, seed);
    const v = drakes.view(s, 'x');
    const first = s.seats[(s.dealer + 1) % 3]!.id;
    seen.add(v.shown![0]!);
    if (v.shown![0] === 'D') {
      expect([v.phase, v.turn, v.trump]).toEqual(['trump', v.dealer, null]);
      expect(drakes.move(s, v.dealer, { type: 'bid', n: 0 }, ctx(3))).toBeNull();
      const t = drakes.move(s, v.dealer, { type: 'trump', suit: 'g' }, ctx(3))!.state;
      expect(drakes.view(t, 'x')).toMatchObject({ phase: 'bid', trump: 'g', turn: first });
    } else expect([v.phase, v.turn, v.trump]).toEqual(['bid', first, v.shown![0] === 'F' ? null : v.shown![0]]);
  }
  expect(seen.size).toBe(6);
});

it('spielt jede Partie zu Ende, ohne dass Karten oder Stiche verloren gehen', () => {
  for (const n of [3, 4, 5, 6]) {
    const c = ctx(n, n);
    let s: DrakesState = start(n, n);
    for (let i = 0; s.phase !== 'done' && i < 5_000; i++) {
      const v = drakes.view(s, s.seats[s.turn]!.id);
      if (s.phase === 'over') {
        expect(s.seats.reduce((sum, x) => sum + x.tricks, 0)).toBe(v.cards);
        s = drakes.move(s, 'a', { type: 'next' }, c)!.state;
      } else if (s.phase === 'trump') s = drakes.move(s, v.turn!, { type: 'trump', suit: 'b' }, c)!.state;
      else if (s.phase === 'bid') {
        expect(drakes.move(s, v.turn!, { type: 'bid', n: v.cards + 1 }, c)).toBeNull();
        s = drakes.move(s, v.turn!, { type: 'bid', n: c.random(v.cards + 1) }, c)!.state;
      } else s = drakes.move(s, v.turn!, { type: 'play', card: v.legal[c.random(v.legal.length)]! }, c)!.state;
    }
    const v = drakes.view(s, 'x');
    expect(v).toMatchObject({ phase: 'done', deal: 60 / n, shown: null, trump: null });
    expect(v.winners.length).toBeGreaterThan(0);
    expect(v.winners).toEqual(v.seats.filter((x) => x.score === Math.max(...v.seats.map((y) => y.score))).map((x) => x.id));
    expect(drakes.move(s, 'a', { type: 'next' }, c)!.state).toMatchObject({ round: 2, deal: 1 });
  }
});

it('endet ohne Wertung, wenn jemand geht', () => {
  const s = start(4);
  expect(drakes.sync(s, ctx(3)).state).toMatchObject({ phase: 'done', winners: [] });
  expect(drakes.sync(s, ctx(5)).state).toBe(s);
});
