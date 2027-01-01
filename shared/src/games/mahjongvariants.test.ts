import { describe, expect, it } from 'vitest';
import type { MahjongMove, MahjongView, Meld, Tile } from '../views.ts';
import { mahjong, type MahjongState } from './mahjong.ts';
import type { Ctx } from './module.ts';
import { doraOf, riichiBase, riichiChips, scoreRiichi, type RiichiContext } from './riichi.ts';
import { scoreSichuan } from './sichuan.ts';
import { waitsOf } from './waits.ts';

const IDS = ['a', 'b', 'c', 'd'];
function rng(seed: number) {
  let s = seed;
  return (max: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * max);
  };
}
const ctx = (random = rng(1), chips: Record<string, number> = {}): Ctx => ({
  now: 0,
  random,
  seats: IDS.map((id) => ({ id, role: 'player', connected: true, chips: chips[id] ?? 1000 })),
});
const tiles = (text: string): Tile[] =>
  text.split(' ').flatMap((part) => ('mps'.includes(part[0]!) ? [...part.slice(1)].map((n) => part[0]! + n) : [part]));
const meld = (type: Meld['type'], text: string): Meld => ({ type, tiles: tiles(text) });
const go = (state: MahjongState, id: string, move: MahjongMove, c = ctx()) => mahjong.move(state, id, move, c);
const viewOf = (state: MahjongState, id: string): MahjongView => mahjong.view(state, id);

/** Der letzte Ziegel ist der Gewinnziegel. */
function riichi(text: string, more: Partial<RiichiContext> = {}) {
  const hand = tiles(text);
  const score = scoreRiichi({
    tiles: hand, melds: [], winning: hand.at(-1)!, selfDrawn: false, seatWind: 1, roundWind: 0, riichi: 0, ippatsu: false,
    robbedKong: false, lastTile: false, kongReplacement: false, blessed: false, dora: [], ura: [], ...more,
  });
  return score && { kinds: score.items.map((i) => i.kind).sort(), han: score.faan, fu: score.fu };
}

