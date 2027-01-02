/** Pablo Spezial: Rollen, Häuser und Werte, für Server und Client. Prinzip von Ohne Furcht und Adel, eigene Namen und Werte. */
export const PABLO_MIN = 2;
export const PABLO_MAX = 7;
/** So viele Häuser in einer Straße beenden die Partie. */
export const PABLO_GOALS = [6, 8] as const;

/** In der Reihenfolge, in der sie aufgerufen werden. */
export const PABLO_ROLES = ['shadow', 'thief', 'juggler', 'patron', 'keeper', 'trader', 'builder', 'wrecker'] as const;
export type PabloRole = (typeof PABLO_ROLES)[number];
export const PABLO_COLORS = ['y', 'b', 'g', 'r', 's'] as const;
export type PabloColor = (typeof PABLO_COLORS)[number];
/** Für Häuser dieser Farbe bekommt die Rolle Geld. */
export const PABLO_PAYS: Partial<Record<PabloRole, PabloColor>> = { patron: 'y', keeper: 'b', trader: 'g', wrecker: 'r' };

/** Farbe, Preis, Anzahl im Stapel. */
const LIST = {
  cafe: ['y', 3, 5], theater: ['y', 4, 4], palace: ['y', 5, 3],
  well: ['b', 1, 3], tea: ['b', 2, 3], bath: ['b', 3, 3], library: ['b', 5, 2],
  kiosk: ['g', 1, 5], market: ['g', 2, 4], bakery: ['g', 2, 4], workshop: ['g', 3, 3], harbor: ['g', 4, 3], store: ['g', 5, 2],
  guard: ['r', 1, 3], fire: ['r', 2, 3], arena: ['r', 3, 3], tower: ['r', 5, 2],
  regulars: ['s', 2, 1], stone: ['s', 3, 1], lookout: ['s', 4, 1], vault: ['s', 4, 1], museum: ['s', 4, 1], press: ['s', 4, 1], flea: ['s', 4, 1],
  kitchen: ['s', 5, 1], archive: ['s', 5, 1], gate: ['s', 6, 1],
} as const satisfies Record<string, readonly [PabloColor, number, number]>;
export type PabloHouse = keyof typeof LIST;
export const PABLO_HOUSES = Object.keys(LIST) as PabloHouse[];
export const houseColor = (house: PabloHouse): PabloColor => LIST[house][0];
export const houseCost = (house: PabloHouse): number => LIST[house][1];
export const PABLO_DECK: readonly PabloHouse[] = PABLO_HOUSES.flatMap((house) => Array<PabloHouse>(LIST[house][2]).fill(house));
export const PABLO_SPECIALS = PABLO_HOUSES.filter((house) => houseColor(house) === 's');

export const PABLO_COINS = 2;
export const PABLO_START = { coins: 2, cards: 4 };
/** Die Druckerei: Preis und Karten. Der Flohmarkt: Münzen pro Karte. */
export const PABLO_PRESS = { cost: 2, cards: 3 };
export const PABLO_FLEA = 2;
export const PABLO_BONUS = { first: 4, full: 2, colors: 3, gate: 2 };

/** Einkommen der Rolle aus dieser Straße. Die Garküche zählt für jede Farbe. */
export function pabloIncome(role: PabloRole, row: readonly PabloHouse[]): number {
  const color = PABLO_PAYS[role];
  return color ? row.filter((house) => houseColor(house) === color || house === 'kitchen').length : 0;
}

/** Was es kostet, dieses Haus abzureißen. `null`: geht nie. */
export const razeCost = (house: PabloHouse): number | null => (house === 'stone' ? null : houseCost(house) - 1);

/** Alle fünf Farben? Der Stammtisch zählt als eine beliebige. */
export function allColors(row: readonly PabloHouse[]): boolean {
  const colors = new Set(row.filter((house) => house !== 'regulars').map(houseColor));
  return colors.size + (row.includes('regulars') ? 1 : 0) >= PABLO_COLORS.length;
}

export interface PabloPoints {
  houses: number;
  colors: number;
  full: number;
  extra: number;
  total: number;
}
export function pabloPoints(row: readonly PabloHouse[], coins: number, cards: number, goal: number, first: boolean): PabloPoints {
  const houses = row.reduce((sum, house) => sum + houseCost(house), 0);
  const colors = allColors(row) ? PABLO_BONUS.colors : 0;
  const full = first ? PABLO_BONUS.first : row.length >= goal ? PABLO_BONUS.full : 0;
  const extra = (row.includes('gate') ? PABLO_BONUS.gate : 0) + (row.includes('vault') ? Math.floor(coins / 2) : 0) + (row.includes('museum') ? cards : 0);
  return { houses, colors, full, extra, total: houses + colors + full + extra };
}

export type PabloMove =
  | { type: 'pick'; role: PabloRole }
  | { type: 'coins' | 'cards' | 'income' | 'press' | 'end' | 'next' }
  | { type: 'keep' | 'build' | 'flea'; house: PabloHouse }
  /** Der Schatten nennt, wer aussetzt, der Langfinger, wen er beklaut. */
  | { type: 'name'; role: PabloRole }
  | { type: 'swap'; id: string }
  | { type: 'redraw'; houses: PabloHouse[] }
  | { type: 'raze'; id: string; house: PabloHouse };

export interface PabloSeatView {
  id: string;
  cards: number;
  coins: number;
  row: PabloHouse[];
  /** Nur schon aufgerufene Rollen, am Ende alle. */
  roles: PabloRole[];
  points: PabloPoints | null;
}
export interface PabloView {
  phase: 'draft' | 'play' | 'done';
  result: 'full' | 'left' | null;
  game: number;
  round: number;
  step: number;
  goal: number;
  seats: PabloSeatView[];
  /** Wer Pablos Hut hat, wählt zuerst. */
  hat: string;
  /** Wer wählt oder an der Reihe ist. */
  turn: string | null;
  /** Die Rolle, die gerade handelt. */
  role: PabloRole | null;
  /** Offen weggelegte Rollen dieser Runde. */
  open: PabloRole[];
  /** Schon aufgerufen. `null`: Niemand hat sich gemeldet. */
  called: { role: PabloRole; id: string | null }[];
  /** Was der Schatten und der Langfinger genannt haben. */
  silenced: PabloRole | null;
  robbed: PabloRole | null;
  /** Wer zuerst fertig war. Die Runde ist dann die letzte. */
  first: string | null;
  deck: number;
  took: boolean;
  /** So viele Häuser gehen in diesem Zug noch. */
  builds: number;
  income: number;
  /** Hat die Rolle noch eine Fähigkeit, die man auslösen muss? */
  power: boolean;
  press: boolean;
  flea: boolean;
  said: { id: string; what: 'coins' | 'cards' | 'build' | 'income' | 'silence' | 'rob' | 'robbed' | 'swap' | 'redraw' | 'raze' | 'press' | 'flea'; house?: PabloHouse; role?: PabloRole; about?: string; n?: number } | null;
  winners: string[];
  /** Nur die eigene Hand, die eigenen Rollen und was man gerade wählen darf. */
  hand: PabloHouse[];
  mine: PabloRole[];
  pool: PabloRole[] | null;
  /** Zu zweit legt man nach dem Wählen eine Rolle verdeckt weg. */
  drop: boolean;
  drawn: PabloHouse[] | null;
}
