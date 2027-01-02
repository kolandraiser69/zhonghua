import { Kysely, PGliteDialect, PostgresDialect, sql } from 'kysely';
import { Migrator, type Migration } from 'kysely/migration';
import type { MatchReport } from '../lobby/matches.ts';

export type AccountRole = 'player' | 'admin';

/** Nur die Spalten, die wir selbst lesen. Die übrigen gehören Better Auth. */
export interface Tables {
  user: { id: string; email: string; name: string; username: string; avatar: string; role: AccountRole; createdAt: Date; blockedAt: Date | null; title: string | null; frame: string | null; felt: string | null; friend: boolean; picture: string | null; banner: string | null; pronouns: string | null; bio: string | null; numbers: boolean };
  match: { id: string; game: string; players: number; startedAt: Date; endedAt: Date; event: string | null };
  audit: {
    id: string; at: Date; kind: string; lobby: string | null; game: string | null;
    byId: string | null; byName: string | null; toId: string | null; toName: string | null; detail: string | null;
  };
  event: { code: string; hostId: string | null; startsAt: Date; status: string; data: string };
  switchedOff: { name: string; at: Date };
  daily: { userId: string; key: string; tries: string; at: Date };
  eventPlayer: { eventCode: string; userId: string; place: number | null };
  matchPlayer: { matchId: string; userId: string; result: MatchReport['people'][number]['result']; change: number | null; fair: boolean };
  trophy: { userId: string; key: string; at: Date };
  wallet: { userId: string; coins: number; week: number };
  fixture: { id: string; league: string; home: string; away: string; startsAt: Date; odds: string; oddsAt: Date; status: string; homeScore: number | null; awayScore: number | null };
  slip: { id: string; userId: string; placedAt: Date; stake: number; odds: number; picks: string; status: string; paid: number };
  feed: { key: string; at: Date };
}
export type Database = Kysely<Tables>;

/** `pglite:Ordner` ist eine Datenbank im eigenen Prozess für Entwicklung und Tests. `pglite:` allein liegt im Arbeitsspeicher. */
export async function open(url: string): Promise<Database> {
  if (url.startsWith('pglite:')) {
    const { PGlite } = await import('@electric-sql/pglite');
    const folder = url.slice('pglite:'.length);
    return new Kysely<Tables>({ dialect: new PGliteDialect({ pglite: new PGlite(folder || undefined) }) });
  }
  const { default: pg } = await import('pg');
  // Kurze Leerlaufzeit, damit Neon schlafen kann und das freie Kontingent reicht.
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
  // Neon trennt ruhende Verbindungen. Ohne Zuhörer würde das den Server beenden.
  pool.on('error', (error) => console.error('Datenbank:', error.message));
  return new Kysely<Tables>({ dialect: new PostgresDialect({ pool }) });
}