describe('Riichi, Wertung', () => {
  it('wertet Pinfu mit und ohne Selbstziehen', () => {
    expect(riichi('m234 p345 s678 p88 m67 m8')).toMatchObject({ kinds: ['pinfu', 'tanyao'], han: 2, fu: 30 });
    expect(riichi('m234 p345 s678 p88 m67 m8', { selfDrawn: true })).toMatchObject({ kinds: ['pinfu', 'tanyao', 'tsumo'], han: 3, fu: 20 });
    // Lücke in der Mitte ist kein Pinfu: 20 + 10 + 2, aufgerundet.
    expect(riichi('m234 p345 s678 p88 m68 m7')).toMatchObject({ kinds: ['tanyao'], han: 1, fu: 40 });
  });
  it('kennt Hände ohne Yaku', () => {
    expect(riichi('p345 s678 p88 m67 m8', { melds: [meld('chow', 'm123')] })).toMatchObject({ han: 0 });
    expect(riichi('p345 s678 p88 m67 m8', { melds: [meld('chow', 'm123')], dora: ['p7'] })).toMatchObject({ han: 0 });
    expect(riichi('m234 p345 s678 p88 m67 m9')).toBeNull();
  });
  it('zählt Drillinge, Kongs und Werte in Fu', () => {
    // 20 + 10 verdeckt + 8 (Endziegel verdeckt) + 2 (abgeworfener Drilling offen, mitte).
    expect(riichi('m111 p678 s67855 p44 p4', { riichi: 1 })).toMatchObject({ kinds: ['riichi'], fu: 40 });
    expect(riichi('p345 s678 m55 dr dr dr', { melds: [meld('kong', 'm9999')] })).toMatchObject({ kinds: ['yakuhai'], han: 1, fu: 40 });
  });
  it('wertet sieben Paare, aber zwei gleiche Folgenpaare höher', () => {
    expect(riichi('m22 m55 p33 p66 s44 s77 s8 s8')).toMatchObject({ kinds: ['chiitoitsu', 'tanyao'], han: 3, fu: 25 });
    expect(riichi('m223344 p556677 s8 s8')).toMatchObject({ kinds: expect.arrayContaining(['ryanpeikou']) as string[] });
    expect(riichi('m2222 p33 p66 s44 s77 s8 s8')).toBeNull();
  });
  it('kennt Farben, Straße, drei Farben und Außenhände', () => {
    expect(riichi('m123456789 p34 s99 p5')).toMatchObject({ kinds: ['ittsu', 'pinfu'], han: 3 });
    expect(riichi('m345 p345 s345 m88 p78 p9')).toMatchObject({ kinds: ['pinfu', 'sanshoku'], han: 3 });
    expect(riichi('m123 m789 m11 ww ww ww m78 m9')).toMatchObject({ kinds: ['chanta', 'honitsu', 'iipeikou'], han: 6 });
    expect(riichi('m2233445566778 m8')?.kinds).toContain('chinitsu');
    expect(riichi('m123 p789 s123 s99 m78 m9')).toMatchObject({ kinds: ['junchan', 'pinfu'], han: 4 });
  });
  it('kennt die Yakuman', () => {
    expect(riichi('m19 p19 s19 we ws ww wn dr dg dw dw')).toMatchObject({ kinds: ['kokushi'], han: 13 });
    expect(riichi('m222 p333 s444 m777 s5 s5')).toMatchObject({ kinds: ['suuankou'] });
    // Auf den Drilling abgeworfen sind es nur drei verdeckte.
    expect(riichi('m222 p333 s444 s55 m77 m7')).toMatchObject({ kinds: ['sanankou', 'tanyao', 'toitoi'], han: 5 });
    expect(riichi('m222 p333 s444 s55 m77 m7', { selfDrawn: true })).toMatchObject({ kinds: ['suuankou'] });
    expect(riichi('dr dr dr dg dg dg dw dw dw m234 p5 p5')).toMatchObject({ kinds: ['daisangen'] });
    expect(riichi('m11123456789995'.slice(0, 15))).toMatchObject({ kinds: ['chuuren'] });
  });
  it('zählt Dora erst mit Yaku und Ura nur mit Riichi', () => {
    expect([doraOf('m9'), doraOf('wn'), doraOf('dw'), doraOf('dg'), doraOf('dr'), doraOf('p4')]).toEqual(['m1', 'we', 'dg', 'dr', 'dw', 'p5']);
    expect(riichi('m234 p345 s678 p88 m67 m8', { dora: ['p7'], ura: ['m1'] })).toMatchObject({ han: 4, kinds: ['dora', 'pinfu', 'tanyao'] });
    expect(riichi('m234 p345 s678 p88 m67 m8', { dora: ['p7'], ura: ['m1'], riichi: 1, ippatsu: true })).toMatchObject({ han: 7 });
  });
  it('rechnet Punkte nach der üblichen Tabelle', () => {
    const ron = (han: number, fu: number, dealer = false) => riichiChips(riichiBase(han, fu), dealer ? 6 : 4) * 100;
    expect([ron(1, 30), ron(2, 30), ron(3, 30), ron(4, 30), ron(2, 25), ron(3, 40), ron(5, 30), ron(6, 30), ron(8, 30), ron(11, 30), ron(13, 0)])
      .toEqual([1000, 2000, 3900, 7700, 1600, 5200, 8000, 12000, 16000, 24000, 32000]);
    expect([ron(1, 30, true), ron(3, 30, true), ron(5, 30, true), ron(13, 0, true)]).toEqual([1500, 5800, 12000, 48000]);
  });
});

describe('Sichuan, Wertung', () => {
  const value = (text: string, more = {}) => scoreSichuan({ tiles: tiles(text), melds: [], away: 's', ...more });
  it('multipliziert und deckelt', () => {
    expect(value('m123 m456 p789 p123 p55')).toEqual({ items: [{ kind: 'plain', faan: 1 }], faan: 1 });
    expect(value('m111 m222 p333 p444 p55')?.faan).toBe(2);
    expect(value('m123 m456 m789 m123 m55')?.faan).toBe(4);
    expect(value('m11 m22 m33 p44 p55 p66 p77')?.faan).toBe(4);
    expect(value('m1111 m33 p44 p55 p66 p77')?.faan).toBe(8);
    expect(value('m123 p55', { melds: [meld('kong', 'p1111'), meld('chow', 'm123'), meld('chow', 'm456')] })?.faan).toBe(2);
    expect(value('m1111 m22 m33 m44 m55 m66', { lastTile: true })?.faan).toBe(16);
  });
  it('verbietet die abgewählte Farbe', () => {
    expect(value('m123 m456 p789 p123 s55')).toBeNull();
    expect(value('m123 m456 p789 p55', { melds: [meld('pong', 's111')] })).toBeNull();
  });
});

