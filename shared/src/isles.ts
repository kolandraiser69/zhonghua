/** Inselreich: Brett, Kosten und alles, was Server und Client gleich rechnen müssen. */
export const ISLES_MODES = ['base', 'sea', 'guards', 'big'] as const;
/** Grundspiel oder genau eine Erweiterung: Seefahrt, Mauern und Wächter, große Insel. */
export type IslesMode = (typeof ISLES_MODES)[number];
export const ISLES_SEATS: Record<IslesMode, readonly [number, number]> = { base: [2, 4], sea: [2, 4], guards: [2, 4], big: [5, 6] };
export const ISLES_GOAL: Record<IslesMode, number> = { base: 10, sea: 12, guards: 13, big: 10 };

export const RAW = ['bamboo', 'clay', 'silk', 'rice', 'ore'] as const;
export const WARES = ['paper', 'cloth', 'coin'] as const;
export const GOODS = [...RAW, ...WARES] as const;
export type Raw = (typeof RAW)[number];
export type Ware = (typeof WARES)[number];
export type Good = (typeof GOODS)[number];
export type Hand = Record<Good, number>;
export type Some = Partial<Hand>;
export type TileKind = Raw | 'desert' | 'gold' | 'sea';
export const emptyHand = (): Hand => ({ bamboo: 0, clay: 0, silk: 0, rice: 0, ore: 0, paper: 0, cloth: 0, coin: 0 });
export const sumOf = (hand: Some): number => Object.values(hand).reduce((a, b) => a + b, 0);
export const covers = (hand: Some, cost: Some): boolean => GOODS.every((g) => (hand[g] ?? 0) >= (cost[g] ?? 0));

export const BUILDS = ['road', 'ship', 'town', 'city', 'wall', 'guard'] as const;
export type Build = (typeof BUILDS)[number];
export const COSTS = {
  road: { bamboo: 1, clay: 1 },
  ship: { bamboo: 1, silk: 1 },
  town: { bamboo: 1, clay: 1, silk: 1, rice: 1 },
  city: { rice: 2, ore: 3 },
  wall: { clay: 2 },
  guard: { silk: 1, ore: 1 },
  scroll: { silk: 1, rice: 1, ore: 1 },
  wake: { rice: 1 },
  train: { silk: 1, ore: 1 },
} as const satisfies Record<string, Some>;
export const LIMITS = { road: 15, ship: 15, town: 5, city: 4, wall: 3, guard: 6 } as const;
/** Von jeder Stufe gibt es zwei Wächter. */
export const GUARDS_PER_LEVEL = 2;
export const HAND_LIMIT = 7;
export const ROUTE_MIN = 5;
export const ARMY_MIN = 3;
export const ISLE_BONUS = 2;
export const RAID_STEPS = 7;
export const PROGRESS_MAX = 4;

/** Schriftrollen im Grundspiel, in der Seefahrt und auf der großen Insel. */
export const SCROLLS = ['watch', 'point', 'roads', 'plenty', 'monopoly'] as const;
export type Scroll = (typeof SCROLLS)[number];

export const TRACKS = ['craft', 'trade', 'court'] as const;
export type Track = (typeof TRACKS)[number];
export const TRACK_WARE: Record<Track, Ware> = { craft: 'paper', trade: 'cloth', court: 'coin' };
export const TRACK_TOP = 5;
/** Was zum Ausspielen noch gewählt werden muss. */
export type Need = 'none' | 'raw' | 'ware' | 'good' | 'person' | 'tile' | 'track' | 'dice' | 'spot' | 'guard';
export const PROGRESS = {
  paths: { track: 'craft', count: 2, need: 'none' },
  water: { track: 'craft', count: 2, need: 'none' },
  tunnel: { track: 'craft', count: 2, need: 'none' },
  forge: { track: 'craft', count: 2, need: 'none' },
  plans: { track: 'craft', count: 3, need: 'track' },
  mason: { track: 'craft', count: 2, need: 'spot' },
  healer: { track: 'craft', count: 2, need: 'spot' },
  stars: { track: 'craft', count: 2, need: 'dice' },
  print: { track: 'craft', count: 1, need: 'none' },
  market: { track: 'trade', count: 5, need: 'raw' },
  fair: { track: 'trade', count: 3, need: 'ware' },
  fleet: { track: 'trade', count: 3, need: 'good' },
  toll: { track: 'trade', count: 3, need: 'person' },
  dealer: { track: 'trade', count: 4, need: 'tile' },
  drum: { track: 'court', count: 3, need: 'none' },
  feast: { track: 'court', count: 3, need: 'none' },
  riot: { track: 'court', count: 3, need: 'none' },
  monk: { track: 'court', count: 3, need: 'tile' },
  spy: { track: 'court', count: 3, need: 'person' },
  bribe: { track: 'court', count: 2, need: 'guard' },
  charter: { track: 'court', count: 1, need: 'none' },
} as const satisfies Record<string, { track: Track; count: number; need: Need }>;
export type Progress = keyof typeof PROGRESS;

