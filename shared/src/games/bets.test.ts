import { describe, expect, it } from 'vitest';
import { raceProgress } from '../progress.ts';
import { baccarat, baccaratChange, bankDraws, outcomeOf, points } from './baccarat.ts';
import { HORSES, oddsFor, race, raceChange } from './race.ts';
import { rng, table } from './testing.ts';

const cards = (text: string) => text.split(' ');
const TWO = { a: 1000, b: 1000 };

describe('Setzrunde', () => {
  it('wartet auf alle, hält Einsätze geheim und lässt gleichzeitig setzen', () => {
    const ctx = table(TWO);
    const { state } = baccarat.start({}, ctx)!;
    const one = baccarat.move(state, 'a', { type: 'bet', bets: [50, 0, 10] }, ctx)!.state;
    expect(one.phase).toBe('bet');
    expect(baccarat.key(one)).toBe(baccarat.key(state));
    expect(baccarat.view(one, 'b').seats[0]).toMatchObject({ total: 60, bets: null });
    expect(baccarat.view(one, 'a').seats[0]).toMatchObject({ bets: [50, 0, 10] });
    expect(baccarat.move(one, 'a', { type: 'bet', bets: [0, 0, 0] }, ctx)).toBeNull();
    const two = baccarat.move(one, 'b', { type: 'bet', bets: [0, 0, 0] }, ctx)!.state;
    expect(two.phase).toBe('run');
    expect(baccarat.view(two, 'b').seats[0]!.bets).toEqual([50, 0, 10]);
  });

  it('prüft Einsätze', () => {
    const ctx = table({ a: 100 });
    const { state } = baccarat.start({}, ctx)!;
    expect(baccarat.move(state, 'a', { type: 'bet', bets: [60, 50, 0] }, ctx)).toBeNull();
    for (const bets of [[5, 0, 0], [-10, 0, 0], [10, 0], ['10', 0, 0], [1e20, 0, 0]]) {
      expect(baccarat.parseMove({ type: 'bet', bets })).toBeNull();
    }
  });

  it('öffnet die Einsätze wieder, wenn alle aussetzen', () => {
    const ctx = table({ a: 100 });
    const { state } = race.start({}, ctx)!;
    const again = race.move(state, 'a', { type: 'bet', bets: Array(HORSES).fill(0) }, ctx)!.state;
    expect(race.view(again, 'a')).toMatchObject({ phase: 'bet', mayBet: true });
  });

  it('zahlt erst am Ende und nur einmal', () => {
    const ctx = table({ a: 1000 });
    const { state } = baccarat.start({}, ctx)!;
    const run = baccarat.move(state, 'a', { type: 'bet', bets: [100, 0, 0] }, ctx)!;
    expect(run.payouts).toBeUndefined();
    expect(baccarat.view(run.state, 'a').outcome).toBeNull();
    const until = baccarat.wakeAt(run.state)!;
    expect(baccarat.wake(run.state, { ...ctx, now: until - 1 }).payouts).toBeUndefined();
    const end = baccarat.wake(run.state, { ...ctx, now: until });
    expect(end.payouts).toEqual({ a: baccaratChange(end.state.table, [100, 0, 0]) });
    expect(baccarat.wake(end.state, { ...ctx, now: until + 9 }).payouts).toBeUndefined();
    expect(baccarat.wakeAt(end.state)).toBeNull();
    expect(baccarat.view(baccarat.move(end.state, 'a', { type: 'next' }, ctx)!.state, 'a').lastBets).toEqual([100, 0, 0]);
  });
});

