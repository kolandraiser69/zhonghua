import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClientEvents, LobbyView, Result, Seat, ServerEvents } from 'shared';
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
    const data = (await response.json()) as { error?: string; token?: string; people?: { id: string; username: string; role: string }[] };
    return { status: response.status, set: response.headers.getSetCookie(), ...data };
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
  const sy = follow(y);
  const { code } = seatOf(await x.emitWithAck('lobby:create', { name: 'A', avatar: 'a' }));
  await y.emitWithAck('lobby:join', { code, name: 'B', avatar: 'b' });
  for (let i = 0; i < 100 && (sy.view?.members.length ?? 0) < 2; i++) await new Promise((r) => setTimeout(r, 10));
  return { x, y, sy };
}
describe('Profilkarte', () => {
  it('speichert das Profil und zeigt es nur Leuten am selben Tisch, ohne den Benutzernamen', async () => {
    const dora = new Person();
    await dora.signUp('dora');
    expect(await dora.post('account/card', {})).toMatchObject({ banner: 'sand', bio: '', trophies: [], played: 0, numbers: true });
    expect((await dora.post('account/about', { banner: 'lila', pronouns: '', bio: '', numbers: true })).status).toBe(400);
    expect((await dora.post('account/about', { banner: 'sea', pronouns: ' sie/ihr\u202E ', bio: '\n Erste \n\n\n\nZweite\n3\n4\n5\n6', numbers: false })).status).toBe(200);
    expect(await dora.post('account/card', {})).toMatchObject({ banner: 'sea', pronouns: 'sie/ihr', bio: 'Erste\n\nZweite\n3\n4', played: 0 });
    expect((await new Person().post('account/about', { banner: 'sea', pronouns: '', bio: '', numbers: true })).status).toBe(401);

    const { x, y, sy } = await table(dora, new Person());
    const [doras, guests] = sy.view!.members.map((m) => m.id) as [string, string];
    const seen = await y.emitWithAck('lobby:card', doras);
    expect(seen).toMatchObject({ ok: true, data: { banner: 'sea', pronouns: 'sie/ihr', played: null, won: null, games: [] } });
    expect(JSON.stringify(seen)).not.toMatch(/dora|username/i);
    expect(await x.emitWithAck('lobby:card', guests)).toEqual({ ok: true, data: null });
    // Wer an einem anderen Tisch sitzt, bekommt nichts.
    const other = new Person().connect();
    await other.emitWithAck('lobby:create', { name: 'C', avatar: 'c' });
    expect(await other.emitWithAck('lobby:card', doras)).toMatchObject({ ok: false });
  });
});