/** Ein Zeichen pro Feld, ungerade Reihen liegen ein halbes Feld weiter rechts. Zahl: welche Insel, Punkt: Meer, Leerzeichen: nichts. */
const LAYOUTS = {
  base: [' 000 ', '0000 ', '00000', '0000 ', ' 000 '],
  big: [' 000  ', ' 0000 ', '00000 ', '000000', '00000 ', ' 0000 ', ' 000  '],
  sea: ['000.11', '000..1', '0000..', '000..2', '000.22', '00..2.'],
} as const;
type Layout = keyof typeof LAYOUTS;
/** Bei der großen Insel liegt die erste Reihe schon versetzt. */
const SHIFT: Record<Layout, number> = { base: 0, big: 1, sea: 0 };
export const layoutOf = (mode: IslesMode): Layout => (mode === 'guards' ? 'base' : mode);

export interface Geo {
  /** Kantenlänge 1, Mittelpunkte der Felder. `isle` ist `null` auf dem Meer. */
  tiles: { x: number; y: number; isle: number | null; spots: number[] }[];
  spots: { x: number; y: number; tiles: number[]; edges: number[]; next: number[]; isle: number | null }[];
  edges: { a: number; b: number; x: number; y: number; tiles: number[]; land: boolean; sea: boolean }[];
  /** Kanten, an denen Häfen liegen. */
  docks: number[];
}
const PORTS: Record<Layout, (Raw | 'any')[]> = {
  base: [...RAW, 'any', 'any', 'any', 'any'],
  big: [...RAW, 'silk', 'any', 'any', 'any', 'any', 'any'],
  sea: [...RAW, 'any', 'any', 'any'],
};
export const portsOf = (mode: IslesMode): (Raw | 'any')[] => PORTS[layoutOf(mode)];

function measure(layout: Layout): Geo {
  const geo: Geo = { tiles: [], spots: [], edges: [], docks: [] };
  const wide = Math.sqrt(3);
  const spotAt = new Map<string, number>();
  const edgeAt = new Map<string, number>();
  LAYOUTS[layout].forEach((line, row) => {
    [...line].forEach((char, col) => {
      if (char === ' ') return;
      const x = wide * (col + (((row + SHIFT[layout]) % 2) / 2));
      const y = row * 1.5;
      const tile = geo.tiles.length;
      const corners = [0, 1, 2, 3, 4, 5].map((k) => {
        const angle = (Math.PI / 3) * k - Math.PI / 2;
        const [sx, sy] = [x + Math.cos(angle), y + Math.sin(angle)];
        const key = `${Math.round(sx * 100)}:${Math.round(sy * 100)}`;
        const found = spotAt.get(key) ?? geo.spots.push({ x: sx, y: sy, tiles: [], edges: [], next: [], isle: null }) - 1;
        spotAt.set(key, found);
        geo.spots[found]!.tiles.push(tile);
        return found;
      });
      const isle = char === '.' ? null : Number(char);
      geo.tiles.push({ x, y, isle, spots: corners });
      corners.forEach((a, k) => {
        const b = corners[(k + 1) % 6]!;
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        let at = edgeAt.get(key);
        if (at === undefined) {
          const [p, q] = [geo.spots[a]!, geo.spots[b]!];
          at = geo.edges.push({ a, b, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, tiles: [], land: false, sea: false }) - 1;
          edgeAt.set(key, at);
          p.edges.push(at);
          q.edges.push(at);
          p.next.push(b);
          q.next.push(a);
        }
        geo.edges[at]!.tiles.push(tile);
      });
    });
  });
  for (const spot of geo.spots) spot.isle = spot.tiles.map((i) => geo.tiles[i]!.isle).find((i) => i !== null) ?? null;
  for (const edge of geo.edges) {
    const lands = edge.tiles.filter((i) => geo.tiles[i]!.isle !== null).length;
    edge.land = lands > 0;
    edge.sea = lands < 2;
  }
  // Einmal um die Hauptinsel, dann die Häfen gleichmäßig verteilen.
  const coast = geo.edges.flatMap((e, i) => (e.land && e.sea && geo.spots[e.a]!.isle === 0 ? [i] : []));
  const ring = [coast[0]!];
  for (let spot = geo.edges[ring[0]!]!.b; ; ) {
    const next = geo.spots[spot]!.edges.find((e) => coast.includes(e) && !ring.includes(e));
    if (next === undefined) break;
    ring.push(next);
    spot = geo.edges[next]!.a === spot ? geo.edges[next]!.b : geo.edges[next]!.a;
  }
  const count = PORTS[layout].length;
  geo.docks = Array.from({ length: count }, (_, i) => ring[Math.floor((i * ring.length) / count)]!);
  return geo;
}
const GEOS = { base: measure('base'), big: measure('big'), sea: measure('sea') };
export const geoOf = (mode: IslesMode): Geo => GEOS[layoutOf(mode)];

