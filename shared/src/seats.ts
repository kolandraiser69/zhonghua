import type { Role } from './protocol.ts';

interface Player {
  role: Role;
  connected: boolean;
  chips: number;
}

/** Wer die nächste Pokerhand mitspielen kann. Server und Oberfläche fragen dasselbe. */
export const canPlayHand = (p: Player): boolean => p.role === 'player' && p.connected && p.chips > 0;

/** Was der nächsten Hand fehlt: `null` heißt, es kann losgehen. */
export function handNeeds(players: readonly Player[]): 'chips' | 'connection' | null {
  if (players.filter(canPlayHand).length >= 2) return null;
  return players.filter((p) => p.role === 'player' && p.chips > 0).length >= 2 ? 'connection' : 'chips';
}
