import { isIP, type AddressInfo } from 'node:net';
import type { IncomingMessage } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClientEvents, LobbyView, Result, Seat, ServerEvents } from 'shared';
import { GAME_MODULES } from 'shared/games';
import { createApp } from './app.ts';
import { MAX_LOBBIES_EACH } from './lobby/lobbies.ts';
import { addressOf, network } from './net/address.ts';
import { EXAMPLE_PASSWORD, Owner } from './owner.ts';

type Client = Socket<ServerEvents, ClientEvents>;
const PASSWORD = 'test-passwort-nur-im-test';
let server: ReturnType<typeof createApp>;
let url: string;
let clients: Client[];
let clientDir: string;

const connect = (headers: Record<string, string> = {}): Client => {
  const client: Client = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: headers });
  clients.push(client);
  return client;
};
const state = (c: Client, ok: (v: LobbyView) => boolean = () => true) =>
  new Promise<LobbyView>((resolve) => {
    const on = (v: LobbyView) => {
      if (!ok(v)) return;
      c.off('lobby:state', on);
      resolve(v);
    };
    c.on('lobby:state', on);
  });
const seat = (r: Result<Seat>): Seat => {
  if (!r.ok) throw new Error(r.error);
  return r.data;
};
const login = (password: string) =>
  fetch(`${url}/api/owner`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });

beforeEach(async () => {
  clients = [];
  clientDir = mkdtempSync(join(tmpdir(), 'zhonghua-test-'));
  server = createApp({ clientDir, ownerPassword: PASSWORD, production: false });
  await new Promise<void>((r) => server.listen(0, r));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
  clients.forEach((c) => c.close());
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  rmSync(clientDir, { recursive: true });
});