export interface Guard {
  at: number;
  level: number;
  active: boolean;
  /** In diesem Zug erst aufgestellt oder geweckt, darf also noch nichts tun. */
  fresh: boolean;
}
/** Was von einer Person offen auf dem Brett liegt. */
export interface Realm {
  id: string;
  token: number;
  roads: number[];
  ships: number[];
  towns: number[];
  cities: number[];
  walls: number[];
  palaces: { track: Track; at: number }[];
  guards: Guard[];
  tracks: Record<Track, number>;
}
export interface IslesBoard {
  mode: IslesMode;
  tiles: { kind: TileKind; number: number | null }[];
  ports: { edge: number; kind: Raw | 'any' }[];
  robber: number;
  pirate: number | null;
  dealer: { at: number; id: string } | null;
  seats: readonly Realm[];
}

const holds = (r: Realm, at: number): boolean => r.towns.includes(at) || r.cities.includes(at);
export const buildingAt = (board: IslesBoard, at: number): Realm | undefined => board.seats.find((r) => holds(r, at));
export const guardAt = (board: IslesBoard, at: number): { realm: Realm; guard: Guard } | null => {
  for (const realm of board.seats) {
    const guard = realm.guards.find((g) => g.at === at);
    if (guard) return { realm, guard };
  }
  return null;
};
/** Steht hier jemand anderes im Weg? */
const blocked = (board: IslesBoard, me: Realm, at: number): boolean =>
  board.seats.some((r) => r !== me && (holds(r, at) || r.guards.some((g) => g.at === at)));
const taken = (board: IslesBoard, edge: number): boolean => board.seats.some((r) => r.roads.includes(edge) || r.ships.includes(edge));
const pirated = (board: IslesBoard, edge: number): boolean => board.pirate !== null && geoOf(board.mode).edges[edge]!.tiles.includes(board.pirate);

function joins(board: IslesBoard, me: Realm, edge: number, own: 'roads' | 'ships'): boolean {
  const geo = geoOf(board.mode);
  const { a, b } = geo.edges[edge]!;
  return [a, b].some((at) => holds(me, at) || (!blocked(board, me, at) && geo.spots[at]!.edges.some((e) => me[own].includes(e))));
}
export function canRoad(board: IslesBoard, me: Realm, edge: number): boolean {
  const e = geoOf(board.mode).edges[edge];
  return !!e?.land && me.roads.length < LIMITS.road && !taken(board, edge) && joins(board, me, edge, 'roads');
}
export function canShip(board: IslesBoard, me: Realm, edge: number): boolean {
  const e = geoOf(board.mode).edges[edge];
  return board.mode === 'sea' && !!e?.sea && me.ships.length < LIMITS.ship && !taken(board, edge) && !pirated(board, edge) && joins(board, me, edge, 'ships');
}
/** Frei, am Land und mit Abstand zum nächsten Dorf. */
export function openSpot(board: IslesBoard, at: number): boolean {
  const spot = geoOf(board.mode).spots[at];
  return !!spot && spot.isle !== null && !guardAt(board, at) && ![at, ...spot.next].some((i) => buildingAt(board, i));
}
const reaches = (board: IslesBoard, me: Realm, at: number): boolean => geoOf(board.mode).spots[at]!.edges.some((e) => me.roads.includes(e) || me.ships.includes(e));
export const canTown = (board: IslesBoard, me: Realm, at: number): boolean => me.towns.length < LIMITS.town && openSpot(board, at) && reaches(board, me, at);
export const canCity = (_board: IslesBoard, me: Realm, at: number): boolean => me.cities.length < LIMITS.city && me.towns.includes(at);
export const canWall = (board: IslesBoard, me: Realm, at: number): boolean => board.mode === 'guards' && me.walls.length < LIMITS.wall && me.cities.includes(at) && !me.walls.includes(at);
export const canGuard = (board: IslesBoard, me: Realm, at: number): boolean =>
  board.mode === 'guards' && !!geoOf(board.mode).spots[at] && me.guards.filter((g) => g.level === 1).length < GUARDS_PER_LEVEL && !buildingAt(board, at) && !guardAt(board, at) && reaches(board, me, at);