it('findet alle Wartenden', () => {
  expect(waitsOf(tiles('m2345678 p234 s555'), [], 'riichi')).toEqual(['m2', 'm5', 'm8']);
  expect(waitsOf(tiles('m1112345678999'), [], 'riichi')).toHaveLength(9);
  expect(waitsOf(tiles('m19 p19 s19 we ws ww wn dr dg dw'), [], 'riichi')).toHaveLength(13);
  expect(waitsOf(tiles('m1111 m44 m77 p22 p55 p8'), [], 'riichi')).toEqual([]);
  expect(waitsOf(tiles('m1111 m44 m77 p22 p55 p8'), [], 'sichuan')).toEqual(['p8']);
  // Der fünfte gleiche Ziegel existiert nicht.
  expect(waitsOf(tiles('m1111 m234 p555 s99 s9'), [], 'riichi')).not.toContain('m1');
});

const JUNK = 'm1 m4 m7 p1 p4 p7 s1 s4 s7 we ws ww wn';
function table(variant: 'riichi' | 'sichuan', hands: string[], wall: string, more: Partial<MahjongState> = {}): MahjongState {
  const { state } = mahjong.start({ players: IDS, variant }, ctx())!;
  state.seats = IDS.map((id, i) => ({ id, hand: tiles(hands[i]!), melds: [], bonus: [] }));
  state.wall = tiles(wall);
  state.drawn = state.seats[0]!.hand.at(-1)!;
  state.discards = 8;
  state.river = state.river.map(() => ['dw']);
  state.phase = 'turn';
  if (variant === 'riichi') state.dora = tiles('wn wn wn wn wn');
  return { ...state, ...more };
}

describe('Riichi, Ablauf', () => {
  const WAIT = 'm234 p345 s678 p88 m67';
  const WALL = 'we we ws ws ww ww dr dr dg dg';
  it('sagt Riichi an, bindet die Hand und zahlt die Einlage nur bei fremdem Sieg', () => {
    const s = table('riichi', [`${WAIT} dr`, JUNK, JUNK, WAIT], WALL);
    expect(viewOf(s, 'a')).toMatchObject({ riichi: ['dr'], waits: [], only: null });
    expect(go(s, 'a', { type: 'riichi', tile: 'm2' })).toBeNull();
    let now = go(s, 'a', { type: 'riichi', tile: 'dr' })!.state;
    expect(now).toMatchObject({ riichi: [1, 0, 0, 0], ippatsu: [true, false, false, false], turn: 1 });
    expect(viewOf(now, 'a')).toMatchObject({ waits: ['m5', 'm8'], furiten: false });
    now = { ...now, seats: now.seats.map((x, i) => (i === 1 ? { ...x, hand: [...x.hand, 'm8'] } : x)) };
    const offered = go(now, 'b', { type: 'discard', tile: 'm8' })!.state;
    // Beide könnten, gewinnen darf nur die nächste Person nach dem Abwurf.
    const won = go(go(offered, 'a', { type: 'win' })!.state, 'd', { type: 'win' })!;
    expect(won.state.result).toMatchObject({ winner: 'd', faan: 2, fu: 30 });
    expect(won.payouts).toEqual({ a: -10, b: -20, d: 30 });
  });
  it('zählt Ippatsu und sperrt nach dem Riichi alles andere', () => {
    const s = table('riichi', [`${WAIT} dr`, JUNK, JUNK, JUNK], 'we ws m8 p1 p2 p3');
    s.ura = tiles('wn wn wn wn wn');
    let now = go(s, 'a', { type: 'riichi', tile: 'dr' })!.state;
    for (const id of ['b', 'c', 'd']) {
      now = go(now, id, { type: 'discard', tile: viewOf(now, id).drawn! })!.state;
      for (const other of IDS) if (viewOf(now, other).mayPass) now = go(now, other, { type: 'pass' })!.state;
    }
    expect(viewOf(now, 'a').only).toEqual([now.drawn]);
    expect(go(now, 'a', { type: 'discard', tile: 'm2' })).toBeNull();
  });
  it('verbietet den Sieg vom Abwurf bei Furiten', () => {
    const s = table('riichi', [`${JUNK} m8`, WAIT, JUNK, JUNK], WALL);
    s.river[1] = ['m5'];
    expect(viewOf(s, 'b').furiten).toBe(true);
    // Als Folge darf man ihn noch nehmen.
    expect(viewOf(go(s, 'a', { type: 'discard', tile: 'm8' })!.state, 'b')).toMatchObject({ mayWin: false, chows: [['m6', 'm7']] });
    const passed = table('riichi', [`${JUNK} m8`, WAIT, JUNK, JUNK], WALL);
    const offered = go(passed, 'a', { type: 'discard', tile: 'm8' })!.state;
    expect(viewOf(offered, 'b').mayWin).toBe(true);
    // Bis zum nächsten eigenen Abwurf.
    const waiting = go(offered, 'b', { type: 'pass' })!.state;
    expect(waiting.missed[1]).toBe(true);
    expect(go(waiting, 'b', { type: 'discard', tile: waiting.drawn! })!.state.missed[1]).toBe(false);
  });
  it('teilt bei leerer Mauer 30 Chips und zählt Honba', () => {
    const s = table('riichi', [`${WAIT} dr`, WAIT, JUNK, JUNK], 'm9', { wall: [] });
    const ended = go(s, 'a', { type: 'discard', tile: 'dr' })!;
    expect(ended.state.result).toMatchObject({ reason: 'draw', ready: ['a', 'b'] });
    expect(ended.payouts).toEqual({ a: 15, b: 15, c: -15, d: -15 });
    expect(viewOf(ended.state, 'c').seats.map((x) => x.tiles !== null)).toEqual([true, true, true, false]);
    const next = go(ended.state, 'c', { type: 'next' })!.state;
    expect(next).toMatchObject({ dealer: 0, honba: 1 });
  });
  it('zahlt dem Dealer mehr, auch mit Honba', () => {
    const s = table('riichi', [`${WAIT} m8`, JUNK, JUNK, JUNK], WALL, { honba: 2 });
    // Tsumo, Pinfu, Tanyao: 3 Han, 20 Fu, 1.300 von allen.
    expect(go(s, 'a', { type: 'win' })!.payouts).toEqual({ a: 45, b: -15, c: -15, d: -15 });
  });
});