describe('Baccarat', () => {
  it('zählt nur die Einerstelle', () => {
    expect(points(cards('Kd 9s'))).toBe(9);
    expect(points(cards('7d 8s'))).toBe(5);
    expect(points(cards('As Tc 9h'))).toBe(0);
  });

  it('zieht die dritte Karte der Bank nach Tabelle', () => {
    const drawsOn = (bank: number) =>
      [...'A23456789T'].filter((r) => bankDraws(bank, `${r}s`)).join('');
    expect([0, 1, 2].map(drawsOn)).toEqual(Array(3).fill('A23456789T'));
    expect(drawsOn(3)).toBe('A2345679T');
    expect(drawsOn(4)).toBe('234567');
    expect(drawsOn(5)).toBe('4567');
    expect(drawsOn(6)).toBe('67');
    expect(drawsOn(7)).toBe('');
    expect([5, 6].map((b) => bankDraws(b, undefined))).toEqual([true, false]);
  });

  it('zahlt Spieler, Bank, Bank mit 6 und Unentschieden', () => {
    const t = (player: string, bank: string) => ({ player: cards(player), bank: cards(bank) });
    expect(baccaratChange(t('9s Kd', '7s Kd'), [100, 50, 10])).toBe(40);
    expect(baccaratChange(t('2s Kd', '7s Kd'), [100, 50, 10])).toBe(-60);
    expect(baccaratChange(t('2s Kd', '6s Kd'), [0, 50, 0])).toBe(25);
    expect(baccaratChange(t('7s Kd', '7d Kd'), [100, 50, 10])).toBe(80);
  });

  it('gewinnt so oft, wie es die Theorie sagt', () => {
    const ctx = table({ a: 1e9 }, rng(7));
    const count = { player: 0, bank: 0, tie: 0 };
    let state = baccarat.start({}, ctx)!.state;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      state = baccarat.move(state, 'a', { type: 'bet', bets: [10, 0, 0] }, ctx)!.state;
      state = baccarat.wake(state, { ...ctx, now: 1e9 }).state;
      count[outcomeOf(state.table)]++;
      state = baccarat.move(state, 'a', { type: 'next' }, ctx)!.state;
    }
    expect(count.bank / n).toBeCloseTo(0.4586, 1);
    expect(Math.abs(count.bank / n - 0.4586)).toBeLessThan(0.015);
    expect(Math.abs(count.tie / n - 0.0952)).toBeLessThan(0.01);
  });
});

describe('Pferderennen', () => {
  it('rechnet Quoten und Gewinne', () => {
    expect(oddsFor(10, 40)).toBe(3.8);
    expect(oddsFor(12, 13)).toBe(1.1);
    const horses = Array.from({ length: 6 }, () => ({ name: 'x', weight: 1, odds: 3.8 }));
    expect(raceChange({ horses, winner: 2 }, [10, 0, 50, 0, 0, 0])).toBe(130);
    expect(raceChange({ horses, winner: 1 }, [10, 0, 50, 0, 0, 0])).toBe(-60);
  });

  it('entscheidet erst nach den Einsätzen und zeigt den Sieger wirklich als Ersten', () => {
    const ctx = table({ a: 1e6 }, rng(3));
    const wins = { favourite: 0, outsider: 0 };
    let state = race.start({}, ctx)!.state;
    for (let i = 0; i < 2000; i++) {
      expect(state.table).toMatchObject({ runs: null, winner: null });
      expect(new Set(state.table.horses.map((h) => h.name)).size).toBe(HORSES);
      state = race.move(state, 'a', { type: 'bet', bets: [10, 0, 0, 0, 0, 0] }, ctx)!.state;
      const { runs, winner, horses } = state.table;
      const first = Math.min(...runs!.map((r) => r.finish));
      expect(runs![winner!]!.finish).toBe(first);
      expect(runs!.filter((r) => raceProgress(r, first) >= 1)).toHaveLength(1);
      const byWeight = horses.map((h, k) => ({ w: h.weight, k })).sort((x, y) => y.w - x.w);
      if (byWeight[0]!.k === winner) wins.favourite++;
      if (byWeight[5]!.k === winner) wins.outsider++;
      state = race.wake(state, { ...ctx, now: 1e9 }).state;
      state = race.move(state, 'a', { type: 'next' }, ctx)!.state;
    }
    expect(wins.favourite).toBeGreaterThan(wins.outsider * 2);
  });

  it('läuft immer vorwärts', () => {
    for (let phase = 0; phase < 6.28; phase += 0.3) {
      let before = 0;
      for (let t = 0; t <= 12_000; t += 50) {
        const now = raceProgress({ finish: 12_000, sway: 0.05, phase }, t);
        expect(now).toBeGreaterThanOrEqual(before);
        before = now;
      }
      expect(before).toBe(1);
    }
  });
});
