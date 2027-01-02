import { lazy, type ComponentType } from 'react';
import type { GameId } from 'shared';
import { warmThree } from '../three/three.ts';

/** Jedes Spiel ist eine eigene Datei und wird erst geladen, wenn die Lobby es ausgewählt hat. */
const files = {
  blackjack: () => import('./Blackjack.tsx'),
  poker: () => import('./Poker.tsx'),
  baccarat: () => import('./Baccarat.tsx'),
  race: () => import('./Race.tsx'),
  lastcard: () => import('./LastCardGame.tsx'),
  songs: () => import('./SongBattle.tsx'),
  clues: () => import('./CluesGame.tsx'),
  impostor: () => import('./ImpostorGame.tsx'),
  blanks: () => import('./BlanksGame.tsx'),
  wolves: () => import('./WolvesGame.tsx'),
  world: () => import('./WorldGame.tsx'),
  chess: () => import('./ChessGame.tsx'),
  backgammon: () => import('./BackgammonGame.tsx'),
  go: () => import('./GoGame.tsx'),
  shogi: () => import('./ShogiGame.tsx'),
  mahjong: () => import('./Mahjong.tsx'),
  connect: () => import('./LinesGame.tsx'),
  tictactoe: () => import('./LinesGame.tsx'),
  checkers: () => import('./CheckersGame.tsx'),
  ships: () => import('./ShipsGame.tsx'),
  code: () => import('./CodeGame.tsx'),
  fives: () => import('./FivesGame.tsx'),
  roulette: () => import('./RouletteGame.tsx'),
  gems: () => import('./GemsGame.tsx'),
  rings: () => import('./RingsGame.tsx'),
  chicken: () => import('./ChickenGame.tsx'),
  pegs: () => import('./PegsGame.tsx'),
  mill: () => import('./MillGame.tsx'),
  xiangqi: () => import('./XiangqiGame.tsx'),
  lantern: () => import('./LanternGame.tsx'),
  mist: () => import('./MistGame.tsx'),
  halma: () => import('./HalmaGame.tsx'),
  ludo: () => import('./LudoGame.tsx'),
  pairs: () => import('./PairsGame.tsx'),
  sketch: () => import('./SketchGame.tsx'),
  doodles: () => import('./ChainGame.tsx'),
  tales: () => import('./ChainGame.tsx'),
  songspy: () => import('./SongspyGame.tsx'),
  city: () => import('./CityGame.tsx'),
  whoami: () => import('./WhoamiGame.tsx'),
  bluff: () => import('./BluffGame.tsx'),
  flags: () => import('./QuizGame.tsx'),
  runes: () => import('./QuizGame.tsx'),
  memes: () => import('./MemesGame.tsx'),
  fortune: () => import('./FortuneGame.tsx'),
  beans: () => import('./BeansGame.tsx'),
  life: () => import('./LifeGame.tsx'),
  isles: () => import('./IslesGame.tsx'),
  streets: () => import('./StreetsGame.tsx'),
  lock: () => import('./LockGame.tsx'),
  sudoku: () => import('./SudokuGame.tsx'),
  jade: () => import('./JadeGame.tsx'),
  watten: () => import('./WattenGame.tsx'),
  skat: () => import('./SkatGame.tsx'),
  wires: () => import('./WiresGame.tsx'),
  chase: () => import('./ChaseGame.tsx'),
  drakes: () => import('./DrakesGame.tsx'),
  pablo: () => import('./PabloGame.tsx'),
  fever: () => import('./FeverGame.tsx'),
  thread: () => import('./ThreadGame.tsx'),
  canasta: () => import('./CanastaGame.tsx'),
} satisfies Record<GameId, () => Promise<unknown>>;

/** Lädt schon in der Lobby, damit der Start nicht wartet. Fehler zeigt erst der echte Aufruf. */
export const preload = (game: GameId): void => {
  void files[game]().catch(() => undefined);
  warmThree(game);
};

const only = <P>(component: ComponentType<P>) => ({ default: component });