/** Nie ändern, was schon live war. Neues kommt als neuer Eintrag dazu. */
const MIGRATIONS: Record<string, Migration> = {
  '001_accounts': {
    async up(db: Kysely<unknown>) {
      const now = sql`now()`;
      await db.schema
        .createTable('user')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('name', 'text', (c) => c.notNull())
        .addColumn('email', 'text', (c) => c.notNull().unique())
        .addColumn('emailVerified', 'boolean', (c) => c.notNull())
        .addColumn('image', 'text')
        .addColumn('username', 'text', (c) => c.notNull().unique())
        .addColumn('avatar', 'text', (c) => c.notNull())
        .addColumn('role', 'text', (c) => c.notNull().defaultTo('player'))
        .addColumn('createdAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .addColumn('updatedAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .execute();
      await db.schema
        .createTable('session')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('token', 'text', (c) => c.notNull().unique())
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('expiresAt', 'timestamptz', (c) => c.notNull())
        .addColumn('ipAddress', 'text')
        .addColumn('userAgent', 'text')
        .addColumn('createdAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .addColumn('updatedAt', 'timestamptz', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('account')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('accountId', 'text', (c) => c.notNull())
        .addColumn('providerId', 'text', (c) => c.notNull())
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('accessToken', 'text')
        .addColumn('refreshToken', 'text')
        .addColumn('idToken', 'text')
        .addColumn('accessTokenExpiresAt', 'timestamptz')
        .addColumn('refreshTokenExpiresAt', 'timestamptz')
        .addColumn('scope', 'text')
        .addColumn('password', 'text')
        .addColumn('createdAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .addColumn('updatedAt', 'timestamptz', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('verification')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('identifier', 'text', (c) => c.notNull())
        .addColumn('value', 'text', (c) => c.notNull())
        .addColumn('expiresAt', 'timestamptz', (c) => c.notNull())
        .addColumn('createdAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .addColumn('updatedAt', 'timestamptz', (c) => c.notNull().defaultTo(now))
        .execute();
      await db.schema
        .createTable('match')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('game', 'text', (c) => c.notNull())
        .addColumn('players', 'integer', (c) => c.notNull())
        .addColumn('startedAt', 'timestamptz', (c) => c.notNull())
        .addColumn('endedAt', 'timestamptz', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('matchPlayer')
        .addColumn('matchId', 'text', (c) => c.notNull().references('match.id').onDelete('cascade'))
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('result', 'text', (c) => c.notNull())
        .addColumn('change', 'integer')
        .addPrimaryKeyConstraint('matchPlayer_pk', ['matchId', 'userId'])
        .execute();
      for (const [table, column] of [['session', 'userId'], ['account', 'userId'], ['verification', 'identifier'], ['matchPlayer', 'userId']] as const) {
        await db.schema.createIndex(`${table}_${column}`).on(table).column(column).execute();
      }
    },
  },
  '002_audit': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('audit')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('at', 'timestamptz', (c) => c.notNull())
        .addColumn('kind', 'text', (c) => c.notNull())
        .addColumn('lobby', 'text')
        .addColumn('game', 'text')
        .addColumn('byId', 'text', (c) => c.references('user.id').onDelete('set null'))
        .addColumn('byName', 'text')
        .addColumn('toId', 'text', (c) => c.references('user.id').onDelete('set null'))
        .addColumn('toName', 'text')
        .addColumn('detail', 'text')
        .execute();
      await db.schema.createIndex('audit_at').on('audit').column('at').execute();
    },
  },
  '003_events': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('event')
        .addColumn('code', 'text', (c) => c.primaryKey())
        .addColumn('hostId', 'text', (c) => c.references('user.id').onDelete('set null'))
        .addColumn('startsAt', 'timestamptz', (c) => c.notNull())
        .addColumn('status', 'text', (c) => c.notNull())
        .addColumn('data', 'text', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('eventPlayer')
        .addColumn('eventCode', 'text', (c) => c.notNull().references('event.code').onDelete('cascade'))
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('place', 'integer')
        .addPrimaryKeyConstraint('eventPlayer_pk', ['eventCode', 'userId'])
        .execute();
      await db.schema.createIndex('event_hostId').on('event').column('hostId').execute();
      await db.schema.createIndex('event_startsAt').on('event').column('startsAt').execute();
      await db.schema.createIndex('eventPlayer_userId').on('eventPlayer').column('userId').execute();
    },
  },
  '004_admin': {
    async up(db: Kysely<unknown>) {
      await db.schema.alterTable('user').addColumn('blockedAt', 'timestamptz').execute();
      await db.schema
        .createTable('switchedOff')
        .addColumn('name', 'text', (c) => c.primaryKey())
        .addColumn('at', 'timestamptz', (c) => c.notNull())
        .execute();
    },
  },
  '005_daily': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('daily')
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('key', 'text', (c) => c.notNull())
        .addColumn('tries', 'text', (c) => c.notNull())
        .addColumn('at', 'timestamptz', (c) => c.notNull())
        .addPrimaryKeyConstraint('daily_pk', ['userId', 'key'])
        .execute();
    },
  },
  '006_trophies': {
    async up(db: Kysely<unknown>) {
      await db.schema.alterTable('user').addColumn('title', 'text').addColumn('frame', 'text').addColumn('felt', 'text').execute();
      await db.schema.alterTable('match').addColumn('event', 'text').execute();
      // Von älteren Partien weiß niemand mehr, wer wirklich gezogen hat. Sie zählen nicht für Trophäen.
      await db.schema.alterTable('matchPlayer').addColumn('fair', 'boolean', (c) => c.notNull().defaultTo(false)).execute();
      await db.schema
        .createTable('trophy')
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('key', 'text', (c) => c.notNull())
        .addColumn('at', 'timestamptz', (c) => c.notNull())
        .addPrimaryKeyConstraint('trophy_pk', ['userId', 'key'])
        .execute();
    },
  },
  '007_bets': {
    async up(db: Kysely<unknown>) {
      await db.schema
        .createTable('wallet')
        .addColumn('userId', 'text', (c) => c.primaryKey().references('user.id').onDelete('cascade'))
        .addColumn('coins', 'integer', (c) => c.notNull())
        .addColumn('week', 'integer', (c) => c.notNull())
        .execute();
      await db.schema
        .createTable('fixture')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('league', 'text', (c) => c.notNull())
        .addColumn('home', 'text', (c) => c.notNull())
        .addColumn('away', 'text', (c) => c.notNull())
        .addColumn('startsAt', 'timestamptz', (c) => c.notNull())
        .addColumn('odds', 'text', (c) => c.notNull())
        .addColumn('oddsAt', 'timestamptz', (c) => c.notNull())
        .addColumn('status', 'text', (c) => c.notNull())
        .addColumn('homeScore', 'integer')
        .addColumn('awayScore', 'integer')
        .execute();
      await db.schema.createIndex('fixture_startsAt').on('fixture').column('startsAt').execute();
      await db.schema
        .createTable('slip')
        .addColumn('id', 'text', (c) => c.primaryKey())
        .addColumn('userId', 'text', (c) => c.notNull().references('user.id').onDelete('cascade'))
        .addColumn('placedAt', 'timestamptz', (c) => c.notNull())
        .addColumn('stake', 'integer', (c) => c.notNull())
        .addColumn('odds', 'integer', (c) => c.notNull())
        .addColumn('picks', 'text', (c) => c.notNull())
        .addColumn('status', 'text', (c) => c.notNull())
        .addColumn('paid', 'integer', (c) => c.notNull())
        .execute();
      await db.schema.createIndex('slip_userId').on('slip').column('userId').execute();
      await db.schema.createIndex('slip_status').on('slip').column('status').execute();
      // Wann welche Liga zuletzt abgefragt wurde, damit ein Neustart kein Kontingent kostet.
      await db.schema
        .createTable('feed')
        .addColumn('key', 'text', (c) => c.primaryKey())
        .addColumn('at', 'timestamptz', (c) => c.notNull())
        .execute();
    },
  },
  '008_friends': {
    async up(db: Kysely<unknown>) {
      await db.schema.alterTable('user').addColumn('friend', 'boolean', (c) => c.notNull().defaultTo(false)).addColumn('picture', 'text').execute();
    },
  },
  '009_profile': {
    async up(db: Kysely<unknown>) {
      await db.schema.alterTable('user').addColumn('banner', 'text').addColumn('pronouns', 'text').addColumn('bio', 'text').addColumn('numbers', 'boolean', (c) => c.notNull().defaultTo(true)).execute();
    },
  },
};

export async function migrate(db: Database): Promise<void> {
  const { error } = await new Migrator({ db, provider: { getMigrations: async () => MIGRATIONS } }).migrateToLatest();
  if (error) throw error;
}
