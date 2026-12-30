import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const MIN_PASSWORD = 12;
const SESSION_MS = 30 * 24 * 60 * 60_000;
const FAIL_WINDOW_MS = 60_000;
const MAX_FAILS = 10;
export const EXAMPLE_PASSWORD = 'nur-lokal-testen-123';
export const COOKIE = 'zh_owner';

export type LoginResult = { ok: true; session: string } | { ok: false; reason: 'off' | 'wrong' | 'wait' };

/**
 * Das einzige Konto der Website. Das Passwort steht nur in der Umgebung des Servers.
 * Sitzungen sind signiert und überstehen damit einen Neustart ohne Datenbank.
 */
export class Owner {
  private readonly key: Buffer | null;
  private fails: number[] = [];

  constructor(
    password: string | undefined,
    production: boolean,
    private readonly now: () => number = Date.now,
  ) {
    const usable =
      password !== undefined &&
      password.length >= MIN_PASSWORD &&
      !(production && password === EXAMPLE_PASSWORD);
    this.key = usable ? derive(password) : null;
  }

  get enabled(): boolean {
    return this.key !== null;
  }

  login(password: string): LoginResult {
    if (!this.key) return { ok: false, reason: 'off' };
    const now = this.now();
    this.fails = this.fails.filter((t) => now - t < FAIL_WINDOW_MS);
    if (this.fails.length >= MAX_FAILS) return { ok: false, reason: 'wait' };
    if (!timingSafeEqual(derive(password), this.key)) {
      this.fails.push(now);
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
