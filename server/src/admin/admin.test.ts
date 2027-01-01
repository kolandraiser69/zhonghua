import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AccountState, AdminAction, AdminAnswers, ChatMessage, ClientEvents, LobbyView, Result, Seat, ServerEvents } from 'shared';
import { createApp, type App } from '../app.ts';

const OWNER = 'test-passwort-nur-im-test';
const folder = mkdtempSync(join(tmpdir(), 'zh-admin-'));
let app: App;
let url: string;
const sockets: Socket[] = [];

async function open(): Promise<void> {
  app = createApp({
    clientDir: `${tmpdir()}/gibt-es-nicht`,
    ownerPassword: OWNER,
    production: false,
    database: `pglite:${folder}`,
    authSecret: 'geheimnis-nur-im-test-geheimnis-nur-im-test',
  });
  await new Promise<void>((r) => app.listen(0, r));
  url = `http://localhost:${(app.address() as AddressInfo).port}`;
}
async function shut(): Promise<void> {
  sockets.splice(0).forEach((s) => s.close());
  await app.finish();
  app.closeAllConnections();
  await new Promise((r) => app.close(r));
}
beforeAll(open, 60_000);
afterAll(async () => {
  await shut();
  rmSync(folder, { recursive: true, force: true });
});

/** Ein Browser mit eigenen Cookies. */
class Person {
  cookies = new Map<string, string>([['zh_device', Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')]]);
  socket!: Socket<ServerEvents, ClientEvents>;
  view: LobbyView | null = null;
  ended = '';
  chat: ChatMessage[] = [];
  sent = '';
  constructor(readonly name: string) {}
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
    return { status: response.status, data: (await response.json()) as Record<string, unknown> };
  }
  async admin<A extends AdminAction>(action: A, input: object = {}) {
    const { status, data } = await this.post(`admin/${action}`, input);
    return { status, ...(data as unknown as AdminAnswers[A] & { error?: string }) };
  }
  signUp() {
    return this.post('account/signup', { username: this.name, password: 'lang-genug-12', name: this.name, avatar: 'abc' });
  }
  async id(): Promise<string> {
    return ((await (await fetch(`${url}/api/account`, { headers: { cookie: this.cookie } })).json()) as AccountState).account!.id;
  }
  /** Verbindet und liefert den Grund, falls der Server ablehnt. */
  connect(): Promise<string | null> {
    this.socket?.close();
    this.socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: { cookie: this.cookie } });
    sockets.push(this.socket);
    this.ended = '';
    this.view = null;
    this.socket.onAny((...all: unknown[]) => (this.sent += JSON.stringify(all)));
    this.socket.on('lobby:state', (v) => (this.view = v));
    this.socket.on('lobby:ended', (r) => (this.ended = r));
    this.socket.on('chat:history', (m) => (this.chat = m));
    this.socket.on('chat:message', (m) => void this.chat.push(m));
    return new Promise((r) => {
      this.socket.on('connect', () => r(null));
      this.socket.on('connect_error', (e) => r(e.message));
    });
  }
  async enter(code?: string): Promise<string> {
    const who = { name: this.name, avatar: 'a' };
    const result: Result<Seat> = code ? await this.socket.emitWithAck('lobby:join', { ...who, code }) : await this.socket.emitWithAck('lobby:create', who);
    if (!result.ok) throw new Error(result.error);
    return result.data.code;
  }
  get seat(): string {
    return this.view!.youId;
  }
}

const boss = new Person('boss');
const mod = new Person('mod');
const anna = new Person('anna');
const gast = new Person('gast');
const ACTIONS: AdminAction[] = ['people', 'link', 'block', 'guest', 'tables', 'kick', 'close', 'chat', 'silence', 'erase', 'events', 'event', 'switches', 'switch', 'log', 'friend', 'picture'];

async function table(): Promise<string> {
  for (const p of [anna, gast]) expect(await p.connect()).toBeNull();
  const code = await anna.enter();
  await gast.enter(code);
  await vi.waitFor(() => expect(anna.view?.members).toHaveLength(2));
  return code;
}

