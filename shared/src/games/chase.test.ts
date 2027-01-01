import { describe, expect, it } from 'vitest';
import { chasePieces } from '../chase.ts';
import { CITY_LINES, CITY_STOPS, cityNext, RIDES } from '../city.ts';
import { chase, type ChaseState } from './chase.ts';
import { copy, type Ctx } from './module.ts';
import { rng } from './testing.ts';

const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ctx = (who: string[] | number, seed = 1): Ctx => ({ now: 0, random: rng(seed), seats: (typeof who === 'number' ? ids.slice(0, who) : who).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const start = (n = 4, seed = 1) => chase.start({ phantom: 'a' }, ctx(n, seed))!.state;
const go = (s: ChaseState, id: string, to: number, by: 'taxi' | 'tram' | 'metro' | 'hidden', twice = false) => chase.move(s, id, { type: 'go', to, by, twice }, ctx(s.ids.length))?.state ?? null;
/** Phantom auf `at`, Figuren auf den genannten Plätzen. */
const put = (at: number, ...spots: number[]): ChaseState => {
  const s = start(spots.length + 1);
  s.pieces.forEach((p, i) => (p.at = spots[i]!));
  return Object.assign(s, { at, path: [at] });
};

describe('Phantomjagd', () => {
  it('hat eine Stadt ohne abgeschnittene Haltestellen, Linien nur zwischen gültigen Plätzen', () => {
    for (const ride of RIDES) for (const [a, b] of CITY_LINES[ride]) expect(CITY_STOPS[a] && CITY_STOPS[b] && a !== b).toBe(true);
    const seen = new Set([0]);
    for (const at of seen) for (const n of cityNext(at)) if (n.by === 'taxi') seen.add(n.to);
    expect(seen.size).toBe(CITY_STOPS.length);
  });

  it('beginnt fair und verrät den Ort nicht', () => {
    for (let n = 2; n <= 6; n++) for (let seed = 1; seed < 40; seed++) {
      const s = start(n, seed);
      expect(s.pieces.length).toBe(chasePieces(n));
      expect(cityNext(s.at).some(({ to }) => s.pieces.some((p) => p.at === to))).toBe(false);
      const v = chase.view(s, 'b');
      expect(v).toMatchObject({ turn: 'a', piece: null, at: null, legal: [], path: [] });
      expect(chase.view(s, 'a').legal.length).toBeGreaterThan(0);
    }
    for (const n of [1, 7]) expect(chase.start({ phantom: null }, ctx(n))).toBeNull();
    expect(chase.start({ phantom: 'x' }, ctx(3))).toBeNull();
  });

  it('bewegt reihum, zieht Fahrscheine ab und zeigt das Phantom nur zu festen Zeiten', () => {
    let s = put(0, 60, 59, 58);
    expect(go(s, 'b', 53, 'taxi')).toBeNull();
    expect(go(s, 'a', 5, 'taxi')).toBeNull();
    expect(go(s, 'a', 1, 'tram')).toBeNull();
    for (const [n, to] of [1, 2, 3].entries()) {
      s = go(s, 'a', to, 'taxi')!;
      expect(chase.view(s, 'b').log.at(-1)).toEqual({ ride: 'taxi', at: n === 2 ? 3 : null });
      for (const id of ['b', 'c', 'd']) {
        const { legal, piece } = chase.view(s, id);
        const o = legal.find((x) => x.by.includes('taxi'))!;
        s = go(s, id, o.to, 'taxi')!;
        expect(s.pieces[piece!]!.tickets.taxi).toBe(9 - n);
      }
    }
  });

  it('endet mit dem Fang, und wer eingekreist ist, verliert', () => {
    const s = put(0, 9, 30, 31);
    const moved = go(s, 'a', 1, 'taxi')!;
    expect(chase.view(go(moved, 'b', 1, 'taxi')!, 'x')).toMatchObject({ phase: 'done', result: 'caught', winners: ['b', 'c', 'd'], path: [0, 1] });
    const ring = put(1, 9, 30, 2);
    // Nach der Flucht in die Ecke schließt die letzte Figur den Kreis.
    const corner = go(ring, 'a', 0, 'taxi')!;
    const shut = go(go(go(corner, 'b', 8, 'taxi')!, 'c', 31, 'taxi')!, 'd', 1, 'taxi');
    expect(shut).toMatchObject({ phase: 'done', result: 'stuck' });
  });

  it('kennt verdeckte Fahrten, Fähre und Doppelzug', () => {
    const s = put(32, 60, 59, 7);
    expect(chase.view(s, 'a').legal.find((o) => o.to === 35)!.by).toEqual(['hidden']);
    const first = go(s, 'a', 35, 'hidden', true)!;
    expect(first).toMatchObject({ turn: -1, again: true, twice: 1, hidden: 2, log: ['hidden'] });
    expect(go(first, 'a', 34, 'taxi', true)).toBeNull();
    expect(go(first, 'a', 34, 'taxi')).toMatchObject({ turn: 0, again: false, log: ['hidden', 'taxi'] });
    expect(go({ ...copy(s), twice: 0 }, 'a', 33, 'taxi', true)).toBeNull();
    expect(go({ ...copy(s), hidden: 0 }, 'a', 35, 'hidden')).toBeNull();
    expect(go({ ...copy(s), turn: 0 }, 'b', 53, 'hidden')).toBeNull();
  });

  it('überspringt Figuren ohne Fahrschein und lässt das Phantom nach der letzten Fahrt entkommen', () => {
    const s = put(0, 60, 59, 58);
    for (const p of s.pieces) p.tickets = { taxi: 0, tram: 0, metro: 0 };
    expect(go(s, 'a', 1, 'taxi')).toMatchObject({ turn: -1, phase: 'play' });
    s.log = Array.from({ length: s.nights - 1 }, () => 'taxi' as const);
    expect(go(s, 'a', 1, 'taxi', true)).toBeNull();
    expect(chase.view(go(s, 'a', 1, 'taxi')!, 'b')).toMatchObject({ result: 'escaped', winners: ['a'] });
  });

  it('gibt Figuren weiter, wenn jemand geht, und wechselt das Phantom', () => {
    const s = start(4);
    const less = chase.sync(s, ctx(['a', 'b', 'd'])).state;
    expect(less.phase).toBe('play');
    expect(less.pieces.every((p) => ['b', 'd'].includes(p.owner))).toBe(true);
    for (const rest of [['b', 'c', 'd'], ['a']]) expect(chase.sync(s, ctx(rest)).state).toMatchObject({ phase: 'done', result: 'left' });
    const done = { ...copy(s), phase: 'done' as const, result: 'caught' as const };
    expect(chase.move(done, 'c', { type: 'next' }, ctx(4))!.state).toMatchObject({ round: 2, ids: ['b', 'c', 'd', 'a'] });
  });

  it('kommt immer zu einem Ende', () => {
    for (let n = 2; n <= 6; n++) {
      const c = ctx(n, n);
      let s = start(n, n);
      for (let i = 0; s.phase === 'play'; i++) {
        expect(i).toBeLessThan(200);
        const who = chase.view(s, '').turn!;
        const v = chase.view(s, who);
        const o = v.legal[c.random(v.legal.length)]!;
        s = go(s, who, o.to, o.by[c.random(o.by.length)]! )!;
      }
    }
  });
});