describe('Sichuan, Ablauf', () => {
  const WAIT = 'm234 p345 m678 p88 m67';
  const DULL = 'm1 m4 m9 p1 p3 p6 p9 m1 m4 m9 p1 p6 m6';
  const more: Partial<MahjongState> = { away: ['s', 's', 's', 's'] };
  it('lässt erst alle gleichzeitig eine Farbe abwählen', () => {
    let { state } = mahjong.start({ players: IDS, variant: 'sichuan' }, ctx(rng(4)))!;
    expect(state.wall).toHaveLength(108 - 53);
    const key = mahjong.key(state);
    for (const id of ['a', 'b', 'c']) state = go(state, id, { type: 'void', suit: 's' })!.state;
    expect(mahjong.key(state)).toBe(key);
    expect(viewOf(state, 'd').seats.map((s) => [s.away, s.chosen])).toEqual([[null, true], [null, true], [null, true], [null, false]]);
    expect(go(state, 'a', { type: 'void', suit: 'm' })).toBeNull();
    state = go(state, 'd', { type: 'void', suit: 'm' })!.state;
    expect(viewOf(state, 'a')).toMatchObject({ phase: 'turn', turn: 'a' });
    const { only, seats } = viewOf(state, 'a');
    expect(only ?? ['s']).toEqual(expect.arrayContaining([expect.stringMatching(/^s/)]));
    const other = seats[0]!.tiles!.find((t) => t[0] !== 's')!;
    if (only) expect(go(state, 'a', { type: 'discard', tile: other })).toBeNull();
  });
  it('lässt mehrere mit demselben Ziegel gewinnen und spielt weiter', () => {
    const s = table('sichuan', [`${DULL} m8`, WAIT, WAIT, DULL], 'p2 p2 p2', more);
    let now = go(s, 'a', { type: 'discard', tile: 'm8' })!.state;
    now = go(now, 'b', { type: 'win' })!.state;
    expect(now.phase).toBe('claim');
    const won = go(now, 'c', { type: 'win' })!;
    expect(won.payouts).toEqual({ a: -20, b: 10, c: 10 });
    expect(won.state).toMatchObject({ phase: 'turn', turn: 3, nextDealer: 0 });
    expect(viewOf(won.state, 'a').wins.map((w) => w.id)).toEqual(['b', 'c']);
  });
  it('zeigt am Ende auch, was unterwegs gezahlt wurde', () => {
    const s = table('sichuan', [`${DULL} m8`, WAIT, DULL, DULL], 'p2', more);
    let now = go(go(s, 'a', { type: 'discard', tile: 'm8' })!.state, 'b', { type: 'win' })!.state;
    now = go(now, 'c', { type: 'discard', tile: now.drawn! })!.state;
    for (const id of IDS) if (viewOf(now, id).mayPass) now = go(now, id, { type: 'pass' })!.state;
    expect(now.result).toMatchObject({ reason: 'win', changes: { a: -10, b: 10 } });
  });
  it('bezahlt Kongs sofort und rechnet am Ende der Mauer ab', () => {
    const s = table('sichuan', ['m1111 m49 p1122669 p9', DULL, WAIT, 's1 m1 m4 m9 p1 p2 p6 p9 m4 m9 p1 p6 p9'], 'p2', more);
    const kong = go(s, 'a', { type: 'kong', tile: 'm1' })!;
    expect(kong.payouts).toEqual({ a: 60, b: -20, c: -20, d: -20 });
    let now = go(kong.state, 'a', { type: 'discard', tile: 'p2' })!;
    for (const id of IDS) if (viewOf(now.state, id).mayPass) now = go(now.state, id, { type: 'pass' })!;
    expect(now.state.result).toMatchObject({ reason: 'draw', ready: ['c'] });
    // d hat noch ein Bambus: 160 an alle anderen. a und b zahlen nur an c, dort fehlte nur eine einfache Hand.
    expect(now.payouts).toEqual({ a: 150, b: 150, c: 180, d: -480 });
  });
});