describe('über echte Verbindungen', () => {
  it('eröffnet, tritt bei, trennt und kehrt zurück', async () => {
    const a = connect();
    const mine = seat(await a.emitWithAck('lobby:create', { name: 'A', avatar: 'a' }));
    const b = connect();
    const seen = state(a, (v) => v.members.length === 2);
    const theirs = seat(await b.emitWithAck('lobby:join', { code: mine.code, name: 'B', avatar: 'b' }));
    expect((await seen).members.map((m) => m.name)).toEqual(['A', 'B']);

    const gone = state(a, (v) => v.members[1]?.connected === false);
    b.close();
    await gone;

    const back = connect();
    const view = state(back);
    expect((await back.emitWithAck('lobby:resume', theirs)).ok).toBe(true);
    expect((await view).members[1]).toMatchObject({ id: (await view).youId, connected: true });
  });

  it('meldet einen zweiten Tab mit demselben Token am ersten ab', async () => {
    const a = connect();
    const mine = seat(await a.emitWithAck('lobby:create', { name: 'A', avatar: 'a' }));
    const ended = new Promise((r) => a.on('lobby:ended', r));
    const second = connect();
    const view = state(second);
    await second.emitWithAck('lobby:resume', mine);
    expect(await ended).toBe('elsewhere');
    a.close();
    expect((await view).members[0]?.connected).toBe(true);
    expect((await second.emitWithAck('lobby:game', 'go')).ok).toBe(true);
  });

  it('übersteht unsinnige Nachrichten', async () => {
    const a = connect();
    const raw = a as unknown as Socket;
    raw.emit('lobby:create', null);
    raw.emit('lobby:leave');
    for (const bad of [null, 5, {}, { name: 'A', avatar: '<svg>' }]) {
      expect(await raw.emitWithAck('lobby:create', bad)).toEqual({ ok: false, error: 'invalid' });
    }
    expect(await raw.emitWithAck('lobby:game', 'go')).toEqual({ ok: false, error: 'seatLost' });
  });

  it('verwirft Nachrichten mit falscher Zahl an Werten und läuft weiter', async () => {
    const a = connect();
    const raw = a as unknown as Socket;
    const answers: unknown[] = [];
    const ack = (r: unknown) => answers.push(r);
    const events = ['lobby:create', 'lobby:join', 'lobby:resume', 'lobby:profile', 'lobby:role', 'lobby:game'];
    for (const event of [...events, 'game:start', 'game:move', 'lobby:release', 'lobby:chips']) raw.emit(event, ack);
    for (const event of ['lobby:leave', 'game:end', 'lobby:create', 'constructor']) raw.emit(event, 5, 6, ack);
    raw.emit('lobby:leave', 5, ack);
    raw.emit('game:end', 5, ack);
    expect((await a.emitWithAck('lobby:create', { name: 'A', avatar: 'a' })).ok).toBe(true);
    expect(answers).toEqual([]);
  });

  it('läuft weiter, wenn ein Spiel einen Fehler wirft', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = vi.spyOn(GAME_MODULES.go, 'start').mockImplementation(() => {
      throw new Error('kaputt');
    });
    try {
      const a = connect();
      await a.emitWithAck('lobby:create', { name: 'A', avatar: 'a' });
      await a.emitWithAck('lobby:game', 'go');
      const options = { size: 9, minutes: 0 };
      vi.spyOn(GAME_MODULES.go, 'parseOptions').mockReturnValue(options);
      expect(await a.emitWithAck('game:start', options)).toEqual({ ok: false, error: 'invalid' });
      expect(broken).toHaveBeenCalled();
      expect(quiet).toHaveBeenCalled();
      expect((await a.emitWithAck('lobby:game', 'chess')).ok).toBe(true);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('begrenzt offene Lobbys pro Anschluss, auch über neue Verbindungen', async () => {
    const open = async () => (await connect().emitWithAck('lobby:create', { name: 'A', avatar: 'a' })).ok;
    for (let i = 0; i < MAX_LOBBIES_EACH; i++) expect(await open()).toBe(true);
    expect(await open()).toBe(false);
    // Lokal steht kein Cloudflare davor, also zählt die Kopfzeile nicht.
    const faked = connect({ 'cf-connecting-ip': '203.0.113.9' });
    expect((await faked.emitWithAck('lobby:create', { name: 'A', avatar: 'a' })).ok).toBe(false);
  });

  it('erkennt den Anschluss', () => {
    const req = (header?: string) =>
      ({ headers: { 'cf-connecting-ip': header }, socket: { remoteAddress: '::ffff:10.0.0.1' } }) as unknown as IncomingMessage;
    expect(addressOf(req('203.0.113.9'), true)).toBe('203.0.113.9');
    expect(addressOf(req('203.0.113.9'), false)).toBe('10.0.0.1');
    expect(addressOf(req(), true)).toBe('10.0.0.1');
    expect(network('2001:db8:1:2:3:4:5:6')).toBe(network('2001:DB8:1:2::9'));
    expect(network('2001:db8:1:2::1')).not.toBe(network('2001:db8:1:3::1'));
    expect([network('::1'), network('2001:db8::1'), network('')]).toEqual(['0:0:0:0::', '2001:db8:0:0::', '']);
    expect([network('::1'), network('2001:db8::1'), network('::ffff:10.0.0.1')].map(isIP)).toEqual([6, 6, 4]);
  });

  it('bremst zu viele Nachrichten', async () => {
    const a = connect();
    const all = await Promise.all(Array.from({ length: 40 }, () => a.emitWithAck('lobby:game', 'go')));
    expect(all.some((r) => !r.ok && r.error === 'tooFast')).toBe(true);
  });

  it('weist fremde Herkunft ab', async () => {
    const a = connect({ origin: 'https://example.com' });
    await new Promise((r) => a.on('connect_error', r));
    expect(a.connected).toBe(false);
  });
});

describe('Besitzer', () => {
  it('darf Chips vergeben, der Host ohne Anmeldung nicht', async () => {
    const response = await login(PASSWORD);
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly; SameSite=Strict/);

    const host = connect();
    const { code } = seat(await host.emitWithAck('lobby:create', { name: 'Host', avatar: 'a' }));
    const owner = connect({ cookie: cookie.split(';')[0] ?? '' });
    const view = state(owner);
    await owner.emitWithAck('lobby:join', { code, name: 'Chef', avatar: 'b' });
    const { members, canGiveChips } = await view;
    expect(canGiveChips).toBe(true);
    const gift = { memberId: members[0]?.id ?? '', amount: 250 };

    expect(await host.emitWithAck('lobby:chips', gift)).toEqual({ ok: false, error: 'notAllowed' });
    const updated = state(host, (v) => v.members[0]?.chips === 1250);
    expect((await owner.emitWithAck('lobby:chips', gift)).ok).toBe(true);
    expect((await updated).canGiveChips).toBe(false);
  });

  it('lehnt falsche Passwörter, gefälschte und abgelaufene Sitzungen ab', async () => {
    expect((await login('falsch-aber-lang')).status).toBe(401);
    let now = 0;
    const owner = new Owner(PASSWORD, false, () => now);
    const result = owner.login(PASSWORD);
    if (!result.ok) throw new Error(result.reason);
    expect(owner.check(`x=1; zh_owner=${result.session}`)).toBe(true);
    expect(owner.check(`zh_owner=9${result.session}`)).toBe(false);
    now = 31 * 24 * 60 * 60_000;
    expect(owner.check(`zh_owner=${result.session}`)).toBe(false);
  });

  it('sperrt nach zu vielen Fehlversuchen und öffnet wieder', () => {
    let now = 0;
    const owner = new Owner(PASSWORD, false, () => now);
    for (let i = 0; i < 10; i++) owner.login('falsch');
    expect(owner.login(PASSWORD)).toEqual({ ok: false, reason: 'wait' });
    now = 60_000;
    expect(owner.login(PASSWORD).ok).toBe(true);
  });

  it('bleibt aus ohne Passwort, mit kurzem oder in Produktion mit dem Beispielwert', () => {
    expect(new Owner(undefined, false).enabled).toBe(false);
    expect(new Owner('kurz', false).enabled).toBe(false);
    expect(new Owner(EXAMPLE_PASSWORD, true).enabled).toBe(false);
    expect(new Owner(EXAMPLE_PASSWORD, false).enabled).toBe(true);
  });
});
