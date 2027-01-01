/** Drachenstich: Karten und Grenzen für Server und Client. */
export const DRAKE_SUITS = ['r', 'b', 'g', 'y'] as const;
export type DrakeSuit = (typeof DRAKE_SUITS)[number];
/** Farbe plus Zahl von 1 bis 13, dazu Drachen `D1` bis `D4` und Frösche `F1` bis `F4`. */
export type DrakeCard = `${DrakeSuit | 'D' | 'F'}${number}`;
export const DRAKE_TOP = 13;
export const DRAKE_DECK: readonly DrakeCard[] = [
  ...DRAKE_SUITS.flatMap((s) => Array.from({ length: DRAKE_TOP }, (_, i) => `${s}${i + 1}` as const)),
  ...[1, 2, 3, 4].flatMap((n) => [`D${n}`, `F${n}`] as const),
];
export const DRAKES_MIN = 3;
export const DRAKES_MAX = 6;
export const DRAKE_LENGTHS = ['short', 'full'] as const;
export type DrakeLength = (typeof DRAKE_LENGTHS)[number];

/** Wie viele Karten es in jeder Runde gibt. Kurz nimmt nur jede zweite Runde und endet trotzdem mit allen Karten. */
export function drakeRounds(people: number, length: DrakeLength): number[] {
  const all = Array.from({ length: Math.floor(DRAKE_DECK.length / people) }, (_, i) => i + 1);
  return length === 'full' ? all : all.filter((n) => (all.length - n) % 2 === 0);
}

/** `null` bei Drachen und Fröschen. */
export const drakeSuit = (card: DrakeCard): DrakeSuit | null => DRAKE_SUITS.find((s) => s === card[0]) ?? null;
export const drakeNumber = (card: DrakeCard): number => Number(card.slice(1));

/** Die Farbe, die zu bedienen ist. Frösche am Anfang legen nichts fest, ein Drache hebt die Pflicht für den ganzen Stich auf. */
export function drakeLed(trick: readonly DrakeCard[]): DrakeSuit | null {
  const first = trick.find((c) => c[0] !== 'F');
  return first ? drakeSuit(first) : null;
}

/** Trefferpunkte: 20 und 10 pro Stich, sonst 10 Abzug pro Stich daneben. */
export const drakePoints = (bid: number, tricks: number): number => (bid === tricks ? 20 + 10 * tricks : -10 * Math.abs(bid - tricks));

export type DrakesMove = { type: 'bid'; n: number } | { type: 'trump'; suit: DrakeSuit } | { type: 'play'; card: DrakeCard } | { type: 'next' };
export interface DrakesView {
  /** `trump`: Der Geber wählt die Farbe. `over`: Runde vorbei, die Partie geht weiter. */
  phase: 'trump' | 'bid' | 'play' | 'over' | 'done';
  round: number;
  /** Die wievielte Runde dieser Partie und wie viele es sind. */
  deal: number;
  deals: number;
  /** Karten pro Person in dieser Runde. */
  cards: number;
  step: number;
  seats: { id: string; count: number; bid: number | null; tricks: number; score: number; change: number | null }[];
  dealer: string;
  turn: string | null;
  /** Die aufgedeckte Karte. In der letzten Runde bleibt keine übrig. */
  shown: DrakeCard | null;
  trump: DrakeSuit | null;
  trick: { id: string; card: DrakeCard }[];
  last: { cards: { id: string; card: DrakeCard }[]; winner: string } | null;
  hand: DrakeCard[];
  legal: DrakeCard[];
  winners: string[];
  said: { id: string; what: 'bid'; n: number } | null;
}