/** Spielt halbwegs sinnvoll: nimmt, was geht, wirft Einzelnes ab. */
function choose(v: MahjongView, id: string, random: (max: number) => number): MahjongMove {
  const own = v.seats.find((s) => s.id === id)!;
  if (v.phase === 'void') {
    const size = (x: string) => own.tiles!.filter((t) => t[0] === x).length;
    return { type: 'void', suit: (['m', 'p', 's'] as const).toSorted((a, b) => size(a) - size(b))[0]! };
  }
  if (v.mayWin) return { type: 'win' };
  if (v.riichi[0]) return { type: 'riichi', tile: v.riichi[0] };
  if (v.kongs[0] && random(3)) return { type: 'kong', tile: v.kongs[0] };
  if (v.mayPass) return v.mayPong && random(3) === 0 ? { type: 'pong' } : { type: 'pass' };
  const hand = v.only ?? own.tiles!;
  const near = (t: Tile) => own.tiles!.reduce((n, o) => n + (o === t ? 3 : o[0] === t[0] && 'mps'.includes(t[0]!) && Math.abs(Number(o[1]) - Number(t[1])) <= 2 ? 1 : 0), 0);
  return { type: 'discard', tile: [...hand].sort((a, b) => near(a) - near(b))[0]! };
}

it.each([['riichi', 136, 80], ['sichuan', 108, 80]] as const)('%s hält über viele Hände Ziegel und Chips zusammen', (variant, total, rounds) => {
  const random = rng(7);
  const chips: Record<string, number> = { a: 3000, b: 3000, c: 3000, d: 3000 };
  let state = mahjong.start({ players: IDS, variant }, ctx(random, chips))!.state;
  const seen = { win: 0, draw: 0, riichi: 0, kongs: 0, wins: 0 };
  for (let hands = 0; hands < rounds; ) {
    if (state.phase === 'done') {
      hands++;
      seen[state.result!.reason as 'win']++;
      seen.riichi += state.riichi.filter(Boolean).length;
      seen.wins = Math.max(seen.wins, state.wins.length);
      state = go(state, 'a', { type: 'next' }, ctx(random, chips))!.state;
      continue;
    }
    const asked = IDS.find((id) => {
      const v = viewOf(state, id);
      return v.mayDiscard || v.mayPass || (v.phase === 'void' && !v.seats.find((s) => s.id === id)!.chosen);
    })!;
    const step = go(state, asked, choose(viewOf(state, asked), asked, random), ctx(random, chips))!;
    state = step.state;
    for (const [who, change] of Object.entries(step.payouts ?? {})) chips[who]! += change;
    seen.kongs += state.replacement ? 1 : 0;
    // Gleichzeitige Gewinner teilen sich den Ziegel, er liegt dann in der Mitte.
    const all = [
      ...state.wall, ...state.pool, ...state.spare, ...state.dead, ...state.dora, ...state.ura,
      ...state.seats.flatMap((s) => [...s.hand, ...s.melds.flatMap((m) => m.tiles)]),
      ...(state.offer ? [state.offer.tile] : []),
    ];
    if (all.length !== total) throw new Error(`${all.length} Ziegel`);
    if (Object.values(chips).some((n) => n < 0 || !Number.isInteger(n))) throw new Error(JSON.stringify(chips));
    if (Object.values(chips).reduce((a, b) => a + b) !== 12000) throw new Error('Chips');
  }
  expect(seen.win).toBeGreaterThan(5);
  expect(seen.kongs).toBeGreaterThan(5);
  if (variant === 'riichi') expect(seen.riichi).toBeGreaterThan(5);
  else expect(seen.wins).toBe(3);
});

