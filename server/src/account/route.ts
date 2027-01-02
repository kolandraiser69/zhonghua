import type { IncomingMessage, ServerResponse } from 'node:http';
import { BANNERS, cleanBio, cleanText, PLAIN, PASSWORD_MAX, PASSWORD_MIN, PROFILE_PRONOUNS, USERNAME, type AccountError, type AccountState, type Look } from 'shared';
import { addressOf } from '../net/address.ts';
import { sameOrigin } from '../net/origin.ts';
import * as parse from '../net/parse.ts';
import { newId } from '../random.ts';
import { json, readJson } from '../http.ts';
import type { Audit } from '../audit.ts';
import type { Owner } from '../owner.ts';
import type { Accounts } from './accounts.ts';
import type { Pictures } from './pictures.ts';
import { parseLook, type Trophies } from './trophies.ts';

interface Deps {
  accounts: Accounts;
  owner: Owner;
  audit: Audit;
  behindProxy: boolean;
  /** Ein Admin lässt gerade keine neuen Konten zu. */
  closed: () => boolean;
  trophies: Trophies;
  pictures: Pictures;
  /** Die neue Zier gilt sofort an jedem Tisch. */
  onLook: (account: string, look: Look) => void;
  /** Jemand mit Konto hat die App geöffnet. */
  onVisit: () => void;
}

/** Fehlercodes von Better Auth, die etwas Bestimmtes bedeuten. */
const CODES: Record<string, AccountError> = {
  USERNAME_IS_ALREADY_TAKEN: 'usernameTaken',
  INVALID_USERNAME_OR_PASSWORD: 'wrongLogin',
  INVALID_PASSWORD: 'wrongLogin',
  INVALID_TOKEN: 'linkExpired',
};
const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);

/** Alles unter `/api/account`. Better Auth selbst ist von außen nicht erreichbar. */
export async function accountRoute(req: IncomingMessage, res: ServerResponse, action: string, deps: Deps): Promise<void> {
  const { accounts, owner } = deps;
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status: number, error: AccountError) => json(res, status, { error });
  const { cookie } = req.headers;

  if (req.method === 'GET' && action === '') {
    const state: AccountState = { enabled: accounts.enabled, offline: false, owner: owner.check(cookie) && !accounts.enabled, account: null, stats: [], look: PLAIN, picture: null };
    if (!accounts.enabled) return json(res, 200, state);
    if (!(await accounts.reachable())) return json(res, 200, { ...state, offline: true });
    const me = await accounts.of(cookie);
    if (me) {
      const { look, ...view } = me;
      Object.assign(state, { account: view, look, picture: deps.pictures.idOf(me.id) });
    }
    if (state.account) {
      deps.onVisit();
      const renewed = await accounts.renew(cookie);
      if (renewed.length) res.setHeader('Set-Cookie', renewed);
      state.stats = await accounts.stats(state.account.id);
    }
    return json(res, 200, state);
  }

  if (req.method !== 'POST') return fail(405, 'invalid');
  // Formulare fremder Seiten können weder JSON noch unsere Herkunft vortäuschen.
  if (!sameOrigin(req) || !req.headers['content-type']?.startsWith('application/json')) return fail(403, 'invalid');
  if (!accounts.enabled || !(await accounts.reachable())) return fail(503, 'offline');
  const body = await readJson(req);
  if (!body) return fail(400, 'invalid');

  const pass = async (path: string, input: object) => {
    const answer = await accounts.call(path, input, { cookie, address: addressOf(req, deps.behindProxy) });
    if (!answer) return fail(503, 'offline');
    const cookies = answer.headers.getSetCookie();
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    if (answer.ok) return json(res, 200, { ok: true });
    if (answer.status === 429) {
      deps.audit.add({ kind: 'loginBlocked', detail: { path } });
      return fail(429, 'tooFast');
    }
    if (answer.status >= 500) return fail(503, 'offline');
    const problem: unknown = await answer.json().catch(() => null);
    const code = parse.isRecord(problem) && typeof problem.code === 'string' ? problem.code : '';
    if (!(code in CODES)) console.error('Anmeldung:', path, answer.status, code);
    fail(answer.status, CODES[code] ?? 'invalid');
  };
  const password = text(body.password, PASSWORD_MAX) ?? '';
  const next = text(body.next, PASSWORD_MAX) ?? '';
  const username = text(body.username, 40)?.trim() ?? '';

  if (action === 'signup') {
    if (deps.closed()) return fail(403, 'switchedOff');
    const profile = parse.profile(body);
    if (!USERNAME.test(username)) return fail(400, 'usernameInvalid');
    if (password.length < PASSWORD_MIN) return fail(400, 'passwordShort');
    if (!profile) return fail(400, 'invalid');
    // Better Auth verlangt eine Adresse. Wir fragen nicht danach und setzen eine, die es nie geben kann.
    const email = `${newId()}${newId()}@konto.invalid`.toLowerCase();
    return pass('/sign-up/email', { username, password, email, name: profile.name || username, avatar: profile.avatar });
  }
  if (action === 'signin') return username && password ? pass('/sign-in/username', { username, password }) : fail(401, 'wrongLogin');
  if (action === 'signout') return pass('/sign-out', {});
  if (action === 'reset') {
    const token = text(body.token, 100);
    if (next.length < PASSWORD_MIN) return fail(400, 'passwordShort');
    return token ? pass('/reset-password', { token, newPassword: next }) : fail(400, 'linkExpired');
  }

  const me = await accounts.of(cookie);
  if (!me) return fail(401, 'signedOut');
  if (action === 'profile') {
    const profile = parse.profile(body);
    if (!profile?.name) return fail(400, 'invalid');
    await accounts.setProfile(me.id, profile);
    return json(res, 200, { ok: true });
  }
  if (action === 'card') return json(res, 200, await accounts.card(me.id, me.role === 'admin', true));
  if (action === 'about') {
    const banner = BANNERS.find((b) => b === body.banner);
    const [pronouns, bio] = [text(body.pronouns, 200), text(body.bio, 1_000)];
    if (!banner || pronouns === null || bio === null || typeof body.numbers !== 'boolean') return fail(400, 'invalid');
    await accounts.setAbout(me.id, { banner, pronouns: cleanText(pronouns, PROFILE_PRONOUNS), bio: cleanBio(bio), numbers: body.numbers });
    return json(res, 200, { ok: true });
  }
  if (action === 'trophies') return json(res, 200, await deps.trophies.state(me.id, me.look, me.role === 'admin', me.friend));
  if (action === 'look') {
    const look = parseLook(body);
    if (!look) return fail(400, 'invalid');
    if (!(await deps.trophies.wear(me.id, look, me.role === 'admin', me.friend))) return fail(403, 'notEarned');
    deps.onLook(me.id, look);
    return json(res, 200, { ok: true });
  }
  if (action === 'password') {
    if (next.length < PASSWORD_MIN) return fail(400, 'passwordShort');
    if (!password) return fail(401, 'wrongLogin');
    await pass('/change-password', { currentPassword: password, newPassword: next, revokeOtherSessions: true });
    if (res.statusCode === 200) accounts.onRevoked(me.id);
    return;
  }
  if (action === 'delete') return password ? pass('/delete-user', { password }) : fail(401, 'wrongLogin');
  fail(404, 'invalid');
}
