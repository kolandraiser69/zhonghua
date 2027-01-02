import { betterAuth } from 'better-auth';
import { username } from 'better-auth/plugins';
import { sql, type Kysely } from 'kysely';
import { BANNERS, FRIEND_TITLE, NO_ABOUT, TROPHY_IDS, type About, type ProfileCard, type TrophyId, PASSWORD_MAX, PASSWORD_MIN, USERNAME, USERNAME_MAX, USERNAME_MIN, PLAIN, type AccountView, type AuditKind, type GameId, type GameStats, type LogRow, type Look, type Switch } from 'shared';
import type { StoredEntry } from '../audit.ts';
import { DIARY_MS, type DiaryRow } from '../lobby/diary.ts';
import type { MatchReport } from '../lobby/matches.ts';
import { newId } from '../random.ts';
import { worn } from './trophies.ts';
import { migrate, open, type AccountRole, type Database } from './database.ts';

const DAY = 24 * 60 * 60;
/** Unsere Kopfzeile mit dem Anschluss, für die Limits von Better Auth. Der Client kann sie nicht setzen. */
const ADDRESS = 'x-zh-address';
export const EXAMPLE_SECRET = 'nur-lokal-testen-nur-lokal-testen-123';
const RETRY_MS = 10_000;
export const AUDIT_DAYS = 90;

export interface AccountOptions {
  /** Fehlt die Datenbank, gibt es nur Gäste. */
  database: string | undefined;
  secret: string | undefined;
  production: boolean;
}

/** Konten in der Datenbank. Anmeldung, Sitzungen und Passwörter macht Better Auth, hier steht nur der Anschluss daran. */
export class Accounts {
  private readonly open: (() => Promise<{ db: Database; auth: Auth }>) | null;
  private opening: Promise<{ db: Database; auth: Auth }> | null = null;
  private retryAt = 0;
  private cleanAt = 0;
  private readonly links = new Map<string, (token: string) => void>();
  /** Wird gerufen, wenn alle Anmeldungen eines Kontos ungültig sind. */
  onRevoked: (accountId: string) => void = () => undefined;
  /** Wird vor dem Löschen eines Kontos gerufen. Scheitert es, bleibt das Konto. */
  onDelete: (accountId: string) => Promise<void> = () => Promise.resolve();

  constructor({ database, secret, production }: AccountOptions) {
    const usable = database && secret && secret.length >= 32 && !(production && secret === EXAMPLE_SECRET);
    if (database && !usable) console.error('Konten sind aus: AUTH_SECRET fehlt, ist zu kurz (unter 32 Zeichen) oder der Beispielwert.');
    this.open = usable
      ? async () => {
          const db = await open(database);
          try {
            await migrate(db);
          } catch (error) {
            await db.destroy().catch(() => undefined);
            throw error;
          }
          const auth = createAuth(db, secret, production, {
            link: (id, token) => this.links.get(id)?.(token),
            revoked: (id) => this.onRevoked(id),
            leaving: (id) => this.onDelete(id),
          });
          return { db, auth };
        }
      : null;
    if (this.open) void this.ready();
  }

  get enabled(): boolean {
    return this.open !== null;
  }

  /** `null`, solange die Datenbank nicht antwortet. Dann spielen alle als Gast weiter. */
  private async ready(): Promise<{ db: Database; auth: Auth } | null> {
    if (!this.open || (!this.opening && Date.now() < this.retryAt)) return null;
    const opening = (this.opening ??= this.open());
    try {
      return await opening;
    } catch (error) {
      // Nur wer zuerst davon erfährt, meldet es und gibt den nächsten Versuch frei.
      if (this.opening === opening) {
        console.error('Datenbank nicht erreichbar:', messageOf(error));
        this.opening = null;
        this.retryAt = Date.now() + RETRY_MS;
      }
      return null;
    }
  }

