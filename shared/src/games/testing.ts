import type { Ctx } from './module.ts';

/** Wiederholbarer Zufall für Tests. */
export function rng(seed: number): Ctx['random'] {
  let s = seed;
  return (max) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * max);
  };
}

export const table = (chips: Record<string, number>, random = rng(1), now = 0): Ctx => ({
  now,
  random,
  seats: Object.entries(chips).map(([id, c]) => ({ id, role: 'player', connected: true, chips: c })),
});
