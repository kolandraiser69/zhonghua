/** Werte und Farben der Chips, für die Zeichnung und den 3D-Tisch gleich. */
export const CHIP_COLORS: Record<number, string> = {
  1000: '--ink',
  500: '--yellow',
  200: '--ink',
  100: '--green',
  50: '--blue',
  20: '--muted',
  10: '--red',
  5: '--muted',
  1: '--muted',
};

export const CHIP_VALUES = [1000, 500, 100, 50, 10, 5, 1] as const;
/** Zerlegt einen Betrag in höchstens `max` Chips, große zuerst. Die genaue Zahl steht immer daneben. */
export function chipsFor(amount: number, max: number, split = true): number[] {
  const chips: number[] = [];
  let rest = Math.max(0, Math.floor(amount));
  for (const value of CHIP_VALUES) {
    // Ein einzelner großer Chip sähe nach wenig aus, darum mit `split` lieber zwei kleinere.
    if (split && value > 1 && amount < value * 2) continue;
    while (rest >= value && chips.length < max) {
      chips.push(value);
      rest -= value;
    }
  }
  return chips;
}
