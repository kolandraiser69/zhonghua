import { describe, expect, it } from 'vitest';
import { PEG_RISKS, PEG_ROWS, pegSlot, PEGS, LUCKY_RING_CHANCES, RINGS, RING_CHANCES, ROAD_LEVELS, roadFactor, ROADS, rouletteHits, ROULETTE_NUMBERS, ROULETTE_WHEEL } from '../odds.ts';
import { slotFrames, tumble } from '../slots.ts';
import { chicken } from './chicken.ts';
import { clusters, gems, SLOT_MAX, slotRound } from './gems.ts';
import type { Ctx } from './module.ts';
import { pegs } from './pegs.ts';
import { rings } from './rings.ts';
import { roulette, rouletteChange } from './roulette.ts';
import { rng, table } from './testing.ts';

/** Zufall nach Plan, danach immer 0. */
const plan = (...values: number[]): Ctx['random'] => () => values.shift() ?? 0;
const spot = (index: number, amount = 10) => Array.from({ length: 46 }, (_, i) => (i === index ? amount : 0));

describe('Roulette', () => {
  it('hat jede Zahl genau einmal auf dem Rad', () => {
    expect([...ROULETTE_WHEEL].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => i));
  });

  it('gibt dem Haus auf jedem Feld genau ein Siebenunddreißigstel', () => {
    for (let s = 0; s < 46; s++) {
      const sum = Array.from({ length: ROULETTE_NUMBERS }, (_, n) => rouletteChange(n, spot(s))).reduce((a, b) => a + b, 0);
      expect(sum).toBe(-10);
    }
    expect(rouletteHits(43, 0)).toBe(false);
  });

  it('dreht erst, wenn alle gesetzt haben, und zahlt nach der Anzeige', () => {
    const ctx = table({ a: 100, b: 100 }, () => 17);
    let state = roulette.start({}, ctx)!.state;
    state = roulette.move(state, 'a', { type: 'bet', bets: spot(17) }, ctx)!.state;
    expect(roulette.view(state, 'b')).toMatchObject({ phase: 'bet', number: null, seats: [{ bets: null }, {}] });
    state = roulette.move(state, 'b', { type: 'bet', bets: spot(0) }, ctx)!.state;
    expect(roulette.view(state, 'b')).toMatchObject({ phase: 'run', number: 17 });
    expect(roulette.move(state, 'a', { type: 'bet', bets: spot(17) }, ctx)).toBeNull();
    const end = roulette.wake(state, { ...ctx, now: 1e6 });
    expect(end.payouts).toEqual({ a: 350, b: -10 });
    expect(roulette.move(end.state, 'a', { type: 'next' }, ctx)!.state.table).toEqual({ number: null, history: [17] });
  });
});

describe('Jede Person für sich', () => {
  const ctx = table({ a: 100, b: 100 }, () => 0);

  it('nimmt einen doppelt gesendeten Zug nur einmal an', () => {
    const state = rings.start({}, ctx)!.state;
    const spin = { n: 0, stake: 20, move: 'spin' as const };
    const next = rings.move(state, 'a', spin, ctx)!;
    expect(next.payouts).toEqual({ a: -20 });
    expect(rings.move(next.state, 'a', spin, ctx)).toBeNull();
    expect(rings.move(next.state, 'b', spin, ctx)).not.toBeNull();
    expect(rings.key(next.state)).toBe(rings.key(state));
  });

  it('weist falsche Einsätze und fehlende Chips ab', () => {
    const state = rings.start({}, ctx)!.state;
    for (const stake of [0, -10, 5, 10.5, '10', NaN]) expect(rings.parseMove({ type: 'spin', n: 0, stake })).toBeNull();
    expect(rings.parseMove({ type: 'klau', n: 0, stake: 10 })).toBeNull();
    expect(rings.move(state, 'a', { n: 0, stake: 110, move: 'spin' }, ctx)).toBeNull();
  });

  it('zahlt beim Spielende aus, was noch offen ist', () => {
    let state = rings.start({}, ctx)!.state;
    state = rings.move(state, 'a', { n: 0, stake: 50, move: 'spin' }, ctx)!.state;
    expect(rings.close!(state, ctx)).toEqual({ a: 65, b: 0 });
    const spun = gems.move(gems.start({}, ctx)!.state, 'a', { n: 0, stake: 10, move: 'spin' }, table({ a: 100 }, rng(3)))!.state;
    expect(gems.close!(spun, ctx).a).toBe(spun.seats[0]!.table.round!.total);
  });

  it('nimmt neue Personen auf und vergisst gegangene', () => {
    const state = rings.start({}, ctx)!.state;
    expect(rings.sync(state, table({ b: 100, c: 50 })).state.seats.map((s) => s.id)).toEqual(['b', 'c']);
  });
});

