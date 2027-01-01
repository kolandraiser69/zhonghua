import type { GameId } from './protocol.ts';

/** Streiche, die nur Admins auslösen. Am Spielzustand ändern sie nichts. */
export const PRANKS = ['flip', 'sway', 'swap', 'names', 'button', 'quack', 'chickens'] as const;
export type Prank = (typeof PRANKS)[number];
export const PRANK_MS = 20_000;

/** Spiele, in denen der Trollmodus das Glück lenken kann. Nur offener Zufall, nie verdeckte Karten. */
export const LUCK_GAMES: readonly GameId[] = ['roulette', 'baccarat', 'race', 'gems', 'rings', 'chicken', 'pegs', 'fives', 'ludo'];
export type Luck = 1 | -1;

export type TrollWish = { type: 'prank'; prank: Prank } | { type: 'luck'; to: string; luck: Luck | 0 } | { type: 'reveal' };

/** Nur für Admins. Alle anderen erfahren davon erst beim Aufdecken. */
export interface TrollView {
  used: Prank[];
  luck: Record<string, Luck>;
  /** Ob sich das Glück in diesem Spiel lenken lässt. */
  steers: boolean;
  active: boolean;
}

/** Die Auflösung für alle am Tisch. */
export interface Reveal {
  id: string;
  /** Kennung und Name, falls die Person schon gegangen ist. */
  by: string;
  name: string;
  pranks: Prank[];
  luck: { name: string; luck: Luck }[];
  /** Die Chips stehen wieder wie vor dem Streich, das Spiel ist beendet. */
  restored: boolean;
}
