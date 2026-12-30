import type { RaceRun } from './views.ts';

/** Strecke eines Pferds von 0 bis 1. Für alle gleich, weil sie nur von der Serverzeit abhängt. */
export function raceProgress({ finish, sway, phase }: RaceRun, elapsed: number): number {
  const u = Math.min(1, Math.max(0, elapsed / finish));
  return u + sway * Math.sin(Math.PI * u) * Math.sin(3 * Math.PI * u + phase);
}