describe('Drei Ringe', () => {
  const play = (state: ReturnType<typeof start>, random: number, move: 'spin' | 'cash' = 'spin', stake = 10) =>
    rings.move(state, 'a', { n: state.seats[0]!.n, stake, move }, table({ a: 1000 }, () => random))!;
  const start = () => rings.start({}, table({ a: 1000 }))!.state;

  it('füllt Ringe, der Totenkopf nimmt je ein Feld, Wind tut nichts', () => {
    let state = start();
    for (const random of [0, 21, 21, 39, 54]) state = play(state, random).state;
    expect(state.seats[0]!.table).toMatchObject({ filled: [1, 2, 1], sign: 'wind' });
    state = play(state, 62).state;
    expect(state.seats[0]!.table).toMatchObject({ filled: [0, 1, 0], sign: 'skull' });
  });

  it('zahlt volle Ringe und auf Wunsch den Rest, mit festem Einsatz', () => {
    let state = start();
    expect(rings.move(state, 'a', { n: 0, stake: 10, move: 'cash' }, table({ a: 10 }))).toBeNull();
    state = play(state, 21, 'spin', 100).state;
    state = play(play(state, 0).state, 0).state;
    const full = play(state, 0);
    expect(full.payouts).toEqual({ a: 700 - 100 });
    expect(full.state.seats[0]!.table).toMatchObject({ filled: [2, 1, 0], full: 0 });
    const again = play(full.state, 0);
    expect(again.payouts).toEqual({ a: 700 - 100 });
    expect(again.state.seats[0]!.table.filled).toEqual([2, 1, 0]);
    const cash = play(again.state, 0, 'cash', 10);
    expect(cash.payouts).toEqual({ a: 300 + 160 });
    expect(cash.state.seats[0]!.table.filled).toEqual([0, 0, 0]);
  });

  it.each([
    ['lässt auch beim besten Spiel einen kleinen Vorteil beim Haus', RING_CHANCES, 0.95, 0.98],
    ['ist mit dem Glück für Noah ungefähr ausgeglichen', LUCKY_RING_CHANCES, 1, 1.01],
  ])('%s', (_, chances, least, most) => {
    expect(Object.values(chances).reduce((a, b) => a + b, 0)).toBe(100);
    // Durchschnittlicher Ertrag pro Drehung bei perfektem Aussteigen, durch Wertiteration.
    const sizes = RINGS.map((r) => r.length);
    const states = Array.from({ length: sizes[0]! * sizes[1]! * sizes[2]! }, (_, i) => [
      i % sizes[0]!,
      Math.floor(i / sizes[0]!) % sizes[1]!,
      Math.floor(i / sizes[0]! / sizes[1]!),
    ]);
    const at = (f: number[]) => f[0]! + sizes[0]! * (f[1]! + sizes[1]! * f[2]!);
    const worth = states.map((f) => f.reduce((n, v, r) => n + (v ? RINGS[r]![v - 1]! : 0), 0));
    const moves = states.map((f) =>
      (['water', 'earth', 'fire', 'wind', 'skull'] as const).map((sign, r) => {
        const next = sign === 'skull' ? f.map((v) => Math.max(0, v - 1)) : [...f];
        let win = 0;
        if (r < 3 && ++next[r]! === sizes[r]) {
          next[r]!--;
          win = RINGS[r]!.at(-1)!;
        }
        return [chances[sign] / 100, at(next), win] as const;
      }),
    );
    let value = worth.map(() => 0);
    let gain = 0;
    for (let i = 0; i < 1500; i++) {
      const go = moves.map((m) => m.reduce((n, [p, next, win]) => n + p * (win + value[next]!), 0));
      gain = go[0]!;
      value = go.map((v, s) => Math.max(v, worth[s]! + go[0]!) - gain);
    }
    expect(gain).toBeGreaterThan(least);
    expect(gain).toBeLessThan(most);
  });
});

