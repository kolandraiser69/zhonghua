import pokersolver from 'pokersolver';
import { describe, expect, it } from 'vitest';
import { handNeeds } from '../seats.ts';
import type { PokerMove } from '../views.ts';
import { newDeck, shuffle } from './cards.ts';
import type { Ctx } from './module.ts';
import { poker, potsOf, type PokerState } from './poker.ts';

/** Fester Pseudozufall, damit jeder Fehlschlag wiederholbar ist. */
function seeded(seed: number): Ctx['random'] {
  let x = seed;
  return (max) => {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    return (x >>> 8) % max;
  };
}
const ctx = (chips: Record<string, number>, random = seeded(1), now = 0): Ctx => ({
  now,
  random,
  seats: Object.entries(chips).map(([id, c]) => ({ id, role: 'player', connected: true, chips: c })),
});
const start = (c: Ctx, seconds = 0) => poker.start({ small: 5, seconds }, c)!;
const turn = (s: PokerState) => s.seats[s.turn!]!.id;
const play = (s: PokerState, move: PokerMove, c: Ctx) => {
  const step = poker.move(s, turn(s), move, c);
  if (!step) throw new Error(`nicht erlaubt: ${JSON.stringify(move)}`);
  return step;
};

describe('Ablauf', () => {
  it('setzt zu zweit den Button als kleinen Blind, der zuerst handelt und nach dem Flop zuletzt', () => {
    const c = ctx({ a: 100, b: 100 });
    let s = start(c).state;
    expect(s.seats.map((x) => x.bet)).toEqual([5, 10]);
    expect(turn(s)).toBe('a');
    s = play(s, { type: 'call' }, c).state;
    expect(turn(s)).toBe('b'); // Option des großen Blinds
    s = play(s, { type: 'check' }, c).state;
    expect(s.board).toHaveLength(3);
    expect(turn(s)).toBe('b');
  });

  it('beginnt zu dritt links vom großen Blind und wandert mit dem Button', () => {
    const c = ctx({ a: 100, b: 100, c: 100 });
    let s = start(c).state;
    expect([s.button, s.seats.map((x) => x.bet), turn(s)]).toEqual([0, [0, 5, 10], 'a']);
    s = play(s, { type: 'fold' }, c).state;
    const end = play(s, { type: 'fold' }, c);
    expect(end.payouts).toEqual({ a: 0, b: -5, c: 5 });
    expect(end.state.seats[2]!.won).toBe(10);
    expect(poker.move(end.state, 'a', { type: 'next' }, c)!.state.button).toBe(1);
  });

  it('verlangt volle Erhöhungen, außer beim All-in', () => {
    const c = ctx({ a: 1000, b: 1000, c: 1000 });
    const s = play(start(c).state, { type: 'raise', to: 30 }, c).state; // Erhöhung um 20
    expect(poker.view(s, 'b').actions?.raise).toEqual({ min: 50, max: 1000 });
    expect(poker.move(s, 'b', { type: 'raise', to: 49 }, c)).toBeNull();
    expect(poker.move(s, 'b', { type: 'raise', to: 1001 }, c)).toBeNull();
    expect(poker.move(s, 'b', { type: 'check' }, c)).toBeNull();
    expect(poker.move(s, 'c', { type: 'fold' }, c)).toBeNull();
  });

  it('öffnet das Erhöhen nach einem zu kleinen All-in nicht neu', () => {
    const c = ctx({ a: 1000, b: 45, c: 1000 });
    let s = play(start(c).state, { type: 'raise', to: 30 }, c).state;
    s = play(s, { type: 'raise', to: 45 }, c).state; // nur 15 mehr statt 20
    expect(poker.view(s, 'c').actions?.raise).toEqual({ min: 65, max: 1000 });
    s = play(s, { type: 'call' }, c).state;
    expect(poker.view(s, 'a').actions).toEqual({ check: false, call: 15, raise: null });
  });

  it('deckt nach All-in beider ohne weitere Fragen auf', () => {
    const c = ctx({ a: 100, b: 300 });
    const s = play(start(c).state, { type: 'raise', to: 100 }, c).state;
    expect(poker.view(s, 'b').actions?.raise).toBeNull();
    const end = play(s, { type: 'call' }, c);
    expect(end.state.phase).toBe('done');
    expect(end.state.board).toHaveLength(5);
    expect(end.payouts!.a! + end.payouts!.b!).toBe(0);
  });

  it('lässt den kleinen Blind nicht gegen ein zu kurzes All-in draufzahlen', () => {
    const c = ctx({ a: 100, b: 4 });
    const step = start(c);
    expect(step.state.phase).toBe('done');
    expect(Math.abs(step.payouts!.a!)).toBe(4);
  });

  it('schiebt oder passt bei abgelaufener Zeit', () => {
    const c = ctx({ a: 100, b: 100 });
    const s = start(c, 30).state;
    expect(poker.wakeAt(s)).toBe(30_000);
    expect(poker.wake(s, c).state.phase).toBe('done');
    expect(poker.wakeAt(start(c, 0).state)).toBeNull();
  });

  it('passt für Personen, die gehen', () => {
    const c = ctx({ a: 100, b: 100, c: 100 });
    const s = start(c).state;
    const left = { ...c, seats: c.seats.filter((x) => x.id !== 'a') };
    expect(turn(poker.sync(s, left).state)).toBe('b');
    const alone = { ...c, seats: c.seats.filter((x) => x.id === 'c') };
    expect(poker.sync(s, alone).payouts).toEqual({ a: 0, b: -5, c: 5 });
  });
});

