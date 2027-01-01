import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AccountState, ClientEvents, LobbyView, Result, Seat, ServerEvents } from 'shared';
import { createApp, type App } from '../app.ts';

const OWNER = 'test-passwort-nur-im-test';
const PASSWORD = 'lang-genug-12';
let app: App;
let url: string;
const sockets: Socket[] = [];

beforeAll(async () => {
  app = createApp({
    clientDir: `${tmpdir()}/gibt-es-nicht`,
    ownerPassword: OWNER,
    production: false,
    database: 'pglite:',
    authSecret: 'geheimnis-nur-im-test-geheimnis-nur-im-test',
  });
  await new Promise<void>((r) => app.listen(0, r));
  url = `http://localhost:${(app.address() as AddressInfo).port}`;
}, 60_000);
afterAll(async () => {
  sockets.forEach((s) => s.close());
  await app.finish();
  app.closeAllConnections();
  await new Promise((r) => app.close(r));
});

/** Ein Browser mit eigenen Cookies. */
class Person {
  cookies = new Map<string, string>();
  get cookie(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async post(path: string, body: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(`${url}/api/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: url, cookie: this.cookie, ...headers },
      body: JSON.stringify(body),
    });
    for (const line of response.headers.getSetCookie()) {
      const [name = '', value = ''] = line.split(';')[0]!.split(/=(.*)/s);
      if (!value || /max-age=0/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const data = (await response.json()) as { error?: string; token?: string; accounts?: { id: string; username: string; role: string }[] };
    return { status: response.status, set: response.headers.getSetCookie(), ...data };
  }
  async state(): Promise<AccountState> {
    return (await fetch(`${url}/api/account`, { headers: { cookie: this.cookie } })).json() as Promise<AccountState>;
  }
  signUp(username: string) {
    return this.post('account/signup', { username, password: PASSWORD, name: username, avatar: 'abc' });
  }
  connect(): Socket<ServerEvents, ClientEvents> {
    const socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { cookie: this.cookie } });
    sockets.push(socket);
    return socket;
  }
}
const seatOf = (r: Result<Seat>): Seat => {
  if (!r.ok) throw new Error(r.error);
  return r.data;
};
const follow = (s: Socket<ServerEvents, ClientEvents>) => {
  const box: { view: LobbyView | null } = { view: null };
  s.on('lobby:state', (v) => (box.view = v));
  return box;
};
/** Zwei Personen an einem Tisch. */
async function table(a: Person, b: Person) {
  const [x, y] = [a.connect(), b.connect()];
  const [sx, sy] = [follow(x), follow(y)];
  const { code } = seatOf(await x.emitWithAck('lobby:create', { name: 'A', avatar: 'a' }));
  await y.emitWithAck('lobby:join', { code, name: 'B', avatar: 'b' });
  const play = async (who: 'x' | 'y', move: unknown) => {
    await new Promise((r) => setTimeout(r, 20));
    const view = (who === 'x' ? sx : sy).view!;
    return (who === 'x' ? x : y).emitWithAck('game:move', { key: view.table!.key, move });
  };
  return { x, y, sx, sy, play };
}
async function statsOf(p: Person, ready: (s: AccountState['stats']) => boolean) {
  for (let i = 0; i < 100; i++) {
    const { stats } = await p.state();
    if (ready(stats)) return stats;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`Statistik fehlt: ${JSON.stringify((await p.state()).stats)}`);
}

// Die Reihenfolge zählt: Die Limits von Better Auth gelten für die ganze Datei.
describe('Konten', () => {
  const anna = new Person();
  const ben = new Person();

  it('registriert, meldet ab und wieder an, ohne nach einer Adresse zu fragen', async () => {
    expect((await new Person().state()).account).toBeNull();
    const up = await anna.signUp('Anna');
    expect(up).toMatchObject({ status: 200 });
    expect(up.set.join()).toMatch(/zh\.session_token=.*HttpOnly.*SameSite=Lax/i);
    expect((await anna.state()).account).toMatchObject({ username: 'anna', name: 'Anna', avatar: 'abc', role: 'player' });
    expect(JSON.stringify(await anna.state())).not.toMatch(/invalid|password|token/);
    await anna.post('account/signout', {});
    expect((await anna.state()).account).toBeNull();
    expect((await anna.post('account/signin', { username: 'ANNA', password: PASSWORD })).status).toBe(200);
    expect((await anna.state()).account?.username).toBe('anna');
  });

  it('lehnt schlechte Eingaben mit einem klaren Grund ab', async () => {
    const p = new Person();
    const up = (data: object) => p.post('account/signup', { username: 'carl', password: PASSWORD, name: 'C', avatar: 'a', ...data });
    expect(await up({ username: 'Anna' })).toMatchObject({ error: 'usernameTaken' });
    expect(await up({ username: 'a b' })).toMatchObject({ status: 400, error: 'usernameInvalid' });
    expect(await up({ password: 'kurz' })).toMatchObject({ status: 400, error: 'passwordShort' });
    expect(await up({ avatar: '<svg>' })).toMatchObject({ status: 400, error: 'invalid' });
    expect(await p.post('account/signin', { username: 'anna', password: 'falsch-falsch' })).toMatchObject({ status: 401, error: 'wrongLogin' });
    expect(await p.post('account/signin', { username: 'niemand', password: 'falsch-falsch' })).toMatchObject({ status: 401, error: 'wrongLogin' });
    expect((await p.state()).account).toBeNull();
  });

  it('macht niemanden durch mitgeschickte Felder zum Admin', async () => {
    const up = await ben.post('account/signup', { username: 'ben', password: PASSWORD, name: 'Ben', avatar: 'a', role: 'admin', email: 'x@y.z', emailVerified: true });
    expect(up.status).toBe(200);
    await ben.post('account/profile', { name: 'Ben', avatar: 'b', role: 'admin', username: 'chef' });
    expect((await ben.state()).account).toMatchObject({ username: 'ben', avatar: 'b', role: 'player' });
    expect((await ben.post('account/list', {})).status).toBe(403);
    expect((await ben.post('account/link', { id: (await anna.state()).account!.id })).status).toBe(403);
  });

  it('weist fremde Seiten ab und zeigt Better Auth nicht nach außen', async () => {
    const login = { username: 'anna', password: PASSWORD };
    const p = new Person();
    expect((await p.post('account/signin', login, { origin: 'https://example.com' })).status).toBe(403);
    expect((await p.post('account/signin', login, { 'content-type': 'text/plain' })).status).toBe(403);
    expect((await anna.post('account/delete', { password: PASSWORD }, { origin: 'https://example.com' })).status).toBe(403);
    for (const path of ['auth/sign-in/username', 'auth/request-password-reset', 'auth/update-user']) {
      expect((await p.post(path, login)).status).toBe(404);
    }
  });

  it('zählt Siege und Niederlagen, auch wenn jemand aufgibt oder geht', async () => {
    const { x, y, play } = await table(anna, ben);
    await x.emitWithAck('lobby:game', 'tictactoe');
    const me = await new Promise<string>((r) => x.once('lobby:state', (v) => r(v.youId)) && void x.emitWithAck('lobby:profile', { name: 'A', avatar: 'a' }));
    const foe = await new Promise<string>((r) => y.once('lobby:state', (v) => r(v.youId)) && void y.emitWithAck('lobby:profile', { name: 'B', avatar: 'b' }));
    expect(await x.emitWithAck('game:start', { first: me, second: foe })).toMatchObject({ ok: true });
    for (const [who, at] of [['x', 0], ['y', 3], ['x', 1], ['y', 4], ['x', 2]] as const) {
      expect(await play(who, { type: 'place', at })).toMatchObject({ ok: true });
    }
    expect(await statsOf(anna, (s) => s.length === 1)).toEqual([{ game: 'tictactoe', played: 1, won: 1, drawn: 0, change: null }]);
    expect(await play('y', { type: 'rematch' })).toMatchObject({ ok: true });
    await y.emitWithAck('lobby:leave');
    expect((await statsOf(anna, (s) => s[0]?.played === 2))[0]).toMatchObject({ won: 2 });
    expect((await statsOf(ben, (s) => s[0]?.played === 2))[0]).toMatchObject({ won: 0, drawn: 0 });
  });

  it('rechnet Chips über den ganzen Tisch ab und lässt Gäste weg', async () => {
    const { x, play, sx } = await table(anna, new Person());
    await x.emitWithAck('lobby:game', 'poker');
    expect(await x.emitWithAck('game:start', { small: 5, seconds: 0 })).toMatchObject({ ok: true });
    await new Promise((r) => setTimeout(r, 30));
    const view = sx.view!;
    const turn = (view.table!.view as { turn: string }).turn;
    expect(await play(turn === view.youId ? 'x' : 'y', { type: 'fold' })).toMatchObject({ ok: true });
    await x.emitWithAck('game:end');
    const poker = (await statsOf(anna, (s) => s.some((g) => g.game === 'poker'))).find((g) => g.game === 'poker')!;
    expect(poker.played).toBe(1);
    expect(Math.abs(poker.change!)).toBeGreaterThan(0);
    expect(poker.won).toBe(poker.change! > 0 ? 1 : 0);
  });

  it('macht den Besitzer zum Admin. Sein Link setzt ein Passwort genau einmal neu', async () => {
    expect((await anna.post('owner', { password: OWNER })).status).toBe(200);
    anna.cookies.delete('zh_owner'); // Die Rolle gilt auch ohne das Cookie des Besitzers.
    expect((await anna.state()).account?.role).toBe('admin');
    const { accounts } = await anna.post('account/list', {});
    expect(accounts?.map((a) => a.username)).toEqual(['anna', 'ben']);
    const id = accounts![1]!.id;
    const old = await anna.post('account/link', { id });
    const fresh = await anna.post('account/link', { id });
    const p = new Person();
    const reset = (token: string | undefined, next = 'ganz-neues-passwort') => p.post('account/reset', { token, next });
    expect(await reset(old.token)).toMatchObject({ error: 'linkExpired' });
    expect(await reset(fresh.token, 'kurz')).toMatchObject({ error: 'passwordShort' });
    const socket = ben.connect();
    await new Promise((r) => socket.on('connect', () => r(null)));
    const dropped = new Promise((r) => socket.on('disconnect', r));
    expect((await reset(fresh.token)).status).toBe(200);
    await dropped;
    expect(await reset(fresh.token)).toMatchObject({ error: 'linkExpired' });
    expect((await ben.state()).account).toBeNull();
    expect((await ben.post('account/signin', { username: 'ben', password: PASSWORD })).error).toBe('wrongLogin');
    expect((await ben.post('account/signin', { username: 'ben', password: 'ganz-neues-passwort' })).status).toBe(200);
  });

  it('gibt Admins das Recht, Chips zu vergeben, anderen nicht', async () => {
    const { x, y, sx } = await table(anna, ben);
    await new Promise((r) => setTimeout(r, 50));
    const gift = { memberId: sx.view!.members[1]!.id, amount: 100 };
    expect(await y.emitWithAck('lobby:chips', gift)).toEqual({ ok: false, error: 'notAllowed' });
    expect((await x.emitWithAck('lobby:chips', gift)).ok).toBe(true);
    expect(JSON.stringify(sx.view)).not.toContain((await ben.state()).account!.id);
  });

  it('ändert das Passwort und löscht das Konto nur mit dem richtigen', async () => {
    const other = new Person();
    await other.post('account/signin', { username: 'ben', password: 'ganz-neues-passwort' });
    expect((await ben.post('account/password', { password: 'falsch-falsch', next: PASSWORD })).error).toBe('wrongLogin');
    expect((await ben.post('account/password', { password: 'ganz-neues-passwort', next: PASSWORD })).status).toBe(200);
    expect((await ben.state()).account?.username).toBe('ben');
    expect((await other.state()).account).toBeNull();
    expect((await ben.post('account/delete', {})).error).toBe('wrongLogin');
    expect((await ben.post('account/delete', { password: 'falsch-falsch' })).error).toBe('wrongLogin');
    expect((await ben.state()).account).not.toBeNull();
    expect((await ben.post('account/delete', { password: PASSWORD })).status).toBe(200);
    expect((await ben.state()).account).toBeNull();
    expect((await anna.post('account/list', {})).accounts?.map((a) => a.username)).toEqual(['anna']);
    expect((await anna.state()).stats.find((s) => s.game === 'tictactoe')?.played).toBe(2);
  });

  it('bremst das Raten von Passwörtern', async () => {
    const tries = [];
    for (let i = 0; i < 12; i++) tries.push((await new Person().post('account/signin', { username: 'anna', password: `falsch-falsch-${i}` })).error);
    expect(tries).toContain('tooFast');
  });
});

describe('Neustart und Ausfall', () => {
  const boot = async (database: string) => {
    const server = createApp({ clientDir: '', ownerPassword: undefined, production: false, database, authSecret: 'x'.repeat(40) });
    await new Promise<void>((r) => server.listen(0, r));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
    const stop = async () => {
      sockets.splice(0).forEach((s) => s.close());
      await server.finish();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    };
    return stop;
  };

  it('schreibt beim Herunterfahren offene Chips weg und kennt danach alle wieder', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'zhonghua-db-'));
    const carla = new Person();
    let stop = await boot(`pglite:${folder}`);
    await carla.signUp('carla');
    const { x, play, sx } = await table(carla, new Person());
    await x.emitWithAck('lobby:game', 'poker');
    await x.emitWithAck('game:start', { small: 5, seconds: 0 });
    await new Promise((r) => setTimeout(r, 30));
    const { youId } = sx.view!;
    await play((sx.view!.table!.view as { turn: string }).turn === youId ? 'x' : 'y', { type: 'fold' });
    await stop();
    stop = await boot(`pglite:${folder}`);
    const state = await carla.state();
    expect(state.account?.username).toBe('carla');
    expect(state.stats).toMatchObject([{ game: 'poker', played: 1 }]);
    await stop();
    rmSync(folder, { recursive: true });
  }, 20_000);

  it('lässt Gäste weiterspielen, wenn die Datenbank nicht antwortet', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const stop = await boot('postgres://niemand@127.0.0.1:1/nichts');
    const guest = new Person();
    guest.cookies.set('zh.session_token', 'irgendwas');
    expect(await guest.state()).toMatchObject({ enabled: true, offline: true, account: null });
    expect(await guest.signUp('dora')).toMatchObject({ status: 503, error: 'offline' });
    expect((await guest.connect().emitWithAck('lobby:create', { name: 'G', avatar: 'a' })).ok).toBe(true);
    await stop();
    quiet.mockRestore();
  });
});

describe('ohne Datenbank', () => {
  it('bleibt alles beim Gastzugang', async () => {
    const server = createApp({ clientDir: '', ownerPassword: undefined, production: true, database: 'pglite:', authSecret: 'kurz' });
    await new Promise<void>((r) => server.listen(0, r));
    const at = `http://localhost:${(server.address() as AddressInfo).port}`;
    expect(await (await fetch(`${at}/api/account`)).json()).toMatchObject({ enabled: false, account: null });
    const post = await fetch(`${at}/api/account/signin`, { method: 'POST', headers: { origin: at, 'content-type': 'application/json' }, body: '{}' });
    expect(post.status).toBe(503);
    await new Promise((r) => server.close(r));
  });
});
