import type { Ctx } from './module.ts';

/** Gemeinsames für Watten, Skat und Canasta. */
export const hereIds = (ctx: Ctx, connected = false): string[] =>
  ctx.seats.filter((s) => s.role === 'player' && (!connected || s.connected)).map((s) => s.id);

/** Zu viert sitzt man sich als Team gegenüber. Die erste Person spielt mit `partner`. */
export function lineup(ids: readonly string[], partner: string | null): string[] {
  const [first] = ids;
  if (ids.length !== 4 || !first) return [...ids];
  const mate = partner && partner !== first && ids.includes(partner) ? partner : ids[2]!;
  const [left, right] = ids.filter((id) => id !== first && id !== mate);
  return [first, left!, mate, right!];
}

export const parsePartner = (v: unknown): string | null => (typeof v === 'string' && v.length <= 32 ? v : null);
export const without = <T>(list: readonly T[], item: T): T[] => {
  const at = list.indexOf(item);
  return at < 0 ? [...list] : [...list.slice(0, at), ...list.slice(at + 1)];
};