export const Blackjack = lazy(() => files.blackjack().then((f) => only(f.Blackjack)));
export const Poker = lazy(() => files.poker().then((f) => only(f.Poker)));
export const Baccarat = lazy(() => files.baccarat().then((f) => only(f.Baccarat)));
export const Race = lazy(() => files.race().then((f) => only(f.Race)));
export const LastCardGame = lazy(() => files.lastcard().then((f) => only(f.LastCardGame)));
export const SongBattle = lazy(() => files.songs().then((f) => only(f.SongBattle)));
export const WorldGame = lazy(() => files.world().then((f) => only(f.WorldGame)));
export const ChessGame = lazy(() => files.chess().then((f) => only(f.ChessGame)));
export const BackgammonGame = lazy(() => files.backgammon().then((f) => only(f.BackgammonGame)));
export const GoGame = lazy(() => files.go().then((f) => only(f.GoGame)));
export const ShogiGame = lazy(() => files.shogi().then((f) => only(f.ShogiGame)));
export const Mahjong = lazy(() => files.mahjong().then((f) => only(f.Mahjong)));
export const LinesGame = lazy(() => files.connect().then((f) => only(f.LinesGame)));
export const CheckersGame = lazy(() => files.checkers().then((f) => only(f.CheckersGame)));
export const ShipsGame = lazy(() => files.ships().then((f) => only(f.ShipsGame)));
export const CodeGame = lazy(() => files.code().then((f) => only(f.CodeGame)));
export const FivesGame = lazy(() => files.fives().then((f) => only(f.FivesGame)));
export const RouletteGame = lazy(() => files.roulette().then((f) => only(f.RouletteGame)));
export const GemsGame = lazy(() => files.gems().then((f) => only(f.GemsGame)));
export const RingsGame = lazy(() => files.rings().then((f) => only(f.RingsGame)));
export const ChickenGame = lazy(() => files.chicken().then((f) => only(f.ChickenGame)));
export const PegsGame = lazy(() => files.pegs().then((f) => only(f.PegsGame)));
export const CluesGame = lazy(() => files.clues().then((f) => only(f.CluesGame)));
export const ImpostorGame = lazy(() => files.impostor().then((f) => only(f.ImpostorGame)));
export const WolvesGame = lazy(() => files.wolves().then((f) => only(f.WolvesGame)));
export const BlanksGame = lazy(() => files.blanks().then((f) => only(f.BlanksGame)));
export const MillGame = lazy(() => files.mill().then((f) => only(f.MillGame)));
export const XiangqiGame = lazy(() => files.xiangqi().then((f) => only(f.XiangqiGame)));
export const LanternGame = lazy(() => files.lantern().then((f) => only(f.LanternGame)));
export const MistGame = lazy(() => files.mist().then((f) => only(f.MistGame)));
export const HalmaGame = lazy(() => files.halma().then((f) => only(f.HalmaGame)));
export const LudoGame = lazy(() => files.ludo().then((f) => only(f.LudoGame)));
export const PairsGame = lazy(() => files.pairs().then((f) => only(f.PairsGame)));
export const SketchGame = lazy(() => files.sketch().then((f) => only(f.SketchGame)));
export const QuizGame = lazy(() => files.flags().then((f) => only(f.QuizGame)));
export const ChainGame = lazy(() => files.doodles().then((f) => only(f.ChainGame)));
export const SongspyGame = lazy(() => files.songspy().then((f) => only(f.SongspyGame)));
export const CityGame = lazy(() => files.city().then((f) => only(f.CityGame)));
export const BluffGame = lazy(() => files.bluff().then((f) => only(f.BluffGame)));
export const MemesGame = lazy(() => files.memes().then((f) => only(f.MemesGame)));
export const WhoamiGame = lazy(() => files.whoami().then((f) => only(f.WhoamiGame)));
export const FortuneGame = lazy(() => files.fortune().then((f) => only(f.FortuneGame)));
export const BeansGame = lazy(() => files.beans().then((f) => only(f.BeansGame)));
export const LifeGame = lazy(() => files.life().then((f) => only(f.LifeGame)));
export const IslesGame = lazy(() => files.isles().then((f) => only(f.IslesGame)));
export const StreetsGame = lazy(() => files.streets().then((f) => only(f.StreetsGame)));
export const LockGame = lazy(() => files.lock().then((f) => only(f.LockGame)));
export const SudokuGame = lazy(() => files.sudoku().then((f) => only(f.SudokuGame)));
export const WattenGame = lazy(() => files.watten().then((f) => only(f.WattenGame)));
export const SkatGame = lazy(() => files.skat().then((f) => only(f.SkatGame)));
export const WiresGame = lazy(() => files.wires().then((f) => only(f.WiresGame)));
export const ChaseGame = lazy(() => files.chase().then((f) => only(f.ChaseGame)));
export const PabloGame = lazy(() => files.pablo().then((f) => only(f.PabloGame)));
export const ThreadGame = lazy(() => files.thread().then((f) => only(f.ThreadGame)));
export const FeverGame = lazy(() => files.fever().then((f) => only(f.FeverGame)));
export const DrakesGame = lazy(() => files.drakes().then((f) => only(f.DrakesGame)));
export const CanastaGame = lazy(() => files.canasta().then((f) => only(f.CanastaGame)));
export const JadeGame = lazy(() => files.jade().then((f) => only(f.JadeGame)));
