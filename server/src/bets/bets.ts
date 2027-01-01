import { sql, type Transaction } from 'kysely';
import {
  combined, hasDraw, LEAGUES, MAX_LEGS, MAX_OPEN_SLIPS, MAX_STAKE, MIN_STAKE, payoutOf, SIDES, START_COINS, WEEKLY_COINS,
  type BetAnswers, type BetError, type Fixture, type League, type Leg, type LegResult, type Odds, type Pick, type Rank, type Slip,
} from 'shared';
import type { Face } from '../account/pictures.ts';
import type { Database, Tables } from '../account/database.ts';
import { newId } from '../random.ts';
import type { Feed } from './feed.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Zweimal am Tag und Liga, damit das freie Kontingent für den ganzen Monat reicht. */
const ODDS_MS = 12 * HOUR;
/** Ältere Quoten bietet der Server nicht mehr an. */
const ODDS_KEEP_MS = 48 * HOUR;
/** Frühestens dann fragt der Server nach dem Ergebnis. */
const LENGTH_MS = (league: League): number => (league === 'nfl' ? 3.5 * HOUR : 2.25 * HOUR);
const SCORES_MS = 2 * HOUR;
/** Die Quelle kennt Ergebnisse nur drei Tage. Danach gibt es den Einsatz zurück. */
const GIVE_UP_MS = 4 * DAY;
const KEEP_MS = 60 * DAY;
const RETRY_MS = 10 * 60_000;
const TICK_MS = 10 * 60_000;

/** Fortlaufende Woche in Zürich, sie beginnt am Montag. */
const CLOCK = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' });
export const weekOf = (now: number): number => Math.floor((Date.parse(CLOCK.format(now)) / DAY + 3) / 7);

interface Result {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
}
/** Wie eine einzelne Wette steht. Endet ein NFL-Spiel unentschieden, gibt es dafür keine Quote, also zählt sie nicht. */
export function rate({ side, league }: { side: string; league: League }, fixture: Result | undefined): LegResult {
  if (!fixture || fixture.status === 'open') return 'open';
  const { homeScore: h, awayScore: a } = fixture;
  if (fixture.status === 'void' || h === null || a === null) return 'void';
  if (h === a && !hasDraw(league)) return 'void';
  return side === (h > a ? 'home' : h < a ? 'away' : 'draw') ? 'won' : 'lost';
}

/** Steht schon fest, wie der Schein ausgeht? Eine verlorene Wette entscheidet sofort. */
export function settle(stake: number, legs: readonly { odds: number; result: LegResult }[]): { status: LegResult; paid: number } {
  if (legs.some((l) => l.result === 'lost')) return { status: 'lost', paid: 0 };
  if (legs.some((l) => l.result === 'open')) return { status: 'open', paid: 0 };
  const won = legs.filter((l) => l.result === 'won');
  if (!won.length) return { status: 'void', paid: stake };
  return { status: 'won', paid: payoutOf(stake, combined(won.map((l) => l.odds))) };
}

/** Prüft eine Wette aus dem Browser. */
export function parseBet(input: Record<string, unknown>): { stake: number; picks: Pick[] } | null {
  const { stake, picks } = input;
  if (typeof stake !== 'number' || !Number.isSafeInteger(stake) || stake < MIN_STAKE || stake > MAX_STAKE) return null;
  if (!Array.isArray(picks) || picks.length < 1 || picks.length > MAX_LEGS) return null;
  const clean: Pick[] = [];
  for (const entry of picks as unknown[]) {
    if (typeof entry !== 'object' || entry === null) return null;
    const { fixture, side, odds } = entry as Record<string, unknown>;
    const known = SIDES.find((s) => s === side);
    if (typeof fixture !== 'string' || fixture.length > 64 || !known || typeof odds !== 'number') return null;
    if (clean.some((p) => p.fixture === fixture)) return null;
    clean.push({ fixture, side: known, odds });
  }
  return { stake, picks: clean };
}