describe('Kugelfall', () => {
  it('lässt auf jeder Stufe rund drei Prozent beim Haus', () => {
    for (const risk of PEG_RISKS) {
      const back = Array.from({ length: 2 ** PEG_ROWS }, (_, path) => PEGS[risk][pegSlot(path)]!).reduce((a, b) => a + b, 0) / 2 ** PEG_ROWS;
      expect(back).toBeGreaterThan(0.965);
      expect(back).toBeLessThan(0.975);
    }
  });
  it('kostet jede Kugel einzeln und zahlt nach dem Fall', () => {
    const ctx = table({ a: 100 }, plan(0, 4095, 0b111111));
    const state = pegs.start({}, ctx)!.state;
    const drop = (balls: number, stake: number) => pegs.move(state, 'a', { n: 0, stake, move: { type: 'drop', risk: 'low', balls } }, ctx);
    expect(pegs.parseMove({ type: 'drop', risk: 'low', balls: 2, n: 0, stake: 10 })).toBeNull();
    expect(drop(3, 50)).toBeNull();
    const step = pegs.move(state, 'a', { n: 0, stake: 10, move: { type: 'drop', risk: 'low', balls: 3 } }, { ...ctx, random: plan(0, 4095, 0b111111) })!;
    expect(step.payouts).toEqual({ a: -30 });
    expect(pegs.wake(step.state, { ...ctx, now: 1e6 }).payouts).toEqual({ a: 120 + 120 + 5 });
  });
});

describe('Hühnerlauf', () => {
  it('zahlt überall gleich fair, egal wann man aufhört', () => {
    for (const level of ROAD_LEVELS) {
      for (let lane = 1; lane <= ROADS[level].lanes; lane++) {
        const back = (ROADS[level].safe / 100) ** lane * roadFactor(level, lane);
        expect(back).toBeLessThanOrEqual(0.97 + 1e-9);
        expect(back).toBeGreaterThan(0.95);
        expect(roadFactor(level, lane)).toBeGreaterThan(roadFactor(level, lane - 1));
      }
    }
  });

  it('kostet nur einmal, und ein Auto beendet den Lauf', () => {
    const chips = table({ a: 100 }, plan(0, 0, 99));
    let state = chicken.start({}, chips)!.state;
    const move = (n: number, type: 'go' | 'step' | 'cash') =>
      chicken.move(state, 'a', { n, stake: 100, move: type === 'go' ? { type, level: 'hard' } : { type } }, chips);
    expect(move(0, 'cash')).toBeNull();
    expect(move(0, 'step')).toBeNull();
    const first = move(0, 'go')!;
    expect(first.payouts).toEqual({ a: -100 });
    state = first.state;
    // Weitergehen geht auch ohne Chips, der Einsatz ist schon bezahlt.
    const second = chicken.move(state, 'a', { n: 1, stake: 10, move: { type: 'step' } }, { ...chips, seats: table({ a: 0 }).seats })!;
    expect(second.payouts).toEqual({});
    state = second.state;
    expect(chicken.view(state, 'a').seats[0]!.worth).toBe(151);
    state = move(2, 'step')!.state;
    expect(state.seats[0]!.table).toMatchObject({ lane: 3, phase: 'hit' });
    expect(move(3, 'cash')).toBeNull();
  });

  it('zahlt auf der letzten Spur von selbst', () => {
    const ctx = table({ a: 100 }, () => 0);
    let state = chicken.start({}, ctx)!.state;
    let got: Record<string, number> | undefined;
    for (let n = 0; n < 8; n++) {
      const step = chicken.move(state, 'a', { n, stake: 10, move: n ? { type: 'step' } : { type: 'go', level: 'wild' } }, ctx)!;
      state = step.state;
      got = step.payouts;
    }
    expect(got).toEqual({ a: Math.floor(10 * roadFactor('wild', 8)) });
    expect(state.seats[0]!.table.phase).toBe('home');
  });
});

