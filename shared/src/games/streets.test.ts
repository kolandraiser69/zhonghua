import { describe, expect, it } from 'vitest';
import { cityRent, EVENTS, groupOf, JAIL, LOTS, priceOf } from '../streets.ts';
import type { StreetsMove } from '../views.ts';
import type { Ctx } from './module.ts';
import { happen, rentAt, streets, type StreetsState } from './streets.ts';
import { rng, table } from './testing.ts';

const people = (ids = 'abc', rolls: number[] = []): Ctx => {
  const base = table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(5), 0);
  return { ...base, random: (n) => rolls.shift() ?? base.random(n) };
};
const start = (more: Partial<StreetsState> = {}): StreetsState => ({ ...streets.start({ rounds: 0 }, people())!.state, turn: 0, ...more });
const go = (s: StreetsState, id: string, move: StreetsMove, ...rolls: number[]) => streets.move(s, id, move, people('abc', rolls))?.state ?? null;
const deed = (owner: string, houses = 0, pledged = false) => ({ owner, houses, pledged });

describe('Mietshaie', () => {
  it('hat 32 Felder, sechs volle Länder und steigende Mieten', () => {
    expect(LOTS).toHaveLength(32);
    expect(LOTS[JAIL]!.type).toBe('jail');
    LOTS.forEach((lot, i) => {
      if (lot.type === 'city') {
        expect(groupOf(i)).toHaveLength(3);
        for (let h = 1; h <= 5; h++) expect(cityRent(i, h)).toBeGreaterThan(cityRent(i, h - 1, true));
      }
    });
    expect(new Set(LOTS.flatMap((l) => (l.type === 'city' ? [l.code] : []))).size).toBe(18);
  });
  it('kauft, kassiert Miete und lässt beim Pasch noch einmal würfeln', () => {
    let s = go(start(), 'a', { type: 'roll' }, 0, 1)!;
    expect(s).toMatchObject({ phase: 'buy', dice: [1, 2] });
    s = go(s, 'a', { type: 'buy' })!;
    expect(s).toMatchObject({ phase: 'end', deeds: { 3: deed('a') } });
    s = go(s, 'a', { type: 'finish' })!;
    s = go(s, 'b', { type: 'roll' }, 0, 1)!;
    expect(s.seats.map((x) => x.cash)).toEqual([1500 - 60 + 5, 1495, 1500]);
    s = go(go(s, 'b', { type: 'finish' })!, 'c', { type: 'roll' }, 1, 1)!;
    expect(s).toMatchObject({ phase: 'buy', again: true });
    expect(go(go(s, 'c', { type: 'buy' })!, 'c', { type: 'roll' }, 0, 1)!.seats[2]!.at).toBe(7);
  });
  it('schickt nach drei Paschs ins Gefängnis, heraus kommt man mit Pasch oder Geld', () => {
    let s = go(start({ doubles: 2 }), 'a', { type: 'roll' }, 0, 0)!;
    expect(s).toMatchObject({ phase: 'end', again: false });
    expect(s.seats[0]).toMatchObject({ at: JAIL, jail: 1 });
    s = { ...s, phase: 'roll' };
    expect(go(s, 'a', { type: 'roll' }, 0, 1)!.seats[0]).toMatchObject({ at: JAIL, jail: 2 });
    expect(go(s, 'a', { type: 'roll' }, 0, 0)!).toMatchObject({ again: false, phase: 'buy' });
    expect(go(s, 'a', { type: 'bail' })!.seats[0]).toMatchObject({ jail: 0, cash: 1450 });
    s.seats[0]!.jail = 3;
    expect(go(s, 'a', { type: 'roll' }, 0, 1)!.seats[0]).toMatchObject({ at: 11, jail: 0, cash: 1450 });
  });
  it('versteigert geheim, das höchste Gebot zahlt', () => {
    let s = go(go(start(), 'a', { type: 'roll' }, 0, 1)!, 'a', { type: 'pass' })!;
    s = go(s, 'a', { type: 'bid', amount: 10 })!;
    expect(go(s, 'a', { type: 'bid', amount: 20 })).toBeNull();
    expect(go(s, 'b', { type: 'bid', amount: 1501 })).toBeNull();
    expect(JSON.stringify(streets.view(s, 'b'))).not.toContain('"amount":10');
    expect(streets.view(s, 'b').yourBid).toBeNull();
    s = go(go(s, 'b', { type: 'bid', amount: 45 })!, 'c', { type: 'bid', amount: 0 })!;
    expect(s).toMatchObject({ phase: 'end', deeds: { 3: deed('b') } });
    expect(s.seats[1]!.cash).toBe(1455);
  });
  it('baut nur ganze Länder und gleichmäßig', () => {
    const s = start({ deeds: { 1: deed('a'), 3: deed('a') } });
    expect(go(s, 'a', { type: 'build', at: 1 })).toBeNull();
    s.deeds[5] = deed('a');
    expect(rentAt(s, 1, 7)).toBe(10);
    const one = go(s, 'a', { type: 'build', at: 1 })!;
    expect(go(one, 'a', { type: 'build', at: 1 })).toBeNull();
    expect(go(one, 'a', { type: 'pledge', at: 3 })).toBeNull();
    expect(go(one, 'a', { type: 'sell', at: 1 })!.seats[0]!.cash).toBe(1475);
    const pledged = go(s, 'a', { type: 'pledge', at: 1 })!;
    expect(rentAt(pledged, 1, 7)).toBe(0);
    expect(go(pledged, 'a', { type: 'build', at: 3 })).toBeNull();
    expect(go(pledged, 'a', { type: 'redeem', at: 1 })!.seats[0]!.cash).toBe(1497);
  });
  it('lässt Schulden abtragen oder pleitegehen', () => {
    const s = start({ deeds: { 3: deed('b', 5), 1: deed('b', 5), 5: deed('b', 5), 31: deed('a') } });
    s.seats[0]!.cash = 100;
    const owes = go(s, 'a', { type: 'roll' }, 0, 1)!;
    expect(owes).toMatchObject({ phase: 'debt', debt: { to: 'b', amount: cityRent(3, 5) } });
    expect(go(owes, 'a', { type: 'finish' })).toBeNull();
    const paid = go(owes, 'a', { type: 'pledge', at: 31 })!;
    expect(paid).toMatchObject({ phase: 'end', debt: null });
    expect(paid.seats[0]!.cash).toBe(100 + 190 - cityRent(3, 5));
    const broke = go(owes, 'a', { type: 'bankrupt' })!;
    expect(broke).toMatchObject({ turn: 1, phase: 'roll' });
    expect(broke.deeds[31]!.owner).toBe('b');
    expect(broke.seats[0]).toMatchObject({ out: true, cash: 0 });
    expect(broke.seats[1]!.cash).toBe(1600);
  });
  it('handelt nur mit der Person am Zug und prüft beide Seiten', () => {
    const s = start({ deeds: { 1: deed('a'), 9: deed('b') } });
    const none = { cash: 0, lots: [] };
    expect(go(s, 'b', { type: 'offer', to: 'c', give: { cash: 5, lots: [] }, want: none })).toBeNull();
    expect(go(s, 'a', { type: 'offer', to: 'b', give: { cash: 0, lots: [9] }, want: none })).toBeNull();
    const offer = go(s, 'a', { type: 'offer', to: 'b', give: { cash: 40, lots: [1] }, want: { cash: 0, lots: [9] } })!;
    expect(go(offer, 'c', { type: 'accept', offer: 1 })).toBeNull();
    const done = go(offer, 'b', { type: 'accept', offer: 1 })!;
    expect([done.deeds[1]!.owner, done.deeds[9]!.owner]).toEqual(['b', 'a']);
    expect(done.seats.map((x) => x.cash)).toEqual([1460, 1540, 1500]);
  });
  it('erledigt jedes Ereignis', () => {
    EVENTS.forEach((_, i) => {
      const s = start({ deeds: { 1: deed('a', 1), 3: deed('a', 5), 5: deed('a', 4) }, dice: [1, 1] });
      s.seats[0]!.at = 18;
      happen(s, s.seats[0]!, i, people());
      expect(s.phase, String(i)).toMatch(/^(end|buy)$/);
      expect(s.seats.every((x) => x.cash >= 0)).toBe(true);
    });
  });
  it.each([2, 4, 6])('läuft mit %i Personen zufällig bis zum Ende', (count) => {
    const ids = 'abcdef'.slice(0, count);
    const random = rng(count + 40);
    const ctx = { ...people(ids), random };
    let s = streets.start({ rounds: 25 }, ctx)!.state;
    let steps = 0;
    while (s.phase !== 'done' && steps++ < 20_000) {
      const turn = s.seats[s.turn]!;
      const id = s.phase === 'auction' ? s.seats.find((x) => !x.out && !(x.id in s.bids))!.id : turn.id;
      const own = Object.keys(s.deeds).map(Number).filter((at) => s.deeds[at]!.owner === id);
      const tries: StreetsMove[] =
        s.phase === 'roll' ? [...own.map((at) => ({ type: 'build', at }) as const), { type: 'roll' }]
        : s.phase === 'buy' ? [...(random(4) ? [{ type: 'buy' } as const] : []), { type: 'pass' }]
        : s.phase === 'auction' ? [{ type: 'bid', amount: Math.min(s.seats.find((x) => x.id === id)!.cash, random(priceOf(turn.at))) }]
        : s.phase === 'debt' ? [...own.flatMap((at) => [{ type: 'sell', at } as const, { type: 'pledge', at } as const]), { type: 'bankrupt' }]
        : [{ type: 'finish' }];
      const step = tries.map((m) => streets.move(s, id, m, ctx)).find(Boolean);
      expect(step, s.phase).toBeTruthy();
      s = step!.state;
      expect(s.seats.every((x) => x.cash >= 0 && Number.isInteger(x.cash))).toBe(true);
    }
    expect(s.phase).toBe('done');
    expect(streets.view(s, 'a').winners.length).toBeGreaterThan(0);
  });
  it('macht Felder frei, wenn jemand geht', () => {
    const s = start({ deeds: { 1: deed('a'), 9: deed('b') } });
    const next = streets.sync(s, people('bc')).state;
    expect(next).toMatchObject({ turn: 1, deeds: { 9: deed('b') } });
    expect(next.deeds[1]).toBeUndefined();
    expect(streets.sync(s, people('c')).state.phase).toBe('done');
  });
});