// Die Reihenfolge zählt: Alle teilen sich eine Datenbank.
describe('Adminpanel', () => {
  it('weist alle ab, die weder Besitzer noch Admin sind, bei jeder Aktion', async () => {
    for (const p of [boss, mod, anna]) expect((await p.signUp()).status).toBe(200);
    await boss.post('owner', { password: OWNER });
    await mod.post('owner', { password: OWNER });
    mod.cookies.delete('zh_owner');
    for (const action of ACTIONS) {
      for (const who of [anna, gast]) expect(await who.admin(action, { role: 'admin', owner: true, isOwner: true }), action).toEqual({ status: 403, error: 'denied' });
      expect((await boss.post(`admin/${action}`, {}, { origin: 'https://boese.example' })).status).toBe(403);
    }
    const forged = new Person('x');
    forged.cookies.set('zh_owner', `${Date.now() + 1e9}.abc.gefaelscht`);
    expect((await forged.admin('tables')).status).toBe(403);
    for (const odd of ['constructor', 'toString', 'nix']) expect((await boss.post(`admin/${odd}`, {})).status).toBeGreaterThanOrEqual(400);
  });

  it('gibt es nur mit Konto: Das Passwort des Besitzers allein und sein Cookie allein öffnen nichts', async () => {
    const stranger = new Person('fremd');
    expect(await stranger.post('owner', { password: OWNER })).toMatchObject({ status: 403, data: { error: 'account' } });
    stranger.cookies.set('zh_owner', boss.cookies.get('zh_owner') ?? '');
    expect((await stranger.admin('tables')).status).toBe(403);
    expect(await stranger.connect()).toBeNull();
    await stranger.enter();
    await vi.waitFor(() => expect(stranger.view).toMatchObject({ canGiveChips: false }));
    expect(stranger.view!.members[0]!.admin).toBe(false);
    // Mit dem Konto sehen es alle am Namen.
    expect(await boss.connect()).toBeNull();
    await boss.enter(stranger.view!.code);
    await vi.waitFor(() => expect(stranger.view!.members.map((m) => m.admin)).toEqual([false, true]));
    await vi.waitFor(() => expect(boss.view).toMatchObject({ canGiveChips: true }));
    for (const p of [stranger, boss]) await p.socket.emitWithAck('lobby:leave');
  });

  it('markiert Freunde: Name und Titel gelten sofort am Tisch, ein Bild von innen holt der Server nie', async () => {
    const id = (await boss.admin('people', { search: 'anna' })).people[0]!.id;
    for (const p of [anna, boss]) expect(await p.connect()).toBeNull();
    await boss.enter(await anna.enter());
    const seen = () => boss.view!.members.find((m) => m.name === 'anna')!;
    await vi.waitFor(() => expect(seen()).toMatchObject({ friend: false, title: null }));
    expect(await anna.post('account/look', { title: 'friend', frame: null, felt: null })).toMatchObject({ status: 403 });
    expect(await boss.admin('friend', { id, on: true })).toMatchObject({ status: 200 });
    await vi.waitFor(() => expect(seen()).toMatchObject({ friend: true, admin: false, title: 'friend' }));
    expect(await anna.post('account/look', { title: null, frame: null, felt: null })).toMatchObject({ status: 200 });
    expect(await anna.post('account/look', { title: 'friend', frame: null, felt: null })).toMatchObject({ status: 200 });
    expect((await boss.admin('people', { search: 'anna' })).people[0]).toMatchObject({ friend: true });
    expect(await boss.admin('friend', { id, on: false })).toMatchObject({ status: 200 });
    await vi.waitFor(() => expect(seen()).toMatchObject({ friend: false, title: null }));
    const admin = (await boss.admin('people', { search: 'mod' })).people[0]!.id;
    expect(await boss.admin('friend', { id: admin, on: true })).toMatchObject({ status: 400 });

    for (const bad of ['https://127.0.0.1/x.png', 'http://bild.ch/x.png', 'nix', '', 5]) expect(await boss.admin('picture', { url: bad }), String(bad)).toMatchObject({ status: 422, error: 'noPicture' });
    expect(await boss.admin('picture')).toEqual({ status: 200, url: null, id: null });
    expect((await fetch(`${url}/api/picture/gibtesnicht`)).status).toBe(404);
    for (const p of [anna, boss]) await p.socket.emitWithAck('lobby:leave');
  });

  it('findet Konten, ohne dass Platzhalter im Suchtext wirken', async () => {
    const names = async (search: string) => (await boss.admin('people', { search })).people.map((p) => p.username);
    expect(await names('')).toEqual(['anna', 'boss', 'mod']);
    expect(await names('NN')).toEqual(['anna']);
    expect(await names('%')).toEqual([]);
    expect(await names('_')).toEqual([]);
    expect(JSON.stringify(await boss.admin('people'))).not.toMatch(/password|invalid|token/);
  });

  it('zeigt Tische ohne Karten und Chats ohne Geflüstertes', async () => {
    const code = await table();
    await anna.socket.emitWithAck('chat:say', { text: 'Hallo alle', to: null });
    await anna.socket.emitWithAck('chat:say', { text: 'streng geheim', to: gast.seat });
    await anna.socket.emitWithAck('lobby:game', 'poker');
    expect(await anna.socket.emitWithAck('game:start', { small: 5, seconds: 0 })).toMatchObject({ ok: true });
    await vi.waitFor(() => expect(anna.view?.table).toBeTruthy());
    const { tables } = await boss.admin('tables');
    expect(tables).toEqual([expect.objectContaining({ code, game: 'poker', running: true })]);
    const cards = (anna.view!.table!.view as unknown as { seats: { cards: (string | null)[] }[] }).seats.flatMap((s) => s.cards).filter((c) => c !== null);
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(JSON.stringify(tables)).not.toContain(`"${card}"`);
    expect(JSON.stringify(tables)).not.toMatch(/"(cards|hand|deck|token|device|from|account|view|state)"/);
    const chat = await boss.admin('chat', { code });
    expect(chat.messages.map((m) => m.text)).toEqual(['Hallo alle']);
    expect(chat.messages[0]).not.toHaveProperty('to');
    const whisper = gast.chat.find((m) => m.to)!;
    expect(await boss.admin('erase', { code, message: whisper.id })).toMatchObject({ status: 404 });
  });

  it('löscht Nachrichten bei allen und macht stumm, auch nach Gehen und Wiederkommen', async () => {
    const code = anna.view!.code;
    await boss.admin('erase', { code, message: anna.chat.find((m) => !m.to)!.id });
    await vi.waitFor(() => expect(gast.chat.map((m) => m.text)).toEqual(['streng geheim']));
    await boss.admin('silence', { code, member: gast.seat, on: true });
    const quiet = async () => [await gast.socket.emitWithAck('chat:say', { text: 'hm', to: null }), await gast.socket.emitWithAck('chat:react', 'wow')];
    expect(await quiet()).toEqual([{ ok: false, error: 'silenced' }, { ok: false, error: 'silenced' }]);
    await gast.socket.emitWithAck('lobby:leave');
    await gast.enter(code);
    expect(await quiet()).toEqual([{ ok: false, error: 'silenced' }, { ok: false, error: 'silenced' }]);
  });

  it('entfernt Personen und sperrt Gäste am Browser, bis die Sperre fällt', async () => {
    const code = anna.view!.code;
    await boss.admin('kick', { code, member: gast.seat });
    await vi.waitFor(() => expect(gast.ended).toBe('kicked'));
    await gast.enter(code);
    await boss.admin('kick', { code, member: gast.seat, block: true });
    await vi.waitFor(() => expect(gast.socket.connected).toBe(false));
    expect(gast.ended).toBe('kicked');
    expect(await gast.connect()).toBe('blocked');
    const { guests } = await boss.admin('people');
    expect(guests).toEqual([{ id: expect.any(String), name: 'gast' }]);
    expect(JSON.stringify(guests)).not.toContain(gast.cookies.get('zh_device'));
    await boss.admin('guest', { id: guests[0]!.id });
    expect(await gast.connect()).toBeNull();
  });

  it('sperrt Konten sofort und im selben Browser auch als Gast', async () => {
    const id = await anna.id();
    await boss.admin('block', { id, on: true });
    await vi.waitFor(() => expect(anna.socket.connected).toBe(false));
    expect(anna.ended).toBe('kicked');
    expect((await boss.admin('tables')).tables).toEqual([]);
    expect(await anna.connect()).toBe('blocked');
    const elsewhere = new Person('anna');
    await elsewhere.post('account/signin', { username: 'anna', password: 'lang-genug-12' });
    expect(await elsewhere.connect()).toBe('blocked');
    const session = anna.cookies.get('zh.session_token')!;
    anna.cookies.delete('zh.session_token');
    expect(await anna.connect()).toBe('blocked');
    anna.cookies.set('zh.session_token', session);
    await boss.admin('block', { id, on: false });
    expect(await anna.connect()).toBeNull();
  });

  it('schützt Admins vor Admins und alle vor sich selbst', async () => {
    const [b, m] = [await boss.id(), await mod.id()];
    expect(await mod.admin('block', { id: b, on: true })).toEqual({ status: 403, error: 'protected' });
    expect(await mod.admin('block', { id: m, on: true })).toEqual({ status: 403, error: 'protected' });
    expect(await mod.admin('link', { id: b })).toEqual({ status: 403, error: 'protected' });
    expect(await boss.admin('block', { id: b, on: true })).toEqual({ status: 403, error: 'protected' });
    expect((await mod.admin('people')).people.filter((p) => p.protected).map((p) => p.username)).toEqual(['boss', 'mod']);
    // Auch nicht auf dem Umweg über den Tisch.
    await boss.connect();
    const code = await boss.enter();
    await vi.waitFor(() => expect(boss.view).not.toBeNull());
    expect(await mod.admin('kick', { code, member: boss.seat, block: true })).toEqual({ status: 403, error: 'protected' });
    expect(boss.ended).toBe('');
    // Ein gesperrter Admin verliert seine Rechte sofort.
    await boss.admin('block', { id: m, on: true });
    expect((await mod.admin('tables')).status).toBe(403);
    await boss.admin('block', { id: m, on: false });
    expect((await mod.admin('tables')).status).toBe(200);
    expect(await mod.admin('close', { code })).toMatchObject({ status: 200 });
    await vi.waitFor(() => expect(boss.ended).toBe('closed'));
    expect(await gast.socket.emitWithAck('lobby:join', { code, name: 'g', avatar: 'a' })).toEqual({ ok: false, error: 'lobbyNotFound' });
  });

  it('schaltet Spiele, Chat, Abende und neue Konten ab, auch über einen Neustart', async () => {
    await table();
    for (const name of ['chess', 'chat', 'evenings', 'signup']) expect((await boss.admin('switch', { name, on: false })).status).toBe(200);
    expect((await boss.admin('switch', { name: 'alles', on: false })).status).toBe(400);
    await vi.waitFor(() => expect(gast.view?.off).toEqual(['chess', 'chat', 'evenings', 'signup']));
    await shut();
    await open();
    await vi.waitFor(async () => expect((await boss.admin('switches')).off).toHaveLength(4));
    await table();
    expect(await anna.socket.emitWithAck('lobby:game', 'chess')).toEqual({ ok: false, error: 'switchedOff' });
    expect(await anna.socket.emitWithAck('chat:say', { text: 'x', to: null })).toEqual({ ok: false, error: 'switchedOff' });
    const wish = { title: 'A', game: 'connect', mode: 'open', setting: 0, startsAt: Date.now(), profile: { name: 'anna', avatar: 'a' } } as const;
    expect(await anna.socket.emitWithAck('event:create', wish)).toEqual({ ok: false, error: 'switchedOff' });
    expect(await new Person('neu').signUp()).toMatchObject({ status: 403, data: { error: 'switchedOff' } });
    await boss.admin('switch', { name: 'evenings', on: true });
    const made = await anna.socket.emitWithAck('event:create', wish);
    expect(made.ok).toBe(true);
    const code = (await boss.admin('events')).events[0]!.code;
    expect(made).toMatchObject({ data: { code } });
    expect((await boss.admin('event', { code, type: 'remove' })).status).toBe(400);
    expect((await boss.admin('event', { code, type: 'cancel' })).status).toBe(200);
    expect((await boss.admin('events')).events).toEqual([]);
  }, 30_000);

  it('hält jede Admin-Aktion fest und filtert nach Person, Tisch und Art', async () => {
    const all = (await boss.admin('log', { person: '', lobby: '', kinds: [], skip: 0 })).rows;
    for (const kind of ['block', 'unblock', 'kicked', 'closed', 'silenced', 'erased', 'chatRead', 'switched', 'denied', 'evening']) expect(all.map((r) => r.kind), kind).toContain(kind);
    expect(JSON.stringify(all)).not.toMatch(/Hallo alle|streng geheim/);
    const blocks = (await boss.admin('log', { person: 'anna', lobby: '', kinds: ['block'], skip: 0 })).rows;
    expect(blocks).toEqual([expect.objectContaining({ by: 'boss', to: 'anna', kind: 'block' })]);
    const closed = (await boss.admin('log', { person: '', lobby: '', kinds: ['closed'], skip: 0 })).rows[0]!;
    expect((await boss.admin('log', { person: '', lobby: closed.lobby!.toLowerCase(), kinds: ['closed'], skip: 0 })).rows).toEqual([closed]);
    expect((await boss.admin('log', { person: '', lobby: '', kinds: [], skip: -1 })).status).toBe(400);
  });
});
