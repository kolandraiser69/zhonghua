import type { GameId } from '../protocol.ts';
import { blackjack } from './blackjack.ts';
import { chess } from './chess.ts';
import { go } from './go.ts';
import { mahjong } from './mahjong.ts';
import type { GameModule } from './module.ts';
import { poker } from './poker.ts';
import { shogi } from './shogi.ts';

export type { Ctx, GameModule, SeatInfo, Step } from './module.ts';

/** Zustand, Zug und Einstellungen sind nach außen undurchsichtig. Nur das Modul selbst deutet sie. */
export type AnyGame = GameModule<unknown, unknown, unknown, unknown>;

// Methodenparameter sind bivariant, daher passt jedes Modul hier ohne Umwandlung.
export const GAME_MODULES: Record<GameId, AnyGame> = { blackjack, poker, chess, go, shogi, mahjong };
