import { describe, expect, it } from 'vitest';
import type { MahjongMove, MahjongView, Tile } from '../views.ts';
import { mahjong, type MahjongState } from './mahjong.ts';
import type { Ctx } from './module.ts';

const IDS = ['a', 'b', 'c', 'd'];
function rng(seed: number) {
  let s = seed;
  return (max: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * max);
  };
}
const ctx = (random = rng(1), chips: Record<string, number> = {}, ids = IDS): Ctx => ({
  now: 0,
  random,
  seats: ids.map((id) => ({ id, role: 'player', connected: true, chips: chips[id] ?? 1000 })),
});
const tiles = (text: string): Tile[] =>
  text.split(' ').flatMap((part) => ('mps'.includes(part[0]!) ? [...part.slice(1)].map((n) => part[0]! + n) : [part]));

/** Stellung mit festen Händen. `a` ist Dealer und am Zug, gezogen wird vom Ende der Mauer. */
function table(hands: string[], wall = 'm1 m1 m1 m1', more: Partial<MahjongState> = {}): MahjongState {
  const { state } = mahjong.start({ players: IDS }, ctx())!;
  state.seats = IDS.map((id, i) => ({ id, hand: tiles(hands[i]!), melds: [], bonus: ['f4', 'g4'] }));
  state.wall = tiles(wall);
  state.drawn = state.seats[0]!.hand.at(-1)!;
  state.discards = 8;
  return { ...state, ...more };
}
const go = (state: MahjongState, id: string, move: MahjongMove, c = ctx()) => mahjong.move(state, id, move, c);
const viewOf = (state: MahjongState, id: string): MahjongView => mahjong.view(state, id);
const JUNK = 'm1 m4 m7 p1 p4 p7 s1 s4 s7 we ws ww wn';

