/** Quoten, die Server und Client gleich brauchen. */

/** Drei Ringe: Wert je Feld als Vielfaches des Einsatzes, von innen nach außen. */
export const RINGS = [
  [1.3, 3, 7],
  [1.6, 4.5, 12, 35, 100],
  [1.9, 4.2, 9.5, 20, 45, 100, 200],
] as const;
export type RingSign = 'water' | 'earth' | 'fire' | 'wind' | 'skull';
/** Von 100 Drehungen. */
export const RING_CHANCES: Record<RingSign, number> = { water: 21, earth: 18, fire: 15, wind: 8, skull: 38 };
/** Insider: Wer „Doitsu für Noah“ eingestellt hat, zieht einmal von hundert Wind statt Totenkopf. Damit verliert das Haus seinen Vorteil. */
export const LUCKY_RING_CHANCES: Record<RingSign, number> = { ...RING_CHANCES, wind: 9, skull: 37 };

/** Hühnerlauf: Spuren und Chance pro Spur, in Prozent heil anzukommen. */
export const ROADS = {
  easy: { lanes: 20, safe: 96 },
  medium: { lanes: 16, safe: 88 },
  hard: { lanes: 12, safe: 80 },
  wild: { lanes: 8, safe: 60 },
} as const;
export type RoadLevel = keyof typeof ROADS;
export const ROAD_LEVELS = Object.keys(ROADS) as RoadLevel[];

/** Auszahlung nach `lane` Spuren als Vielfaches des Einsatzes. Drei Prozent bleiben beim Haus. */
export const roadFactor = (level: RoadLevel, lane: number): number =>
  lane === 0 ? 0 : Math.floor((97 / (ROADS[level].safe / 100) ** lane) + 1e-9) / 100;

/** Kugelfall: zwölf Reihen Nägel, darunter dreizehn Fächer. Werte von außen nach innen, als Vielfaches des Einsatzes. */
export const PEG_ROWS = 12;
export const PEG_BALLS = [1, 3, 5, 10] as const;
const half = {
  low: [12, 3, 1.6, 1.2, 1.1, 1, 0.5],
  medium: [20, 9, 4, 2, 1.1, 0.6, 0.3],
  high: [130, 24, 8, 2, 0.7, 0.2, 0.2],
} as const;
export type PegRisk = keyof typeof half;
export const PEG_RISKS = Object.keys(half) as PegRisk[];
export const PEGS = Object.fromEntries(PEG_RISKS.map((risk) => [risk, [...half[risk], ...half[risk].slice(0, -1).reverse()]])) as Record<PegRisk, number[]>;
/** Der Weg einer Kugel: ein Bit pro Reihe, 1 heißt rechts. Die Summe ist das Fach. */
export const pegSlot = (path: number): number => Array.from({ length: PEG_ROWS }, (_, row) => (path >> row) & 1).reduce((a, b) => a + b, 0);
export const PEG_STEP_MS = 130;
export const PEG_GAP_MS = 170;
/** So lange fallen alle Kugeln eines Wurfs. */
export const pegsMs = (balls: number): number => (balls - 1) * PEG_GAP_MS + (PEG_ROWS + 2) * PEG_STEP_MS;

/** Chips sind ganze Zahlen, abgerundet wird immer. */
export const pay = (stake: number, factor: number): number => Math.floor(stake * factor + 1e-6);

/** Roulette: 0 bis 36, danach die Felder außen. */
export const ROULETTE_NUMBERS = 37;
export const ROULETTE_OUTSIDE = ['dozen1', 'dozen2', 'dozen3', 'low', 'even', 'red', 'black', 'odd', 'high'] as const;
export const ROULETTE_WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
  28, 12, 35, 3, 26,
] as const;
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const isRed = (n: number): boolean => REDS.has(n);

/** Gewinnt das Feld `spot` bei der Zahl `n`? */
export function rouletteHits(spot: number, n: number): boolean {
  if (spot < ROULETTE_NUMBERS) return spot === n;
  if (n === 0) return false;
  switch (ROULETTE_OUTSIDE[spot - ROULETTE_NUMBERS]) {
    case 'dozen1':
      return n <= 12;
    case 'dozen2':
      return n > 12 && n <= 24;
    case 'dozen3':
      return n > 24;
    case 'low':
      return n <= 18;
    case 'high':
      return n > 18;
    case 'even':
      return n % 2 === 0;
    case 'odd':
      return n % 2 === 1;
    case 'red':
      return isRed(n);
    case 'black':
      return !isRed(n);
    default:
      return false;
  }
}
/** Gewinn pro Chip, ohne den Einsatz. */
export const rouletteOdds = (spot: number): number => (spot < ROULETTE_NUMBERS ? 35 : spot < ROULETTE_NUMBERS + 3 ? 2 : 1);
