import type { TableView } from './views.ts';

/** Kurze Zurufe am Avatar. Die Zeichen dazu stehen im Client. */
export const REACTIONS = ['bravo', 'haha', 'wow', 'pity', 'thanks', 'hurry'] as const;
export type Reaction = (typeof REACTIONS)[number];
/** So lange wartet man zwischen zwei Zurufen. */
export const REACTION_MS = 4_000;
export const CHAT_MAX = 200;
/** So viele Nachrichten merkt sich eine Lobby. */
export const CHAT_KEEP = 100;

export interface ChatMessage {
  id: string;
  at: number;
  from: string;
  /** Die Namen stehen dabei, weil jemand inzwischen gegangen sein kann. */
  name: string;
  /** Nur beim Flüstern. */
  to: { id: string; name: string } | null;
  text: string;
}

export interface Emote {
  name: string;
  /** Adressen bei Twitch, für dunklen und hellen Grund. `still` bewegt sich nicht. */
  dark: string;
  light: string;
  still: { dark: string; light: string };
}

/** Läuft gerade eine Runde? Zwischen zwei Runden darf geflüstert werden. */
export function inRound(table: TableView | null): boolean {
  if (!table) return false;
  const view = table.view as { phase?: unknown; result?: unknown };
  return view.phase !== 'done' && !view.result;
}

/** Wer etwas weiß, das die anderen gerade herausfinden sollen, schreibt so lange nicht. `table` ist die Sicht dieser Person. */
export function hushed(table: TableView | null, id: string): boolean {
  if (!table || !inRound(table)) return false;
  switch (table.game) {
    case 'sketch':
      return table.view.phase === 'draw' && table.view.known;
    case 'clues':
      return table.view.phase !== 'teams' && table.view.teams.some((m) => m.id === id && m.spy);
    case 'lock':
      return table.view.seats.some((s) => s.id === id && (s.solved || (s.finished && table.view.mode === 'daily')));
    case 'wolves':
      return table.view.me?.alive === false;
    default:
      return false;
  }
}

/** Flüstern unter Mitspielenden ist während einer Runde aus, solange der Host es nicht erlaubt. */
export const mayWhisper = (table: TableView | null, allowed: boolean, a: { role: string }, b: { role: string }): boolean =>
  allowed || !inRound(table) || a.role !== 'player' || b.role !== 'player';
