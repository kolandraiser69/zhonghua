import type { Meld, Tile } from '../views.ts';
import { indexOf, isThirteenOrphans, KINDS } from './faan.ts';

/** Geht der Rest in Sätzen auf? */
function setsOnly(counts: number[], from = 0): boolean {
  let at = from;
  while (at < 34 && counts[at] === 0) at++;
  if (at === 34) return true;
  if (counts[at]! >= 3) {
    counts[at]! -= 3;
    const ok = setsOnly(counts, at);
    counts[at]! += 3;
    if (ok) return true;
  }
  if (at >= 27 || at % 9 > 6 || !counts[at + 1] || !counts[at + 2]) return false;
  for (const i of [0, 1, 2]) counts[at + i]!--;
  const ok = setsOnly(counts, at);
  for (const i of [0, 1, 2]) counts[at + i]!++;
  return ok;
}

function complete(counts: number[]): boolean {
  return counts.some((n, pair) => {
    if (n < 2) return false;
    counts[pair]! -= 2;
    const ok = setsOnly(counts);
    counts[pair]! += 2;
    return ok;
  });
}

/** Sieben Paare. `four`: Vier gleiche zählen als zwei Paare (Sichuan), sonst müssen alle verschieden sein (Riichi). */
export function isSevenPairs(tiles: readonly Tile[], four: boolean): boolean {
  if (tiles.length !== 14) return false;
  const counts = new Map<Tile, number>();
  for (const tile of tiles) counts.set(tile, (counts.get(tile) ?? 0) + 1);
  return [...counts.values()].every((n) => n === 2 || (four && n === 4));
}

/** Mit welchen Ziegeln diese Hand fertig wird. Ziegel, die man schon viermal hat, zählen nicht. */
export function waitsOf(hand: readonly Tile[], melds: readonly Meld[], variant: 'riichi' | 'sichuan'): Tile[] {
  if (hand.length % 3 !== 1) return [];
  const counts = Array<number>(34).fill(0);
  for (const tile of hand) counts[indexOf(tile)]!++;
  return KINDS.slice(0, variant === 'sichuan' ? 27 : 34).filter((tile, i) => {
    if (counts[i] === 4 || melds.some((m) => m.tiles.length === 4 && m.tiles[0] === tile)) return false;
    counts[i]!++;
    const ok = complete(counts);
    counts[i]!--;
    if (ok || melds.length > 0) return ok;
    const all = [...hand, tile];
    return isSevenPairs(all, variant === 'sichuan') || (variant === 'riichi' && isThirteenOrphans(all));
  });
}