type Answer<K extends keyof BetAnswers> = Promise<{ data: BetAnswers[K] } | { error: BetError }>;
class Refused extends Error {
  constructor(readonly reason: BetError) {
    super(reason);
  }
}

/** Wettkonten, Scheine und Spiele. Fragt die Quelle nur, wenn jemand hinsieht, und dann selten. */
export class Bets {
  private readonly triedAt = new Map<string, number>();
  private readonly running = new Map<string, Promise<void>>();
  private tickedAt = -Infinity;
  private cleanedAt = -Infinity;
  /** Gewonnene Wetten können Trophäen bringen. */
  onWon: (accounts: string[]) => void = () => undefined;

  face: Face = (_, avatar) => avatar;

  constructor(
    private readonly db: () => Promise<Database | null>,
    private readonly feed: Feed,
    private readonly now: () => number = Date.now,
  ) {}

  get enabled(): boolean {
    return this.feed.enabled;
  }

  /** Nebenbei, sobald jemand mit Konto die App öffnet. So gehen Ergebnisse nicht verloren, auch wenn niemand wettet. */
  tick(): void {
    if (!this.enabled || this.now() - this.tickedAt < TICK_MS) return;
    this.tickedAt = this.now();
    void this.results().catch((error: unknown) => console.error('Wetten nicht abgerechnet:', error instanceof Error ? error.message : 'unbekannt'));
  }

  async mine(id: string): Answer<'mine'> {
    const db = await this.db();
    if (!db) return { error: 'offline' };
    await this.results();
    const topUp = await this.wallet(db, id);
    const { coins } = await db.selectFrom('wallet').select('coins').where('userId', '=', id).executeTakeFirstOrThrow();
    const rows = await db.selectFrom('slip').selectAll().where('userId', '=', id).orderBy('placedAt', 'desc').limit(60).execute();
    const slips = rows.map((row): Slip => ({ id: row.id, placedAt: row.placedAt.getTime(), stake: row.stake, odds: row.odds, legs: JSON.parse(row.picks) as Leg[], status: row.status as LegResult, paid: row.paid }));
    const open = slips.filter((s) => s.status === 'open').flatMap((s) => s.legs);
    const known = await this.fixtures(db, open.map((l) => l.fixture));
    for (const leg of open) Object.assign(leg, outcome(leg, known.get(leg.fixture)));
    return { data: { coins, topUp, slips } };
  }

  async board(league: League): Answer<'board'> {
    const db = await this.db();
    if (!db) return { error: 'offline' };
    await this.once(`odds ${league}`, () => this.odds(db, league));
    const now = this.now();
    const rows = await db
      .selectFrom('fixture').selectAll()
      .where('league', '=', league).where('status', '=', 'open')
      .where('startsAt', '>', new Date(now)).where('oddsAt', '>', new Date(now - ODDS_KEEP_MS))
      .orderBy('startsAt').orderBy('home').limit(60).execute();
    const at = await this.askedAt(db, `odds ${league}`);
    return {
      data: {
        updatedAt: at,
        fixtures: rows.map((r): Fixture => ({ id: r.id, league, home: r.home, away: r.away, startsAt: r.startsAt.getTime(), odds: JSON.parse(r.odds) as Odds })),
      },
    };
  }

  async ranks(id: string): Answer<'ranks'> {
    const db = await this.db();
    if (!db) return { error: 'offline' };
    const open = db.selectFrom('slip').select(['userId', (e) => e.fn.sum<number>('stake').as('open')]).where('status', '=', 'open').groupBy('userId').as('o');
    const rows = await db
      .selectFrom('wallet').innerJoin('user', 'user.id', 'wallet.userId').leftJoin(open, 'o.userId', 'wallet.userId')
      .select(['user.id', 'user.name', 'user.avatar', 'wallet.coins', 'o.open'])
      .where('user.blockedAt', 'is', null).execute();
    const ranks = rows
      .map((r): Rank => ({ id: r.id, name: r.name, avatar: this.face(r.id, r.avatar), coins: r.coins + Number(r.open ?? 0), you: r.id === id }))
      .sort((a, b) => b.coins - a.coins || a.name.localeCompare(b.name))
      .slice(0, 50);
    return { data: { ranks } };
  }

