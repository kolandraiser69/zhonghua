import {
  ARMY_MIN, BUILDS, canBuild, canChase, canRoad, canShip, canTrain, COSTS, covers, emptyHand, geoOf, GOODS, guardAt, HAND_LIMIT, ISLE_BONUS, ISLES_GOAL, ISLES_MODES, ISLES_SEATS, looseShips, marches, openSpot, pipsOf, portsOf, PROGRESS, PROGRESS_MAX,
  RAID_STEPS, rateOf, RAW, ROUTE_MIN, routeOf, shipGoals, sumOf, TRACK_TOP, TRACK_WARE, TRACKS, victimsAt, WARES,
  type Build, type Good, type Hand, type IslesBoard, type IslesLog, type IslesMode, type IslesOffer, type IslesPhase, type IslesView, type Progress, type Raw, type Realm, type Scroll, type Some, type TileKind, type Track, type Ware,
} from '../isles.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Owner extends Realm {
  hand: Hand;
  scrolls: { kind: Scroll; bought: number }[];
  watches: number;
  progress: Progress[];
  /** Punkte aus Karten wie Druck und Urkunde. */
  honours: number;
  defended: number;
  isles: number[];
  out: boolean;
}
export interface IslesState extends Omit<IslesBoard, 'seats'> {
  goal: number;
  seats: Owner[];
  phase: IslesPhase;
  round: number;
  step: number;
  turn: number;
  /** Zählt die Züge, damit eine Schriftrolle erst im nächsten gilt. */
  turns: number;
  builder: string | null;
  order: number[];
  placed: number | null;
  first: number;
  dice: [number, number] | null;
  event: IslesView['event'];
  rolls: number;
  gains: Record<string, Some>;
  owed: Record<string, number>;
  free: number;
  /** Wohin es nach dem Räuber weitergeht. */
  back: 'roll' | 'main';
  bank: Hand;
  deck: Scroll[];
  decks: Record<Track, Progress[]>;
  raid: { at: number; done: number };
  route: string | null;
  army: string | null;
  fleet: Good | null;
  sailed: boolean;
  freshShips: number[];
  playedScroll: boolean;
  fixed: [number, number] | null;
  offers: IslesOffer[];
  offered: number;
  log: IslesLog[];
  result: IslesView['result'];
}
interface Play {
  good?: Good | undefined;
  goods?: Some | undefined;
  to?: string | undefined;
  at?: number | undefined;
  track?: Track | undefined;
  dice?: [number, number] | undefined;
}
export type IslesMove =
  | { type: 'roll' | 'end' | 'scroll' | 'next' }
  | { type: 'build'; what: Build; at: number }
  | { type: 'discard' | 'gold'; goods: Some }
  | { type: 'robber'; at: number; from: string | null }
  | { type: 'play'; card: Scroll | Progress; with: Play }
  | { type: 'bank'; give: Good; want: Good }
  | { type: 'offer'; to: string | null; give: Some; want: Some }
  | { type: 'accept' | 'decline'; offer: number }
  | { type: 'sail' | 'march'; from: number; to: number }
  | { type: 'wake' | 'train' | 'chase'; at: number }
  | { type: 'improve'; track: Track };

const TERRAIN: Record<'base' | 'big' | 'main' | 'isles', TileKind[]> = (() => {
  const many = (counts: Partial<Record<TileKind, number>>) => Object.entries(counts).flatMap(([kind, n]) => Array.from({ length: n }, () => kind as TileKind));
  return {
    base: many({ bamboo: 4, silk: 4, rice: 4, clay: 3, ore: 3, desert: 1 }),
    big: many({ bamboo: 6, silk: 6, rice: 6, clay: 5, ore: 5, desert: 2 }),
    main: many({ bamboo: 4, silk: 4, rice: 4, clay: 3, ore: 2, desert: 1 }),
    isles: many({ gold: 2, ore: 2, clay: 1, rice: 1, silk: 1 }),
  };
})();
const NUMBERS: Record<'base' | 'big' | 'sea', number[]> = {
  base: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
  big: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12],
  sea: [2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
};
const DECK: Record<'small' | 'big', Record<Scroll, number>> = {
  small: { watch: 14, point: 5, roads: 2, plenty: 2, monopoly: 2 },
  big: { watch: 20, point: 5, roads: 3, plenty: 3, monopoly: 3 },
};
const CITY_WARE: Partial<Record<TileKind, Ware>> = { bamboo: 'paper', silk: 'cloth', ore: 'coin' };
const RAID_DIE: readonly (Track | 'raid')[] = ['raid', 'raid', 'raid', ...TRACKS];

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const alive = (s: IslesState) => s.seats.filter((o) => !o.out);
const active = (s: IslesState): Owner => s.seats[s.turn]!;
const pick = <T>(list: readonly T[], ctx: Ctx): T => list[ctx.random(list.length)]!;
function shuffled<T>(list: readonly T[], ctx: Ctx): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = ctx.random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
function note(s: IslesState, id: string, type: IslesLog['type'], extra: Partial<IslesLog> = {}): void {
  s.log = [...s.log, { n: (s.log.at(-1)?.n ?? 0) + 1, id, type, ...extra }].slice(-16);
}

