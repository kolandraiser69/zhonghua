/** Eigenes Brett mit 32 Feldern: sechs Länder mit je drei Städten, vier Bahnhöfe, zwei Werke. */
export type Lot =
  | { type: 'start' | 'jail' | 'park' | 'toJail' | 'event' | 'tax' }
  | { type: 'city'; group: number; price: number; code: string }
  | { type: 'station'; price: number; code: string }
  | { type: 'works'; price: number; code: string };

const city = (group: number, price: number, code: string): Lot => ({ type: 'city', group, price, code });
const station = (code: string): Lot => ({ type: 'station', price: 200, code });
const works = (code: string): Lot => ({ type: 'works', price: 150, code });
const event: Lot = { type: 'event' };

export const LOTS: readonly Lot[] = [
  { type: 'start' }, city(0, 60, 'OMO'), event, city(0, 60, 'BNX'), station('N'), city(0, 80, 'SJJ'), { type: 'tax' }, city(1, 100, 'NAP'),
  { type: 'jail' }, city(1, 100, 'MIL'), city(1, 120, 'ROM'), works('W'), station('E'), city(2, 140, 'HAM'), city(2, 140, 'MUC'), city(2, 160, 'BER'),
  { type: 'park' }, city(3, 180, 'CTU'), event, city(3, 180, 'BJS'), station('S'), city(3, 200, 'SHA'), works('A'), city(4, 240, 'KYO'),
  { type: 'toJail' }, city(4, 240, 'OSA'), city(4, 260, 'TYO'), event, station('W'), city(5, 320, 'BRN'), city(5, 320, 'BSL'), city(5, 380, 'ZRH'),
];
export const JAIL = 8;
export const START_CASH = 1500;
export const START_BONUS = 200;
export const BAIL = 50;
export const TAX = 100;
export const STREETS_MAX = 6;
/** Nach so vielen Runden gewinnt das größte Vermögen. 0 heißt: bis nur noch jemand übrig ist. */
export const STREET_ROUNDS = [15, 25, 0] as const;
/** Fünf Häuser sind ein Hotel. */
export const HOTEL = 5;

const HOUSE_PRICES = [50, 50, 100, 100, 150, 200];
export const housePrice = (at: number): number => {
  const lot = LOTS[at];
  return lot?.type === 'city' ? HOUSE_PRICES[lot.group]! : 0;
};
const FACTORS = [1, 5, 14, 32, 42, 52];
/** Miete einer Stadt mit 0 bis 5 Häusern. Ohne Haus zahlt ein ganzes Land doppelt. */
export function cityRent(at: number, houses: number, whole = false): number {
  const lot = LOTS[at];
  if (lot?.type !== 'city') return 0;
  if (houses === 0) return Math.round(lot.price * 0.08) * (whole ? 2 : 1);
  return Math.round((lot.price * 0.08 * FACTORS[houses]!) / 5) * 5;
}
export const stationRent = (owned: number): number => 25 * 2 ** (owned - 1);
export const worksRent = (owned: number, dice: number): number => dice * (owned > 1 ? 10 : 4);
export const priceOf = (at: number): number => {
  const lot = LOTS[at];
  return lot && 'price' in lot ? lot.price : 0;
};
export const pledgeOf = (at: number): number => priceOf(at) / 2;
export const redeemOf = (at: number): number => Math.round(pledgeOf(at) * 1.1);
/** Alle Felder, die mit diesem zusammengehören. */
export function groupOf(at: number): number[] {
  const lot = LOTS[at]!;
  return LOTS.flatMap((l, i) => (l.type === lot.type && (l.type !== 'city' || (lot.type === 'city' && l.group === lot.group)) ? [i] : []));
}

/** Was auf den Ereignisfeldern passiert. Der Text dazu steht in der Oberfläche. */
export const EVENTS = [
  { type: 'cash', amount: 100 },
  { type: 'cash', amount: 50 },
  { type: 'cash', amount: -50 },
  { type: 'cash', amount: -100 },
  { type: 'go', to: 0 },
  { type: 'jail' },
  { type: 'station' },
  { type: 'back' },
  { type: 'each', amount: 25 },
  { type: 'each', amount: -25 },
  { type: 'repairs', house: 25, hotel: 100 },
  { type: 'go', to: 31 },
] as const;
