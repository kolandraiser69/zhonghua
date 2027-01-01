import type { EventStatus } from 'shared';
import type { Database } from '../account/database.ts';
import type { EventData, GameEvent } from './events.ts';

const DAY = 86_400_000;
/** Ergebnisse bleiben ein Jahr, nie beendete Abende 30 Tage nach dem Termin. */
const KEEP_DONE = 365 * DAY;
const KEEP_OPEN = 30 * DAY;

/** Abende in der Datenbank. Ein Abend ist eine Zeile, `eventPlayer` sagt nur, welche Konten dazugehören. */
export class EventStore {
  private cleanAt = 0;
  constructor(
    private readonly open: () => Promise<Database>,
    /** Ein Abend ist zu Ende und gespeichert. */
    private readonly onDone: (accounts: string[]) => void = () => undefined,
  ) {}

  private read(row: { code: string; hostId: string | null; startsAt: Date; status: string; data: string }): GameEvent {
    return { code: row.code, hostId: row.hostId, startsAt: row.startsAt.getTime(), status: row.status as EventStatus, ...(JSON.parse(row.data) as EventData) };
  }

  async load(code: string): Promise<GameEvent | null> {
    const row = await (await this.open()).selectFrom('event').selectAll().where('code', '=', code).executeTakeFirst();
    return row ? this.read(row) : null;
  }

  async save({ code, hostId, startsAt, status, ...data }: GameEvent, places: Map<string, number | null>): Promise<void> {
    const db = await this.open();
    const accounts = [...new Set([hostId, ...data.players.map((p) => p.account)].filter((id) => id !== null))];
    await db.transaction().execute(async (trx) => {
      // Ein Konto kann inzwischen gelöscht sein.
      const known = new Set(accounts.length ? (await trx.selectFrom('user').select('id').where('id', 'in', accounts).execute()).map((u) => u.id) : []);
      const row = { hostId: hostId && known.has(hostId) ? hostId : null, startsAt: new Date(startsAt), status, data: JSON.stringify(data) };
      await trx.insertInto('event').values({ code, ...row }).onConflict((c) => c.column('code').doUpdateSet(row)).execute();
      await trx.deleteFrom('eventPlayer').where('eventCode', '=', code).execute();
      const people = data.players.filter((p) => p.account && known.has(p.account));
      if (people.length) {
        await trx
          .insertInto('eventPlayer')
          .values(people.map((p) => ({ eventCode: code, userId: p.account!, place: places.get(p.id) ?? null })))
          .onConflict((c) => c.doNothing())
          .execute();
      }
    });
    if (status === 'done') this.onDone(data.players.flatMap((p) => (p.account && places.get(p.id) === 1 ? [p.account] : [])));
    if (Date.now() < this.cleanAt) return;
    this.cleanAt = Date.now() + DAY;
    await db
      .deleteFrom('event')
      .where((e) => e.or([e('startsAt', '<', new Date(Date.now() - KEEP_DONE)), e.and([e('status', '!=', 'done'), e('startsAt', '<', new Date(Date.now() - KEEP_OPEN))])]))
      .execute();
  }

  async remove(code: string): Promise<void> {
    await (await this.open()).deleteFrom('event').where('code', '=', code).execute();
  }

  async openOf(hostId: string): Promise<number> {
    const row = await (await this.open()).selectFrom('event').where('hostId', '=', hostId).where('status', '!=', 'done').select((e) => e.fn.countAll().as('n')).executeTakeFirst();
    return Number(row?.n ?? 0);
  }

  /** Alle Abende, für das Adminpanel. */
  async recent(limit = 100): Promise<GameEvent[]> {
    const rows = await (await this.open()).selectFrom('event').selectAll().orderBy('startsAt', 'desc').limit(limit).execute();
    return rows.map((row) => this.read(row));
  }

  /** Eigene Abende eines Kontos und die, deren Code dieses Gerät kennt. */
  async list(account: string | null, codes: string[], limit = 30): Promise<GameEvent[]> {
    if (!account && codes.length === 0) return [];
    const rows = await (await this.open())
      .selectFrom('event')
      .selectAll()
      .where((e) =>
        e.or([
          ...(codes.length ? [e('code', 'in', codes)] : []),
          ...(account ? [e('hostId', '=', account), e('code', 'in', e.selectFrom('eventPlayer').select('eventCode').where('userId', '=', account))] : []),
        ]),
      )
      .orderBy('startsAt', 'desc')
      .limit(limit)
      .execute();
    return rows.map((row) => this.read(row));
  }
}
