/** Schiffe versenken: Brett und Flotte. Der Client braucht beides zum Aufstellen. */
export const SEA = 10;
export const FLEET = [5, 4, 3, 3, 2] as const;

export interface Ship {
  /** Feld oben links, Zeile mal 10 plus Spalte. */
  at: number;
  size: number;
  down: boolean;
}

/** Felder eines Schiffs oder null, wenn es über den Rand ragt. */
export function shipCells({ at, size, down }: Ship): number[] | null {
  const row = Math.floor(at / SEA);
  const col = at % SEA;
  if (at < 0 || row >= SEA || (down ? row : col) + size > SEA) return null;
  return Array.from({ length: size }, (_, i) => at + i * (down ? SEA : 1));
}

/** Ein Feld und seine Nachbarn, auch über Eck. */
export function around(cell: number): number[] {
  const row = Math.floor(cell / SEA);
  const col = cell % SEA;
  const cells: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(SEA - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(SEA - 1, col + 1); c++) cells.push(r * SEA + c);
  }
  return cells;
}

/** Schiffe, die über den Rand ragen oder ein anderes berühren. */
export function misplaced(ships: readonly Ship[]): number[] {
  const cells = ships.map(shipCells);
  return ships.flatMap((_, i) => {
    const mine = cells[i];
    if (!mine) return [i];
    const near = new Set(mine.flatMap(around));
    return cells.some((other, j) => j !== i && other?.some((cell) => near.has(cell))) ? [i] : [];
  });
}