/** Felder und Zahlen mischen, bis nirgends 6 und 8 nebeneinander liegen und Gold keine davon hat. */
function deal(mode: IslesMode, ctx: Ctx): IslesBoard['tiles'] {
  const geo = geoOf(mode);
  const next = geo.tiles.map((tile) => [...new Set(tile.spots.flatMap((at) => geo.spots[at]!.tiles))]);
  for (;;) {
    const pools = mode === 'sea' ? [shuffled(TERRAIN.main, ctx), shuffled(TERRAIN.isles, ctx)] : [shuffled(mode === 'big' ? TERRAIN.big : TERRAIN.base, ctx)];
    const numbers = shuffled(NUMBERS[mode === 'guards' ? 'base' : mode], ctx);
    const tiles = geo.tiles.map(({ isle }) => {
      if (isle === null) return { kind: 'sea' as const, number: null };
      const kind = pools[isle === 0 ? 0 : 1]!.pop()!;
      return { kind, number: kind === 'desert' ? null : numbers.pop()! };
    });
    const hot = (i: number) => tiles[i]!.number === 6 || tiles[i]!.number === 8;
    if (tiles.every((tile, i) => !hot(i) || (tile.kind !== 'gold' && !next[i]!.some((j) => j !== i && hot(j))))) return tiles;
  }
}

function begin(mode: IslesMode, ids: string[], first: number, round: number, ctx: Ctx): IslesState {
  const geo = geoOf(mode);
  const tiles = deal(mode, ctx);
  const kinds = shuffled(portsOf(mode), ctx);
  const around = ids.map((_, i) => (first + i) % ids.length);
  const size = mode === 'big' ? 24 : 19;
  return {
    mode, goal: ISLES_GOAL[mode], tiles, ports: geo.docks.map((edge, i) => ({ edge, kind: kinds[i]! })),
    robber: tiles.findIndex((x) => x.kind === 'desert'), pirate: mode === 'sea' ? pick(tiles.flatMap((x, i) => (x.kind === 'sea' ? [i] : [])), ctx) : null, dealer: null,
    seats: ids.map((id, token) => ({
      id, token, roads: [], ships: [], towns: [], cities: [], walls: [], palaces: [], guards: [], tracks: { craft: 0, trade: 0, court: 0 },
      hand: emptyHand(), scrolls: [], watches: 0, progress: [], honours: 0, defended: 0, isles: [], out: false,
    })),
    phase: 'place', round, step: 0, turn: first, turns: 0, builder: null, order: [...around, ...around.toReversed()], placed: null, first,
    dice: null, event: null, rolls: 0, gains: {}, owed: {}, free: 0, back: 'main',
    bank: Object.fromEntries(GOODS.map((g) => [g, (WARES as readonly Good[]).includes(g) ? 12 : size])) as Hand,
    deck: mode === 'guards' ? [] : shuffled(Object.entries(DECK[mode === 'big' ? 'big' : 'small']).flatMap(([kind, n]) => Array.from({ length: n }, () => kind as Scroll)), ctx),
    decks: Object.fromEntries(TRACKS.map((track) => [track, mode !== 'guards' ? [] : shuffled(Object.entries(PROGRESS).flatMap(([id, card]) => (card.track === track ? Array.from({ length: card.count }, () => id as Progress) : [])), ctx)])) as Record<Track, Progress[]>,
    raid: { at: 0, done: 0 }, route: null, army: null, fleet: null, sailed: false, freshShips: [], playedScroll: false, fixed: null, offers: [], offered: 0, log: [], result: null,
  };
}

/** Karten wandern zwischen Bank und Hand. */
function gain(s: IslesState, o: Owner, goods: Some): Some {
  const got: Some = {};
  for (const g of GOODS) {
    const n = Math.min(goods[g] ?? 0, s.bank[g]);
    if (n <= 0) continue;
    s.bank[g] -= n;
    o.hand[g] += n;
    got[g] = n;
  }
  return got;
}
function spend(s: IslesState, o: Owner, goods: Some): void {
  for (const g of GOODS) {
    o.hand[g] -= goods[g] ?? 0;
    s.bank[g] += goods[g] ?? 0;
  }
}
function swap(from: Owner, to: Owner, good: Good, n: number): void {
  from.hand[good] -= n;
  to.hand[good] += n;
}
/** Eine zufällige Karte, gleich wahrscheinlich aus der ganzen Hand. */
function drawFrom(o: Owner, ctx: Ctx, only: readonly Good[] = GOODS): Good | null {
  const all = only.flatMap((g) => Array.from({ length: o.hand[g] }, () => g));
  return all.length ? pick(all, ctx) : null;
}

const openPoints = (s: IslesState, o: Owner): number =>
  o.towns.length + o.cities.length * 2 + o.palaces.length * 2 + o.defended + o.honours + o.isles.length * ISLE_BONUS + (s.route === o.id ? 2 : 0) + (s.army === o.id ? 2 : 0) + (s.dealer?.id === o.id ? 1 : 0);
const allPoints = (s: IslesState, o: Owner): number => openPoints(s, o) + o.scrolls.filter((x) => x.kind === 'point').length;

function finish(s: IslesState, result: 'finished' | 'left'): void {
  Object.assign(s, { phase: 'done', result, builder: null, offers: [], owed: {}, free: 0 });
  s.step++;
}
/** Gewinnen kann nur, wer am Zug ist. */
function check(s: IslesState): void {
  if (s.phase === 'done' || s.phase === 'place') return;
  const o = active(s);
  if (!o.out && allPoints(s, o) >= s.goal) finish(s, 'finished');
}

function updateRoute(s: IslesState): void {
  const long = alive(s).map((o) => ({ id: o.id, n: routeOf(s, o) }));
  const best = Math.max(...long.map((x) => x.n));
  const top = long.filter((x) => x.n === best);
  const before = s.route;
  if (best < ROUTE_MIN) s.route = null;
  else if (!top.some((x) => x.id === s.route)) s.route = top.length === 1 ? top[0]!.id : null;
  if (s.route && s.route !== before) note(s, s.route, 'route', { amount: best });
}
const tidy = (s: IslesState): void => {
  s.offers = s.offers.filter((offer) => covers(s.seats.find((o) => o.id === offer.from)!.hand, offer.give));
};

