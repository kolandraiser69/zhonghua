import { describe, expect, it } from 'vitest';
import { LIFE_HOUSES, LIFE_JOBS, LIFE_SPOTS, LIFE_STOPS, LOAN, STUDY_COST } from '../life.ts';
import { life, type LifeState } from './life.ts';
import type { Ctx } from './module.ts';
import { rng } from './testing.ts';

const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ctx = (who: string[] | number, seed = 1): Ctx => ({ now: 0, random: rng(seed), seats: (typeof who === 'number' ? ids.slice(0, who) : who).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const start = (n = 3, seed = 1) => life.start({}, ctx(n, seed))!.state;
const spotOf = (type: string, nth = 0) => LIFE_SPOTS.flatMap((s, i) => (s.type === type ? [i] : []))[nth]!;
/** Person a steht direkt vor diesem Feld und dreht eine 1. */
function step(type: string, change: Partial<LifeState['seats'][number]> = {}, rolls: number[] = [], nth = 0): LifeState {
  const s = start();
  const at = spotOf(type, nth);
  Object.assign(s, { turn: 0, phase: 'spin', ask: null });
  const from = LIFE_SPOTS.findIndex((x) => x.next.includes(at));
  Object.assign(s.seats[0]!, { at: from, way: Math.max(0, LIFE_SPOTS[from]!.next.indexOf(at)), ...change });
  let i = 0;
  const numbers = [0, ...rolls];
  return life.move(s, 'a', { type: 'spin' }, { ...ctx(3), random: (max) => (numbers[i++] ?? 0) % max })!.state;
}
/** Irgendein erlaubter Zug. */
function auto(s: LifeState, n: number, seed: number): LifeState {
  const r = rng(seed);
  const id = s.seats[s.turn]!.id;
  const move = s.phase === 'spin' ? { type: 'spin' as const }
    : s.ask === 'way' ? { type: 'way' as const, way: r(2) }
      : s.ask === 'wedding' ? { type: 'wed' as const, yes: r(2) === 1 }
        : s.ask === 'duel' ? { type: 'duel' as const, id: s.seats.find((x) => x.id !== id)!.id }
          : { type: 'pick' as const, n: s.ask === 'risk' ? 0 : (s.offers[r(s.offers.length)] ?? null) };
  const next = life.move(s, id, move, ctx(n, seed + 7));
  if (!next) throw new Error(JSON.stringify([s.ask, move, s.offers]));
  return next.state;
}

describe('Lebenslauf', () => {
  it('hat einen Weg ohne Sackgasse, beide Gabelarme gleich lang', () => {
    for (const s of LIFE_SPOTS) expect(s.next.length > 0 || s.type === 'end').toBe(true);
    const far = (at: number): Set<number> => (LIFE_SPOTS[at]!.next.length ? new Set(LIFE_SPOTS[at]!.next.flatMap((n) => [...far(n)].map((x) => x + 1))) : new Set([0]));
    expect(far(0).size).toBe(1);
    expect(new Set(LIFE_SPOTS.map((s) => `${s.x}:${s.y}`)).size).toBe(LIFE_SPOTS.length);
  });

  it('läuft für jede Gruppengröße bis zum Ruhestand', () => {
    for (let n = 2; n <= 6; n++) {
      let s = start(n, n);
      for (let i = 0; s.phase !== 'done'; i++) s = auto(s, n, i + n * 1000);
      const v = life.view(s, 'a');
      expect(v.result).toBe('finished');
      expect(new Set(v.seats.map((x) => x.retired)).size).toBe(n);
      const best = Math.max(...v.seats.map((x) => x.final!.total));
      expect(v.winners).toEqual(v.seats.filter((x) => x.final!.total === best).map((x) => x.id));
      const again = life.move(s, 'b', { type: 'next' }, ctx(n))!.state;
      expect(again).toMatchObject({ round: 2, phase: 'choose', ask: 'way' });
    }
    for (const n of [1, 7]) expect(life.start({}, ctx(n))).toBeNull();
  });

  it('lässt zu Beginn zwischen Lehre und Studium wählen', () => {
    const s = start();
    const id = s.seats[s.turn]!.id;
    expect(life.move(s, id, { type: 'spin' }, ctx(3))).toBeNull();
    const study = life.move(s, id, { type: 'way', way: 1 }, ctx(3))!.state;
    const seat = study.seats[s.turn]!;
    expect(seat.degree).toBe(true);
    expect(seat.cash - seat.loans * LOAN).toBe(100 - STUDY_COST);
    expect(life.move(s, 'x', { type: 'way', way: 0 }, ctx(3))).toBeNull();
  });

  it('hält an Haltefeldern an und bietet nur passende, freie Berufe', () => {
    const s = step('job', {}, [], 0);
    expect(s).toMatchObject({ ask: 'job', turn: 0 });
    expect(s.offers).toHaveLength(2);
    for (const n of s.offers) expect('degree' in LIFE_JOBS[n]!).toBe(false);
    const picked = life.move(s, 'a', { type: 'pick', n: s.offers[0]! }, ctx(3))!.state;
    expect(picked).toMatchObject({ turn: 0, phase: 'spin' });
    expect(life.move(s, 'a', { type: 'pick', n: null }, ctx(3))).toBeNull();
    const far = { ...start(), turn: 0, phase: 'spin' as const, ask: null };
    far.seats[0]!.way = 0;
    const ten = life.move(far, 'a', { type: 'spin' }, { ...ctx(3), random: (max) => max - 1 })!.state;
    expect(LIFE_STOPS).toContain(LIFE_SPOTS[ten.seats[0]!.at]!.type);
  });

  it('zahlt Lohn beim Vorbeigehen und mehr beim Landen, nimmt Steuern', () => {
    expect(step('pay', { job: 0, raises: 1 }).seats[0]!.cash).toBe(100 + 30 + 10 + 20);
    expect(step('tax', { job: 6 }).seats[0]!.cash).toBe(75);
  });

  it('leiht von selbst, wenn das Geld nicht reicht', () => {
    const s = step('house', { cash: 0 });
    const n = s.offers[0]!;
    const seat = life.move(s, 'a', { type: 'pick', n }, ctx(3))!.state.seats[0]!;
    expect(seat.cash).toBeGreaterThanOrEqual(0);
    expect(seat.cash).toBe(seat.loans * LOAN - LIFE_HOUSES[n]!.price);
    expect(life.move(s, 'a', { type: 'pick', n: 99 }, ctx(3))).toBeNull();
  });

  it('wagt nur, was da ist, und lässt Glückszahlen für alle Drehungen zahlen', () => {
    const risk = step('risk', { cash: 30 });
    expect(risk.ask).toBe('risk');
    expect(life.move(risk, 'a', { type: 'pick', n: 50 }, ctx(3))).toBeNull();
    expect(life.move(risk, 'a', { type: 'pick', n: 7 }, ctx(3))).toBeNull();
    expect(life.move(risk, 'a', { type: 'pick', n: 20 }, { ...ctx(3), random: () => 4 })!.state.seats[0]!.cash).toBe(50);
    expect(life.move(risk, 'a', { type: 'pick', n: 20 }, { ...ctx(3), random: () => 3 })!.state.seats[0]!.cash).toBe(10);
    const s = start();
    Object.assign(s, { turn: 0, phase: 'spin', ask: null });
    Object.assign(s.seats[0]!, { at: spotOf('family') - 1 });
    s.seats[1]!.lucky = 1;
    expect(life.move(s, 'a', { type: 'spin' }, { ...ctx(3), random: () => 0 })!.state.seats[1]!.cash).toBe(110);
  });

  it('zeigt Erinnerungen bis zum Ende nur als Zahl, auch der eigenen Person', () => {
    const s = step('memory');
    for (const who of ['a', 'b', 'x']) expect(life.view(s, who).seats[0]).toMatchObject({ memories: 1, final: null });
    expect(JSON.stringify(life.view(s, 'a'))).not.toContain('"memories":[');
  });

  it('macht weiter, wenn jemand geht, und endet ohne Wertung, wenn nur eine Person bleibt', () => {
    const s = { ...start(3), turn: 2 };
    const two = life.sync(s, ctx(['a', 'b'])).state;
    expect(two.seats.map((p) => p.id)).toEqual(['a', 'b']);
    expect(two.turn).toBe(0);
    const other = life.sync(s, ctx(['b', 'c'])).state;
    expect(other.seats[other.turn]!.id).toBe('c');
    expect(life.view(life.sync(s, ctx(['a'])).state, 'a')).toMatchObject({ phase: 'done', result: 'left', winners: [] });
  });

  it('weist Unsinn ab', () => {
    for (const bad of [null, {}, { type: 'way', way: 2 }, { type: 'pick' }, { type: 'pick', n: -1 }, { type: 'wed' }, { type: 'duel', id: 3 }, { type: 'x' }]) expect(life.parseMove(bad)).toBeNull();
  });
});