  /** Reicht eine geprüfte Anfrage an Better Auth weiter. Nur die Pfade, die `route.ts` nennt, sind von außen erreichbar. */
  async call(path: string, body: object, from: { cookie: string | undefined; address: string }): Promise<Response | null> {
    const ready = await this.ready();
    if (!ready) return null;
    const { baseURL } = ready.auth.options;
    const headers = new Headers({ 'content-type': 'application/json', origin: baseURL, [ADDRESS]: from.address });
    if (from.cookie) headers.set('cookie', from.cookie);
    return ready.auth.handler(new Request(`${baseURL}/api/auth${path}`, { method: 'POST', headers, body: JSON.stringify(body) }));
  }

  /** Wem die Sitzung im Cookie gehört. Wirft nie, im Zweifel ist es ein Gast. */
  async of(cookie: string | undefined): Promise<(AccountView & { look: Look }) | null> {
    if (!cookie?.includes('zh.session_token')) return null;
    try {
      const ready = await this.ready();
      const session = await ready?.auth.api.getSession({ headers: new Headers({ cookie }), query: { disableRefresh: true } });
      if (!session) return null;
      const { id, username, name, avatar, role, blockedAt, friend } = session.user;
      return { id, username: username ?? '', name, avatar, role: role === 'admin' ? 'admin' : 'player', blocked: !!blockedAt, friend: !!friend, look: worn(session.user, role === 'admin', !!friend) };
    } catch (error) {
      console.error('Sitzung nicht lesbar:', messageOf(error));
      return null;
    }
  }

  /** Verlängert die Sitzung, wenn sie älter als ein Tag ist. Liefert dann neue Cookies. */
  async renew(cookie: string | undefined): Promise<string[]> {
    if (!cookie?.includes('zh.session_token')) return [];
    const ready = await this.ready();
    const answer = await ready?.auth.api.getSession({ headers: new Headers({ cookie }), asResponse: true });
    return answer?.headers.getSetCookie() ?? [];
  }

  /** Fragt wirklich nach. Sonst sähe ein Ausfall so aus, als wäre man abgemeldet. */
  async reachable(): Promise<boolean> {
    const ready = await this.ready();
    return ready !== null && sql`select 1`.execute(ready.db).then(() => true, () => false);
  }

  async db(): Promise<Database> {
    const ready = await this.ready();
    if (!ready) throw new Error('Datenbank nicht erreichbar');
    return ready.db;
  }

  async setProfile(id: string, profile: { name: string; avatar: string }): Promise<void> {
    await (await this.db()).updateTable('user').set(profile).where('id', '=', id).execute();
  }

  async setRole(id: string, role: AccountRole): Promise<void> {
    await (await this.db()).updateTable('user').set({ role }).where('id', '=', id).execute();
  }

  /** Konten, deren Benutzername oder Name den Suchtext enthält. Gesperrte zuerst. */
  async search(text: string): Promise<AccountView[]> {
    const db = await this.db();
    const rows = await db
      .selectFrom('user')
      .select(['id', 'username', 'name', 'avatar', 'role', 'blockedAt', 'friend'])
      .$if(text !== '', (q) => q.where((e) => e.or([e('username', 'ilike', contains(text)), e('name', 'ilike', contains(text))])))
      .orderBy(sql`"blockedAt" is null`)
      .orderBy('username')
      .limit(100)
      .execute();
    return rows.map(({ blockedAt, ...row }) => ({ ...row, blocked: blockedAt !== null }));
  }

  async find(id: string): Promise<AccountView | null> {
    const row = await (await this.db()).selectFrom('user').select(['id', 'username', 'name', 'avatar', 'role', 'blockedAt', 'friend']).where('id', '=', id).executeTakeFirst();
    if (!row) return null;
    const { blockedAt, ...rest } = row;
    return { ...rest, blocked: blockedAt !== null };
  }

  /** Eine Sperre gilt sofort: Alle Verbindungen dieses Kontos enden. */
  async setBlocked(id: string, on: boolean): Promise<void> {
    await (await this.db()).updateTable('user').set({ blockedAt: on ? new Date() : null }).where('id', '=', id).execute();
  }

