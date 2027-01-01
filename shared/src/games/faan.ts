import type { FaanItem, FaanKind, Meld, Tile } from '../views.ts';

/** Spielziegel in fester Reihenfolge, je viermal vorhanden. */
export const KINDS: Tile[] = [
  ...['m', 'p', 's'].flatMap((suit) => Array.from({ length: 9 }, (_, i) => `${suit}${i + 1}`)),
  'we',
  'ws',
  'ww',
  'wn',
  'dr',
  'dg',
  'dw',
];
export const BONUS: Tile[] = ['f1', 'f2', 'f3', 'f4', 'g1', 'g2', 'g3', 'g4'];
const WINDS = ['we', 'ws', 'ww', 'wn'];

const INDEX = new Map(KINDS.map((tile, i) => [tile, i]));
export const indexOf = (tile: Tile): number => INDEX.get(tile) ?? -1;
export const isBonus = (tile: Tile): boolean => BONUS.includes(tile);
export const sortTiles = (tiles: Tile[]): Tile[] => [...tiles].sort((a, b) => indexOf(a) - indexOf(b));

const isHonor = (i: number): boolean => i >= 27;
const isEnd = (i: number): boolean => !isHonor(i) && (i % 9 === 0 || i % 9 === 8);
const ORPHANS = KINDS.map((_, i) => i).filter((i) => isHonor(i) || isEnd(i));

/** Ein Satz: Folge ab `at` oder Drilling (auch Vierling) aus `at`. */
interface Set3 {
  run: boolean;
  at: number;
}
interface Shape {
  pair: number;
  sets: Set3[];
}

export function countKinds(tiles: Tile[]): number[] {
  const counts = Array<number>(34).fill(0);
  for (const tile of tiles) counts[indexOf(tile)]!++;
  return counts;
}

function splitSets(counts: number[], from: number): Set3[][] {
  const at = counts.findIndex((n, i) => i >= from && n > 0);
  if (at < 0) return [[]];
  const out: Set3[][] = [];
  const take = (kinds: number[], set: Set3) => {
    for (const i of kinds) counts[i]!--;
    for (const rest of splitSets(counts, at)) out.push([set, ...rest]);
    for (const i of kinds) counts[i]!++;
  };
  if (counts[at]! >= 3) take([at, at, at], { run: false, at });
  if (!isHonor(at) && at % 9 <= 6 && counts[at + 1]! > 0 && counts[at + 2]! > 0) {
    take([at, at + 1, at + 2], { run: true, at });
  }
  return out;
}

/** Alle Zerlegungen der verdeckten Ziegel in Sätze und ein Paar. */
export function shapes(tiles: Tile[]): Shape[] {
  if (tiles.length % 3 !== 2) return [];
  const counts = countKinds(tiles);
  return counts.flatMap((n, pair) => {
    if (n < 2) return [];
    counts[pair]! -= 2;
    const found = splitSets(counts, 0).map((sets) => ({ pair, sets }));
    counts[pair]! += 2;
    return found;
  });
}

export function isThirteenOrphans(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const counts = countKinds(tiles);
  return ORPHANS.every((i) => counts[i]! > 0) && ORPHANS.reduce((n, i) => n + counts[i]!, 0) === 14;
}

export function isNineGates(tiles: Tile[]): boolean {
  if (tiles.length !== 14) return false;
  const counts = countKinds(tiles);
  const suit = Math.floor(indexOf(tiles[0]!) / 9);
  return suit < 3 && [3, 1, 1, 1, 1, 1, 1, 1, 3].every((n, i) => counts[suit * 9 + i]! >= n)
    && counts.slice(suit * 9, suit * 9 + 9).reduce((a, b) => a + b, 0) === 14;
}

export interface WinContext {
  /** Verdeckte Ziegel einschließlich Gewinnziegel. */
  tiles: Tile[];
  melds: Meld[];
  bonus: Tile[];
  winning: Tile;
  selfDrawn: boolean;
  /** 0 Ost bis 3 Nord. */
  seatWind: number;
  roundWind: number;
  robbedKong: boolean;
  lastTile: boolean;
  kongReplacement: boolean;
  heavenly: boolean;
  earthly: boolean;
}

/** Ab hier zahlt die Tabelle nicht mehr. Limithände zählen genau so viel. */
export const LIMIT = 10;

const sum = (items: FaanItem[]): number => items.reduce((n, i) => n + i.faan, 0);