describe('Nächste Hand', () => {
  const done = (c: Ctx, seconds = 0) => play(start(c, seconds).state, { type: 'fold' }, c).state;
  const with_ = (c: Ctx, id: string, more: object): Ctx => ({ ...c, seats: c.seats.map((s) => (s.id === id ? { ...s, ...more } : s)) });

  it('geht nach Passen weiter, auch wenn jemand anderes klickt', () => {
    const c = ctx({ a: 100, b: 100 });
    expect(poker.move(done(c), 'b', { type: 'next' }, c)!.state).toMatchObject({ hand: 2, phase: 'play' });
  });

  it('wartet auf getrennte Personen und geht nach dem Reconnect weiter', () => {
    const c = ctx({ a: 100, b: 100 });
    const away = with_(c, 'b', { connected: false });
    expect(handNeeds(away.seats)).toBe('connection');
    expect(poker.move(done(c), 'a', { type: 'next' }, away)).toBeNull();
    expect(handNeeds(c.seats)).toBeNull();
    expect(poker.move(done(c), 'a', { type: 'next' }, c)!.state.hand).toBe(2);
  });

  it('meldet nach einem All-in, dass Chips fehlen, und geht mit neuen Chips weiter', () => {
    const c = ctx({ a: 100, b: 100 });
    const broke = with_(c, 'b', { chips: 0 });
    expect(handNeeds(broke.seats)).toBe('chips');
    expect(poker.move(done(c), 'a', { type: 'next' }, broke)).toBeNull();
    // Zu dritt spielen die anderen beiden weiter.
    const three = with_(ctx({ a: 100, b: 100, c: 100 }), 'b', { chips: 0 });
    expect(handNeeds(three.seats)).toBeNull();
    expect(poker.move(done(c), 'b', { type: 'next' }, three)!.state.seats.map((s) => s.id)).toEqual(['a', 'c']);
  });

  it('startet mit Zugzeit von selbst, sobald die fehlende Person zurück ist', () => {
    const c = ctx({ a: 100, b: 100 });
    const away = with_(c, 'b', { connected: false });
    const stuck = poker.wake(done(c, 30), away).state;
    expect(poker.wakeAt(stuck)).toBeNull();
    expect(poker.wakeAt(poker.sync(stuck, away).state)).toBeNull();
    const back = poker.sync(stuck, c).state;
    expect(poker.wakeAt(back)).toBe(8000);
    expect(poker.wake(back, c).state.hand).toBe(2);
  });
});

describe('Pots', () => {
  const seat = (total: number, folded = false) => ({ total, folded });

  it('bildet Side Pots und gibt nicht Mitgegangenes zurück', () => {
    expect(potsOf([seat(50), seat(120), seat(300), seat(20, true)])).toEqual([
      { amount: 170, eligible: [0, 1, 2], refund: false },
      { amount: 140, eligible: [1, 2], refund: false },
      { amount: 180, eligible: [2], refund: true },
    ]);
  });

  it('verliert auch dann keine Chips, wenn die Person mit dem höchsten Einsatz geht', () => {
    const pots = potsOf([seat(100, true), seat(40), seat(60)]);
    expect(pots.reduce((n, p) => n + p.amount, 0)).toBe(200);
    expect(pots.every((p) => p.eligible.length > 0)).toBe(true);
  });

  /** Spielt drei All-ins mit festen Karten bis zum Ende. */
  function showdown(hands: string[], board: string, stacks: number[]) {
    const c = ctx({ a: stacks[0]!, b: stacks[1]!, c: stacks[2]! });
    let s = start(c).state;
    s.seats.forEach((x, i) => (x.cards = hands[i]!.split(' ')));
    const [f1, f2, f3, t, r] = board.split(' ') as [string, string, string, string, string];
    s.deck = [...'2c 2c'.split(' '), r, '2c', t, '2c', f3, f2, f1, '2c'];
    let step = play(s, { type: 'raise', to: stacks[0]! }, c);
    while (step.state.phase === 'play') {
      s = step.state;
      const a = poker.view(s, turn(s)).actions!;
      step = play(s, a.raise ? { type: 'raise', to: a.raise.max } : a.check ? { type: 'check' } : { type: 'call' }, c);
    }
    return step;
  }

  it('zahlt Haupt- und Side Pot an verschiedene Personen', () => {
    // a hat das beste Blatt mit 100, b das zweitbeste mit 200, c verliert von 500 nur 200
    const end = showdown(['As Ad', 'Ks Kd', 'Qs Qd'], '3h 4h 8c 9s Jc', [100, 200, 500]);
    expect(end.payouts).toEqual({ a: 200, b: 0, c: -200 });
    expect(end.state.seats.map((x) => x.won)).toEqual([300, 200, 0]);
  });

  it('teilt gleiche Blätter und gibt den Rest links vom Button aus', () => {
    // Das Board ist für alle das beste Blatt.
    expect(showdown(['2s 3d', '2h 3c', '2d 3s'], 'Ts Jh Qc Kd As', [100, 100, 100]).payouts).toEqual({ a: 0, b: 0, c: 0 });
    // 25 aus dem Pot für zwei: 13 für b (links vom Button a), 12 für c
    const c = ctx({ a: 5, b: 10, c: 10 });
    let s = start(c).state;
    s.seats.forEach((x, i) => (x.cards = ['4s 5d', 'Ah 3c', 'Ad 3s'][i]!.split(' ')));
    s.deck = ['2c', '2c', '9d', '2c', '8h', '2c', 'Qc', 'Jh', 'Ks', '2c'];
    let step = play(s, { type: 'call' }, c);
    while (step.state.phase === 'play') {
      s = step.state;
      step = play(s, poker.view(s, turn(s)).actions!.check ? { type: 'check' } : { type: 'call' }, c);
    }
    expect(step.state.seats.map((x) => x.won)).toEqual([0, 13, 12]);
  });
});

