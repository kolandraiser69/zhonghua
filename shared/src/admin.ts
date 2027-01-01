import type { AccountView } from './account.ts';
import type { ChatMessage } from './chat.ts';
import type { EventCard } from './events.ts';
import { GAMES, type GameId, type Role } from './protocol.ts';

/** Was Admins abschalten können. Spiele heißen wie in `GAMES`. */
export const FEATURES = ['chat', 'evenings', 'effects', 'signup', 'sport'] as const;
export const SWITCHES = [...FEATURES, ...GAMES] as const;
export type Switch = (typeof SWITCHES)[number];

/** Arten im Protokoll. `audit.ts` auf dem Server schreibt sie. */
export const AUDIT_KINDS = [
  'start', 'end', 'chips', 'released', 'nudged', 'idle', 'returned', 'sameSeat', 'sameNetwork', 'whisper', 'evening', 'effects', 'twist', 'troll',
  'rejected', 'denied', 'flood', 'codeGuessing',
  'ownerLogin', 'ownerWrong', 'ownerBlocked', 'loginBlocked', 'admin', 'link',
  'block', 'unblock', 'kicked', 'closed', 'silenced', 'erased', 'chatRead', 'switched', 'friend', 'picture',
] as const;
export type AuditKind = (typeof AUDIT_KINDS)[number];

export interface PersonRow extends AccountView {
  /** Das eigene Konto oder ein anderer Admin, den nur der Besitzer sperren darf. */
  protected: boolean;
}
/** Gäste, die bis zum nächsten Neustart gesperrt sind. */
export interface GuestBan {
  id: string;
  name: string;
}

/** Ein Tisch, wie ihn Admins sehen. Karten und alles andere aus dem Spiel fehlen mit Absicht. */
export interface TableRow {
  code: string;
  game: GameId | null;
  running: boolean;
  event: string | null;
  people: {
    id: string;
    name: string;
    avatar: string;
    role: Role;
    host: boolean;
    connected: boolean;
    guest: boolean;
    silenced: boolean;
    /** Ist man selbst oder darf nicht gesperrt werden. */
    protected: boolean;
  }[];
}
export type PublicMessage = Omit<ChatMessage, 'to'>;

export interface LogRow {
  id: string;
  at: number;
  kind: AuditKind;
  lobby: string | null;
  game: GameId | null;
  by: string | null;
  to: string | null;
  detail: Record<string, string | number | boolean> | null;
}

export interface AdminAnswers {
  people: { people: PersonRow[]; guests: GuestBan[] };
  tables: { tables: TableRow[] };
  chat: { messages: PublicMessage[] };
  events: { events: EventCard[] };
  switches: { off: Switch[] };
  log: { rows: LogRow[]; more: boolean };
  link: { token: string };
  friend: { ok: true };
  /** Das eigene Profilbild: Adresse und Kennung, unter der es der Server ausliefert. */
  picture: { url: string | null; id: string | null };
  block: { ok: true };
  guest: { ok: true };
  kick: { ok: true };
  close: { ok: true };
  silence: { ok: true };
  erase: { ok: true };
  event: { ok: true };
  switch: { ok: true };
}
export type AdminAction = keyof AdminAnswers;
export type AdminError = 'invalid' | 'denied' | 'offline' | 'gone' | 'protected' | 'tooFast' | 'noPicture';
