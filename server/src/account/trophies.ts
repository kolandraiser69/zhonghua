import {
  ADMIN_TITLE, FRIEND_TITLE, CHAMPION, COMEBACK_LOSSES, FELTS, FRAMES, HOUSE_GAMES, JACKPOT_CHIPS, mayWear, ORACLE_ODDS, PARTY, PLAIN, TROPHIES, TROPHY_DAILY, TROPHY_GAMES, TROPHY_GROUPS, TROPHY_IDS, TROPHY_PEOPLE, winsEach,
  type GameId, type Look, type TrophyId, type TrophyState,
} from 'shared';
import type { Database } from './database.ts';

const DAY = 86_400_000;
const HOUR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: 'numeric', hourCycle: 'h23' });

/** Eine Partie aus der Sicht einer Person. Darin stehen nur Konten, die wirklich mitgespielt haben. */
export interface Played {
  game: GameId;
  players: number;
  endedAt: number;
  event: string | null;
  won: boolean;
  draw: boolean;
  /** Gewonnene minus verlorene Chips, `null` ohne Chips. */
  change: number | null;
  others: { id: string; lost: boolean }[];
}

/**
 * Wie weit jemand bei jeder Trophäe ist. Gegen Farmen mit eigenen Zweitkonten: Gäste zählen nicht als Gegner,
 * pro Tag und Person zählen nur wenige Partien, und gegen dieselbe Person nur ein Drittel der nötigen Siege.
 */
export function progress(history: readonly Played[]): Pick<TrophyState, 'have' | 'people'> {
  const have = Object.fromEntries(TROPHY_IDS.map((id) => [id, 0])) as Record<TrophyId, number>;
  const [today, people, games, wonGames, days] = [new Map<string, number>(), new Set<string>(), new Set<GameId>(), new Set<GameId>(), new Set<number>()];
  const [weekend, early, midnight, events] = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<string>()];
  const met = new Map<string, number>();
  let [losses, run, last, best] = [0, 0, -Infinity, 0];
  const beaten = new Map<string, number>();
  /** Ein Sieg gilt der Person, gegen die bisher am wenigsten zählen. */
  const win = (trophy: TrophyId, losers: string[]) => {
    const count = (id: string) => beaten.get(`${trophy} ${id}`) ?? 0;
    const against = [...losers].sort((a, b) => count(a) - count(b))[0];
    if (against === undefined || count(against) >= winsEach(TROPHIES[trophy].need)) return;
    beaten.set(`${trophy} ${against}`, count(against) + 1);
    have[trophy]++;
  };
  for (const match of history) {
    // Ein Abend endet nicht um Mitternacht, sondern gegen Morgen.
    const day = Math.floor((match.endedAt - DAY / 6) / DAY);
    const keys = match.others.map(({ id }) => `${day} ${id}`);
    if (!keys.some((key) => (today.get(key) ?? 0) < TROPHY_DAILY)) continue;
    for (const key of keys) today.set(key, (today.get(key) ?? 0) + 1);
    for (const { id } of match.others) {
      people.add(id);
      met.set(id, (met.get(id) ?? 0) + 1);
    }
    for (const trophy of ['first', 'regular', 'veteran', 'marathon', 'eternal'] as const) have[trophy]++;
    games.add(match.game);
    if (day !== last) {
      run = day === last + 1 ? run + 1 : 1;
      last = day;
      have.faithful = Math.max(have.faithful, run);
    }
    days.add(day);
    // Der 1. Januar 1970 war ein Donnerstag.
    if ([2, 3].includes(day % 7)) weekend.add(day);
    const hour = Number(HOUR.format(match.endedAt));
    if (hour >= 5 && hour < 9) early.add(day);
    if (hour < 4) midnight.add(day);
    if (match.event) events.add(match.event);
    if (HOUSE_GAMES.has(match.game)) have.gambler++;
    if ((match.change ?? 0) >= JACKPOT_CHIPS) have.jackpot++;
    if (match.players >= PARTY.players && match.others.length >= PARTY.accounts) have.party++;
    if (match.draw) win('peace', match.others.map((o) => o.id));
    const losers = match.others.filter((o) => o.lost).map((o) => o.id);
    if (HOUSE_GAMES.has(match.game)) continue;
    if (!match.won && !match.draw) {
      have.brave++;
      losses++;
      best = Math.max(best, have.streak);
      have.streak = 0;
      for (const id of people) beaten.delete(`streak ${id}`);
    }
    if (!match.won || losers.length === 0) continue;
    if (losses >= COMEBACK_LOSSES) have.comeback++;
    losses = 0;
    win('streak', losers);
    if (match.players === 2) win('duel', losers);
    if (match.players >= PARTY.players && match.others.length >= PARTY.accounts) have.king++;
    wonGames.add(match.game);
    for (const trophy of ['winner', 'ten', 'fifty', 'hundred'] as const) win(trophy, losers);
    for (const trophy of TROPHY_GROUPS) if (TROPHY_GAMES[trophy].has(match.game)) win(trophy, losers);
  }
  Object.assign(have, {
    curious: games.size, tourist: games.size, allround: wonGames.size, master: wonGames.size, circle: people.size, crowd: people.size, nights: days.size,
    weekend: weekend.size, early: early.size, midnight: midnight.size, evening: events.size, rival: Math.max(0, ...met.values()), streak: Math.max(best, have.streak),
  });
  return { have, people: people.size };
}