function goTo(s: IslesState, phase: IslesPhase): void {
  s.phase = phase;
  s.step++;
}
function beginTurn(s: IslesState, turn: number): void {
  Object.assign(s, { turn, builder: null, dice: null, event: null, gains: {}, owed: {}, free: 0, fleet: null, sailed: false, freshShips: [], playedScroll: false, fixed: null, offers: [] });
  s.turns++;
  for (const g of active(s).guards) g.fresh = false;
  goTo(s, 'roll');
}
const after = (s: IslesState, from: number): number => {
  let turn = from;
  do turn = (turn + 1) % s.seats.length;
  while (s.seats[turn]!.out);
  return turn;
};
function endTurn(s: IslesState): void {
  const here = alive(s);
  // Große Insel: Die Person drei Plätze weiter darf zwischendurch bauen.
  if (s.phase !== 'pair' && s.mode === 'big' && here.length >= 5) {
    const at = here.indexOf(active(s));
    s.builder = here[(at + 3) % here.length]!.id;
    s.offers = [];
    return goTo(s, 'pair');
  }
  beginTurn(s, after(s, s.turn));
}

/** Nach jedem gesetzten Stein des Aufbaus. */
function nextPlace(s: IslesState): void {
  s.placed = null;
  s.order.shift();
  while (s.order.length && s.seats[s.order[0]!]!.out) s.order.shift();
  if (s.order.length) {
    s.turn = s.order[0]!;
    s.step++;
  } else beginTurn(s, s.seats[s.first]!.out ? after(s, s.first) : s.first);
}
const secondHalf = (s: IslesState): boolean => s.order.length <= s.seats.length;

function setUp(s: IslesState, o: Owner, what: Build, at: number): boolean {
  const geo = geoOf(s.mode);
  if (s.placed === null) {
    if (what !== 'town' || !openSpot(s, at) || geo.spots[at]!.isle !== 0) return false;
    // Mit Mauern und Wächtern beginnt man mit einem Dorf und einer Stadt.
    if (secondHalf(s) && s.mode === 'guards') o.cities.push(at);
    else o.towns.push(at);
    s.placed = at;
    s.step++;
    return true;
  }
  if (!geo.spots[s.placed]!.edges.includes(at)) return false;
  if (what === 'road' && canRoad(s, o, at)) o.roads.push(at);
  else if (what === 'ship' && canShip(s, o, at)) o.ships.push(at);
  else return false;
  if (secondHalf(s)) {
    const goods: Some = {};
    for (const i of geo.spots[s.placed]!.tiles) {
      const { kind } = s.tiles[i]!;
      if ((RAW as readonly TileKind[]).includes(kind)) goods[kind as Raw] = (goods[kind as Raw] ?? 0) + 1;
    }
    gain(s, o, goods);
  }
  nextPlace(s);
  return true;
}

function build(s: IslesState, o: Owner, what: Build, at: number): boolean {
  const free = s.free > 0 && (what === 'road' || what === 'ship');
  if (s.free > 0 && !free) return false;
  if (!canBuild(s, o, what, at) || (!free && !covers(o.hand, COSTS[what]))) return false;
  if (free) s.free--;
  else spend(s, o, COSTS[what]);
  if (what === 'road') o.roads.push(at);
  if (what === 'ship') {
    o.ships.push(at);
    s.freshShips.push(at);
  }
  if (what === 'city') {
    o.towns = o.towns.filter((x) => x !== at);
    o.cities.push(at);
  }
  if (what === 'wall') o.walls.push(at);
  if (what === 'guard') o.guards.push({ at, level: 1, active: false, fresh: true });
  note(s, o.id, 'build', { what });
  if (what === 'town') {
    o.towns.push(at);
    const isle = geoOf(s.mode).spots[at]!.isle!;
    if (isle !== 0 && !o.isles.includes(isle)) {
      o.isles.push(isle);
      note(s, o.id, 'isle', { amount: ISLE_BONUS });
    }
  }
  if (free && !anyRoute(s, o)) s.free = 0;
  updateRoute(s);
  return true;
}
const anyRoute = (s: IslesState, o: Owner): boolean => geoOf(s.mode).edges.some((_, e) => canRoad(s, o, e) || canShip(s, o, e));

/** Erträge. Reicht die Bank nicht für alle, bekommt niemand diese Karte, außer es trifft nur eine Person. */
function produce(s: IslesState, n: number): void {
  const geo = geoOf(s.mode);
  const due = new Map(alive(s).map((o) => [o, {} as Some]));
  const gold: Record<string, number> = {};
  s.tiles.forEach((tile, i) => {
    if (tile.number !== n || i === s.robber) return;
    for (const at of geo.tiles[i]!.spots) {
      for (const [o, goods] of due) {
        const size = o.towns.includes(at) ? 1 : o.cities.includes(at) ? 2 : 0;
        if (size === 0) continue;
        if (tile.kind === 'gold') {
          gold[o.id] = (gold[o.id] ?? 0) + size;
          continue;
        }
        const kind = tile.kind as Raw;
        const ware = s.mode === 'guards' && size === 2 ? CITY_WARE[kind] : undefined;
        goods[kind] = (goods[kind] ?? 0) + (ware ? 1 : size);
        if (ware) goods[ware] = (goods[ware] ?? 0) + 1;
      }
    }
  });
  for (const g of GOODS) {
    const wanting = [...due].filter(([, goods]) => goods[g]);
    if (wanting.length > 1 && wanting.reduce((sum, [, goods]) => sum + goods[g]!, 0) > s.bank[g]) for (const [, goods] of wanting) delete goods[g];
  }
  for (const [o, goods] of due) {
    const got = gain(s, o, goods);
    if (sumOf(got) > 0) s.gains[o.id] = got;
    // Das dritte Handwerk hilft, wenn die Würfel nichts bringen.
    else if (o.tracks.craft >= 3 && !gold[o.id]) gold[o.id] = 1;
  }
  const left = RAW.reduce((sum, g) => sum + s.bank[g], 0);
  if (Object.keys(gold).length && left >= Object.values(gold).reduce((a, b) => a + b, 0)) {
    s.owed = gold;
    goTo(s, 'gold');
  } else goTo(s, 'main');
  if (!Object.keys(s.gains).length && !Object.keys(gold).length) note(s, active(s).id, 'nothing');
}