/** Beste Wertung der Hand. `null`, wenn sie nicht fertig ist. */
export function scoreHand(win: WinContext): { items: FaanItem[]; faan: number } | null {
  const extras = extraItems(win);
  const limit = (kind: FaanKind): FaanItem[] => [{ kind, faan: LIMIT }];
  const options: FaanItem[][] = [];
  if (win.melds.length === 0 && isThirteenOrphans(win.tiles)) options.push(limit('thirteenOrphans'));
  const found = shapes(win.tiles);
  if (found.length > 0) {
    if (win.heavenly) options.push(limit('heavenlyHand'));
    if (win.earthly) options.push(limit('earthlyHand'));
    if (win.melds.length === 0 && isNineGates(win.tiles)) options.push(limit('nineGates'));
  }
  for (const shape of found) {
    const { items, isLimit } = shapeItems(shape, win);
    options.push(isLimit ? items : [...items, ...extras]);
  }
  if (options.length === 0) return null;
  const items = options.reduce((best, next) => (sum(next) > sum(best) ? next : best));
  return { items, faan: sum(items) };
}

function shapeItems(shape: Shape, win: WinContext): { items: FaanItem[]; isLimit: boolean } {
  const melded = win.melds.map((m): Set3 => ({ run: m.type === 'chow', at: indexOf(sortTiles(m.tiles)[0]!) }));
  const sets = [...shape.sets, ...melded];
  const triplets = sets.filter((s) => !s.run);
  const kinds = [shape.pair, ...sets.map((s) => s.at)];
  const has = (tile: Tile) => triplets.some((s) => s.at === indexOf(tile));
  const only = (kind: FaanKind) => ({ items: [{ kind, faan: LIMIT }], isLimit: true });

  const winds = WINDS.filter(has).length;
  const allTriplets = triplets.length === 4;
  if (winds === 4) return only('greatWinds');
  if (kinds.every(isHonor)) return only('allHonors');
  if (allTriplets && kinds.every(isEnd)) return only('allTerminals');
  if (win.melds.length === 4 && win.melds.every((m) => m.type === 'kong' || m.type === 'concealedKong')) {
    return only('allKongs');
  }

  const items: FaanItem[] = [];
  const add = (kind: FaanKind, faan: number) => items.push({ kind, faan });
  if (triplets.length === 0) add('commonHand', 1);
  if (allTriplets) {
    // Ein abgeworfener Ziegel darf nur das Paar vollenden, sonst ist ein Drilling offen.
    const concealed =
      win.melds.every((m) => m.type === 'concealedKong') && (win.selfDrawn || shape.pair === indexOf(win.winning));
    if (concealed) add('concealedTriplets', 8);
    else add('allTriplets', 3);
    if (kinds.every((i) => isHonor(i) || isEnd(i))) add('mixedTerminals', 1);
  }
  const suits = new Set(kinds.filter((i) => !isHonor(i)).map((i) => Math.floor(i / 9)));
  if (suits.size === 1) {
    if (kinds.some(isHonor)) add('mixedSuit', 3);
    else add('oneSuit', 7);
  }
  if (winds === 3 && WINDS.some((w) => indexOf(w) === shape.pair)) add('smallWinds', 6);
  const dragons = ['dr', 'dg', 'dw'].filter(has).length;
  if (dragons === 3) add('greatDragons', 5);
  if (dragons === 2 && shape.pair >= indexOf('dr')) add('smallDragons', 3);
  if (dragons > 0) add('dragon', dragons);
  if (has(WINDS[win.seatWind]!)) add('seatWind', 1);
  if (has(WINDS[win.roundWind]!)) add('roundWind', 1);
  return { items, isLimit: false };
}

/** Faan, die nicht von der Form der Hand abhängen. */
function extraItems(win: WinContext): FaanItem[] {
  const items: FaanItem[] = [];
  const add = (kind: FaanKind, faan: number) => items.push({ kind, faan });
  if (win.selfDrawn) add('selfDrawn', 1);
  if (win.melds.every((m) => m.type === 'concealedKong')) add('concealedHand', 1);
  if (win.robbedKong) add('robbedKong', 1);
  if (win.lastTile) add('lastTile', 1);
  if (win.kongReplacement) add('kongReplacement', 1);
  if (win.bonus.length === 0) add('noFlowers', 1);
  for (const group of ['f', 'g']) {
    const mine = win.bonus.filter((b) => b[0] === group);
    if (mine.length === 4) add('flowerSet', 2);
    else if (mine.includes(`${group}${win.seatWind + 1}`)) add('ownFlower', 1);
  }
  return items;
}

export const MIN_FAAN = 3;
const TABLE = [10, 20, 30, 40, 60, 80, 120, 160];

/** Was ein Verlierer einfach zahlt. */
export const baseChips = (faan: number): number => TABLE[Math.min(faan, LIMIT) - MIN_FAAN] ?? 0;