/** Siege in einem Turnier, die nicht nur eingetragen, sondern gespielt wurden. */
export const earnedTitle = (history: readonly Played[], code: string): boolean => {
  const wins = history.filter((m) => m.event === code && m.won);
  return wins.length >= CHAMPION.wins && new Set(wins.flatMap((m) => m.others.map((o) => o.id))).size >= CHAMPION.wins;
};

/** Vergibt Trophäen und merkt sich, was jemand trägt. Nur der Server entscheidet darüber. */
export class Trophies {
  constructor(private readonly open: () => Promise<Database>) {}

  private async history(db: Database, id: string): Promise<Played[]> {
    const rows = await db
      .selectFrom('matchPlayer as me')
      .innerJoin('match', 'match.id', 'me.matchId')
      .innerJoin('matchPlayer as other', 'other.matchId', 'me.matchId')
      .where('me.userId', '=', id)
      .where('me.fair', '=', true)
      .where('other.fair', '=', true)
      .whereRef('other.userId', '!=', 'me.userId')
      .select(['match.id', 'match.game', 'match.players', 'match.endedAt', 'match.event', 'me.result', 'me.change', 'other.userId as otherId', 'other.result as theirs'])
      .orderBy('match.endedAt')
      .execute();
    const matches = new Map<string, Played>();
    for (const row of rows) {
      const match = matches.get(row.id) ?? { game: row.game as GameId, players: row.players, endedAt: row.endedAt.getTime(), event: row.event, won: row.result === 'win', draw: row.result === 'draw', change: row.change, others: [] };
      match.others.push({ id: row.otherId, lost: row.theirs === 'loss' });
      matches.set(row.id, match);
    }
    return [...matches.values()];
  }

  private async champion(db: Database, id: string, history: Played[]): Promise<boolean> {
    const first = await db
      .selectFrom('eventPlayer')
      .innerJoin('event', 'event.code', 'eventPlayer.eventCode')
      .where('userId', '=', id)
      .where('place', '=', 1)
      .where('status', '=', 'done')
      .select((e) => ['event.code', 'event.data', e.selectFrom('eventPlayer as all').whereRef('all.eventCode', '=', 'event.code').select((c) => c.fn.countAll().as('n')).as('accounts')])
      .execute();
    return first.some((row) => (JSON.parse(row.data) as { mode?: string }).mode !== 'open' && Number(row.accounts) >= CHAMPION.accounts && earnedTitle(history, row.code));
  }