function afterSeven(s: IslesState): void {
  s.back = 'main';
  // Solange die Angreifer noch nie da waren, bleibt der Räuber zu Hause.
  goTo(s, s.mode === 'guards' && s.raid.done === 0 ? 'main' : 'robber');
}

function drawProgress(s: IslesState, o: Owner, track: Track): void {
  if (o.progress.length >= PROGRESS_MAX) return;
  const card = s.decks[track].pop();
  if (!card) return;
  note(s, o.id, 'draw', { what: track });
  if (card === 'print' || card === 'charter') {
    o.honours++;
    note(s, o.id, 'play', { what: card });
  } else o.progress.push(card);
}
const fromTurn = (s: IslesState): Owner[] => [...s.seats.slice(s.turn), ...s.seats.slice(0, s.turn)].filter((o) => !o.out);
const valueOf = (s: IslesState, at: number): number => geoOf(s.mode).spots[at]!.tiles.reduce((sum, i) => sum + pipsOf(s.tiles[i]!.number), 0);

function raid(s: IslesState, ctx: Ctx): void {
  const here = alive(s);
  const attack = s.seats.reduce((n, o) => n + o.cities.length, 0);
  const strength = (o: Owner) => o.guards.filter((g) => g.active).reduce((n, g) => n + g.level, 0);
  const defence = here.reduce((n, o) => n + strength(o), 0);
  s.raid = { at: 0, done: s.raid.done + 1 };
  if (defence >= attack) {
    const best = Math.max(...here.map(strength));
    const heroes = best === 0 ? [] : here.filter((o) => strength(o) === best);
    if (heroes.length === 1) {
      heroes[0]!.defended++;
      note(s, heroes[0]!.id, 'raidWon', { amount: 1 });
    } else for (const o of heroes) {
      note(s, o.id, 'raidTie');
      drawProgress(s, o, pick(TRACKS, ctx));
    }
  } else {
    const open = (o: Owner) => o.cities.filter((at) => !o.palaces.some((p) => p.at === at));
    const bare = here.filter((o) => open(o).length > 0);
    const worst = Math.min(...bare.map(strength));
    for (const o of bare.filter((x) => strength(x) === worst)) {
      // Es trifft die Stadt mit dem kleinsten Ertrag.
      const at = open(o).sort((a, b) => valueOf(s, a) - valueOf(s, b) || a - b)[0]!;
      o.cities = o.cities.filter((x) => x !== at);
      o.walls = o.walls.filter((x) => x !== at);
      o.towns.push(at);
      note(s, o.id, 'raidLost');
    }
  }
  for (const o of s.seats) for (const g of o.guards) g.active = false;
}

function roll(s: IslesState, ctx: Ctx): void {
  s.dice = s.fixed ?? [ctx.random(6) + 1, ctx.random(6) + 1];
  s.fixed = null;
  s.rolls++;
  const n = s.dice[0] + s.dice[1];
  note(s, active(s).id, 'roll', { amount: n });
  if (s.mode === 'guards') {
    s.event = RAID_DIE[ctx.random(6)]!;
    if (s.event === 'raid') {
      if (++s.raid.at >= RAID_STEPS) raid(s, ctx);
    } else {
      // Der zweite Würfel entscheidet, wie weit man dafür sein muss.
      const track = s.event;
      for (const o of fromTurn(s)) if (o.tracks[track] > 0 && s.dice[1] <= o.tracks[track] + 1) drawProgress(s, o, track);
    }
    updateRoute(s);
  }
  if (n !== 7) return produce(s, n);
  for (const o of alive(s)) {
    const cards = sumOf(o.hand);
    if (cards > HAND_LIMIT + o.walls.length * 2) s.owed[o.id] = Math.floor(cards / 2);
  }
  if (Object.keys(s.owed).length) goTo(s, 'discard');
  else afterSeven(s);
}

function rob(s: IslesState, o: Owner, from: string, ctx: Ctx): void {
  const victim = s.seats.find((x) => x.id === from)!;
  const good = drawFrom(victim, ctx);
  if (!good) return;
  swap(victim, o, good, 1);
  note(s, o.id, 'robbed', { to: from, secret: good });
}
const countIn = (s: IslesState) => (id: string) => sumOf(s.seats.find((o) => o.id === id)!.hand);

function robber(s: IslesState, o: Owner, at: number, from: string | null, ctx: Ctx): boolean {
  const tile = s.tiles[at];
  if (!tile || at === s.robber || at === s.pirate) return false;
  const victims = victimsAt(s, o.id, at, countIn(s));
  if (from === null ? victims.length > 0 : !victims.includes(from)) return false;
  if (tile.kind === 'sea') s.pirate = at;
  else s.robber = at;
  note(s, o.id, tile.kind === 'sea' ? 'pirate' : 'robber');
  if (from) rob(s, o, from, ctx);
  return true;
}

