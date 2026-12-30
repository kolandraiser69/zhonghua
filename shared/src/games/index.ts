import type { GameId } from '../protocol.ts';
import { baccarat } from './baccarat.ts';
import { backgammon } from './backgammon.ts';
import { blackjack } from './blackjack.ts';
import { chess } from './chess.ts';
import { go } from './go.ts';
import { lastcard } from './lastcard.ts';
import { mahjong } from './mahjong.ts';
import type { GameModule } from './module.ts';
import { poker } from './poker.ts';
import { race } from './race.ts';
import { shogi } from './shogi.ts';
import { songs } from './songs.ts';
import { world } from './world.ts';

export type { Ctx, GameModule, SeatInfo, Step } from './module.ts';

/** Zustand, Zug und Einstellungen sind nach außen undurchsichtig. Nur das Modul selbst deutet sie. */
export type AnyGame = GameModule<unknown, unknown, unknown, unknown>;

// Methodenparameter sind bivariant, daher passt jedes Modul hier ohne Umwandlung.
export const GAME_MODULES: Record<GameId, AnyGame> = {
  blackjack,
  poker,
  baccarat,
  race,
  lastcard,
  songs,
  world,
  chess,
  backgammon,
  go,
  shogi,
  mahjong,
};
