import type { GameId } from './protocol.ts';
import type { Look } from './trophies.ts';

/** Benutzername zum Anmelden. Der Name am Tisch ist davon unabhängig. */
export const USERNAME = /^[A-Za-z0-9_.-]{3,16}$/;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 16;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export interface AccountView {
  id: string;
  username: string;
  name: string;
  avatar: string;
  role: 'player' | 'admin';
  blocked: boolean;
  /** Von Admins als Freund markiert. */
  friend: boolean;
}

export interface GameStats {
  game: GameId;
  played: number;
  won: number;
  drawn: number;
  /** Gewonnene minus verlorene Chips, nur bei Spielen um Chips. */
  change: number | null;
}

export interface AccountState {
  /** Hat dieser Server eine Datenbank? */
  enabled: boolean;
  /** Die Datenbank antwortet gerade nicht. */
  offline: boolean;
  /** Angemeldet mit dem Passwort des Besitzers. */
  owner: boolean;
  account: AccountView | null;
  stats: GameStats[];
  look: Look;
  /** Kennung des eigenen Profilbilds, nur bei Admins. */
  picture: string | null;
}

export type AccountError =
  | 'invalid'
  | 'offline'
  | 'tooFast'
  | 'signedOut'
  | 'wrongLogin'
  | 'usernameTaken'
  | 'usernameInvalid'
  | 'passwordShort'
  | 'switchedOff'
  | 'notEarned'
  | 'linkExpired';

/** Ein Avatar ist ein Code, dahinter steht bei Admins nach `~` die Kennung ihres Profilbilds. Clients schicken nur den Code. */
export const withPicture = (avatar: string, picture: string): string => `${avatar}~${picture}`;
export function splitAvatar(avatar: string): { code: string; picture: string | null } {
  const [code = '', picture = null] = avatar.split('~');
  return { code, picture };
}