  async place(id: string, input: Record<string, unknown>): Answer<'place'> {
    const bet = parseBet(input);
    if (!bet) return { error: 'invalid' };
    const db = await this.db();
    if (!db) return { error: 'offline' };
    await this.wallet(db, id);
    const { stake, picks } = bet;
    try {
      const coins = await db.transaction().execute(async (tx) => {
        const now = this.now();
        // Die Zeile des Wettkontos sperrt zuerst, so zählen gleichzeitige Scheine sauber nacheinander.
        const paid = await tx.updateTable('wallet').set((e) => ({ coins: e('coins', '-', stake) })).where('userId', '=', id).where('coins', '>=', stake).returning('coins').executeTakeFirst();
        if (!paid) throw new Refused('poor');
        const { n } = await tx.selectFrom('slip').select((e) => e.fn.countAll<number>().as('n')).where('userId', '=', id).where('status', '=', 'open').executeTakeFirstOrThrow();
        if (Number(n) >= MAX_OPEN_SLIPS) throw new Refused('tooMany');
        const known = await this.fixtures(tx, picks.map((p) => p.fixture));
        const legs = picks.map((pick): Leg => {
          const fixture = known.get(pick.fixture);
          if (!fixture) throw new Refused('invalid');
          if (fixture.status !== 'open' || fixture.startsAt.getTime() <= now) throw new Refused('started');
          const odds = (JSON.parse(fixture.odds) as Odds)[pick.side];
          if (odds !== pick.odds || fixture.oddsAt.getTime() < now - ODDS_KEEP_MS) throw new Refused('oddsChanged');
          return { ...pick, league: fixture.league as League, home: fixture.home, away: fixture.away, startsAt: fixture.startsAt.getTime(), result: 'open', score: null };
        });
        await tx.insertInto('slip').values({ id: newId(), userId: id, placedAt: new Date(now), stake, odds: combined(legs.map((l) => l.odds)), picks: JSON.stringify(legs), status: 'open', paid: 0 }).execute();
        return paid.coins;
      });
      return { data: { coins } };
    } catch (error) {
      if (error instanceof Refused) return { error: error.reason };
      throw error;
    }
  }

  /** Legt das Wettkonto an und schreibt einmal pro Woche etwas gut. Liefert, wie viel es war. */
  private async wallet(db: Database, id: string): Promise<number> {
    const week = weekOf(this.now());
    await db.insertInto('wallet').values({ userId: id, coins: START_COINS, week }).onConflict((c) => c.column('userId').doNothing()).execute();
    const given = await db
      .updateTable('wallet').set((e) => ({ coins: e('coins', '+', WEEKLY_COINS), week }))
      .where('userId', '=', id).where('week', '<', week).returning('coins').executeTakeFirst();
    return given ? WEEKLY_COINS : 0;
  }

  private async fixtures(db: Database | Transaction<Tables>, ids: string[]) {
    if (!ids.length) return new Map<string, Tables['fixture']>();
    const rows = await db.selectFrom('fixture').selectAll().where('id', 'in', [...new Set(ids)]).execute();
    return new Map(rows.map((r) => [r.id, r]));
  }

  private async askedAt(db: Database, key: string): Promise<number | null> {
    return (await db.selectFrom('feed').select('at').where('key', '=', key).executeTakeFirst())?.at.getTime() ?? null;
  }
  private async asked(db: Database, key: string): Promise<void> {
    const at = new Date(this.now());
    await db.insertInto('feed').values({ key, at }).onConflict((c) => c.column('key').doUpdateSet({ at })).execute();
  }

  /** Schauen mehrere gleichzeitig hin, fragt der Server trotzdem nur einmal. */
  private once(key: string, work: () => Promise<void>): Promise<void> {
    const running = this.running.get(key) ?? work().finally(() => this.running.delete(key));
    this.running.set(key, running);
    return running;
  }
  private mayAsk(key: string): boolean {
    if (this.now() - (this.triedAt.get(key) ?? -Infinity) < RETRY_MS) return false;
    this.triedAt.set(key, this.now());
    return true;
  }

