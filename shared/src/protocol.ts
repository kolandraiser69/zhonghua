import type { ProfileCard } from './account.ts';
import type { ChatMessage, Reaction } from './chat.ts';
import type { Switch } from './admin.ts';
import type { EffectShown, EffectsView, EffectWish } from './effects.ts';
import type { Felt, Frame, Title, TrophyId } from './trophies.ts';
import type { EventAction, EventCard, EventInput, EventView, LobbyEvent } from './events.ts';
import type { TableView } from './views.ts';
import type { Prank, Reveal, TrollView, TrollWish } from './troll.ts';

export const GAMES = [
  'blackjack',
  'poker',
  'baccarat',
  'race',
  'roulette',
  'gems',
  'rings',
  'chicken',
  'pegs',
  'mahjong',
  'lastcard',
  'watten',
  'skat',
  'canasta',
  'drakes',
  'pablo',
  'fever',
  'thread',
  'fives',
  'ludo',
  'halma',
  'pairs',
  'code',
  'lock',
  'sudoku',
  'songs',
  'jade',
  'wires',
  'chase',
  'clues',
  'impostor',
  'songspy',
  'wolves',
  'blanks',
  'sketch',
  'doodles',
  'tales',
  'city',
  'whoami',
  'bluff',
  'flags',
  'runes',
  'memes',
  'fortune',
  'beans',
  'streets',
  'isles',
  'life',
  'mist',
  'world',
  'chess',
  'xiangqi',
  'lantern',
  'mill',
  'checkers',
  'connect',
  'tictactoe',
  'ships',
  'backgammon',
  'go',
  'shogi',
] as const;
export type GameId = (typeof GAMES)[number];

export const MAX_PLAYERS = 8;
export const MAX_SPECTATORS = 4;
/** Für so viele Spiele darf man gleichzeitig die Hand heben. */
export const MAX_WISHES = 3;
export const START_CHIPS = 1000;
export const MAX_CHIP_GIFT = 1_000_000;
export const NAME_MAX = 16;
export const CODE_LENGTH = 5;
/** Ohne 0/O, 1/I/L, damit man Codes gut vorlesen kann. */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export type Role = 'player' | 'spectator';

export interface MemberView {
  id: string;
  name: string;
  avatar: string;
  role: Role;
  connected: boolean;
  chips: number;
  /** Seit wann das Spiel auf diese Person wartet, in Serverzeit. */
  waitingSince: number | null;
  /** Jemand hat nachgefragt: Bis dahin braucht es ein Lebenszeichen, sonst wird der Platz frei. */
  nudgedUntil: number | null;
  /** „Ich bin da“ genügt nicht mehr, jetzt hilft nur ein Zug. */
  mustMove: boolean;
  /** Zier aus Trophäen, bei Gästen immer `null`. */
  title: Title | null;
  frame: Frame | null;
  /** Konto mit der Rolle Admin. Alle am Tisch sehen es am Namen. */
  admin: boolean;
  /** Von Admins als Freund markiert. */
  friend: boolean;
  /** Für diese Spiele hebt die Person gerade die Hand. */
  wishes: GameId[];
}

/** Sicht einer Person auf die Lobby. Enthält nie Tokens. */
export interface LobbyView {
  code: string;
  version: number;
  youId: string;
  hostId: string;
  game: GameId | null;
  /** Laufendes Spiel aus der Sicht dieser Person. */
  table: TableView | null;
  /** Uhrzeit des Servers, damit Uhren auf jedem Gerät stimmen. */
  now: number;
  members: MemberView[];
  /** Nur beim angemeldeten Besitzer der Website wahr. */
  canGiveChips: boolean;
  /** Der Host erlaubt Flüstern auch während einer Runde. Das sehen alle. */
  whisperInRound: boolean;
  /** Wen diese Person stummgeschaltet hat. Niemand sonst erfährt es. */
  muted: string[];
  /** Der eigene Tischfilz. Die anderen sehen ihn nicht. */
  felt: Felt | null;
  /** Gehört dieser Tisch zu einem Spieleabend? */
  event: LobbyEvent | null;
  effects: EffectsView;
  /** Ein Streich, der gerade bei allen läuft. Wer dahintersteckt, steht hier nie. */
  prank: { kind: Prank; until: number } | null;
  /** Der letzte aufgedeckte Streich. */
  reveal: Reveal | null;
  /** Nur bei Admins und nur, wo der Trollmodus geht. */
  troll: TrollView | null;
  /** Von Admins abgeschaltet, meistens leer. */
  off: Switch[];
}

export interface Profile {
  name: string;
  avatar: string;
}

export type ErrorCode =
  | 'invalid'
  | 'nameNeeded'
  | 'lobbyNotFound'
  | 'lobbyFull'
  | 'seatLost'
  | 'notAllowed'
  | 'noSeatFree'
  | 'stillConnected'
  | 'cannotStart'
  | 'illegal'
  | 'stale'
  | 'handRunning'
  | 'tooFast'
  | 'hushed'
  | 'noWhisper'
  | 'accountNeeded'
  | 'eventsOff'
  | 'eventNotFound'
  | 'eventFull'
  | 'tooManyEvents'
  | 'tooLate'
  | 'switchedOff'
  | 'tooManyWishes'
  | 'silenced'
  | 'effectsOff'
  | 'blocked';

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: ErrorCode };
export type Ack<T = null> = (result: Result<T>) => void;