function improve(s: IslesState, o: Owner, track: Track, price: number): boolean {
  const level = o.tracks[track] + 1;
  const cost = { [TRACK_WARE[track]]: price };
  if (level > TRACK_TOP || o.cities.length === 0 || !covers(o.hand, cost)) return false;
  const holder = s.seats.find((x) => x.palaces.some((p) => p.track === track));
  // Den Palast bekommt, wer zuerst Stufe 4 hat. Stufe 5 nimmt ihn jemandem mit Stufe 4 ab.
  const wins = level >= 4 && holder !== o && (!holder || (level === 5 && holder.tracks[track] < 5));
  const site = o.cities.filter((at) => !o.palaces.some((p) => p.at === at)).sort((a, b) => valueOf(s, b) - valueOf(s, a) || a - b)[0];
  if (wins && site === undefined) return false;
  spend(s, o, cost);
  o.tracks[track] = level;
  note(s, o.id, 'improve', { what: track, amount: level });
  if (wins) {
    if (holder) holder.palaces = holder.palaces.filter((p) => p.track !== track);
    o.palaces.push({ track, at: site! });
    note(s, o.id, 'palace', { what: track });
  }
  return true;
}

function playScroll(s: IslesState, o: Owner, card: Scroll, w: Play): boolean {
  const index = o.scrolls.findIndex((x) => x.kind === card && x.bought < s.turns);
  if (index < 0 || card === 'point' || s.playedScroll || (s.phase === 'roll' && card !== 'watch')) return false;
  if (card === 'watch') {
    o.watches++;
    s.back = s.phase === 'roll' ? 'roll' : 'main';
  }
  if (card === 'roads') {
    if (!anyRoute(s, o)) return false;
    s.free = 2;
  }
  if (card === 'plenty') {
    if (!w.goods || sumOf(w.goods) !== 2 || !RAW.every((g) => (w.goods![g] ?? 0) <= s.bank[g]) || WARES.some((g) => w.goods![g])) return false;
    gain(s, o, w.goods);
  }
  let taken = 0;
  if (card === 'monopoly') {
    const good = RAW.find((g) => g === w.good);
    if (!good) return false;
    for (const other of s.seats) {
      if (other === o) continue;
      taken += other.hand[good];
      swap(other, o, good, other.hand[good]);
    }
  }
  o.scrolls.splice(index, 1);
  s.playedScroll = true;
  note(s, o.id, 'play', { what: card, ...(card === 'monopoly' ? { amount: taken } : {}) });
  if (card === 'watch') {
    const holder = s.seats.find((x) => x.id === s.army);
    if (o.watches >= ARMY_MIN && o.watches > (holder?.watches ?? 0) && holder !== o) {
      s.army = o.id;
      note(s, o.id, 'army', { amount: o.watches });
    }
    goTo(s, 'robber');
  }
  return true;
}

function playProgress(s: IslesState, o: Owner, card: Progress, w: Play, ctx: Ctx): boolean {
  const index = o.progress.indexOf(card);
  // „Sterne“ bestimmt den Wurf und geht darum nur davor, alles andere danach.
  if (index < 0 || (s.phase === 'roll') !== (card === 'stars')) return false;
  const geo = geoOf(s.mode);
  const others = alive(s).filter((x) => x !== o);
  const target = others.find((x) => x.id === w.to);
  const ahead = others.filter((x) => openPoints(s, x) > openPoints(s, o));
  const near = (kind: TileKind) => s.tiles.filter((tile, i) => tile.kind === kind && geo.tiles[i]!.spots.some((at) => o.towns.includes(at) || o.cities.includes(at))).length;
  let amount: number | undefined;
  switch (card) {
    case 'paths':
      if (!anyRoute(s, o)) return false;
      s.free = 2;
      break;
    case 'water':
    case 'tunnel': {
      const kind = card === 'water' ? 'rice' : 'ore';
      amount = near(kind) * 2;
      if (amount === 0) return false;
      gain(s, o, { [kind]: amount });
      break;
    }
    case 'forge': {
      const able = o.guards.filter((g) => canTrain(o, g)).sort((a, b) => b.level - a.level);
      if (!able.length) return false;
      let left = 2;
      for (const g of able) if (left > 0 && canTrain(o, g)) {
        g.level++;
        left--;
      }
      break;
    }
    case 'plans':
      // Ein Ausbau für eine Karte weniger.
      if (!w.track || !improve(s, o, w.track, o.tracks[w.track])) return false;
      break;
    case 'mason':
      if (w.at === undefined || !canBuild(s, o, 'wall', w.at)) return false;
      o.walls.push(w.at);
      break;
    case 'healer':
      if (w.at === undefined || !canBuild(s, o, 'city', w.at) || !covers(o.hand, { rice: 1, ore: 2 })) return false;
      spend(s, o, { rice: 1, ore: 2 });
      o.towns = o.towns.filter((x) => x !== w.at);
      o.cities.push(w.at);
      break;
    case 'stars':
      if (!w.dice) return false;
      s.fixed = w.dice;
      break;
    case 'market':
    case 'fair': {
      const good = (card === 'market' ? RAW : WARES).find((g) => g === w.good);
      if (!good) return false;
      amount = 0;
      for (const other of others) {
        const n = Math.min(other.hand[good], card === 'market' ? 2 : 1);
        swap(other, o, good, n);
        amount += n;
      }
      break;
    }
    case 'fleet':
      if (!w.good) return false;
      s.fleet = w.good;
      break;
    case 'toll':
      if (!target || !ahead.includes(target) || sumOf(target.hand) === 0) return false;
      for (let i = 0; i < 2; i++) rob(s, o, target.id, ctx);
      break;
    case 'dealer':
      if (w.at === undefined || !(RAW as readonly (TileKind | undefined)[]).includes(s.tiles[w.at]?.kind) || !geo.tiles[w.at]!.spots.some((at) => o.towns.includes(at) || o.cities.includes(at))) return false;
      s.dealer = { at: w.at, id: o.id };
      break;
    case 'drum':
      if (!o.guards.some((g) => !g.active)) return false;
      for (const g of o.guards) g.active = true;
      break;
    case 'feast':
      if (!ahead.some((x) => sumOf(x.hand) > 0)) return false;
      for (const x of ahead) for (let i = 0; i < 2; i++) rob(s, o, x.id, ctx);
      break;
    case 'riot': {
      const hit = others.filter((x) => openPoints(s, x) >= openPoints(s, o) && sumOf(x.hand) > 1);
      if (!hit.length) return false;
      for (const x of hit) for (let n = Math.floor(sumOf(x.hand) / 2); n > 0; n--) spend(s, x, { [drawFrom(x, ctx)!]: 1 });
      break;
    }
    case 'monk': {
      if (s.raid.done === 0 || w.at === undefined || !s.tiles[w.at] || w.at === s.robber) return false;
      s.robber = w.at;
      for (const id of victimsAt(s, o.id, w.at, countIn(s))) rob(s, o, id, ctx);
      break;
    }
    case 'spy': {
      if (!target || target.progress.length === 0 || o.progress.length > PROGRESS_MAX) return false;
      o.progress.push(target.progress.splice(ctx.random(target.progress.length), 1)[0]!);
      break;
    }
    case 'bribe': {
      const found = w.at === undefined ? null : guardAt(s, w.at);
      if (!found || found.realm === o || found.guard.level > 2) return false;
      found.realm.guards = found.realm.guards.filter((g) => g !== found.guard);
      break;
    }
    default:
      return false;
  }
  o.progress.splice(o.progress.indexOf(card), 1);
  note(s, o.id, 'play', { what: card, ...(target ? { to: target.id } : {}), ...(amount === undefined ? {} : { amount }) });
  updateRoute(s);
  return true;
}

