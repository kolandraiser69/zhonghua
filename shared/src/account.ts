import type { GameId } from './protocol.ts';
import { cleanText } from './protocol.ts';
import type { Look, TrophyId } from './trophies.ts';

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

export const BANNERS = ['red', 'blue', 'yellow', 'green', 'ink', 'sand', 'clay', 'sea'] as const;
export type Banner = (typeof BANNERS)[number];
export const PROFILE_BIO = 190;
/** So viele Zeilen darf „Über mich“ haben. */
export const PROFILE_LINES = 5;
export const PROFILE_PRONOUNS = 30;

/** Was jemand über sich selbst angibt. */
export interface About {
  banner: Banner;
  pronouns: string;
  bio: string;
  /** Dürfen andere die Zahl der Partien und Siege sehen? */
  numbers: boolean;
}
export const NO_ABOUT: About = { banner: 'sand', pronouns: '', bio: '', numbers: true };

/** Die Profilkarte, wie andere am selben Tisch sie sehen. Nie mit dem Benutzernamen, der gehört zur Anmeldung. */
export interface ProfileCard extends About {
  /** Seit wann es das Konto gibt. */
  since: number;
  /** Verdiente Trophäen, die neueste zuerst. */
  trophies: TrophyId[];
  /** `null`, wenn die Person ihre Zahlen verbirgt. */
  played: number | null;
  won: number | null;
  /** Bis zu drei meistgespielte Spiele. */
  games: GameId[];
}

/** Zeilen bleiben erhalten, alles Unsichtbare fällt weg. */
export const cleanBio = (input: string): string =>
  [...input.split(/\r?\n/).map((line) => cleanText(line, PROFILE_BIO)).filter((line, i, all) => line || (i > 0 && all[i - 1])).slice(0, PROFILE_LINES).join('\n')].slice(0, PROFILE_BIO).join('').trim();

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
