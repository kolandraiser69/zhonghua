import {
  CHAT_MAX,
  cleanName,
  cleanText,
  EVENT_CHESS,
  EVENT_GO,
  EVENT_MODES,
  EVENT_TITLE_MAX,
  TINTS,
  GAMES,
  parseCode,
  parseEventCode,
  REACTIONS,
  TOURNAMENT_GAMES,
  type EffectWish,
  type EventAction,
  type EventInput,
  type GameId,
  type Profile,
  type Reaction,
  type Role,
  PRANKS,
  type TrollWish,
} from 'shared';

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

export function wish(v: unknown): { game: GameId; on: boolean } | null {
  const wanted = isRecord(v) ? game(v.game) : null;
  return wanted && isRecord(v) && typeof v.on === 'boolean' ? { game: wanted, on: v.on } : null;
}

export const memberId = (v: unknown): string | null =>
  typeof v === 'string' && v.length <= 32 ? v : null;

export function say(v: unknown): { text: string; to: string | null } | null {
  if (!isRecord(v) || typeof v.text !== 'string' || v.text.length > 1_000) return null;
  const text = cleanText(v.text, CHAT_MAX);
  const to = v.to === null ? null : memberId(v.to);
  return text && (v.to === null || to) ? { text, to } : null;
}

export const reaction = (v: unknown): Reaction | null => REACTIONS.find((r) => r === v) ?? null;

export function effect(v: unknown): EffectWish | null {
  if (!isRecord(v)) return null;
  if (v.type === 'applause' || v.type === 'lanterns') return { type: v.type };
  if (v.type === 'rain') {
    const sign = reaction(v.reaction);
    return sign && { type: 'rain', reaction: sign };
  }
  if (v.type === 'tint') {
    const tint = TINTS.find((x) => x === v.tint);
    return tint ? { type: 'tint', tint } : null;
  }
  const to = memberId(v.to);
  return v.type === 'cheer' && to ? { type: 'cheer', to } : null;
}

export const allow = (v: unknown): { calm: boolean; on: boolean } | null =>
  isRecord(v) && typeof v.calm === 'boolean' && typeof v.on === 'boolean' ? { calm: v.calm, on: v.on } : null;

export function mute(v: unknown): { memberId: string; on: boolean } | null {
  if (!isRecord(v) || typeof v.on !== 'boolean') return null;
  const id = memberId(v.memberId);
  return id ? { memberId: id, on: v.on } : null;
}

export const eventCode = (v: unknown): string | null => (isRecord(v) ? parseEventCode(v.code) : null);

export function eventCodes(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > 30) return null;
  return v.map(parseEventCode).filter((c) => c !== null);
}

const DAY = 86_400_000;
export function event(v: unknown, now = Date.now()): (EventInput & { profile: Profile }) | null {
  if (!isRecord(v) || typeof v.title !== 'string' || v.title.length > 400) return null;
  const title = cleanText(v.title, EVENT_TITLE_MAX);
  const choice = game(v.game);
  const mode = EVENT_MODES.find((m) => m === v.mode);
  const who = profile(v.profile);
  const { startsAt, setting } = v;
  if (!title || !choice || !mode || !who || typeof startsAt !== 'number' || !Number.isSafeInteger(startsAt)) return null;
  if (startsAt < now - DAY || startsAt > now + 366 * DAY) return null;
  if (mode === 'open') return { title, game: choice, mode, setting: 0, startsAt, profile: who };
  if (!TOURNAMENT_GAMES.includes(choice)) return null;
  const allowed: readonly unknown[] = choice === 'chess' ? Object.keys(EVENT_CHESS).map(Number) : choice === 'go' ? EVENT_GO : [0];
  return allowed.includes(setting) ? { title, game: choice, mode, setting: setting as number, startsAt, profile: who } : null;
}

export function eventAction(v: unknown): EventAction | null {
  if (!isRecord(v)) return null;
  if (v.type === 'next' || v.type === 'finish' || v.type === 'cancel') return { type: v.type };
  if (v.type === 'start') return typeof v.rounds === 'number' ? { type: 'start', rounds: v.rounds } : null;
  if (v.type === 'remove') {
    const player = memberId(v.player);
    return player ? { type: 'remove', player } : null;
  }
  const match = memberId(v.match);
  const winner = memberId(v.winner);
  return v.type === 'result' && match && winner ? { type: 'result', match, winner } : null;
}

export function eventSeat(v: unknown): { match: string | null; profile: Profile } | null {
  if (!isRecord(v)) return null;
  const who = profile(v.profile);
  const match = v.match === null ? null : memberId(v.match);
  return who && (v.match === null || match) ? { match, profile: who } : null;
}

export const key = (v: unknown): string | null =>
  isRecord(v) && typeof v.key === 'string' && v.key.length <= 64 ? v.key : null;

export function gift(v: unknown): { memberId: string; amount: number } | null {
  if (!isRecord(v) || typeof v.amount !== 'number') return null;
  const id = memberId(v.memberId);
  return id === null ? null : { memberId: id, amount: v.amount };
}

export function troll(v: unknown): TrollWish | null {
  if (!isRecord(v)) return null;
  if (v.type === 'reveal') return { type: 'reveal' };
  if (v.type === 'prank') {
    const prank = PRANKS.find((p) => p === v.prank);
    return prank ? { type: 'prank', prank } : null;
  }
  const to = memberId(v.to);
  const luck = ([1, 0, -1] as const).find((n) => n === v.luck);
  return v.type === 'luck' && to && luck !== undefined ? { type: 'luck', to, luck } : null;
}