describe('Zufallspartien', () => {
  it('erhält in 400 Händen alle Chips und verrät nie fremde Karten', () => {
    const random = seeded(7);
    for (let game = 0; game < 400; game++) {
      const n = 2 + random(7);
      const c = ctx(Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, 1 + random(400)])), random);
      let step = start(c);
      let guard = 0;
      while (step.state.phase === 'play') {
        if (++guard > 500) throw new Error('Endlosschleife');
        const s = step.state;
        for (const viewer of s.seats) {
          for (const other of poker.view(s, viewer.id).seats) {
            if (other.id !== viewer.id) expect(other.cards).toEqual([null, null]);
          }
        }
        const a = poker.view(s, turn(s)).actions!;
        const roll = random(10);
        const move: PokerMove =
          a.raise && roll < 3
            ? { type: 'raise', to: a.raise.min + random(a.raise.max - a.raise.min + 1) }
            : a.check ? { type: 'check' } : roll < 5 ? { type: 'fold' } : { type: 'call' };
        step = play(s, move, c);
      }
      expect(Object.values(step.payouts!).reduce((x, y) => x + y, 0)).toBe(0);
      expect(step.state.seats.every((s) => s.stack >= 0)).toBe(true);
      const hidden = poker.view(step.state, 'zuschauer').seats.filter((s) => s.folded);
      expect(hidden.every((s) => s.cards.every((x) => x === null))).toBe(true);
    }
  });
});

/** Unabhängige zweite Auswertung, weil pokersolver seit 2022 nicht mehr gepflegt wird. */
function score(cards: string[]): number {
  let best = 0;
  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 7; j++) {
      const five = cards.filter((_, k) => k !== i && k !== j);
      const ranks = five.map((x) => '23456789TJQKA'.indexOf(x[0]!) + 2).sort((a, b) => b - a);
      const count = new Map<number, number>();
      for (const r of ranks) count.set(r, (count.get(r) ?? 0) + 1);
      const groups = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
      const shape = groups.map((g) => g[1]).join('');
      const flush = five.every((x) => x[1] === five[0]![1]);
      const wheel = ranks.join() === '14,5,4,3,2';
      const straight = shape === '11111' && (wheel || ranks[0]! - ranks[4]! === 4);
      const kind =
        straight && flush ? 8 : shape === '41' ? 7 : shape === '32' ? 6 : flush ? 5 : straight ? 4
          : shape === '311' ? 3 : shape === '221' ? 2 : shape === '2111' ? 1 : 0;
      const order = straight ? [wheel ? 5 : ranks[0]!] : groups.map((g) => g[0]);
      best = Math.max(best, [kind, ...order, 0, 0, 0, 0].slice(0, 6).reduce((n, x) => n * 15 + x, 0));
    }
  }
  return best;
}

it('stimmt in 3000 Vergleichen mit einer zweiten Auswertung überein', () => {
  const random = seeded(42);
  for (let i = 0; i < 3000; i++) {
    const deck = shuffle(newDeck(), random);
    const board = deck.slice(0, 5);
    const hands = [deck.slice(5, 7), deck.slice(7, 9)].map((h) => [...h, ...board]);
    const solved = hands.map((h) => pokersolver.Hand.solve(h));
    const winners = pokersolver.Hand.winners(solved);
    const [a, b] = hands.map(score) as [number, number];
    expect(solved.map((s) => winners.includes(s)), hands.join(' | ')).toEqual([a >= b, b >= a]);
  }
});