function march(s: IslesState, o: Owner, from: number, to: number): boolean {
  const guard = o.guards.find((g) => g.at === from);
  if (!guard?.active || guard.fresh || !marches(s, o, from).includes(to)) return false;
  const other = guardAt(s, to);
  guard.at = to;
  guard.active = false;
  if (other) {
    // Wer verdrängt wird, weicht auf den nächsten freien Platz am eigenen Weg aus oder geht nach Hause.
    const { realm, guard: weak } = other;
    weak.at = to;
    const away = marches({ ...s, seats: s.seats.map((x) => (x === o ? { ...x, guards: [] } : x)) }, realm, to).find((at) => !guardAt(s, at));
    if (away === undefined) realm.guards = realm.guards.filter((g) => g !== weak);
    else weak.at = away;
  }
  note(s, o.id, 'march', other ? { to: other.realm.id } : {});
  updateRoute(s);
  return true;
}

/** Was nur die Person am Zug in der Hauptphase darf. */
function act(s: IslesState, o: Owner, move: IslesMove): boolean {
  switch (move.type) {
    case 'scroll': {
      if (s.deck.length === 0 || !covers(o.hand, COSTS.scroll)) return false;
      spend(s, o, COSTS.scroll);
      // Auf der großen Insel gekaufte Rollen gelten auch erst im nächsten eigenen Zug.
      o.scrolls.push({ kind: s.deck.pop()!, bought: s.turns });
      note(s, o.id, 'scroll');
      return true;
    }
    case 'bank': {
      const rate = rateOf(s, o, move.give, s.fleet);
      if (move.give === move.want || o.hand[move.give] < rate || s.bank[move.want] === 0 || (s.mode !== 'guards' && (WARES as readonly Good[]).includes(move.want))) return false;
      spend(s, o, { [move.give]: rate });
      gain(s, o, { [move.want]: 1 });
      note(s, o.id, 'bank', { what: `${move.give}:${move.want}`, amount: rate });
      return true;
    }
    case 'improve':
      return s.mode === 'guards' && improve(s, o, move.track, o.tracks[move.track] + 1);
    case 'wake': {
      const g = o.guards.find((x) => x.at === move.at);
      if (!g || g.active || !covers(o.hand, COSTS.wake)) return false;
      spend(s, o, COSTS.wake);
      Object.assign(g, { active: true, fresh: true });
      return true;
    }
    case 'train': {
      const g = o.guards.find((x) => x.at === move.at);
      if (!g || !canTrain(o, g) || !covers(o.hand, COSTS.train)) return false;
      spend(s, o, COSTS.train);
      g.level++;
      return true;
    }
    case 'march':
      return march(s, o, move.from, move.to);
    case 'chase': {
      const g = o.guards.find((x) => x.at === move.at);
      if (!g?.active || g.fresh || s.raid.done === 0 || !canChase(s, g)) return false;
      g.active = false;
      s.back = 'main';
      note(s, o.id, 'chase');
      goTo(s, 'robber');
      return true;
    }
    case 'sail': {
      if (s.sailed || s.freshShips.includes(move.from) || !looseShips(s, o).includes(move.from) || !shipGoals(s, o, move.from).includes(move.to)) return false;
      o.ships = o.ships.map((e) => (e === move.from ? move.to : e));
      s.sailed = true;
      note(s, o.id, 'sail');
      updateRoute(s);
      return true;
    }
    default:
      return false;
  }
}

/** Genau so viele Karten, wie offen sind, und nur solche, die es gibt. */
function settleOwed(s: IslesState, o: Owner, goods: Some): boolean {
  if (sumOf(goods) !== s.owed[o.id]) return false;
  if (s.phase === 'discard') {
    if (!covers(o.hand, goods)) return false;
    spend(s, o, goods);
    note(s, o.id, 'discard', { amount: sumOf(goods) });
  } else {
    if (WARES.some((g) => goods[g]) || !covers(s.bank, goods)) return false;
    s.gains[o.id] = gain(s, o, goods);
  }
  delete s.owed[o.id];
  if (Object.keys(s.owed).length === 0) {
    if (s.phase === 'discard') afterSeven(s);
    else goTo(s, 'main');
  }
  return true;
}

