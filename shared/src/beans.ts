/** Sorten im Bohnenhandel: Zahl der Karten und wie viele Bohnen es für 1, 2, 3 und 4 Taler braucht. */
export const BEANS = [
  { cards: 20, steps: [4, 6, 8, 10] },
  { cards: 18, steps: [3, 6, 8, 9] },
  { cards: 16, steps: [3, 5, 7, 8] },
  { cards: 14, steps: [3, 5, 6, 7] },
  { cards: 12, steps: [2, 4, 6, 7] },
  { cards: 10, steps: [2, 4, 5, 6] },
  { cards: 8, steps: [2, 3, 4, 5] },
  { cards: 6, steps: [2, 2, 3, 4] },
  // Erst ab 6 Personen dabei.
  { cards: 24, steps: [4, 7, 10, 12] },
  { cards: 22, steps: [4, 7, 9, 11] },
] as const;
export const beanKinds = (players: number): number => (players >= 6 ? 10 : 8);
export const coinsFor = (kind: number, count: number): number => BEANS[kind]!.steps.filter((n) => n <= count).length;
/** So oft geht der Stapel durch. */
export const BEAN_LENGTHS = [1, 2, 3] as const;
export const fieldPrice = (players: number): number => (players >= 6 ? 2 : 3);
/** Ein Feld mit nur einer Bohne ist geschützt, solange ein anderes mehr trägt. */
export const mayHarvest = (fields: readonly ({ count: number } | null)[], at: number): boolean =>
  !!fields[at] && (fields[at].count > 1 || fields.every((f) => !f || f.count === 1));