  /** Ein neuer Freund ohne Titel trägt gleich den passenden. Ohne Markierung ist der Titel wieder weg. */
  async setFriend(id: string, on: boolean): Promise<Look> {
    const db = await this.db();
    await db.updateTable('user').set({ friend: on }).where('id', '=', id).execute();
    await db.updateTable('user').set({ title: on ? FRIEND_TITLE : null }).where('id', '=', id).where('title', on ? 'is' : '=', on ? null : FRIEND_TITLE).execute();
    const row = await db.selectFrom('user').select(['title', 'frame', 'felt', 'role']).where('id', '=', id).executeTakeFirst();
    return row ? worn(row, row.role === 'admin', on) : PLAIN;
  }

  async loadPictures(): Promise<{ id: string; picture: string | null }[]> {
    return (await this.db()).selectFrom('user').select(['id', 'picture']).where('picture', 'is not', null).where('role', '=', 'admin').execute();
  }

  async savePicture(id: string, picture: string | null): Promise<void> {
    await (await this.db()).updateTable('user').set({ picture }).where('id', '=', id).execute();
  }

  async loadSwitches(): Promise<string[]> {
    return (await (await this.db()).selectFrom('switchedOff').select('name').execute()).map((r) => r.name);
  }

  /** Eingaben zum Tageswort der letzten Tage. Ältere löscht das gleich mit. */
  async loadDaily(): Promise<DiaryRow[]> {
    const db = await this.db();
    await db.deleteFrom('daily').where('at', '<', new Date(Date.now() - DIARY_MS)).execute();
    return db.selectFrom('daily').select(['userId', 'key', 'tries']).execute();
  }

  async saveDaily(row: DiaryRow): Promise<void> {
    const at = new Date();
    await (await this.db())
      .insertInto('daily')
      .values({ ...row, at })
      .onConflict((c) => c.columns(['userId', 'key']).doUpdateSet({ tries: row.tries, at }))
      .execute();
  }

  async saveSwitch(name: Switch, on: boolean): Promise<void> {
    const db = await this.db();
    if (on) await db.deleteFrom('switchedOff').where('name', '=', name).execute();
    else await db.insertInto('switchedOff').values({ name, at: new Date() }).onConflict((c) => c.doNothing()).execute();
  }

  /** Das Protokoll, die neuesten zuerst. `skip` blättert weiter. */
  async log({ person, lobby, kinds, skip }: LogFilter): Promise<LogRow[]> {
    const rows = await (await this.db())
      .selectFrom('audit')
      .selectAll()
      .$if(person !== '', (q) => q.where((e) => e.or([e('byName', 'ilike', contains(person)), e('toName', 'ilike', contains(person))])))
      .$if(lobby !== '', (q) => q.where('lobby', '=', lobby))
      .$if(kinds.length > 0, (q) => q.where('kind', 'in', kinds))
      .orderBy('at', 'desc')
      .orderBy('id')
      .offset(skip)
      .limit(LOG_PAGE + 1)
      .execute();
    return rows.map((r) => ({
      id: r.id, at: r.at.getTime(), kind: r.kind as AuditKind, lobby: r.lobby, game: r.game as GameId | null, by: r.byName, to: r.toName,
      detail: r.detail ? (JSON.parse(r.detail) as LogRow['detail']) : null,
    }));
  }

  /** Erzeugt einen Einmal-Schlüssel, mit dem diese Person ein neues Passwort setzen kann. */
  async resetToken(id: string): Promise<string | null> {
    const ready = await this.ready();
    if (!ready) throw new Error('Datenbank nicht erreichbar');
    const person = await ready.db.selectFrom('user').select('email').where('id', '=', id).executeTakeFirst();
    if (!person) return null;
    // Ein neuer Link macht ältere ungültig.
    await dropLinks(ready.db, id);
    const token = new Promise<string>((resolve, reject) => {
      this.links.set(id, resolve);
      setTimeout(reject, 5_000, new Error('Kein Link erzeugt')).unref();
    });
    token.catch(() => undefined);
    try {
      await ready.auth.api.requestPasswordReset({ body: { email: person.email } });
      return await token;
    } finally {
      this.links.delete(id);
    }
  }

