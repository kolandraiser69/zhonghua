/** Zeitfaden: Pfade, Karten, Stadt und Werte, für Server und Client. Prinzip von Tapestry, eigene Namen, Karten und Werte. */
export const THREAD_MIN = 2;
export const THREAD_MAX = 5;
/** So viele Zeitalter hat eine Partie. */
export const THREAD_LENGTHS = [3, 4] as const;

export const GOODS_T = ['grain', 'folk', 'gold', 'idea'] as const;
export type ThreadGood = (typeof GOODS_T)[number];
export type Purse = Record<ThreadGood, number>;
export const PATHS = ['travel', 'science', 'craft', 'might'] as const;
export type ThreadPath = (typeof PATHS)[number];
/** Jeder Pfad hat seine eigene Ware und sein eigenes Gebäude. */
export const PATH_GOOD: Record<ThreadPath, ThreadGood> = { travel: 'grain', science: 'idea', craft: 'gold', might: 'folk' };
export const BUILDINGS = ['farm', 'school', 'market', 'home'] as const;
export type ThreadBuilding = (typeof BUILDINGS)[number];
export const BUILDING_GOOD: Record<ThreadBuilding, ThreadGood> = { farm: 'grain', school: 'idea', market: 'gold', home: 'folk' };

/** Was etwas bringt. `per` zählt eigene Länder, volle Reihen der Stadt, Erfindungen oder aufgedeckte Länder. */
export type ThreadCount = 'lands' | 'lines' | 'inventions' | 'finds';
export type ThreadFx =
  | readonly [ThreadGood | 'any' | 'pts' | 'card' | 'find' | 'conquer' | 'invent', number]
  | readonly ['build', ThreadBuilding]
  /** Würfeln und auf dem gewürfelten Pfad einen Schritt gehen, mit oder ohne Wirkung. */
  | readonly ['roll', 0 | 1]
  | readonly ['per', ThreadCount, number];

export const PATH_STEPS = 12;
export const THREAD_STEPS: Record<ThreadPath, readonly (readonly ThreadFx[])[]> = {
  travel: [
    [['find', 1]], [['build', 'farm']], [['find', 1], ['pts', 2]], [['build', 'farm'], ['pts', 3]], [['find', 1], ['any', 1]], [['find', 1], ['card', 1]],
    [['build', 'farm'], ['find', 1]], [['any', 1], ['per', 'finds', 1]], [['build', 'farm'], ['find', 1]], [['find', 1], ['any', 2]], [['build', 'farm'], ['per', 'finds', 1]], [['find', 2], ['pts', 10]],
  ],
  science: [
    [['card', 1]], [['build', 'school']], [['roll', 0]], [['build', 'school'], ['pts', 2]], [['roll', 0], ['idea', 1]], [['roll', 0], ['card', 1]],
    [['build', 'school'], ['roll', 1]], [['any', 1], ['pts', 4]], [['build', 'school'], ['roll', 1]], [['roll', 1], ['any', 2]], [['build', 'school'], ['pts', 6]], [['roll', 1], ['pts', 10]],
  ],
  craft: [
    [['invent', 1]], [['build', 'market']], [['gold', 1]], [['build', 'market'], ['pts', 1]], [['invent', 1]], [['gold', 1], ['card', 1]],
    [['build', 'market'], ['pts', 1]], [['invent', 1], ['gold', 1]], [['build', 'market'], ['pts', 2]], [['invent', 1], ['any', 2]], [['build', 'market'], ['per', 'inventions', 1]], [['invent', 1], ['pts', 10]],
  ],
  might: [
    [['conquer', 1], ['pts', 1]], [['build', 'home']], [['conquer', 1], ['pts', 1]], [['build', 'home'], ['pts', 3]], [['conquer', 1], ['any', 1]], [['conquer', 1], ['card', 1]],
    [['build', 'home'], ['conquer', 1]], [['any', 1], ['per', 'lands', 1]], [['build', 'home'], ['conquer', 1]], [['conquer', 1], ['any', 2]], [['build', 'home'], ['per', 'lands', 1]], [['conquer', 2], ['pts', 10]],
  ],
};

