import type { GameId } from '../protocol.ts';
import { baccarat } from './baccarat.ts';
import { backgammon } from './backgammon.ts';
import { blackjack } from './blackjack.ts';
import { checkers } from './checkers.ts';
import { chess } from './chess.ts';
import { chicken } from './chicken.ts';
import { beans } from './beans.ts';
import { blanks } from './blanks.ts';
import { bluff } from './bluff.ts';
import { flags, runes } from './quiz.ts';
import { doodles, tales } from './chains.ts';
import { songspy } from './songspy.ts';
import { city } from './city.ts';
import { clues } from './clues.ts';
import { code } from './code.ts';
import { fives } from './fives.ts';
import { fortune } from './fortune.ts';
import { gems } from './gems.ts';
import { go } from './go.ts';
import { halma } from './halma.ts';
import { jade } from './jade.ts';
import { impostor } from './impostor.ts';
import { lastcard } from './lastcard.ts';
import { connect, tictactoe } from './lines.ts';
import { lantern } from './lantern.ts';
import { lock } from './lock.ts';
import { ludo } from './ludo.ts';
import { mahjong } from './mahjong.ts';
import { mill } from './mill.ts';
import type { GameModule } from './module.ts';
import { canasta } from './canasta.ts';
import { pegs } from './pegs.ts';
import { pairs } from './pairs.ts';
import { skat } from './skat.ts';
import { chase } from './chase.ts';
import { isles } from './isles.ts';
import { life } from './life.ts';
import { wires } from './wires.ts';
import { drakes } from './drakes.ts';
import { fever } from './fever.ts';
import { pablo } from './pablo.ts';
import { thread } from './thread.ts';
import { watten } from './watten.ts';
import { poker } from './poker.ts';
import { race } from './race.ts';
import { rings } from './rings.ts';
import { roulette } from './roulette.ts';
import { ships } from './ships.ts';
import { shogi } from './shogi.ts';
import { sketch } from './sketch.ts';
import { songs } from './songs.ts';
import { memes } from './memes.ts';
import { mist } from './mist.ts';
import { whoami } from './whoami.ts';
import { sudoku } from './sudoku.ts';
import { streets } from './streets.ts';
import { wolves } from './wolves.ts';
import { world } from './world.ts';
import { xiangqi } from './xiangqi.ts';

export type { Ctx, GameModule, SeatInfo, Step } from './module.ts';
export { CHIP_GAMES, outcomeOf, type Outcome } from './outcome.ts';
export { DeviceTable, type DeviceState } from './device.ts';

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
  checkers,
  connect,
  tictactoe,
  ships,
  code,
  fives,
  roulette,
  gems,
  rings,
  chicken,
  pegs,
  clues,
  impostor,
  wolves,
  blanks,
  mill,
  xiangqi,
  lantern,
  halma,
  ludo,
  pairs,
  watten,
  drakes,
  pablo,
  fever,
  thread,
  wires,
  isles,
  life,
  chase,
  skat,
  canasta,
  sketch,
  city,
  whoami,
  bluff,
  flags,
  runes,
  doodles,
  tales,
  songspy,
  memes,
  fortune,
  beans,
  streets,
  mist,
  lock,
  sudoku,
  jade,
};