describe('Steinregen', () => {
  it('findet Gruppen nur waagrecht und senkrecht', () => {
    const grid = '0000123' + '1234012' + '2301234' + '1112345' + '1123450' + '3450123' + '5012345';
    expect(clusters(grid)).toEqual([[21, 28, 22, 29, 23]]);
    expect(clusters('S'.repeat(49))).toEqual([]);
  });

  it('lässt Steine in ihrer Spalte nachrutschen', () => {
    const grid = '1'.repeat(7) + '2'.repeat(7) + '3'.repeat(35);
    const next = tumble(grid, new Set([7, 14]), () => '5');
    expect([0, 7, 14, 21].map((i) => next.grid[i])).toEqual(['5', '5', '1', '3']);
    expect([0, 7, 14, 21, 1].map((i) => next.fell[i])).toEqual([2, 2, 2, 0, 0]);
  });

  it('rechnet jede Runde stimmig ab und hält die Quote', () => {
    const random = rng(5);
    let sum = 0;
    let free = 0;
    const rounds = 60_000;
    for (let i = 0; i < rounds; i++) {
      const round = slotRound(10, random);
      sum += round.total;
      if (round.spins.length > 1) free++;
      if (i > 3000) continue;
      const frames = slotFrames(round);
      expect(Number.isInteger(round.total)).toBe(true);
      expect(frames.at(-1)!.sum).toBe(round.total);
      expect(frames.at(-1)!.free).toBe(round.spins.length - 1);
      expect(frames[0]!.free).toBe(0);
      expect(round.total).toBeLessThanOrEqual(10 * SLOT_MAX);
      for (const steps of round.spins) expect(steps.at(-1)!.wins).toEqual([]);
    }
    expect(sum / rounds / 10).toBeGreaterThan(0.9);
    expect(sum / rounds / 10).toBeLessThan(1.02);
    expect(free / rounds).toBeGreaterThan(0.01);
  });

  it('zahlt erst nach der Anzeige und verrät anderen vorher nichts', () => {
    const ctx = table({ a: 100, b: 100 }, rng(3));
    const spun = gems.move(gems.start({}, ctx)!.state, 'a', { n: 0, stake: 50, move: 'spin' }, ctx)!;
    expect(spun.payouts).toEqual({ a: -50 });
    const seen = gems.view(spun.state, 'b');
    expect(seen.seats[0]).toEqual({ id: 'a', stake: 50, busy: true, worth: 0, paid: 0, count: 0 });
    expect(seen.mine!.round).toBeNull();
    expect(gems.move(spun.state, 'a', { n: 1, stake: 50, move: 'spin' }, ctx)).toBeNull();
    const { total } = spun.state.seats[0]!.table.round!;
    expect(gems.wake(spun.state, { ...ctx, now: gems.wakeAt(spun.state)! }).payouts ?? {}).toEqual(total ? { a: total } : {});
    const skipped = gems.move(spun.state, 'a', { n: 1, stake: 50, move: 'skip' }, ctx)!;
    expect(skipped.state.seats[0]).toMatchObject({ until: null, count: 1, paid: total });
    expect(gems.move(skipped.state, 'a', { n: 2, stake: 50, move: 'skip' }, ctx)).toBeNull();
  });
});