/** Preis des nächsten Schritts: so viel von der Ware des Pfads, dazu so viel von beliebigen. */
export const stepPrice = (step: number): { own: number; any: number } => [{ own: 0, any: 1 }, { own: 1, any: 1 }, { own: 1, any: 2 }, { own: 2, any: 2 }][Math.floor(step / 3)]!;

/** Wer als Erstes hier ankommt, baut ein Wunder in die eigene Stadt. */
export const WONDER_STEPS = [3, 6, 9] as const;
export const wonderAt = (path: ThreadPath, step: number): ThreadWonder | null => {
  const tier = WONDER_STEPS.indexOf(step as 3);
  return tier < 0 ? null : (`${path}${tier}` as ThreadWonder);
};
export type ThreadWonder = `${ThreadPath}${0 | 1 | 2}`;
export const WONDERS: readonly ThreadWonder[] = PATHS.flatMap((p) => ([0, 1, 2] as const).map((i) => `${p}${i}` as ThreadWonder));
export type Piece = ThreadBuilding | ThreadWonder;
export const isBuilding = (piece: Piece): piece is ThreadBuilding => (BUILDINGS as readonly string[]).includes(piece);

/** Die Stadt: 6 mal 6 Felder, einige sind schon Wasser und gelten als voll. */
export const CITY = 6;
export const CITY_WATER: readonly number[] = [1, 9, 17, 18, 26, 34];
const SHAPES: readonly (readonly [number, number][])[] = [
  [[0, 0], [0, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 0], [0, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [0, 2], [1, 0]],
  [[0, 0], [0, 1]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [0, 1], [1, 1], [1, 2]],
];
export const pieceShape = (piece: Piece): readonly (readonly [number, number])[] => (isBuilding(piece) ? [[0, 0]] : SHAPES[WONDERS.indexOf(piece)]!);

/** Felder, die ein Stück bedeckt, wenn seine Ecke auf `at` liegt. `null`: passt nicht in die Stadt. */
export function pieceCells(piece: Piece, at: number, turn: number): number[] | null {
  let cells = pieceShape(piece).map(([r, c]) => [r, c] as [number, number]);
  for (let i = 0; i < turn % 4; i++) cells = cells.map(([r, c]) => [c, -r]);
  const top = Math.min(...cells.map(([r]) => r));
  const left = Math.min(...cells.map(([, c]) => c));
  const [row, col] = [Math.floor(at / CITY), at % CITY];
  const placed = cells.map(([r, c]) => [row + r - top, col + c - left] as const);
  return placed.every(([r, c]) => r < CITY && c < CITY) ? placed.map(([r, c]) => r * CITY + c) : null;
}
export interface CityPiece {
  piece: Piece;
  cells: number[];
}
export const filledCells = (city: readonly CityPiece[]): Set<number> => new Set([...CITY_WATER, ...city.flatMap((p) => p.cells)]);
export const pieceFits = (piece: Piece, at: number, turn: number, filled: ReadonlySet<number>): boolean => pieceCells(piece, at, turn)?.every((c) => !filled.has(c)) ?? false;
export function anyFit(piece: Piece, filled: ReadonlySet<number>): boolean {
  for (let at = 0; at < CITY * CITY; at++) for (let turn = 0; turn < 4; turn++) if (pieceFits(piece, at, turn, filled)) return true;
  return false;
}
const SIX = [0, 1, 2, 3, 4, 5];
/** Volle Zeilen und Spalten. */
export const cityLines = (filled: ReadonlySet<number>): number =>
  SIX.filter((r) => SIX.every((c) => filled.has(r * CITY + c))).length + SIX.filter((c) => SIX.every((r) => filled.has(r * CITY + c))).length;
/** Volle Viertel aus 2 mal 2 Feldern, als Nummern 0 bis 8. */
export const cityQuarters = (filled: ReadonlySet<number>): number[] =>
  [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((q) => {
    const at = Math.floor(q / 3) * 2 * CITY + (q % 3) * 2;
    return [at, at + 1, at + CITY, at + CITY + 1].every((c) => filled.has(c));
  });

/** Was jedes gebaute Gebäude von da an in jedem Zeitalter bringt, der Reihe nach. */
export const BUILDING_ROW: Record<ThreadBuilding, readonly ThreadFx[]> = {
  farm: [['grain', 1], ['per', 'lands', 1], ['grain', 1], ['pts', 3], ['grain', 1]],
  school: [['idea', 1], ['card', 1], ['idea', 1], ['pts', 4], ['idea', 1]],
  market: [['gold', 1], ['per', 'inventions', 1], ['gold', 1], ['pts', 3], ['gold', 1]],
  home: [['folk', 1], ['per', 'lines', 1], ['folk', 1], ['pts', 3], ['folk', 1]],
};

/** Wann eine Wirkung auslöst: ein bezahlter Schritt auf einem Pfad, ein Bau, ein Fund, eine Eroberung, eine Erfindung, ein Wunder oder ein neues Zeitalter. */
export type ThreadWhen = ThreadPath | 'build' | 'find' | 'land' | 'invent' | 'wonder' | 'era';
export interface ThreadCard {
  now?: readonly ThreadFx[];
  on?: ThreadWhen;
  fx?: readonly ThreadFx[];
  /** Schritte auf diesem Pfad kosten eine beliebige Ware weniger. */
  cheap?: ThreadPath;
}

/** Zeitalterkarten. Eine pro Zeitalter, sie gilt bis zum nächsten. */
const ERAS = {
  harvest: { now: [['grain', 2], ['pts', 2]] }, rush: { now: [['gold', 2], ['pts', 2]] }, cradle: { now: [['folk', 2], ['pts', 2]] }, salon: { now: [['idea', 2], ['pts', 2]] },
  fair: { now: [['any', 2], ['pts', 1]] }, voyage: { now: [['find', 1]], on: 'find', fx: [['pts', 2]] }, campaign: { now: [['conquer', 1]], on: 'land', fx: [['pts', 3]] },
  atlas: { on: 'travel', fx: [['pts', 3]] }, academy: { on: 'science', fx: [['pts', 3]] }, guild: { on: 'craft', fx: [['pts', 3]] }, parade: { on: 'might', fx: [['pts', 4]] },
  plans: { now: [['any', 1]], on: 'build', fx: [['pts', 3]] }, patent: { now: [['invent', 1]], on: 'invent', fx: [['pts', 3]] }, peace: { now: [['pts', 4], ['per', 'lands', 1]] }, jubilee: { now: [['pts', 2], ['per', 'lines', 2]] },
  expo: { now: [['pts', 3], ['per', 'inventions', 2]] }, roads: { cheap: 'travel' }, print: { cheap: 'science' }, steam: { cheap: 'craft' }, levy: { cheap: 'might' },
  tinker: { now: [['invent', 1]] }, settlers: { now: [['build', 'home'], ['pts', 3]] }, rebirth: { now: [['roll', 1]] }, saga: { now: [['pts', 9]] },
} as const satisfies Record<string, ThreadCard>;
export type ThreadEra = keyof typeof ERAS;
export const ERA_IDS = Object.keys(ERAS) as ThreadEra[];
export const eraCard = (id: ThreadEra): ThreadCard => ERAS[id];

/** Erfindungen: einmal sofort und dann in jedem neuen Zeitalter. */
const INVENTIONS = {
  wheel: [[['find', 1]], [['pts', 2]]], plough: [[['grain', 1]], [['grain', 1]]], coin: [[['gold', 1]], [['gold', 1]]], letter: [[['idea', 1]], [['idea', 1]]], loom: [[['folk', 1]], [['folk', 1]]],
  compass: [[['find', 1]], [['find', 1]]], clock: [[['any', 1]], [['pts', 3]]], lens: [[['roll', 0]], [['pts', 3]]], press: [[['card', 1], ['pts', 2]], [['card', 1], ['pts', 3]]],
  mill: [[['build', 'farm']], [['pts', 1]]], kiln: [[['build', 'home']], [['pts', 1]]], crane: [[['build', 'market']], [['pts', 1]]], abacus: [[['build', 'school']], [['pts', 1]]],
  fort: [[['conquer', 1]], [['pts', 2]]], bridge: [[['pts', 3]], [['per', 'lands', 1]]], canal: [[['pts', 3]], [['per', 'lines', 1]]], engine: [[['any', 1]], [['any', 1]]], telegraph: [[['pts', 4]], [['per', 'inventions', 1]]],
} as const satisfies Record<string, readonly [readonly ThreadFx[], readonly ThreadFx[]]>;
export type ThreadInvention = keyof typeof INVENTIONS;
export const INVENTION_IDS = Object.keys(INVENTIONS) as ThreadInvention[];
export const inventionCard = (id: ThreadInvention): ThreadCard => ({ now: INVENTIONS[id][0], on: 'era', fx: INVENTIONS[id][1] });
export const MARKET_SIZE = 3;
/** Wer später beginnt, startet pro Platz mit so vielen Punkten mehr. */
export const LATE_POINTS = 2;

/** Völker: Jede Person wählt eines von zweien, es wirkt die ganze Partie. */
const PEOPLES = {
  river: { on: 'era', fx: [['any', 1]] }, star: { on: 'science', fx: [['pts', 3]] }, forest: { on: 'find', fx: [['pts', 3]] }, forge: { on: 'invent', fx: [['any', 1]] },
  steppe: { on: 'land', fx: [['pts', 3]] }, stone: { on: 'build', fx: [['pts', 2]] }, saga: { now: [['card', 1]], on: 'era', fx: [['card', 1], ['pts', 4]] }, dune: { on: 'wonder', fx: [['any', 1], ['pts', 2]] },
  island: { on: 'travel', fx: [['pts', 2]] }, mountain: { on: 'craft', fx: [['pts', 2]] },
} as const satisfies Record<string, ThreadCard>;
export type ThreadPeople = keyof typeof PEOPLES;
export const PEOPLE_IDS = Object.keys(PEOPLES) as ThreadPeople[];
export const peopleCard = (id: ThreadPeople): ThreadCard => PEOPLES[id];

/** Die Karte: Sechsecke in Ringen um die Mitte. */
export interface ThreadLand {
  /** Was hier zu finden ist, oder `null`, solange es niemand weiß. */
  find: ThreadGood | 'pts' | null;
  owner: string | null;
  /** Heimat oder schon einmal erobert: Das nimmt niemand mehr weg. */
  safe: boolean;
}
/** Jedes eigene Land bringt in jedem neuen Zeitalter so viele Punkte, jede volle Reihe einen. */
export const LAND_POINTS = 2;
export const FIND_POINTS = 3;
/** Wer ein Land verliert, bekommt dafür Punkte. */
export const LOST_POINTS = 3;
export const NOTHING_POINTS = 2;
const RINGS = [2, 3] as const;
export const mapRings = (players: number): number => (players <= 3 ? RINGS[0] : RINGS[1]);
const cellsFor = (rings: number): readonly (readonly [q: number, r: number])[] => {
  const cells: [number, number][] = [];
  for (let r = -rings; r <= rings; r++) for (let q = -rings; q <= rings; q++) if (Math.abs(q + r) <= rings) cells.push([q, r]);
  return cells;
};
const MAPS = Object.fromEntries(
  RINGS.map((rings) => {
    const cells = cellsFor(rings);
    const near = cells.map(([q, r]) => cells.flatMap(([a, b], i) => (Math.max(Math.abs(a - q), Math.abs(b - r), Math.abs(a + b - q - r)) === 1 ? [i] : [])));
    const corner = ([q, r]: readonly [number, number]) => cells.findIndex(([a, b]) => a === q && b === r);
    const n = rings;
    return [rings, { cells, near, corners: ([[0, -n], [n, -n], [n, 0], [0, n], [-n, n], [-n, 0]] as const).map(corner) }];
  }),
);
export const threadMap = (players: number): { cells: readonly (readonly [number, number])[]; near: readonly (readonly number[])[]; corners: readonly number[] } => MAPS[mapRings(players)]!;
/** Welche Ecken die Plätze bekommen, möglichst weit auseinander. */
export const HOME_CORNERS: Record<number, readonly number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] };

