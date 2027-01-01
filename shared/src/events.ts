import { CODE_ALPHABET, type GameId } from './protocol.ts';

/** open: ein gemeinsamer Tisch. knockout: K.-o.-Baum. swiss: Schweizer System. */
export const EVENT_MODES = ['open', 'knockout', 'swiss'] as const;
export type EventMode = (typeof EVENT_MODES)[number];
/** Zu zweit und mit klarem Ergebnis. Tic-Tac-Toe fehlt, weil es fast immer remis endet. */
export const TOURNAMENT_GAMES: readonly GameId[] = ['chess', 'xiangqi', 'lantern', 'mill', 'checkers', 'connect', 'ships', 'backgammon', 'go', 'shogi'];
/** Bedenkzeit in Minuten und Bonus pro Zug in Sekunden. Im Turnier wird nie ohne Uhr gespielt. */
export const EVENT_CHESS = { 3: 2, 5: 3, 10: 5, 15: 10 } as const;
export const EVENT_GO = [9, 13, 19] as const;
/** Ein Zeichen mehr als ein Lobbycode, darum passen beide in dasselbe Feld. */
export const EVENT_CODE_LENGTH = 6;
export const EVENT_TITLE_MAX = 40;
export const EVENT_MAX: Record<EventMode, number> = { open: 12, knockout: 32, swiss: 32 };
export const EVENT_MIN: Record<EventMode, number> = { open: 1, knockout: 2, swiss: 3 };
export const SWISS_MAX_ROUNDS = 9;
/** So oft wird ein Remis im K.-o.-Baum wiederholt, dann entscheidet das Los. */
export const KNOCKOUT_GAMES = 3;

/** Mehr Runden gehen nicht, ohne dass sich zwei noch einmal treffen. */
export const swissLimit = (players: number): number => Math.min(SWISS_MAX_ROUNDS, players % 2 ? players : players - 1);
/** So viele Runden braucht es, bis höchstens eine Person alles gewonnen hat. */
export const swissAdvice = (players: number): number => Math.min(swissLimit(players), Math.max(1, Math.ceil(Math.log2(players))));

export type EventStatus = 'planned' | 'running' | 'done';
/** lot: nach mehreren Remis entschied das Los. host: von Hand eingetragen. */
export type MatchHow = 'played' | 'bye' | 'forfeit' | 'host' | 'lot';

export interface EventPlayerView {
  id: string;
  /** Leer, wenn das Konto gelöscht wurde. */
  name: string;
  avatar: string;
  /** Ausgestiegen. */
  out: boolean;
}
export interface EventMatchView {
  id: string;
  a: string | null;
  b: string | null;
  /** open: Gegner steht noch nicht fest. ready: kann beginnen. live: läuft. */
  state: 'open' | 'ready' | 'live' | 'done';
  /** `null` bei `done`: Remis. */
  winner: string | null;
  how: MatchHow | null;
  /** Wer schon am Tisch sitzt. */
  seated: string[];
  /** Das Ergebnis lässt sich noch ändern, ohne spätere Spiele zu kippen. */
  editable: boolean;
}
export interface EventRow {
  id: string;
  place: number | null;
  points: number;
  played: number;
  won: number;
  /** Summe der Punkte aller Gegner. */
  buchholz: number;
  /** Punkte besiegter Gegner ganz, bei Remis halb. */
  berger: number;
}
export interface EventGame {
  game: GameId;
  at: number;
  players: string[];
  winners: string[];
}
export interface EventCard {
  code: string;
  title: string;
  game: GameId;
  mode: EventMode;
  startsAt: number;
  status: EventStatus;
  players: number;
}
/** Sicht einer Person auf einen Abend. Enthält nie Tokens oder Konten. */
export interface EventView extends Omit<EventCard, 'players'> {
  /** Minuten beim Schach, Brettgröße beim Go, sonst 0. */
  setting: number;
  hostName: string;
  youId: string | null;
  /** Darf leiten: der Host des Abends und Admins. */
  manages: boolean;
  players: EventPlayerView[];
  rounds: EventMatchView[][];
  /** Nur im Schweizer System vorher bekannt, sonst die Runden des Baums. */
  totalRounds: number;
  canNext: boolean;
  table: EventRow[];
  /** Was an einem offenen Abend schon gespielt wurde, das Neueste zuerst. */
  games: EventGame[];
}
/** Was eine Lobby über ihren Abend weiß. */
export interface LobbyEvent {
  code: string;
  title: string;
  match: {
    /** Namen der beiden. */
    names: [string, string];
    /** Wer noch nicht am Tisch sitzt. */
    missing: string[];
    over: boolean;
    /** Nach einem Remis im Baum: Dann beginnt das nächste Spiel. */
    againAt: number | null;
  } | null;
}

export interface EventInput {
  title: string;
  game: GameId;
  mode: EventMode;
  setting: number;
  startsAt: number;
}
export type EventAction =
  | { type: 'start'; rounds: number }
  | { type: 'next' | 'finish' | 'cancel' }
  | { type: 'remove'; player: string }
  /** `open` macht ein Ergebnis rückgängig. */
  | { type: 'result'; match: string; winner: string | 'draw' | 'open' };

export function parseEventCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 40) return null;
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  return code.length === EVENT_CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c)) ? code : null;
}
