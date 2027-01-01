import type { FaanItem, FaanKind, Meld, Suit, Tile } from '../views.ts';
import { countKinds, shapes } from './faan.ts';
import { isSevenPairs } from './waits.ts';

/** Einfacher Einsatz in Chips, die Hand vervielfacht ihn. */
export const SICHUAN_BASE = 10;
export const SICHUAN_CAP = 16;

export interface SichuanContext {
  /** Verdeckte Ziegel einschließlich Gewinnziegel. */
  tiles: Tile[];
  melds: Meld[];
  /** Die Farbe, die man abgeben muss. */
  away: Suit;
  kongReplacement?: boolean;
  robbedKong?: boolean;
  lastTile?: boolean;
}

/** Wert der Hand als Vielfaches. `null`, wenn sie nicht fertig ist oder die abgewählte Farbe enthält. */
export function scoreSichuan(win: SichuanContext): { items: FaanItem[]; faan: number } | null {
  const all = [...win.tiles, ...win.melds.flatMap((m) => m.tiles)];
  if (all.some((t) => t[0] === win.away)) return null;
  const found = shapes(win.tiles);
  const pairs = win.melds.length === 0 && isSevenPairs(win.tiles, true);
  if (found.length === 0 && !pairs) return null;

  const items: FaanItem[] = [];
  const add = (kind: FaanKind, faan: number) => items.push({ kind, faan });
  if (pairs) add('sevenPairs', 4);
  else if (found.some((s) => s.sets.every((x) => !x.run))) add('allTriplets', 2);
  if (new Set(all.map((t) => t[0])).size === 1) add('oneSuit', 4);
  const fours = countKinds(all).filter((n) => n === 4).length;
  if (fours > 0) add('root', 2 ** fours);
  if (win.kongReplacement) add('kongReplacement', 2);
  if (win.robbedKong) add('robbedKong', 2);
  if (win.lastTile) add('lastTile', 2);
  if (items.length === 0) add('plain', 1);
  return { items, faan: Math.min(SICHUAN_CAP, items.reduce((n, i) => n * i.faan, 1)) };
}
