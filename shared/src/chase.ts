/** Phantomjagd: Grenzen und Sicht für Server und Client. */
export const CHASE_MIN = 2;
export const CHASE_MAX = 6;
/** Fahrscheine der Jagd. Auf die Fähre darf nur das Phantom, und nur verdeckt. */
export const TICKETS = ['taxi', 'tram', 'metro'] as const;
export type Ticket = (typeof TICKETS)[number];
/** `hidden`: Alle sehen, dass das Phantom fuhr, aber nicht womit. */
export type PhantomRide = Ticket | 'hidden';
/** So viele Figuren jagen. Zu zweit und zu dritt führt man mehrere. */
export const chasePieces = (people: number): number => ({ 2: 3, 3: 4 })[people] ?? people - 1;

export type ChaseMove = { type: 'go'; to: number; by: PhantomRide; twice: boolean } | { type: 'next' };
export interface ChaseView {
  phase: 'play' | 'done';
  round: number;
  step: number;
  /** Fahrten des Phantoms insgesamt. Danach ist es entkommen. */
  nights: number;
  /** Nach diesen Fahrten zeigt es sich. */
  shows: number[];
  seats: { id: string; phantom: boolean }[];
  phantom: string;
  pieces: { owner: string; at: number; tickets: Record<Ticket, number> }[];
  turn: string | null;
  /** Welche Figur dran ist, `null` beim Phantom. */
  piece: number | null;
  log: { ride: PhantomRide; at: number | null }[];
  /** Wo das Phantom steht: nur für die Person selbst und am Ende für alle. */
  at: number | null;
  hidden: number;
  twice: number;
  /** Die zweite Fahrt eines Doppelzugs steht noch aus. */
  again: boolean;
  /** Nur für die Person am Zug. */
  legal: { to: number; by: PhantomRide[] }[];
  /** Der ganze Weg, erst am Ende. */
  path: number[];
  result: 'caught' | 'stuck' | 'escaped' | 'left' | null;
  winners: string[];
}