describe('Mahjong', () => {
  it('teilt 144 Ziegel aus und ersetzt Blumen', () => {
    const { state } = mahjong.start({ players: IDS }, ctx(rng(5)))!;
    expect(state.seats.map((s) => s.hand.length)).toEqual([14, 13, 13, 13]);
    const bonus = state.seats.flatMap((s) => s.bonus).length;
    expect(state.wall.length).toBe(144 - 53 - bonus);
    expect(state.seats.every((s) => s.hand.every((t) => !'fg'.includes(t[0]!)))).toBe(true);
  });

  it('braucht genau vier verschiedene Personen', () => {
    expect(mahjong.parseOptions({ players: ['a', 'b', 'c'] })).toBeNull();
    expect(mahjong.parseOptions({ players: ['a', 'b', 'c', 'c'] })).toBeNull();
    expect(mahjong.start({ players: ['a', 'b', 'c', 'x'] }, ctx())).toBeNull();
  });

  it('erlaubt Chow nur der nächsten Person', () => {
    const s = table([`${JUNK} p5`, 'p3 p4 p6 p7 m1 m4 m7 s1 s4 s7 we ws ww', 'p4 p6 m1 m4 m7 s1 s4 s7 we ws ww wn dr', JUNK]);
    const after = go(s, 'a', { type: 'discard', tile: 'p5' })!.state;
    expect(viewOf(after, 'b').chows).toEqual([['p3', 'p4'], ['p4', 'p6'], ['p6', 'p7']]);
    expect(viewOf(after, 'c').mayPass).toBe(false);
    expect(go(after, 'c', { type: 'chow', tiles: ['p4', 'p6'] })).toBeNull();
    const taken = go(after, 'b', { type: 'chow', tiles: ['p4', 'p6'] })!.state;
    expect(taken.seats[1]!.melds).toEqual([{ type: 'chow', tiles: ['p4', 'p5', 'p6'] }]);
    expect(viewOf(taken, 'b')).toMatchObject({ turn: 'b', mayDiscard: true, kongs: [], mayWin: false });
    expect(taken.pool).toEqual([]);
  });

  it('gibt Pong Vorrang vor Chow und wartet darauf', () => {
    const s = table([`${JUNK} p5`, 'p4 p6 m1 m4 m7 s1 s4 s7 we ws ww wn dr', JUNK, 'p5 p5 m1 m4 m7 s1 s4 s7 we ws ww wn dr']);
    const offered = go(s, 'a', { type: 'discard', tile: 'p5' })!.state;
    const key = mahjong.key(offered);
    const chow = go(offered, 'b', { type: 'chow', tiles: ['p4', 'p6'] })!.state;
    expect(chow.phase).toBe('claim');
    // Die andere Antwort darf dadurch nicht veralten, und niemand sieht sie.
    expect(mahjong.key(chow)).toBe(key);
    expect(viewOf(chow, 'd')).toEqual(viewOf(offered, 'd'));
    expect(go(chow, 'b', { type: 'pass' })).toBeNull();
    expect(go(chow, 'd', { type: 'pong' })!.state.turn).toBe(3);
    expect(go(chow, 'd', { type: 'pass' })!.state).toMatchObject({ turn: 1, phase: 'turn' });
  });

  it('legt unbeachtete Abwürfe in die Mitte und gibt weiter', () => {
    const s = table([`${JUNK} dr`, JUNK, JUNK, JUNK]);
    const after = go(s, 'a', { type: 'discard', tile: 'dr' })!.state;
    expect(after).toMatchObject({ phase: 'turn', turn: 1, pool: ['dr'], drawn: 'm1' });
    expect(after.seats[1]!.hand).toHaveLength(14);
  });

  const READY = 'm123 m456 m789 m5 we we we';
  it('zahlt beim Abwurf doppelt vom Abwerfer', () => {
    const s = table([`${JUNK} m5`, JUNK, READY, JUNK]);
    const offered = go(s, 'a', { type: 'discard', tile: 'm5' })!.state;
    // Halbe Farbe 3, verdeckte Hand 1, Rundenwind 1
    const won = go(offered, 'c', { type: 'win' })!;
    expect(won.state.result).toMatchObject({ reason: 'win', winner: 'c', from: 'a', faan: 5 });
    expect(won.payouts).toEqual({ a: -60, b: -30, c: 120, d: -30 });
  });

  it('lässt alle doppelt zahlen, wenn der Gewinner selbst zieht', () => {
    const won = go(table([`${READY} m5`, JUNK, JUNK, JUNK]), 'a', { type: 'win' })!;
    // Halbe Farbe 3, verdeckt 1, selbst gezogen 1, Platz- und Rundenwind 2
    expect(won.state.result).toMatchObject({ from: null, faan: 7 });
    expect(won.payouts).toEqual({ a: 360, b: -120, c: -120, d: -120 });
  });

  it('nimmt niemandem mehr Chips ab, als er hat', () => {
    const won = go(table([`${READY} m5`, JUNK, JUNK, JUNK]), 'a', { type: 'win' }, ctx(rng(1), { b: 30, c: 0 }))!;
    expect(won.payouts).toEqual({ a: 150, b: -30, c: 0, d: -120 });
  });

  it('verlangt mindestens 3 Faan', () => {
    const s = table(['m123 p456 s789 m456 p5 p5', JUNK, JUNK, JUNK]);
    s.seats[0]!.melds = [];
    // Folgen 1, verdeckt 1, selbst gezogen 1
    expect(viewOf(s, 'a')).toMatchObject({ mayWin: true, short: null });
    const open = table(['p456 s789 m456 p5 p5', JUNK, JUNK, JUNK]);
    open.seats[0]!.melds = [{ type: 'chow', tiles: ['m1', 'm2', 'm3'] }];
    expect(viewOf(open, 'a')).toMatchObject({ mayWin: false, short: 2 });
    expect(go(open, 'a', { type: 'win' })).toBeNull();
  });

  it('lässt bei mehreren Gewinnern den Nächsten in der Reihe zuerst', () => {
    const s = table([`${JUNK} m5`, READY, JUNK, READY]);
    const offered = go(s, 'a', { type: 'discard', tile: 'm5' })!.state;
    const waiting = go(offered, 'd', { type: 'win' })!.state;
    expect(waiting.phase).toBe('claim');
    expect(go(waiting, 'b', { type: 'win' })!.state.result?.winner).toBe('b');
    expect(go(waiting, 'b', { type: 'pass' })!.state.result?.winner).toBe('d');
  });

  it('ersetzt nach einem Kong und wertet den Ersatzziegel', () => {
    const s = table(['m1111 m234 m567 m8 we we we', JUNK, JUNK, JUNK], 'p1 m8');
    const after = go(s, 'a', { type: 'kong', tile: 'm1' })!.state;
    expect(after.seats[0]!.melds[0]!.type).toBe('concealedKong');
    const won = go(after, 'a', { type: 'win' })!;
    expect(won.state.result!.items.map((i) => i.kind)).toContain('kongReplacement');
  });

  it('erlaubt, einen Kong zu rauben', () => {
    const s = table([`m1 m4 p1 p4 p7 s1 s4 s7 we ws m5`, JUNK, READY, JUNK]);
    s.seats[0]!.melds = [{ type: 'pong', tiles: ['m5', 'm5', 'm5'] }];
    const offered = go(s, 'a', { type: 'kong', tile: 'm5' })!.state;
    expect(viewOf(offered, 'c')).toMatchObject({ mayWin: true, mayPong: false });
    const won = go(offered, 'c', { type: 'win' })!;
    expect(won.state.result).toMatchObject({ from: 'a' });
    expect(won.state.result!.items.map((i) => i.kind)).toContain('robbedKong');
    const passed = go(offered, 'c', { type: 'pass' })!.state;
    expect(passed.seats[0]!.melds[0]).toEqual({ type: 'kong', tiles: ['m5', 'm5', 'm5', 'm5'] });
    expect(passed).toMatchObject({ turn: 0, replacement: true });
  });

  it('endet ohne Zahlung bei leerer Mauer, der letzte Abwurf gilt nur zum Gewinnen', () => {
    const s = table([`${JUNK} p5`, 'p5 p5 p4 p6 m1 m4 m7 s1 s4 s7 we ws ww', JUNK, JUNK]);
    s.wall = [];
    const end = go(s, 'a', { type: 'discard', tile: 'p5' })!;
    expect(end.state).toMatchObject({ phase: 'done', result: { reason: 'draw' }, pool: ['p5'] });
    expect(end.payouts).toBeUndefined();
  });

  it('wechselt Dealer und Rundenwind', () => {
    const s = table([`${READY} m5`, JUNK, JUNK, JUNK]);
    const won = go(s, 'a', { type: 'win' })!.state;
    expect(go(won, 'b', { type: 'next' })!.state).toMatchObject({ dealer: 0, roundWind: 0, hand: 2 });
    const lost = { ...won, dealer: 3 };
    expect(go(lost, 'b', { type: 'next' })!.state).toMatchObject({ dealer: 0, roundWind: 1, turn: 0 });
  });

  it('bricht ab, wenn jemand geht, und nimmt danach eine Ersatzperson auf', () => {
    const { state } = mahjong.start({ players: IDS }, ctx())!;
    const three = ctx(rng(1), {}, ['a', 'b', 'c']);
    const left = mahjong.sync(state, three);
    expect(left.state.result?.reason).toBe('left');
    expect(left.payouts).toBeUndefined();
    expect(go(left.state, 'a', { type: 'next' }, three)).toBeNull();
    const again = go(left.state, 'a', { type: 'next' }, ctx(rng(1), {}, ['a', 'b', 'c', 'e']))!;
    expect(again.state.seats.map((s) => s.id)).toEqual(['a', 'b', 'c', 'e']);
  });

  it('hält über viele Hände alle Ziegel und Chips zusammen und zeigt keine fremden', () => {
    const random = rng(99);
    const chips: Record<string, number> = { a: 5000, b: 5000, c: 5000, d: 5000 };
    const seen = { win: 0, draw: 0, claims: 0, kongs: 0 };
    let state = mahjong.start({ players: IDS }, ctx(random, chips))!.state;
    for (let hands = 0; hands < 150; ) {
      if (state.phase === 'done') {
        hands++;
        seen[state.result!.reason as 'win' | 'draw']++;
        state = go(state, 'a', { type: 'next' }, ctx(random, chips))!.state;
        continue;
      }
      const views = IDS.map((id) => [id, viewOf(state, id)] as const);
      for (const [id, v] of views) {
        for (const seat of v.seats) expect(seat.tiles === null).toBe(seat.id !== id);
        expect(Object.keys(v)).not.toContain('answers');
      }
      const [id, v] = views.find(([, x]) => x.mayDiscard || x.mayPass)!;
      const own = v.seats.find((s) => s.id === id)!.tiles!;
      const step = go(state, id, choose(v, own, random), ctx(random, chips))!;
      if (v.mayPass) seen.claims++;
      state = step.state;
      for (const [who, change] of Object.entries(step.payouts ?? {})) chips[who]! += change;
      seen.kongs += state.seats.flatMap((s) => s.melds).some((m) => m.type.endsWith('ong') && m.tiles.length === 4) ? 1 : 0;

      const all = [
        ...state.wall,
        ...state.pool,
        ...state.seats.flatMap((s) => [...s.hand, ...s.bonus, ...s.melds.flatMap((m) => m.tiles)]),
        ...(state.offer ? [state.offer.tile] : []),
      ];
      if (all.length !== 144) throw new Error(`${all.length} Ziegel`);
      expect(Object.values(chips).reduce((a, b) => a + b)).toBe(20000);
    }
    expect(Math.min(...Object.values(chips))).toBeGreaterThanOrEqual(0);
    expect(seen.win).toBeGreaterThan(10);
    expect(seen.draw).toBeGreaterThan(5);
    expect(seen.kongs).toBeGreaterThan(5);
  });
});