  async writeAudit(entries: StoredEntry[]): Promise<void> {
    if (!this.open) return;
    const db = await this.db();
    const ids = [...new Set(entries.flatMap((e) => [e.by?.account, e.to?.account]).filter((id) => !!id))] as string[];
    const known = new Set(ids.length ? (await db.selectFrom('user').select('id').where('id', 'in', ids).execute()).map((u) => u.id) : []);
    /** Gelöschte Konten verlieren auch hier ihren Namen. */
    const person = (p: StoredEntry['by']) => (p?.account && !known.has(p.account) ? { id: null, name: null } : { id: p?.account ?? null, name: p?.name || null });
    await db
      .insertInto('audit')
      .values(
        entries.map((e) => {
          const [by, to] = [person(e.by), person(e.to)];
          return {
            id: newId(), at: e.at, kind: e.kind, lobby: e.lobby ?? null, game: e.game ?? null,
            byId: by.id, byName: by.name, toId: to.id, toName: to.name, detail: e.detail ? JSON.stringify(e.detail) : null,
          };
        }),
      )
      .execute();
    if (Date.now() < this.cleanAt) return;
    this.cleanAt = Date.now() + DAY * 1000;
    await db.deleteFrom('audit').where('at', '<', new Date(Date.now() - AUDIT_DAYS * DAY * 1000)).execute();
  }

  async record(report: MatchReport): Promise<void> {
    if (!this.open) return;
    const db = await this.db();
    await db.transaction().execute(async (trx) => {
      // Wer sein Konto während der Partie gelöscht hat, fehlt hier.
      const ids = report.people.map((p) => p.account);
      const known = new Set((await trx.selectFrom('user').select('id').where('id', 'in', ids).execute()).map((u) => u.id));
      const people = report.people.filter((p) => known.has(p.account));
      if (people.length === 0) return;
      const id = newId();
      const { game, players, startedAt, endedAt, event } = report;
      await trx.insertInto('match').values({ id, game, players, startedAt: new Date(startedAt), endedAt: new Date(endedAt), event }).execute();
      await trx
        .insertInto('matchPlayer')
        .values(people.map((p) => ({ matchId: id, userId: p.account, result: p.result, change: p.change, fair: p.fair })))
        .onConflict((c) => c.doNothing())
        .execute();
    });
  }

  /** Die Profilkarte. Wer sie selbst ansieht, sieht auch verborgene Zahlen. */
  async card(id: string, admin: boolean, own = false): Promise<ProfileCard | null> {
    const db = await this.db();
    const row = await db.selectFrom('user').select(['banner', 'pronouns', 'bio', 'numbers', 'createdAt']).where('id', '=', id).executeTakeFirst();
    if (!row) return null;
    const won = await db.selectFrom('trophy').select('key').where('userId', '=', id).orderBy('at', 'desc').execute();
    const stats = row.numbers || own ? await this.stats(id) : null;
    const sum = (key: 'played' | 'won') => stats && stats.reduce((n, s) => n + s[key], 0);
    return {
      banner: BANNERS.find((b) => b === row.banner) ?? (admin ? 'red' : NO_ABOUT.banner),
      pronouns: row.pronouns ?? '',
      bio: row.bio ?? '',
      numbers: row.numbers,
      since: row.createdAt.getTime(),
      trophies: won.map(({ key }) => key).filter((key): key is TrophyId => (TROPHY_IDS as readonly string[]).includes(key)),
      played: sum('played'),
      won: sum('won'),
      games: (stats ?? []).sort((a, b) => b.played - a.played).slice(0, 3).map((s) => s.game),
    };
  }

  async setAbout(id: string, { banner, pronouns, bio, numbers }: About): Promise<void> {
    await (await this.db()).updateTable('user').set({ banner, pronouns, bio, numbers }).where('id', '=', id).execute();
  }