describe('Zu zweit', () => {
  const two = (variant: MahjongState['variant'], c = ctx()) => mahjong.start({ players: ['a', 'b'], variant }, c)!.state;

  it('nimmt zwei oder vier Personen, aber nicht drei', () => {
    expect(mahjong.parseOptions({ players: ['a', 'b'], variant: 'riichi' })).not.toBeNull();
    expect(mahjong.parseOptions({ players: ['a', 'b', 'c'] })).toBeNull();
    expect(mahjong.parseOptions({ players: ['a', 'a'] })).toBeNull();
  });
  it('lässt die Zahlen 2 bis 8 weg, nur beim Sichuan nicht', () => {
    const suitOf = (s: MahjongState) => new Set([...s.wall, ...s.seats.flatMap((x) => x.hand)].filter((t) => t[0] === 'm'));
    expect([...suitOf(two('hk'))].sort()).toEqual(['m1', 'm9']);
    expect(suitOf(two('sichuan')).size).toBe(9);
  });
  it('meint mit dem Anzeiger 1 Zahlen die 9', () => {
    expect([doraOf('m1', true), doraOf('m9', true), doraOf('m1')]).toEqual(['m9', 'm1', 'm2']);
  });
  it('lässt beim Riichi selbst gezogen den vollen Preis zahlen', () => {
    const state = two('riichi');
    state.seats[0]!.hand = tiles('p234 p567 s345 s678 s88');
    state.drawn = 's8';
    state.dora = tiles('we we we we we');
    state.river = [['p1'], ['p1'], [], []];
    const won = go(state, 'a', { type: 'win' })!;
    const { faan, fu } = won.state.result!;
    expect(won.payouts).toEqual({ a: riichiChips(riichiBase(faan, fu!), 6), b: -riichiChips(riichiBase(faan, fu!), 6) });
  });
  it('gibt der einzigen wartenden Hand 30 Chips', () => {
    const state = two('riichi');
    state.seats[0]!.hand = tiles('p1 p4 p7 s1 s4 s7 we ws ww wn dr dg dw m1');
    state.seats[1]!.hand = tiles('p234 p567 s345 s67 dw dw');
    state.wall = [];
    const now = go(state, 'a', { type: 'discard', tile: 'm1' })!;
    expect(now.state.result).toMatchObject({ reason: 'draw', ready: ['b'] });
    expect(now.payouts).toEqual({ a: -30, b: 30 });
  });

  it.each([['hk', 116], ['riichi', 108], ['sichuan', 108]] as const)('%s läuft über viele Hände', (variant, total) => {
    const random = rng(11);
    const chips: Record<string, number> = { a: 6000, b: 6000 };
    let state = two(variant, ctx(random, chips));
    const seen = { win: 0, draw: 0, left: 0 };
    for (let hands = 0; hands < 60; ) {
      if (state.phase === 'done') {
        hands++;
        seen[state.result!.reason]++;
        expect(state.wins.length).toBeLessThan(2);
        state = go(state, 'a', { type: 'next' }, ctx(random, chips))!.state;
        continue;
      }
      const asked = ['a', 'b'].find((id) => {
        const v = viewOf(state, id);
        return v.mayDiscard || v.mayPass || (v.phase === 'void' && !v.seats.find((s) => s.id === id)!.chosen);
      })!;
      const step = go(state, asked, choose(viewOf(state, asked), asked, random), ctx(random, chips))!;
      state = step.state;
      for (const [who, change] of Object.entries(step.payouts ?? {})) chips[who]! += change;
      const all = [
        ...state.wall, ...state.pool, ...state.spare, ...state.dead, ...state.dora, ...state.ura, ...(state.offer ? [state.offer.tile] : []),
        ...state.seats.flatMap((s) => [...s.hand, ...s.bonus, ...s.melds.flatMap((m) => m.tiles)]),
      ];
      if (all.length !== total) throw new Error(`${all.length} Ziegel`);
      if (chips.a! < 0 || chips.b! < 0 || chips.a! + chips.b! !== 12000) throw new Error(JSON.stringify(chips));
    }
    expect(seen.win).toBeGreaterThan(5);
  });
});