export const emptyPurse = (): Purse => ({ grain: 0, folk: 0, gold: 0, idea: 0 });
/** Bezahlvorschlag: die Ware des Pfads, der Rest aus dem größten Vorrat. `null`: zu wenig. */
export function payFor(goods: Purse, path: ThreadPath, step: number, cheaper: number): Purse | null {
  const price = stepPrice(step);
  const pay = emptyPurse();
  pay[PATH_GOOD[path]] = price.own;
  for (let i = Math.max(0, price.any - cheaper); i > 0; i--) {
    const best = [...GOODS_T].sort((a, b) => goods[b] - pay[b] - (goods[a] - pay[a]))[0]!;
    pay[best]++;
  }
  return GOODS_T.every((g) => pay[g] <= goods[g]) ? pay : null;
}
export const payFits = (pay: Purse, goods: Purse, path: ThreadPath, step: number, cheaper: number): boolean => {
  const price = stepPrice(step);
  return GOODS_T.every((g) => pay[g] >= 0 && pay[g] <= goods[g]) && pay[PATH_GOOD[path]] >= price.own && GOODS_T.reduce((n, g) => n + pay[g], 0) === price.own + Math.max(0, price.any - cheaper);
};

/** Was jemand gerade noch entscheiden muss. */
export type ThreadTask = { kind: 'any' | 'find' | 'conquer' | 'invent' } | { kind: 'place'; piece: Piece };
export type ThreadMove =
  | { type: 'people'; people: ThreadPeople }
  | { type: 'step'; path: ThreadPath; pay: Purse }
  | { type: 'era'; card: ThreadEra | null }
  | { type: 'good'; good: ThreadGood }
  | { type: 'land'; at: number }
  | { type: 'invent'; invention: ThreadInvention }
  | { type: 'place'; at: number; turn: number }
  | { type: 'next' };

