import { Limiter } from './net/limits.ts';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const MIN_PASSWORD = 12;
/** Kurz, weil sich diese Anmeldung nicht einzeln sperren lässt. Auf Dauer gilt die Rolle Admin am eigenen Konto. */
const SESSION_MS = 7 * 24 * 60 * 60_000;
/** Pro Anschluss, damit niemand von außen den Besitzer aussperrt. Die Grenze für alle bremst viele Anschlüsse zugleich. */
const MAX_FAILS = 10;
const MAX_FAILS_ALL = 120;
export const EXAMPLE_PASSWORD = 'nur-lokal-testen-123';
export const COOKIE = 'zh_owner';

export type LoginResult = { ok: true; session: string } | { ok: false; reason: 'off' | 'wrong' | 'wait' };

/**
 * Das einzige Konto der Website. Das Passwort steht nur in der Umgebung des Servers.
 * Sitzungen sind signiert und überstehen damit einen Neustart ohne Datenbank.
 */
export class Owner {
  private readonly key: Buffer | null;
  private readonly fails: Limiter;
  private readonly failsAll: Limiter;

  constructor(
    password: string | undefined,
    production: boolean,
    private readonly now: () => number = Date.now,
  ) {
    this.fails = new Limiter(MAX_FAILS, MAX_FAILS / 60, now);
    this.failsAll = new Limiter(MAX_FAILS_ALL, MAX_FAILS_ALL / 60, now);
    const usable =
      password !== undefined &&
      password.length >= MIN_PASSWORD &&
      !(production && password === EXAMPLE_PASSWORD);
    this.key = usable ? derive(password) : null;
  }

  get enabled(): boolean {
    return this.key !== null;
  }

  login(password: string, from = ''): LoginResult {
    if (!this.key) return { ok: false, reason: 'off' };
    const now = this.now();
    if (!this.fails.has(from) || !this.failsAll.has('')) return { ok: false, reason: 'wait' };
    if (!timingSafeEqual(derive(password), this.key)) {
      this.fails.take(from);
      this.failsAll.take('');
      return { ok: false, reason: 'wrong' };
    }
    const body = `${now + SESSION_MS}.${randomBytes(8).toString('base64url')}`;
    return { ok: true, session: `${body}.${this.sign(body, this.key)}` };
  }

  check(cookieHeader: string | undefined): boolean {
    if (!this.key || !cookieHeader) return false;
    const pair = cookieHeader.split(';').find((c) => c.trim().startsWith(`${COOKIE}=`));
    const [expires, nonce, signature] = pair?.trim().slice(COOKIE.length + 1).split('.') ?? [];
    if (!expires || !nonce || !signature || !(Number(expires) > this.now())) return false;
    const expected = Buffer.from(this.sign(`${expires}.${nonce}`, this.key));
    const given = Buffer.from(signature);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  cookie(session: string | null, secure: boolean): string {
    const age = session ? SESSION_MS / 1000 : 0;
    return `${COOKIE}=${session ?? ''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
  }

  private sign(body: string, key: Buffer): string {
    return createHmac('sha256', key).update(body).digest('base64url');
  }
}

const derive = (password: string): Buffer => scryptSync(password, 'zhonghua-owner-v1', 32);