const CAN = { road: canRoad, ship: canShip, town: canTown, city: canCity, wall: canWall, guard: canGuard } as const;
export const canBuild = (board: IslesBoard, me: Realm, what: Build, at: number): boolean => CAN[what](board, me, at);

export const canTrain = (me: Realm, guard: Guard): boolean =>
  guard.level < (me.tracks.court >= 3 ? 3 : 2) && me.guards.filter((g) => g.level === guard.level + 1).length < GUARDS_PER_LEVEL;
/** Wohin dieser Wächter über eigene Wege kommt: freie Plätze oder schwächere fremde Wächter. */
export function marches(board: IslesBoard, me: Realm, from: number): number[] {
  const geo = geoOf(board.mode);
  const guard = me.guards.find((g) => g.at === from);
  if (!guard) return [];
  const seen = new Set([from]);
  const out: number[] = [];
  for (const at of seen) {
    for (const e of geo.spots[at]!.edges) {
      if (!me.roads.includes(e)) continue;
      const to = geo.edges[e]!.a === at ? geo.edges[e]!.b : geo.edges[e]!.a;
      if (seen.has(to)) continue;
      const other = guardAt(board, to);
      const house = buildingAt(board, to);
      if (!house && (!other || (other.realm !== me && other.guard.level < guard.level))) out.push(to);
      // Durch fremde Häuser und Wächter führt kein Weg.
      if (!blocked(board, me, to)) seen.add(to);
    }
  }
  return out;
}
/** Schiffe am offenen Ende einer Route. Nur sie dürfen umziehen. */
export function looseShips(board: IslesBoard, me: Realm): number[] {
  const geo = geoOf(board.mode);
  return me.ships.filter((ship) => !pirated(board, ship) && [geo.edges[ship]!.a, geo.edges[ship]!.b].some((at) => !holds(me, at) && !geo.spots[at]!.edges.some((e) => e !== ship && me.ships.includes(e))));
}
/** Die Ziele für ein Schiff, als läge es schon nicht mehr da. */
export const shipGoals = (board: IslesBoard, me: Realm, ship: number): number[] => {
  const without = { ...me, ships: me.ships.filter((e) => e !== ship) };
  const next = { ...board, seats: board.seats.map((r) => (r === me ? without : r)) };
  return geoOf(board.mode).edges.flatMap((_, e) => (e !== ship && canShip(next, without, e) ? [e] : []));
};

/** Längste Kette aus Wegen und Schiffen, jede Kante einmal. Weg und Schiff verbindet nur ein eigenes Haus. */
export function routeOf(board: IslesBoard, me: Realm): number {
  const geo = geoOf(board.mode);
  const all = [...me.roads, ...me.ships];
  const used = new Set<number>();
  const from = (at: number, came: number | null): number => {
    if (came !== null && blocked(board, me, at)) return 0;
    let best = 0;
    for (const e of geo.spots[at]!.edges) {
      if (!all.includes(e) || used.has(e)) continue;
      if (came !== null && me.ships.includes(e) !== me.ships.includes(came) && !holds(me, at)) continue;
      used.add(e);
      best = Math.max(best, 1 + from(geo.edges[e]!.a === at ? geo.edges[e]!.b : geo.edges[e]!.a, e));
      used.delete(e);
    }
    return best;
  };
  return Math.max(0, ...[...new Set(all.flatMap((e) => [geo.edges[e]!.a, geo.edges[e]!.b]))].map((at) => from(at, null)));
}