  async stats(id: string): Promise<GameStats[]> {
    const db = await this.db();
    const rows = await db
      .selectFrom('matchPlayer')
      .innerJoin('match', 'match.id', 'matchPlayer.matchId')
      .where('userId', '=', id)
      .groupBy('game')
      .select((e) => [
        'game',
        e.fn.countAll().as('played'),
        e.fn.countAll().filterWhere('result', '=', 'win').as('won'),
        e.fn.countAll().filterWhere('result', '=', 'draw').as('drawn'),
        e.fn.sum('change').as('change'),
      ])
      .execute();
    return rows.map((r) => ({
      game: r.game as GameStats['game'],
      played: Number(r.played),
      won: Number(r.won),
      drawn: Number(r.drawn),
      change: r.change === null ? null : Number(r.change),
    }));
  }

  async close(): Promise<void> {
    const ready = await this.opening?.catch(() => null);
    await ready?.db.destroy();
  }
}

export const LOG_PAGE = 50;
export interface LogFilter {
  person: string;
  lobby: string;
  kinds: AuditKind[];
  skip: number;
}
/** Suchtext für `ilike`. Platzhalter darin gelten als normale Zeichen. */
const contains = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const dropLinks = (db: Database, id: string) =>
  (db as unknown as Kysely<{ verification: { identifier: string; value: string } }>)
    .deleteFrom('verification')
    .where('value', '=', id)
    .where('identifier', 'like', 'reset-password:%')
    .execute();

/** Namen verschwinden mit dem Konto auch aus dem Protokoll. */
async function forget(db: Database, id: string): Promise<void> {
  await db.updateTable('audit').set({ byId: null, byName: null }).where('byId', '=', id).execute();
  await db.updateTable('audit').set({ toId: null, toName: null }).where('toId', '=', id).execute();
}

type Auth = ReturnType<typeof createAuth>;

function createAuth(
  db: Database,
  secret: string,
  production: boolean,
  on: { link: (id: string, token: string) => void; revoked: (id: string) => void; leaving: (id: string) => Promise<void> },
) {
  return betterAuth({
    appName: 'zhonghua',
    // Nur intern: `call` baut die Anfragen selbst, die Herkunft prüft `route.ts`.
    baseURL: `${production ? 'https' : 'http'}://zhonghua.invalid`,
    secret,
    database: { db, type: 'postgres' },
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      resetPasswordTokenExpiresIn: DAY,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => on.link(user.id, token),
      onPasswordReset: async ({ user }) => on.revoked(user.id),
    },
    plugins: [
      username({
        minUsernameLength: USERNAME_MIN,
        maxUsernameLength: USERNAME_MAX,
        usernameValidator: (name) => USERNAME.test(name),
        displayUsername: false,
      }),
    ],
    user: {
      additionalFields: {
        avatar: { type: 'string', required: true },
        role: { type: 'string', required: true, defaultValue: 'player', input: false },
        blockedAt: { type: 'date', required: false, input: false },
        title: { type: 'string', required: false, input: false },
        frame: { type: 'string', required: false, input: false },
        felt: { type: 'string', required: false, input: false },
        friend: { type: 'boolean', required: false, input: false },
      },
      deleteUser: { enabled: true, beforeDelete: (user) => on.leaving(user.id).then(() => forget(db, user.id)), afterDelete: async (user) => on.revoked(user.id) },
    },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    databaseHooks: {
      // Adresse und Browser braucht niemand, also speichern wir sie nicht.
      session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
      customRules: {
        // Großzügig genug für einen Spieleabend, an dem sich alle im selben WLAN anmelden.
        '/sign-up/email': { window: 3600, max: 12 },
        '/sign-in/username': { window: 60, max: 10 },
        '/change-password': { window: 60, max: 5 },
        '/delete-user': { window: 60, max: 5 },
        '/reset-password': { window: 60, max: 10 },
      },
    },
    advanced: {
      cookiePrefix: 'zh',
      useSecureCookies: production,
      ipAddress: { ipAddressHeaders: [ADDRESS] },
    },
  });
}