function trade(s: IslesState, o: Owner, move: Extract<IslesMove, { type: 'offer' | 'accept' | 'decline' }>): boolean {
  if (s.phase !== 'main' || s.free > 0) return false;
  const now = active(s);
  if (move.type === 'offer') {
    if (!covers(o.hand, move.give) || GOODS.some((g) => move.give[g] && move.want[g])) return false;
    // Gehandelt wird nur mit der Person am Zug. Nur sie darf alle fragen.
    if (move.to === null ? o !== now : move.to === o.id || !alive(s).some((x) => x.id === move.to) || (o !== now && move.to !== now.id)) return false;
    s.offers = s.offers.filter((x) => x.from !== o.id);
    s.offers.push({ id: ++s.offered, from: o.id, to: move.to, give: move.give, want: move.want });
    return true;
  }
  const offer = s.offers.find((x) => x.id === move.offer);
  if (!offer) return false;
  if (move.type === 'decline') {
    if (offer.from !== o.id && offer.to !== o.id) return false;
    s.offers = s.offers.filter((x) => x !== offer);
    return true;
  }
  const from = s.seats.find((x) => x.id === offer.from)!;
  if (from === o || (offer.to !== null && offer.to !== o.id) || !covers(from.hand, offer.give) || !covers(o.hand, offer.want)) return false;
  for (const g of GOODS) {
    if (offer.give[g]) swap(from, o, g, offer.give[g]);
    if (offer.want[g]) swap(o, from, g, offer.want[g]);
  }
  s.offers = s.offers.filter((x) => x !== offer);
  note(s, from.id, 'deal', { to: o.id });
  return true;
}

function readGoods(input: unknown): Some | null {
  if (!isRecord(input)) return null;
  const out: Some = {};
  for (const [key, value] of Object.entries(input)) {
    const good = GOODS.find((g) => g === key);
    const n = cell(value, 100);
    if (!good || n === null) return null;
    if (n > 0) out[good] = n;
  }
  return out;
}
const SPOT_MAX = 200;
const goodOf = (v: unknown) => GOODS.find((g) => g === v);
const trackOf = (v: unknown) => TRACKS.find((x) => x === v);