export interface ThreadSeatView {
  id: string;
  /** Farbe und Form auf Karte und Pfaden, bleibt auch dann gleich, wenn jemand geht. */
  token: number;
  people: ThreadPeople | null;
  /** Das laufende Zeitalter. Größer als `eras` heißt: fertig. */
  age: number;
  done: boolean;
  points: number;
  goods: Purse;
  paths: Record<ThreadPath, number>;
  /** Wie viele Gebäude jeder Art schon in der Stadt stehen. */
  built: Record<ThreadBuilding, number>;
  city: CityPiece[];
  inventions: ThreadInvention[];
  /** Gespielte Zeitalterkarten, die letzte gilt. */
  eras: (ThreadEra | null)[];
  cards: number;
  /** Eigene Länder, volle Reihen und wie viele Länder die Person aufgedeckt hat. */
  lands: number;
  lines: number;
  finds: number;
}
export interface ThreadSaid {
  id: string;
  what: 'step' | 'era' | 'find' | 'land' | 'took' | 'invent' | 'build' | 'wonder' | 'roll' | 'finish';
  path?: ThreadPath;
  n?: number;
  about?: string;
}
export interface ThreadView {
  phase: 'people' | 'play' | 'done';
  result: 'full' | 'left' | null;
  game: number;
  step: number;
  /** Zeitalter pro Partie. */
  length: number;
  seats: ThreadSeatView[];
  turn: string | null;
  task: ThreadTask | null;
  /** Wie viele Entscheidungen danach noch kommen. */
  more: number;
  lands: ThreadLand[];
  /** Felder der Karte, die für die Aufgabe gehen. */
  targets: number[];
  market: ThreadInvention[];
  /** Wer welches Wunder gebaut hat. */
  wonders: Partial<Record<ThreadWonder, string>>;
  said: ThreadSaid | null;
  winners: string[];
  hand: ThreadEra[];
  offer: ThreadPeople[] | null;
}
