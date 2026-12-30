/** Ablauf einer Drehung im Spiel „Steinregen“. Server und Client rechnen damit gleich lang. */
export const SLOT_SIZE = 7;
export const SLOT_BONUS = 'S';
/** Ab so vielen Steinen gilt die Spalte in `SLOT_PAYS`. */
export const SLOT_SIZES = [5, 6, 7, 8, 9, 11, 15] as const;
/** Zehntel des Einsatzes für eine Gruppe, je Stein eine Zeile. */
export const SLOT_PAYS = [
  [25, 35, 60, 100, 200, 500, 2000],
  [14, 18, 30, 50, 100, 250, 1000],
  [8, 11, 18, 30, 60, 150, 500],
  [5, 7, 11, 18, 32, 80, 300],
  [3, 4, 6, 10, 20, 50, 200],
  [3, 4, 6, 10, 20, 50, 200],
];

/** Ab drei Bonus-Ziegeln: Freispiele, in Freispielen weitere. */
const FREE_SPINS = 6;
const MORE_SPINS = 3;
const MAX_FREE = 15;
/** Wie viele Freispiele es nach einer Drehung insgesamt sind. `grid` ist ihr letztes Bild. */
export const freeAfter = (free: number, spin: number, grid: string): number =>
  grid.split(SLOT_BONUS).length > 3 ? Math.min(MAX_FREE, free + (spin === 0 ? FREE_SPINS : MORE_SPINS)) : free;

export interface SlotStep {
  /** 49 Zeichen, zeilenweise von oben. 0 bis 5 sind Steine, S ist der Bonus. */
  grid: string;
  /** Was in diesem Bild verschwindet. */
  wins: { cells: number[]; amount: number }[];
  factor: number;
}
export interface SlotRound {
  /** Die bezahlte Drehung, danach Freispiele. */
  spins: SlotStep[][];
  total: number;
}
export interface SlotFrame extends SlotStep {
  /** 0 ist die bezahlte Drehung. */
  spin: number;
  /** So viele Freispiele sind bis hierher bekannt. */
  free: number;
  /** Erstes Bild einer Drehung: alle Steine sind neu. */
  first: boolean;
  /** Gewinn einschließlich dieses Bildes. */
  sum: number;
  ms: number;
}

export function slotFrames(round: SlotRound): SlotFrame[] {
  let sum = 0;
  let free = 0;
  return round.spins.flatMap((steps, spin) => {
    const known = free;
    free = freeAfter(free, spin, steps.at(-1)!.grid);
    return steps.map((step, i) => {
      sum += step.wins.reduce((n, w) => n + w.amount, 0);
      const last = i === steps.length - 1;
      // Fallen 450 ms, Gewinn 650 ms ansehen, vor Freispielen kurz innehalten.
      const pause = step.wins.length > 0 ? 650 : last && spin < round.spins.length - 1 ? (spin === 0 ? 900 : 350) : 150;
      return { ...step, spin, free: known, first: i === 0, sum, ms: (i === 0 ? 600 : 450) + pause };
    });
  });
}

/** Lässt Steine nachrutschen. `fell` sagt pro Feld, um wie viele Reihen der Stein gefallen ist. */
export function tumble(grid: string, gone: ReadonlySet<number>, next: () => string): { grid: string; fell: number[] } {
  const cells = [...grid];
  const fell = cells.map(() => 0);
  for (let col = 0; col < SLOT_SIZE; col++) {
    let holes = 0;
    for (let row = SLOT_SIZE - 1; row >= 0; row--) {
      const at = row * SLOT_SIZE + col;
      if (gone.has(at)) holes++;
      else if (holes > 0) {
        cells[at + holes * SLOT_SIZE] = cells[at]!;
        fell[at + holes * SLOT_SIZE] = holes;
      }
    }
    for (let row = 0; row < holes; row++) {
      cells[row * SLOT_SIZE + col] = next();
      fell[row * SLOT_SIZE + col] = holes;
    }
  }
  return { grid: cells.join(''), fell };
}
