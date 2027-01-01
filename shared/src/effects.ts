import type { Reaction } from './chat.ts';
import type { GameId } from './protocol.ts';

/** Was Zuschauer auslösen können, ohne dass sich am Spiel etwas ändert. */
export const EFFECTS = ['rain', 'tint', 'applause', 'cheer', 'lanterns'] as const;
export type EffectKind = (typeof EFFECTS)[number];
export const TINTS = ['blue', 'green', 'rose', 'sand'] as const;
export type Tint = (typeof TINTS)[number];

/** Die Bitte an den Server. */
export type EffectWish =
  | { type: 'rain'; reaction: Reaction }
  | { type: 'tint'; tint: Tint }
  | { type: 'cheer'; to: string }
  | { type: 'applause' | 'lanterns' };
/** Was alle am Tisch davon sehen. Die Tischfarbe steht stattdessen in der Sicht, damit sie auch nach dem Neuladen stimmt. */
export type EffectShown =
  | (Exclude<EffectWish, { type: 'tint' }> & { by: string })
  /** Die Zuschauer haben ins Spiel eingegriffen. */
  | { type: 'twist'; game: GameId };

export const EFFECT_MS = 15_000;
export const EFFECT_TABLE_MS = 5_000;
export const TINT_MS = 60_000;

/** Spiele, in die Zuschauer eingreifen können, wenn der Host es erlaubt. Der Eingriff trifft alle gleich. */
export const TWIST_GAMES: readonly GameId[] = ['lastcard', 'fives'];
/** So oft pro Partie. */
export const TWISTS = 2;

/** Stand der Eingriffe, für alle sichtbar. */
export interface EffectsView {
  /** Der Host erlaubt harmlose Effekte. */
  calm: boolean;
  /** Der Host erlaubt Eingriffe, die das Spiel ändern. */
  twists: boolean;
  tint: { tint: Tint; until: number } | null;
  /** Abstimmung der Zuschauer. `null`, wenn gerade kein Eingriff möglich ist. */
  vote: { yes: number; needed: number; mine: boolean } | null;
  /** Diese Partie hat einen Eingriff erlebt und zählt nicht für die Statistik. */
  unranked: boolean;
}
