import { describe, expect, it } from 'vitest';
import { canRoad, canShip, covers, emptyHand, geoOf, GOODS, ISLES_MODES, ISLES_SEATS, looseShips, marches, openSpot, portsOf, PROGRESS, rateOf, routeOf, shipGoals, sumOf, type Good, type IslesMode, type Progress, type Some } from '../isles.ts';
import { isles, type IslesMove, type IslesState } from './isles.ts';
import type { Ctx } from './module.ts';
import { rng } from './testing.ts';

const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ctx = (who: string[] | number, random: Ctx['random'] = rng(1)): Ctx => ({ now: 0, random, seats: (typeof who === 'number' ? ids.slice(0, who) : who).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const go = (s: IslesState, id: string, move: IslesMove, random?: Ctx['random']) => isles.move(s, id, move, ctx(s.seats.length, random))?.state ?? null;
/** Würfel in dieser Reihenfolge, danach immer 0. */
const dice = (...n: number[]): Ctx['random'] => (max) => (n.length ? (n.shift()! - 1) % max : 0);
const seat = (s: IslesState, id: string) => s.seats.find((o) => o.id === id)!;
/** Karten aus der Bank auf die Hand. */
function give(s: IslesState, id: string, goods: Some): void {
  for (const g of GOODS) {
    s.bank[g] -= goods[g] ?? 0;
    seat(s, id).hand[g] += goods[g] ?? 0;
  }
}
/** Aufgebautes Spiel, Person a am Zug, leere Hände. */
function ready(mode: IslesMode = 'base', n = ISLES_SEATS[mode][1], phase: 'roll' | 'main' = 'main'): IslesState {
  let s = isles.start({ mode }, ctx(n, rng(5)))!.state;
  const geo = geoOf(mode);
  while (s.phase === 'place') {
    const o = s.seats[s.turn]!;
    if (s.placed === null) s = go(s, o.id, { type: 'build', what: 'town', at: geo.spots.findIndex((spot, i) => spot.isle === 0 && openSpot(s, i) && spot.edges.length === 3) })!;
    else s = go(s, o.id, { type: 'build', what: 'road', at: geo.spots[s.placed]!.edges.find((e) => canRoad(s, o, e))! })!;
  }
  for (const o of s.seats) for (const g of GOODS) {
    s.bank[g] += o.hand[g];
    o.hand[g] = 0;
  }
  return Object.assign(s, { turn: 0, phase, turns: 5 });
}
const cards = (s: IslesState, good: Good) => s.bank[good] + s.seats.reduce((n, o) => n + o.hand[good], 0);

describe('Inselreich, Brett', () => {
  it('hat die richtigen Größen und Häfen mit Abstand', () => {
    const want = { base: [19, 54, 72, 9], guards: [19, 54, 72, 9], big: [30, 80, 109, 11], sea: [36, 96, 131, 8] };
    for (const mode of ISLES_MODES) {
      const geo = geoOf(mode);
      expect([geo.tiles.length, geo.spots.length, geo.edges.length, geo.docks.length]).toEqual(want[mode]);
      expect(new Set(geo.docks.flatMap((e) => [geo.edges[e]!.a, geo.edges[e]!.b])).size).toBe(geo.docks.length * 2);
      expect(portsOf(mode)).toHaveLength(geo.docks.length);
    }
  });

  it('mischt fair: keine 6 und 8 nebeneinander, kein starkes Gold', () => {
    for (const mode of ISLES_MODES) for (let seed = 1; seed < 30; seed++) {
      const s = isles.start({ mode }, ctx(ISLES_SEATS[mode][1], rng(seed)))!.state;
      const geo = geoOf(mode);
      const hot = s.tiles.flatMap((x, i) => (x.number === 6 || x.number === 8 ? [i] : []));
      for (const i of hot) {
        expect(s.tiles[i]!.kind).not.toBe('gold');
        expect(hot.some((j) => j !== i && geo.tiles[i]!.spots.some((at) => geo.tiles[j]!.spots.includes(at)))).toBe(false);
      }
      expect(s.tiles[s.robber]!.kind).toBe('desert');
    }
  });

  it('nimmt nur passende Gruppen und immer nur eine Erweiterung', () => {
    for (const mode of ISLES_MODES) for (let n = 1; n <= 7; n++) {
      const [from, to] = ISLES_SEATS[mode];
      expect(isles.start({ mode }, ctx(n)) !== null).toBe(n >= from && n <= to);
    }
    expect(isles.parseOptions({ mode: ['sea', 'guards'] })).toBeNull();
    expect(isles.parseOptions({})).toBeNull();
  });
});

describe('Inselreich, Grundspiel', () => {
  it('baut reihum hin und zurück auf und gibt Karten für das zweite Dorf', () => {
    let s = isles.start({ mode: 'base' }, ctx(3, rng(3)))!.state;
    const order: number[] = [];
    const geo = geoOf('base');
    while (s.phase === 'place') {
      const o = s.seats[s.turn]!;
      if (s.placed === null) {
        order.push(s.turn);
        const at = geo.spots.findIndex((_, i) => openSpot(s, i));
        s = go(s, o.id, { type: 'build', what: 'town', at })!;
        expect(go(s, o.id, { type: 'build', what: 'town', at: at + 10 })).toBeNull();
        // Der Weg muss an dieses Dorf.
        expect(go(s, o.id, { type: 'build', what: 'road', at: geo.edges.findIndex((e) => e.a !== at && e.b !== at) })).toBeNull();
      } else s = go(s, o.id, { type: 'build', what: 'road', at: geo.spots[s.placed]!.edges.find((e) => canRoad(s, o, e))! })!;
    }
    expect(order.slice(0, 3)).toEqual(order.slice(3).reverse());
    for (const o of s.seats) {
      expect([o.towns.length, o.roads.length]).toEqual([2, 2]);
      expect(sumOf(o.hand)).toBe(geo.spots[o.towns[1]!]!.tiles.filter((i) => s.tiles[i]!.kind !== 'desert').length);
    }
    expect(s.phase).toBe('roll');
  });

  it('verteilt Erträge, der Räuber sperrt sein Feld, die Bank gibt nichts halb', () => {
    const s = ready('base', 3, 'roll');
    const at = seat(s, 'a').towns[0]!;
    const tile = geoOf('base').spots[at]!.tiles.find((i) => s.tiles[i]!.number !== null)!;
    const { kind, number } = s.tiles[tile]!;
    s.tiles.forEach((t, i) => { if (i !== tile && t.number === number) t.number = 99; });
    const throws = number! > 7 ? [6, number! - 6] : [1, number! - 1];
    for (const o of s.seats) if (o.id !== 'a') { o.towns = []; o.cities = []; }
    const good = kind as Good;
    expect(seat(go(s, 'a', { type: 'roll' }, dice(...throws))!, 'a').hand[good]).toBe(1);
    expect(sumOf(seat(go({ ...s, robber: tile }, 'a', { type: 'roll' }, dice(...throws))!, 'a').hand)).toBe(0);
    const corner = geoOf('base').tiles[tile]!.spots.find((i) => i !== at)!;
    seat(s, 'b').towns = [corner];
    s.bank[good] = 1;
    const short = go(s, 'a', { type: 'roll' }, dice(...throws))!;
    expect([seat(short, 'a').hand[good], seat(short, 'b').hand[good]]).toEqual([0, 0]);
  });

  it('lässt bei 7 zu volle Hände halbieren, dann raubt eine Person', () => {
    const s = ready('base', 3, 'roll');
    give(s, 'a', { rice: 7 });
    give(s, 'b', { ore: 9 });
    const seven = go(s, 'a', { type: 'roll' }, dice(3, 4))!;
    expect(seven).toMatchObject({ phase: 'discard', owed: { b: 4 } });
    expect(go(seven, 'b', { type: 'discard', goods: { ore: 3 } })).toBeNull();
    expect(go(seven, 'b', { type: 'discard', goods: { rice: 4 } })).toBeNull();
    const after = go(seven, 'b', { type: 'discard', goods: { ore: 4 } })!;
    expect(after.phase).toBe('robber');
    const at = geoOf('base').spots[seat(s, 'b').towns[0]!]!.tiles.find((i) => i !== s.robber)!;
    expect(go(after, 'a', { type: 'robber', at, from: null })).toBeNull();
    expect(go(after, 'a', { type: 'robber', at: s.robber, from: null })).toBeNull();
    const done = go(after, 'a', { type: 'robber', at, from: 'b' })!;
    expect([seat(done, 'a').hand.ore, seat(done, 'b').hand.ore, done.phase]).toEqual([1, 4, 'main']);
    // Was geraubt wurde, sehen nur die beiden.
    const secret = (who: string) => isles.view(done, who).log.find((x) => x.type === 'robbed')!.secret;
    expect([secret('a'), secret('b'), secret('c'), secret('x')]).toEqual(['ore', 'ore', undefined, undefined]);
  });

  it('baut nur mit Karten, Anschluss und Abstand', () => {
    const s = ready();
    const geo = geoOf('base');
    const a = seat(s, 'a');
    const edge = geo.edges.findIndex((_, e) => canRoad(s, a, e));
    expect(go(s, 'a', { type: 'build', what: 'road', at: edge })).toBeNull();
    give(s, 'a', { bamboo: 3, clay: 3, silk: 1, rice: 3, ore: 3 });
    expect(go(s, 'b', { type: 'build', what: 'road', at: edge })).toBeNull();
    const road = go(s, 'a', { type: 'build', what: 'road', at: edge })!;
    expect(seat(road, 'a').hand).toMatchObject({ bamboo: 2, clay: 2 });
    expect(go(s, 'a', { type: 'build', what: 'town', at: geo.spots[a.towns[0]!]!.next[0]! })).toBeNull();
    const city = go(s, 'a', { type: 'build', what: 'city', at: a.towns[0]! })!;
    expect(isles.view(city, 'a').seats[0]!.points).toBe(3);
    expect(go(s, 'a', { type: 'build', what: 'wall', at: a.towns[0]! })).toBeNull();
    expect(go(s, 'a', { type: 'build', what: 'ship', at: edge })).toBeNull();
  });

  it('misst die längste Kette, fremde Häuser unterbrechen sie', () => {
    const s = ready();
    const geo = geoOf('base');
    for (const o of s.seats) Object.assign(o, { roads: [], towns: [], cities: [] });
    const a = seat(s, 'a');
    // Einmal um das mittlere Feld.
    const { spots } = geo.tiles[9]!;
    a.roads = spots.map((at, i) => geo.edges.findIndex((e) => [e.a, e.b].includes(at) && [e.a, e.b].includes(spots[(i + 1) % 6]!)));
    expect(routeOf(s, a)).toBe(6);
    seat(s, 'b').towns = [spots[0]!];
    expect(routeOf(s, a)).toBe(6);
    seat(s, 'c').towns = [spots[2]!];
    expect(routeOf(s, a)).toBe(4);
  });

  it('handelt mit der Bank nach Hafen und mit Personen nur über den, der dran ist', () => {
    const s = ready('base', 3);
    for (const o of s.seats) o.towns = [];
    expect(rateOf(s, seat(s, 'a'), 'ore')).toBe(4);
    const [special, any] = [s.ports.find((p) => p.kind === 'ore')!, s.ports.find((p) => p.kind === 'any')!];
    seat(s, 'a').towns = [geoOf('base').edges[any.edge]!.a];
    expect(rateOf(s, seat(s, 'a'), 'ore')).toBe(3);
    seat(s, 'a').towns.push(geoOf('base').edges[special.edge]!.a);
    give(s, 'a', { ore: 2, rice: 1 });
    give(s, 'c', { clay: 1 });
    expect(seat(go(s, 'a', { type: 'bank', give: 'ore', want: 'clay' })!, 'a').hand).toMatchObject({ ore: 0, clay: 1 });
    expect(go(s, 'a', { type: 'bank', give: 'ore', want: 'paper' })).toBeNull();
    const offered = go(s, 'a', { type: 'offer', to: null, give: { rice: 1 }, want: { clay: 1 } })!;
    expect(go(offered, 'b', { type: 'accept', offer: 1 })).toBeNull();
    const deal = go(offered, 'c', { type: 'accept', offer: 1 })!;
    expect([seat(deal, 'a').hand.clay, seat(deal, 'c').hand.rice]).toEqual([1, 1]);
    expect(go(s, 'c', { type: 'offer', to: 'b', give: { clay: 1 }, want: { rice: 1 } })).toBeNull();
    expect(go(s, 'c', { type: 'offer', to: null, give: { clay: 1 }, want: { rice: 1 } })).toBeNull();
    expect(go(s, 'a', { type: 'offer', to: null, give: { rice: 2 }, want: { clay: 1 } })).toBeNull();
    // Wer die Karten nicht mehr hat, dessen Angebot verschwindet.
    give(s, 'a', { ore: 1, silk: 1 });
    const bought = go(go(s, 'a', { type: 'offer', to: null, give: { rice: 1 }, want: { clay: 1 } })!, 'a', { type: 'scroll' })!;
    expect(bought.offers).toEqual([]);
  });

  it('spielt Schriftrollen frühestens im nächsten Zug und nur eine pro Zug', () => {
    const s = ready('base', 3);
    const a = seat(s, 'a');
    a.scrolls = [{ kind: 'watch', bought: 5 }, { kind: 'monopoly', bought: 1 }, { kind: 'plenty', bought: 1 }, { kind: 'roads', bought: 1 }];
    give(s, 'b', { silk: 4 });
    expect(go(s, 'a', { type: 'play', card: 'watch', with: {} })).toBeNull();
    const all = go(s, 'a', { type: 'play', card: 'monopoly', with: { good: 'silk' } })!;
    expect(seat(all, 'a').hand.silk).toBe(4);
    expect(go(all, 'a', { type: 'play', card: 'plenty', with: { goods: { ore: 2 } } })).toBeNull();
    expect(seat(go(s, 'a', { type: 'play', card: 'plenty', with: { goods: { ore: 2 } } })!, 'a').hand.ore).toBe(2);
    expect(go(s, 'a', { type: 'play', card: 'plenty', with: { goods: { ore: 3 } } })).toBeNull();
    const roads = go(s, 'a', { type: 'play', card: 'roads', with: {} })!;
    expect(roads.free).toBe(2);
    const one = go(roads, 'a', { type: 'build', what: 'road', at: geoOf('base').edges.findIndex((_, e) => canRoad(roads, seat(roads, 'a'), e)) })!;
    expect([one.free, sumOf(seat(one, 'a').hand)]).toEqual([1, 0]);
  });

  it('vergibt die größte Wache ab drei und beendet das Spiel nur im eigenen Zug', () => {
    const s = ready('base', 3);
    Object.assign(seat(s, 'a'), { watches: 2, scrolls: [{ kind: 'watch', bought: 1 }, ...Array.from({ length: 5 }, () => ({ kind: 'point', bought: 1 }))] });
    const army = go(s, 'a', { type: 'play', card: 'watch', with: {} })!;
    expect(army).toMatchObject({ army: 'a', phase: 'robber' });
    expect(isles.view(army, 'x').totals).toEqual({});
    expect(isles.view(army, 'b').totals).toEqual({ b: 2 });
    expect(isles.view(army, 'a').totals).toEqual({ a: 9 });
    const at = army.tiles.findIndex((_, i) => i !== army.robber && !geoOf('base').tiles[i]!.spots.some((x) => army.seats.some((o) => o.towns.includes(x))));
    const main = go(army, 'a', { type: 'robber', at, from: null })!;
    give(main, 'a', { rice: 2, ore: 3 });
    const won = go(main, 'a', { type: 'build', what: 'city', at: seat(main, 'a').towns[0]! })!;
    expect(isles.view(won, 'x')).toMatchObject({ phase: 'done', result: 'finished', winners: ['a'], totals: { a: 10 } });
  });

  it('spielt weiter, wenn jemand geht, und endet ohne Wertung zu einer Person', () => {
    const s = ready('base', 3, 'roll');
    give(s, 'a', { ore: 3 });
    const two = isles.sync(s, ctx(['b', 'c'])).state;
    expect(two).toMatchObject({ turn: 1, phase: 'roll' });
    expect(cards(two, 'ore')).toBe(19);
    expect(seat(two, 'a').towns).toHaveLength(2);
    expect(isles.view(isles.sync(s, ctx(['b'])).state, 'b')).toMatchObject({ phase: 'done', result: 'left', winners: [] });
    const set = isles.start({ mode: 'base' }, ctx(3))!.state;
    let after = isles.sync(set, ctx(ids.slice(0, 3).filter((id) => id !== set.seats[set.turn]!.id))).state;
    expect(after.phase).toBe('place');
    expect(after.seats[after.turn]!.out).toBe(false);
    after = isles.sync(after, ctx(3)).state;
    expect(after.seats.filter((o) => o.out)).toHaveLength(1);
  });
});

describe('Inselreich, große Insel', () => {
  it('lässt nach jedem Zug die Person drei Plätze weiter bauen, aber nicht handeln', () => {
    const s = ready('big', 6);
    const pair = go(s, 'a', { type: 'end' })!;
    expect(pair).toMatchObject({ phase: 'pair', builder: 'd' });
    give(pair, 'd', { bamboo: 1, clay: 1 });
    expect(go(pair, 'a', { type: 'end' })).toBeNull();
    expect(go(pair, 'd', { type: 'offer', to: null, give: { clay: 1 }, want: { ore: 1 } })).toBeNull();
    const built = go(pair, 'd', { type: 'build', what: 'road', at: geoOf('big').edges.findIndex((_, e) => canRoad(pair, seat(pair, 'd'), e)) })!;
    expect(go(built, 'd', { type: 'end' })).toMatchObject({ phase: 'roll', turn: 1, builder: null });
  });
});

describe('Inselreich, Seefahrt', () => {
  it('baut Schiffe nur am Wasser und nicht am Piraten, und verlegt das offene Ende einmal', () => {
    const s = ready('sea', 3);
    const geo = geoOf('sea');
    const a = seat(s, 'a');
    const coast = geo.spots.findIndex((spot, i) => spot.isle === 0 && openSpot(s, i) && spot.edges.some((e) => !geo.edges[e]!.land) && spot.edges.some((e) => geo.edges[e]!.sea));
    a.towns.push(coast);
    s.pirate = null;
    give(s, 'a', { bamboo: 3, silk: 3 });
    const at = geo.spots[coast]!.edges.find((e) => !geo.edges[e]!.land)!;
    expect(canShip(s, a, at)).toBe(true);
    expect(canRoad(s, a, at)).toBe(false);
    expect(canShip({ ...s, pirate: geo.edges[at]!.tiles[0]! }, a, at)).toBe(false);
    const ship = go({ ...s, pirate: null }, 'a', { type: 'build', what: 'ship', at })!;
    // Gerade erst gebaut, bleibt also liegen.
    const old = { ...ship, freshShips: [] };
    const o = seat(old, 'a');
    expect(looseShips(old, o)).toEqual([at]);
    const to = shipGoals(old, o, at)[0]!;
    expect(go(ship, 'a', { type: 'sail', from: at, to })).toBeNull();
    const sailed = go(old, 'a', { type: 'sail', from: at, to })!;
    expect(seat(sailed, 'a').ships).toEqual([to]);
    expect(go(sailed, 'a', { type: 'sail', from: to, to: at })).toBeNull();
  });

  it('belohnt das erste Dorf auf jeder fremden Insel und lässt bei Gold wählen', () => {
    const s = ready('sea', 3);
    const geo = geoOf('sea');
    const a = seat(s, 'a');
    const spots = geo.spots.flatMap((x, i) => (x.isle === 1 ? [i] : []));
    a.ships = [geo.spots[spots[0]!]!.edges[0]!];
    give(s, 'a', { bamboo: 2, clay: 2, silk: 2, rice: 2 });
    const one = go(s, 'a', { type: 'build', what: 'town', at: spots[0]! })!;
    expect(isles.view(one, 'b').seats[0]).toMatchObject({ isles: 1, points: 2 + 1 + 2 });
    const far = spots.find((i) => openSpot(one, i))!;
    seat(one, 'a').ships.push(geo.spots[far]!.edges[0]!);
    expect(isles.view(go(one, 'a', { type: 'build', what: 'town', at: far })!, 'b').seats[0]!.points).toBe(6);
    const gold = s.tiles.findIndex((x) => x.kind === 'gold');
    Object.assign(s, { phase: 'roll' });
    const number = s.tiles[gold]!.number!;
    s.tiles.forEach((x, i) => { if (i !== gold && x.number === number) x.number = 99; });
    a.towns = [geo.tiles[gold]!.spots[0]!];
    const thrown = go(s, 'a', { type: 'roll' }, dice(...(number > 7 ? [6, number - 6] : [1, number - 1])))!;
    expect(thrown).toMatchObject({ phase: 'gold', owed: { a: 1 } });
    expect(go(thrown, 'a', { type: 'gold', goods: { paper: 1 } })).toBeNull();
    expect(go(thrown, 'a', { type: 'gold', goods: { ore: 1 } })!.phase).toBe('main');
  });
});

describe('Inselreich, Mauern und Wächter', () => {
  const rich = { bamboo: 5, clay: 5, silk: 5, rice: 5, ore: 5, paper: 5, cloth: 5, coin: 5 };

  it('beginnt mit Dorf und Stadt, ohne Schriftrollen', () => {
    const s = ready('guards', 3);
    for (const o of s.seats) expect([o.towns.length, o.cities.length]).toEqual([1, 1]);
    give(s, 'a', rich);
    expect(go(s, 'a', { type: 'scroll' })).toBeNull();
  });

  it('baut Stufen aus und vergibt den Palast an die erste Stufe 4, Stufe 5 nimmt ihn ab', () => {
    const s = ready('guards', 3);
    give(s, 'a', rich);
    const first = go(s, 'a', { type: 'improve', track: 'trade' })!;
    expect([seat(first, 'a').tracks.trade, seat(first, 'a').hand.cloth]).toEqual([1, 4]);
    seat(s, 'b').tracks.trade = 4;
    seat(s, 'b').palaces = [{ track: 'trade', at: seat(s, 'b').cities[0]! }];
    seat(s, 'a').tracks.trade = 4;
    const five = go(s, 'a', { type: 'improve', track: 'trade' })!;
    expect([seat(five, 'a').palaces.length, seat(five, 'b').palaces.length]).toEqual([1, 0]);
    expect(rateOf(five, seat(five, 'a'), 'coin')).toBe(2);
    expect(go(five, 'a', { type: 'improve', track: 'trade' })).toBeNull();
  });

  it('wehrt Angreifer ab oder verliert eine Stadt', () => {
    const s = ready('guards', 3, 'roll');
    s.raid.at = 6;
    const attack = () => dice(1, 1, 1);
    const lost = go(s, 'a', { type: 'roll' }, attack())!;
    expect(lost.raid).toEqual({ at: 0, done: 1 });
    for (const o of lost.seats) expect([o.towns.length, o.cities.length]).toEqual([2, 0]);
    seat(s, 'b').guards = [{ at: 0, level: 3, active: true, fresh: false }];
    const held = go(s, 'a', { type: 'roll' }, attack())!;
    expect([seat(held, 'b').defended, seat(held, 'b').guards[0]!.active, seat(held, 'a').cities.length]).toEqual([1, false, 1]);
    // Zu schwach: Nur wer am wenigsten beiträgt, verliert etwas. Ein Palast schützt.
    seat(s, 'b').guards[0]!.level = 1;
    seat(s, 'c').palaces = [{ track: 'court', at: seat(s, 'c').cities[0]! }];
    const weak = go(s, 'a', { type: 'roll' }, attack())!;
    expect(weak.seats.map((o) => o.cities.length)).toEqual([0, 1, 1]);
  });

  it('hält den Räuber bis zum ersten Angriff zu Hause', () => {
    const s = ready('guards', 3, 'roll');
    expect(go(s, 'a', { type: 'roll' }, dice(3, 4, 4))!.phase).toBe('main');
    s.raid.done = 1;
    expect(go(s, 'a', { type: 'roll' }, dice(3, 4, 4))!.phase).toBe('robber');
  });

  it('weckt, stärkt und bewegt Wächter, verdrängt schwächere', () => {
    const s = ready('guards', 3);
    const geo = geoOf('guards');
    const a = seat(s, 'a');
    give(s, 'a', rich);
    const { a: x, b: y } = geo.edges[a.roads[0]!]!;
    const free = a.towns.includes(x) || a.cities.includes(x) ? y : x;
    const put = go(s, 'a', { type: 'build', what: 'guard', at: free })!;
    const awake = go(put, 'a', { type: 'wake', at: free })!;
    expect(go(awake, 'a', { type: 'wake', at: free })).toBeNull();
    const strong = go(go(awake, 'a', { type: 'train', at: free })!, 'a', { type: 'train', at: free });
    expect(strong).toBeNull();
    const two = go(awake, 'a', { type: 'train', at: free })!;
    const next = geo.spots[free]!.edges.find((e) => canRoad(two, seat(two, 'a'), e))!;
    seat(two, 'a').roads.push(next);
    const goal = geo.edges[next]!.a === free ? geo.edges[next]!.b : geo.edges[next]!.a;
    seat(two, 'b').guards = [{ at: goal, level: 1, active: false, fresh: false }];
    expect(marches(two, seat(two, 'a'), free)).toContain(goal);
    expect(go(two, 'a', { type: 'march', from: free, to: goal })).toBeNull();
    seat(two, 'a').guards[0]!.fresh = false;
    const moved = go(two, 'a', { type: 'march', from: free, to: goal })!;
    expect(seat(moved, 'a').guards[0]).toMatchObject({ at: goal, active: false });
    expect(seat(moved, 'b').guards).toEqual([]);
  });

  it('zieht Ausbaukarten nach Farbe und Würfel, Punkte werden sofort gezeigt', () => {
    const s = ready('guards', 3, 'roll');
    seat(s, 'b').tracks.craft = 1;
    s.decks.craft = ['water'];
    const craft = 4;
    expect(seat(go(s, 'a', { type: 'roll' }, dice(1, 2, craft))!, 'b').progress).toEqual(['water']);
    expect(seat(go(s, 'a', { type: 'roll' }, dice(1, 3, craft))!, 'b').progress).toEqual([]);
    s.decks.craft = ['print'];
    const shown = isles.view(go(s, 'a', { type: 'roll' }, dice(1, 1, craft))!, 'c').seats[1]!;
    expect([shown.points, shown.progress]).toEqual([4, 0]);
  });

  it('kennt jede Ausbaukarte und verliert dabei keine Karte', () => {
    const played = new Set<Progress>();
    for (const card of Object.keys(PROGRESS) as Progress[]) {
      const s = ready('guards', 3);
      for (const id of ['a', 'b', 'c']) give(s, id, { bamboo: 3, silk: 3, ore: 3, rice: 3, coin: 2 });
      const [a, b] = [seat(s, 'a'), seat(s, 'b')];
      a.progress = [card];
      b.defended = 3;
      b.progress = ['drum'];
      b.guards = [{ at: geoOf('guards').spots.findIndex((_, i) => openSpot(s, i)), level: 1, active: true, fresh: false }];
      a.guards = [{ at: 53, level: 1, active: false, fresh: false }];
      a.tracks.craft = 1;
      give(s, 'a', { paper: 1 });
      s.raid.done = 1;
      if (card === 'stars') s.phase = 'roll';
      // Gold und Reis müssen neben den eigenen Häusern liegen.
      const near = geoOf('guards').spots[a.cities[0]!]!.tiles;
      s.tiles[near[0]!]!.kind = 'rice';
      s.tiles[near[1]!]!.kind = 'ore';
      const at = card === 'mason' ? a.cities[0]! : card === 'healer' ? a.towns[0]! : card === 'bribe' ? b.guards[0]!.at : card === 'dealer' ? near[0]! : geoOf('guards').spots[b.cities[0]!]!.tiles.find((i) => i !== s.robber)!;
      const good: Good = card === 'fair' ? 'coin' : 'ore';
      const next = go(s, 'a', { type: 'play', card, with: { at, good, to: 'b', track: 'craft', dice: [2, 2] } });
      if (card === 'print' || card === 'charter') {
        expect(next).toBeNull();
        continue;
      }
      expect(next, card).not.toBeNull();
      expect(seat(next!, 'a').progress, card).toEqual(card === 'spy' ? ['drum'] : []);
      for (const g of GOODS) expect(cards(next!, g), card).toBe(cards(s, g));
      for (const o of next!.seats) expect(covers(o.hand, emptyHand())).toBe(true);
      played.add(card);
    }
    expect(played.size).toBe(Object.keys(PROGRESS).length - 2);
  });
});

it('weist Unsinn ab', () => {
  for (const bad of [null, {}, { type: 'build', what: 'castle', at: 1 }, { type: 'build', what: 'road', at: -1 }, { type: 'discard', goods: { gold: 1 } }, { type: 'discard', goods: { ore: -1 } }, { type: 'offer', to: null, give: {}, want: { ore: 1 } }, { type: 'play', card: 'toString', with: {} }, { type: 'play', card: 'point', with: {} }, { type: 'robber', at: 1 }]) expect(isles.parseMove(bad)).toBeNull();
});
