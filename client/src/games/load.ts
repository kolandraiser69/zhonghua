import { lazy, type ComponentType } from 'react';
import type { GameId } from 'shared';

const scope = () => import('./MotionScope.tsx');
/** Spiele mit bewegten Karten oder Ziegeln brauchen zusätzlich die Bewegungsbibliothek. */
const moving = <T>(file: Promise<T>): Promise<T> => Promise.all([file, scope()]).then(([f]) => f);

/** Jedes Spiel ist eine eigene Datei und wird erst geladen, wenn die Lobby es ausgewählt hat. */
const files = {
  blackjack: () => moving(import('./Blackjack.tsx')),
  poker: () => moving(import('./Poker.tsx')),
  baccarat: () => moving(import('./Baccarat.tsx')),
  race: () => import('./Race.tsx'),
  lastcard: () => moving(import('./LastCardGame.tsx')),
  songs: () => import('./SongBattle.tsx'),
  world: () => import('./WorldGame.tsx'),
  chess: () => import('./ChessGame.tsx'),
  backgammon: () => import('./BackgammonGame.tsx'),
  go: () => import('./GoGame.tsx'),
  shogi: () => import('./ShogiGame.tsx'),
  mahjong: () => moving(import('./Mahjong.tsx')),
} satisfies Record<GameId, () => Promise<unknown>>;

/** Lädt schon in der Lobby, damit der Start nicht wartet. Fehler zeigt erst der echte Aufruf. */
export const preload = (game: GameId): void => void files[game]().catch(() => undefined);

const only = <P>(component: ComponentType<P>) => ({ default: component });

export const MotionScope = lazy(() => scope().then((f) => only(f.MotionScope)));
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
