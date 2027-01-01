import { cleanName, GAMES, parseCode, type GameId, type Profile, type Role } from 'shared';

/** Nachrichten kommen aus fremden Browsern. Alles gilt als unbekannt, bis es hier geprüft ist. */
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function profile(v: unknown): Profile | null {
  if (!isRecord(v) || typeof v.name !== 'string' || v.name.length > 200) return null;
  if (typeof v.avatar !== 'string' || !/^[a-z0-9]{1,16}$/.test(v.avatar)) return null;
  return { name: cleanName(v.name), avatar: v.avatar };
}

export const code = (v: unknown): string | null => (isRecord(v) ? parseCode(v.code) : null);

export const token = (v: unknown): string | null =>
  isRecord(v) && typeof v.token === 'string' && v.token.length <= 64 ? v.token : null;

export const role = (v: unknown): Role | null => (v === 'player' || v === 'spectator' ? v : null);

export const game = (v: unknown): GameId | null => GAMES.find((g) => g === v) ?? null;

export const memberId = (v: unknown): string | null =>
  typeof v === 'string' && v.length <= 32 ? v : null;

export const key = (v: unknown): string | null =>
  isRecord(v) && typeof v.key === 'string' && v.key.length <= 64 ? v.key : null;

export function gift(v: unknown): { memberId: string; amount: number } | null {
  if (!isRecord(v) || typeof v.amount !== 'number') return null;
  const id = memberId(v.memberId);
  return id === null ? null : { memberId: id, amount: v.amount };
}