/** Einfache Strategie: eine Farbe und Ehrenziegel sammeln. */
function choose(v: MahjongView, own: Tile[], random: (max: number) => number): MahjongMove {
  if (v.mayWin) return { type: 'win' };
  const size = (suit: string) => own.filter((t) => t[0] === suit).length;
  const suit = ['m', 'p', 's'].sort((a, b) => size(b) - size(a))[0]!;
  const wanted = (t: Tile) => !'mps'.includes(t[0]!) || t[0] === suit;
  if (v.kongs[0] && random(4) > 0) return { type: 'kong', tile: v.kongs[0] };
  if (v.mayPass) {
    const { tile } = v.offer!;
    if (v.mayPong && wanted(tile)) return { type: 'pong' };
    if (v.chows[0] && wanted(tile)) return { type: 'chow', tiles: v.chows[0] };
    return { type: 'pass' };
  }
  const lonely = (t: Tile) => own.filter((o) => o === t || (o[0] === t[0] && 'mps'.includes(t[0]!) && Math.abs(Number(o[1]) - Number(t[1])) <= 2)).length;
  const worst = [...own].sort((a, b) => Number(wanted(a)) - Number(wanted(b)) || lonely(a) - lonely(b))[0]!;
  return { type: 'discard', tile: worst };
}