  private async odds(db: Database, league: League): Promise<void> {
    const key = `odds ${league}`;
    const at = await this.askedAt(db, key);
    if (at !== null && this.now() - at < ODDS_MS) return;
    if (!this.mayAsk(key)) return;
    const fixtures = await this.feed.odds(league);
    if (!fixtures) return;
    await this.asked(db, key);
    const now = new Date(this.now());
    for (const { id, home, away, startsAt, odds } of fixtures) {
      // Laufende Spiele haben andere Quoten. Die gehören nicht hierher.
      if (startsAt <= now.getTime()) continue;
      const row = { home, away, startsAt: new Date(startsAt), odds: JSON.stringify(odds), oddsAt: now };
      await db.insertInto('fixture').values({ id, league, status: 'open', homeScore: null, awayScore: null, ...row })
        .onConflict((c) => c.column('id').doUpdateSet(row).where('fixture.status', '=', 'open')).execute();
    }
  }

  /** Holt Ergebnisse für Ligen, in denen noch Wetten offen sind, und rechnet ab. */
  private results(): Promise<void> {
    return this.once('results', async () => {
      const db = await this.db();
      if (!db) return;
      const now = this.now();
      if (now - this.cleanedAt > DAY) {
        this.cleanedAt = now;
        this.feed.forget();
        await db.deleteFrom('fixture').where('startsAt', '<', new Date(now - KEEP_MS)).execute();
      }
      const slips = await db.selectFrom('slip').selectAll().where('status', '=', 'open').execute();
      if (!slips.length) return;
      const legs = new Map(slips.map((s) => [s.id, JSON.parse(s.picks) as Leg[]]));
      const ids = [...legs.values()].flat().map((l) => l.fixture);
      let known = await this.fixtures(db, ids);
      for (const league of LEAGUES) {
        const over = [...known.values()].filter((f) => f.league === league && f.status === 'open' && f.startsAt.getTime() + LENGTH_MS(league) < now);
        if (!over.length) continue;
        const key = `scores ${league}`;
        const at = await this.askedAt(db, key);
        if ((at === null || now - at >= SCORES_MS) && this.mayAsk(key)) {
          const scores = await this.feed.scores(league);
          if (scores) await this.asked(db, key);
          for (const { id, home, away } of scores ?? []) {
            await db.updateTable('fixture').set({ status: 'done', homeScore: home, awayScore: away }).where('id', '=', id).where('status', '=', 'open').execute();
          }
        }
        await db.updateTable('fixture').set({ status: 'void' }).where('league', '=', league).where('status', '=', 'open').where('startsAt', '<', new Date(now - GIVE_UP_MS)).execute();
      }
      known = await this.fixtures(db, ids);
      const winners = new Set<string>();
      for (const slip of slips) {
        const rated = legs.get(slip.id)!.map((leg) => ({ ...leg, ...outcome(leg, known.get(leg.fixture)) }));
        const { status, paid } = settle(slip.stake, rated);
        if (status === 'open') continue;
        await db.transaction().execute(async (tx) => {
          // Nur wer den offenen Schein schließt, zahlt auch aus. So gibt es Geld genau einmal.
          const closed = await tx.updateTable('slip').set({ status, paid, picks: JSON.stringify(rated) }).where('id', '=', slip.id).where('status', '=', 'open').returning('id').executeTakeFirst();
          if (closed && paid) await tx.updateTable('wallet').set({ coins: sql`coins + ${paid}` }).where('userId', '=', slip.userId).execute();
        });
        if (status === 'won') winners.add(slip.userId);
      }
      if (winners.size) this.onWon([...winners]);
    });
  }
}

const outcome = (leg: Leg, fixture: Result | undefined): { result: LegResult; score: [number, number] | null } => ({
  result: rate(leg, fixture),
  score: fixture && fixture.homeScore !== null && fixture.awayScore !== null ? [fixture.homeScore, fixture.awayScore] : null,
});