/** So viele gleiche Karten kostet eine andere bei der Bank. */
export function rateOf(board: IslesBoard, me: Realm, good: Good, fleet: Good | null = null): number {
  const geo = geoOf(board.mode);
  const mine = board.ports.filter((p) => [geo.edges[p.edge]!.a, geo.edges[p.edge]!.b].some((at) => holds(me, at)));
  const ware = (WARES as readonly Good[]).includes(good);
  if (good === fleet || mine.some((p) => p.kind === good) || (ware && me.tracks.trade >= 3)) return 2;
  if (board.dealer?.id === me.id && board.tiles[board.dealer.at]!.kind === good) return 2;
  return mine.some((p) => p.kind === 'any') ? 3 : 4;
}
/** Wen der Räuber auf diesem Feld bestehlen kann. */
export function victimsAt(board: IslesBoard, id: string, tile: number, count: (id: string) => number): string[] {
  const geo = geoOf(board.mode);
  const sea = board.tiles[tile]!.kind === 'sea';
  return board.seats
    .filter((r) => r.id !== id && count(r.id) > 0 && (sea ? r.ships.some((e) => geo.edges[e]!.tiles.includes(tile)) : geo.tiles[tile]!.spots.some((at) => holds(r, at))))
    .map((r) => r.id);
}
/** Neben dem Räuber: Dieser Wächter kann ihn vertreiben. */
export const canChase = (board: IslesBoard, guard: Guard): boolean => geoOf(board.mode).spots[guard.at]!.tiles.includes(board.robber);
/** Punkte einer Zahl auf zwei Würfeln, 6 und 8 haben fünf. */
export const pipsOf = (n: number | null): number => (n === null ? 0 : 6 - Math.abs(7 - n));

export type IslesLogType =
  | 'roll' | 'build' | 'bank' | 'deal' | 'scroll' | 'play' | 'robbed' | 'robber' | 'pirate' | 'discard' | 'sail' | 'improve' | 'palace' | 'raidWon' | 'raidTie' | 'raidLost' | 'draw' | 'chase' | 'march' | 'isle' | 'route' | 'army' | 'nothing';
export interface IslesLog {
  n: number;
  id: string;
  type: IslesLogType;
  to?: string;
  what?: string;
  amount?: number;
  /** Was geraubt wurde, sehen nur die beiden. */
  secret?: Good;
}
export interface IslesOffer {
  id: number;
  from: string;
  /** `null`: an alle. */
  to: string | null;
  give: Some;
  want: Some;
}
export interface IslesSeat extends Realm {
  /** Offene Punkte. Punkte aus Schriftrollen kommen am Ende dazu. */
  points: number;
  cards: number;
  scrolls: number;
  watches: number;
  progress: number;
  route: number;
  defended: number;
  isles: number;
  out: boolean;
}
export type IslesPhase = 'place' | 'roll' | 'discard' | 'robber' | 'gold' | 'main' | 'pair' | 'done';
export interface IslesView extends Omit<IslesBoard, 'seats'> {
  goal: number;
  phase: IslesPhase;
  round: number;
  step: number;
  turn: string | null;
  /** Große Insel: wer nach dem Zug noch bauen darf. */
  builder: string | null;
  seats: IslesSeat[];
  dice: [number, number] | null;
  /** Mauern und Wächter: Schiff der Angreifer oder eine Farbe. */
  event: Track | 'raid' | null;
  rolls: number;
  gains: Record<string, Some>;
  /** Wer noch abwerfen oder wählen muss, und wie viele Karten. */
  owed: Record<string, number>;
  /** Kostenlose Wege, erst danach geht es weiter. */
  free: number;
  setup: { part: 'town' | 'road'; second: boolean; at: number | null } | null;
  raid: { at: number; done: number } | null;
  route: string | null;
  army: string | null;
  fleet: Good | null;
  sailed: boolean;
  freshShips: number[];
  playedScroll: boolean;
  /** Was die Bank noch hat. */
  bank: Hand;
  deck: number;
  offers: IslesOffer[];
  log: IslesLog[];
  hand: Hand | null;
  scrolls: { kind: Scroll; fresh: boolean }[];
  progress: Progress[];
  /** Eigene Punkte mit allem Verdeckten, am Ende von allen. */
  totals: Record<string, number>;
  result: 'finished' | 'left' | null;
  winners: string[];
}