  private async measure(db: Database, id: string): Promise<Pick<TrophyState, 'have' | 'people'>> {
    const history = await this.history(db, id);
    const result = progress(history);
    if (await this.champion(db, id, history)) result.have.champion = 1;
    const slips = await db.selectFrom('slip').select('odds').where('userId', '=', id).where('status', '=', 'won').execute();
    Object.assign(result.have, { tipster: slips.length, oracle: slips.filter((s) => s.odds >= ORACLE_ODDS).length });
    return result;
  }

  private async won(db: Database, id: string): Promise<TrophyState['won']> {
    const rows = await db.selectFrom('trophy').select(['key', 'at']).where('userId', '=', id).execute();
    return Object.fromEntries(rows.filter((r) => r.key in TROPHIES).map((r) => [r.key, r.at.getTime()]));
  }

  /** Nach einer Partie oder einem Turnier. Liefert nur, was gerade neu dazukam. Einmal verdient bleibt verdient. */
  async check(ids: readonly string[]): Promise<Map<string, TrophyId[]>> {
    const fresh = new Map<string, TrophyId[]>();
    if (ids.length === 0) return fresh;
    const db = await this.open();
    for (const id of new Set(ids)) {
      const won = await this.won(db, id);
      if (TROPHY_IDS.every((key) => key in won)) continue;
      const { have, people } = await this.measure(db, id);
      if (people < TROPHY_PEOPLE) continue;
      const due = TROPHY_IDS.filter((key) => !(key in won) && have[key] >= TROPHIES[key].need);
      if (due.length === 0) continue;
      // Ein Konto kann gerade gelöscht worden sein, dann gibt es hier nichts mehr einzutragen.
      if (!(await db.selectFrom('user').select('id').where('id', '=', id).executeTakeFirst())) continue;
      const added = await db
        .insertInto('trophy')
        .values(due.map((key) => ({ userId: id, key, at: new Date() })))
        .onConflict((c) => c.doNothing())
        .returning('key')
        .execute();
      if (added.length) fresh.set(id, added.map((r) => r.key as TrophyId));
    }
    return fresh;
  }

  async state(id: string, look: Look, all = false, friend = false): Promise<TrophyState> {
    const db = await this.open();
    const [won, measured] = [await this.won(db, id), await this.measure(db, id)];
    return { won, ...measured, look, all, friend };
  }

  /** `false`: nicht verdient. Admins (`all`) dürfen jede Zier tragen, verdient ist sie damit nicht. */
  async wear(id: string, look: Look, all = false, friend = false): Promise<boolean> {
    const db = await this.open();
    const earned = friend && look.title === FRIEND_TITLE ? { ...look, title: null } : look;
    if (!all && !mayWear(earned, Object.keys(await this.won(db, id)) as TrophyId[])) return false;
    await db.updateTable('user').set(look).where('id', '=', id).execute();
    return true;
  }
}

/** Aus der Datenbank oder von außen. Unbekanntes wird zu `undefined`. */
export function parseLook(input: { title?: unknown; frame?: unknown; felt?: unknown }): Look | null {
  const pick = <T extends string>(value: unknown, list: readonly T[]): T | null | undefined => (value === null ? null : list.find((v) => v === value));
  const [title, frame, felt] = [pick(input.title, [...TROPHY_IDS, ADMIN_TITLE, FRIEND_TITLE]), pick(input.frame, FRAMES), pick(input.felt, FELTS)];
  return title === undefined || frame === undefined || felt === undefined ? null : { title, frame, felt };
}
export const lookOf = (row: { title?: unknown; frame?: unknown; felt?: unknown }): Look =>
  parseLook({ title: row.title ?? null, frame: row.frame ?? null, felt: row.felt ?? null }) ?? PLAIN;
/** Den Titel der Verwaltung trägt nur, wer gerade Admin ist, „Freund“ nur, wer markiert ist. */
export const worn = (row: Parameters<typeof lookOf>[0], admin: boolean, friend: boolean): Look => {
  const look = lookOf(row);
  return !admin && (look.title === ADMIN_TITLE || (look.title === FRIEND_TITLE && !friend)) ? { ...look, title: null } : look;
};
