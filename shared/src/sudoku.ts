export const SUDOKU_LEVELS = ['easy', 'medium', 'hard'] as const;
export type SudokuLevel = (typeof SUDOKU_LEVELS)[number];
/** So lange dürfen die anderen noch weitermachen, wenn jemand fertig ist. */
export const SUDOKU_REST_MS = 3 * 60_000;

/** `cells`: 81 Ziffern, 0 ist leer. `notes`: pro Feld ein Bit je Ziffer. */
export type SudokuMove = { type: 'save'; cells: string; notes: number[] } | { type: 'quit' } | { type: 'next' };
export interface SudokuView {
  phase: 'play' | 'done';
  level: SudokuLevel;
  round: number;
  puzzle: string;
  /** Erst am Ende. */
  solution: string | null;
  startedAt: number;
  until: number | null;
  winners: string[];
  mine: { cells: string; notes: number[] } | null;
  seats: {
    id: string;
    /** Wie viele der leeren Felder ausgefüllt sind, ob richtig oder falsch. */
    filled: number;
    /** Gebrauchte Zeit in ms, sobald gelöst. */
    time: number | null;
    quit: boolean;
    wins: number;
  }[];
  /** So viele Felder waren am Anfang leer. */
  blanks: number;
}

const UNITS: number[][] = [];
for (let i = 0; i < 9; i++) {
  const nine = Array.from({ length: 9 }, (_, k) => k);
  UNITS.push(nine.map((k) => i * 9 + k));
  UNITS.push(nine.map((k) => k * 9 + i));
  UNITS.push(nine.map((k) => Math.floor(i / 3) * 27 + (i % 3) * 3 + Math.floor(k / 3) * 9 + (k % 3)));
}
/** Zeilen, Spalten und Kästen, je neun Felder. */
export const SUDOKU_UNITS: readonly (readonly number[])[] = UNITS;
/** Alle Felder, die sich mit diesem eine Zeile, Spalte oder einen Kasten teilen. */
export const SUDOKU_PEERS: readonly (readonly number[])[] = Array.from({ length: 81 }, (_, at) => [
  ...new Set(UNITS.filter((u) => u.includes(at)).flat().filter((i) => i !== at)),
]);

/** Felder, deren Ziffer in derselben Zeile, Spalte oder im Kasten noch einmal steht. */
export function sudokuClashes(cells: string): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (cells[i] !== '0' && SUDOKU_PEERS[i]!.some((p) => cells[p] === cells[i])) out.add(i);
  }
  return out;
}