export const isles: GameModule<IslesState, IslesMove, { mode: IslesMode }, IslesView> = {
  parseOptions(input) {
    const mode = isRecord(input) ? ISLES_MODES.find((m) => m === input.mode) : undefined;
    return mode ? { mode } : null;
  },
  start({ mode }, ctx) {
    const ids = players(ctx).map((p) => p.id);
    const [from, to] = ISLES_SEATS[mode];
    return ids.length < from || ids.length > to ? null : { state: begin(mode, ids, ctx.random(ids.length), 1, ctx) };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    const at = cell(input.at, SPOT_MAX);
    const [from, to] = [cell(input.from, SPOT_MAX), cell(input.to, SPOT_MAX)];
    switch (type) {
      case 'roll':
      case 'end':
      case 'scroll':
      case 'next':
        return { type };
      case 'build': {
        const what = BUILDS.find((b) => b === input.what);
        return what && at !== null ? { type, what, at } : null;
      }
      case 'discard':
      case 'gold': {
        const goods = readGoods(input.goods);
        return goods && { type, goods };
      }
      case 'robber':
        return at !== null && (input.from === null || typeof input.from === 'string') ? { type, at, from: input.from } : null;
      case 'bank': {
        const [give, want] = [goodOf(input.give), goodOf(input.want)];
        return give && want ? { type, give, want } : null;
      }
      case 'offer': {
        const [give, want] = [readGoods(input.give), readGoods(input.want)];
        if (!give || !want || !sumOf(give) || !sumOf(want) || (input.to !== null && typeof input.to !== 'string')) return null;
        return { type, to: input.to, give, want };
      }
      case 'accept':
      case 'decline': {
        const offer = cell(input.offer, 1_000_000);
        return offer === null ? null : { type, offer };
      }
      case 'sail':
      case 'march':
        return from === null || to === null ? null : { type, from, to };
      case 'wake':
      case 'train':
      case 'chase':
        return at === null ? null : { type, at };
      case 'improve': {
        const track = trackOf(input.track);
        return track ? { type, track } : null;
      }
      case 'play': {
        const card = input.card;
        if (typeof card !== 'string' || !isRecord(input.with)) return null;
        const known = card in PROGRESS && Object.hasOwn(PROGRESS, card) ? (card as Progress) : (['watch', 'roads', 'plenty', 'monopoly'] as const).find((x) => x === card);
        const w = input.with;
        const dice = Array.isArray(w.dice) && w.dice.length === 2 ? w.dice.map((n: unknown) => cell(n, 7)) : [];
        return known
          ? {
              type, card: known,
              with: {
                good: goodOf(w.good), goods: w.goods === undefined ? undefined : (readGoods(w.goods) ?? undefined), to: typeof w.to === 'string' ? w.to : undefined,
                at: cell(w.at, SPOT_MAX) ?? undefined, track: trackOf(w.track), dice: dice.length === 2 && dice.every((n) => n !== null && n > 0) ? (dice as [number, number]) : undefined,
              },
            }
          : null;
      }
      default:
        return null;
    }
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      const ids = players(ctx).map((p) => p.id);
      const [from, to] = ISLES_SEATS[old.mode];
      if (old.phase !== 'done' || !ids.includes(id) || ids.length < from || ids.length > to) return null;
      return { state: begin(old.mode, ids, old.round % ids.length, old.round + 1, ctx) };
    }
    if (old.phase === 'done') return null;
    const s = copy(old);
    const o = s.seats.find((x) => x.id === id);
    if (!o || o.out) return null;
    const ok = (done: boolean) => {
      if (!done) return null;
      tidy(s);
      check(s);
      return { state: s };
    };
    if (move.type === 'discard' || move.type === 'gold') return s.phase === move.type && id in s.owed ? ok(settleOwed(s, o, move.goods)) : null;
    if (move.type === 'offer' || move.type === 'accept' || move.type === 'decline') return ok(trade(s, o, move));
    if (s.phase === 'pair') {
      if (s.builder !== id) return null;
      if (move.type === 'end') {
        endTurn(s);
        return ok(true);
      }
      if (move.type === 'build') return ok(build(s, o, move.what, move.at));
      return move.type === 'bank' || move.type === 'scroll' ? ok(act(s, o, move)) : null;
    }
    if (active(s) !== o) return null;
    if (s.phase === 'place') return move.type === 'build' ? ok(setUp(s, o, move.what, move.at)) : null;
    if (s.phase === 'robber') {
      if (move.type !== 'robber' || !robber(s, o, move.at, move.from, ctx)) return null;
      goTo(s, s.back);
      return ok(true);
    }
    if (move.type === 'play' && (s.phase === 'roll' || s.phase === 'main') && s.free === 0) {
      return ok(move.card in PROGRESS ? playProgress(s, o, move.card as Progress, move.with, ctx) : playScroll(s, o, move.card as Scroll, move.with));
    }
    if (s.phase === 'roll') {
      if (move.type !== 'roll') return null;
      roll(s, ctx);
      return ok(true);
    }
    if (s.phase !== 'main') return null;
    if (move.type === 'build') return ok(build(s, o, move.what, move.at));
    if (move.type === 'end') {
      // Kostenlose Wege darf man auch liegen lassen.
      endTurn(s);
      return ok(true);
    }
    return s.free > 0 ? null : ok(act(s, o, move));
  },
  sync(old, ctx) {
    if (old.phase === 'done') return { state: old };
    const gone = old.seats.filter((o) => !o.out && !ctx.seats.some((x) => x.id === o.id));
    if (gone.length === 0) return { state: old };
    const s = copy(old);
    const now = active(s);
    for (const { id } of gone) {
      const o = s.seats.find((x) => x.id === id)!;
      // Häuser und Wege bleiben stehen, der Rest geht zurück.
      spend(s, o, { ...o.hand });
      Object.assign(o, { out: true, scrolls: [], progress: [], guards: [], palaces: [] });
      if (s.army === id) s.army = null;
      if (s.dealer?.id === id) s.dealer = null;
      delete s.owed[id];
      s.offers = s.offers.filter((x) => x.from !== id && x.to !== id);
    }
    if (alive(s).length < 2) {
      finish(s, 'left');
      return { state: s };
    }
    updateRoute(s);
    if (s.phase === 'place') {
      if (now.out) nextPlace(s);
      return { state: s };
    }
    if (now.out) beginTurn(s, after(s, s.turn));
    else if (s.phase === 'pair' && s.seats.find((o) => o.id === s.builder)!.out) endTurn(s);
    else if ((s.phase === 'discard' || s.phase === 'gold') && Object.keys(s.owed).length === 0) {
      if (s.phase === 'discard') afterSeven(s);
      else goTo(s, 'main');
    }
    check(s);
    return { state: s };
  },
  key: (s) => `${s.round}:${s.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(s, viewer) {
    const done = s.phase === 'done';
    const me = s.seats.find((o) => o.id === viewer && !o.out);
    const winner = s.result === 'finished' ? active(s).id : null;
    return {
      mode: s.mode, goal: s.goal, tiles: s.tiles, ports: s.ports, robber: s.robber, pirate: s.pirate, dealer: s.dealer, phase: s.phase, round: s.round, step: s.step,
      turn: done ? null : s.phase === 'pair' ? s.builder : s.phase === 'discard' || s.phase === 'gold' ? (Object.keys(s.owed)[0] ?? null) : active(s).id,
      builder: s.builder, dice: s.dice, event: s.event, rolls: s.rolls, gains: s.gains, owed: s.owed, free: s.free,
      setup: s.phase === 'place' ? { part: s.placed === null ? 'town' : 'road', second: secondHalf(s), at: s.placed } : null,
      raid: s.mode === 'guards' ? s.raid : null, route: s.route, army: s.army, fleet: s.fleet, sailed: s.sailed, freshShips: s.freshShips, playedScroll: s.playedScroll, bank: s.bank, deck: s.deck.length, offers: s.offers,
      log: s.log.map(({ secret, ...entry }) => (secret && me && (viewer === entry.id || viewer === entry.to) ? { ...entry, secret } : entry)),
      seats: s.seats.map((o) => ({
        id: o.id, token: o.token, roads: o.roads, ships: o.ships, towns: o.towns, cities: o.cities, walls: o.walls, palaces: o.palaces, guards: o.guards, tracks: o.tracks,
        points: openPoints(s, o), cards: sumOf(o.hand), scrolls: o.scrolls.length, watches: o.watches, progress: o.progress.length, route: routeOf(s, o), defended: o.defended, isles: o.isles.length, out: o.out,
      })),
      hand: me?.hand ?? null, scrolls: me?.scrolls.map((x) => ({ kind: x.kind, fresh: x.bought >= s.turns })) ?? [], progress: me?.progress ?? [],
      totals: Object.fromEntries(s.seats.filter((o) => done || o === me).map((o) => [o.id, allPoints(s, o)])),
      result: s.result, winners: winner ? [winner] : [],
    };
  },
};