/** Token gehört nur dem eigenen Browser. */
export interface Seat {
  code: string;
  token: string;
}

export interface ClientEvents {
  'lobby:create': (profile: Profile, ack: Ack<Seat>) => void;
  'lobby:join': (input: Profile & { code: string }, ack: Ack<Seat>) => void;
  'lobby:resume': (seat: Seat, ack: Ack) => void;
  'lobby:leave': (ack: Ack) => void;
  'lobby:profile': (profile: Profile, ack: Ack) => void;
  'lobby:role': (role: Role, ack: Ack) => void;
  'lobby:game': (game: GameId, ack: Ack) => void;
  /** Hand heben oder senken, als Vorschlag an den Host. */
  'lobby:wish': (input: { game: GameId; on: boolean }, ack: Ack) => void;
  /** Die Profilkarte einer Person in dieser Lobby, `null` bei Gästen. */
  'lobby:card': (memberId: string, ack: Ack<ProfileCard | null>) => void;
  'game:start': (options: unknown, ack: Ack) => void;
  'game:move': (input: { key: string; move: unknown }, ack: Ack) => void;
  'game:end': (ack: Ack) => void;
  'lobby:release': (memberId: string, ack: Ack) => void;
  /** Nachfragen, ob jemand noch da ist. */
  'lobby:nudge': (memberId: string, ack: Ack) => void;
  /** Antwort darauf: Ich bin da. */
  'lobby:here': (ack: Ack) => void;
  'lobby:chips': (input: { memberId: string; amount: number }, ack: Ack) => void;
  /** Ohne `to` lesen alle mit. */
  'chat:say': (input: { text: string; to: string | null }, ack: Ack) => void;
  'chat:react': (reaction: Reaction, ack: Ack) => void;
  'chat:mute': (input: { memberId: string; on: boolean }, ack: Ack) => void;
  'chat:whisper': (allowed: boolean, ack: Ack) => void;
  /** Nur der Host. `calm`: harmlose Effekte, sonst die, die das Spiel ändern. */
  'effect:allow': (input: { calm: boolean; on: boolean }, ack: Ack) => void;
  'effect:send': (wish: EffectWish, ack: Ack) => void;
  /** Zuschauer stimmen für oder gegen einen Eingriff ins Spiel. */
  'effect:vote': (yes: boolean, ack: Ack) => void;
  /** Nur Admins. */
  'troll:act': (wish: TrollWish, ack: Ack) => void;
  'event:create': (input: EventInput & { profile: Profile }, ack: Ack<{ code: string; token: string }>) => void;
  /** Eigene Abende, dazu die mit diesen Codes. */
  'event:list': (codes: string[], ack: Ack<EventCard[]>) => void;
  /** Ab jetzt kommt jede Änderung als `event:state`. */
  'event:open': (input: { code: string; token: string | null }, ack: Ack<EventView>) => void;
  'event:close': (ack: Ack) => void;
  'event:join': (profile: Profile, ack: Ack<{ token: string }>) => void;
  'event:leave': (ack: Ack) => void;
  'event:act': (action: EventAction, ack: Ack) => void;
  'event:seat': (input: { match: string | null; profile: Profile }, ack: Ack<Seat>) => void;
}

export type EndReason = 'released' | 'elsewhere' | 'kicked' | 'closed';

export interface ServerEvents {
  'lobby:state': (view: LobbyView) => void;
  /** Alles, was diese Person lesen darf. Kommt beim Betreten und nach jedem Stummschalten. */
  'chat:history': (messages: ChatMessage[]) => void;
  'chat:message': (message: ChatMessage) => void;
  'chat:reaction': (data: { from: string; reaction: Reaction }) => void;
  effect: (effect: EffectShown) => void;
  /** Gerade verdient. */
  trophy: (won: TrophyId[]) => void;
  'lobby:ended': (reason: EndReason) => void;
  /** `null`: Der Abend wurde gelöscht. */
  'event:state': (view: EventView | null) => void;
  /** Kleine Nachträge zum Spielstand, zum Beispiel neue Striche beim Zeichnen. */
  'game:relay': (data: { key: string; data: unknown }) => void;
}

/** Macht aus Eingaben wie "ab 3-xy" einen Lobbycode oder null. */
export function parseCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 40) return null;
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  return [...code].every((c) => CODE_ALPHABET.includes(c)) ? code : null;
}

/** Bereinigt einen Namen. Leer bedeutet ungültig. */
export const cleanName = (input: string): string => cleanText(input, NAME_MAX);

/** Entfernt unsichtbare Zeichen und kürzt. */
export function cleanText(input: string, max: number): string {
  const visible = input
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...visible].slice(0, max).join('').trim();
}
