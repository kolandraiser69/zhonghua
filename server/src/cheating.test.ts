import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LobbyView, Result, Seat } from 'shared';
import { Audit, type StoredEntry } from './audit.ts';
import { Accounts } from './account/accounts.ts';
import { createApp, type App } from './app.ts';
import { Limiter } from './net/limits.ts';
import { Owner } from './owner.ts';

/** Spielt Clients, die sich nicht an das Protokoll halten. */
let server: App;
let url: string;
let clients: Socket[];
let written: StoredEntry[];

const connect = (headers: Record<string, string> = {}): Socket => {
  const client = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: headers });
  clients.push(client);
  return client;
};
interface Person {
  socket: Socket;
  seat: Seat;
  view: () => LobbyView;
  table: () => { key: string; view: { turn: string; phase: string; seats: { id: string; cards: (string | null)[] }[] } };
}
const sent = new Map<Socket, string[]>();
async function enter(event: string, input: object, headers = {}): Promise<Person> {
  const socket = connect(headers);
  let view: LobbyView | null = null;
  sent.set(socket, []);
  socket.onAny((name: string, data: unknown) => {
    sent.get(socket)!.push(JSON.stringify([name, data]));
    if (name === 'lobby:state') view = data as LobbyView;
  });
  const result = (await socket.emitWithAck(event, { avatar: 'a', ...input })) as Result<Seat>;
  if (!result.ok) throw new Error(result.error);
  await vi.waitFor(() => expect(view).not.toBeNull());
  return { socket, seat: result.data, view: () => view!, table: () => view!.table as never };
}
const settle = () => new Promise((r) => setTimeout(r, 60));

beforeEach(async () => {
  clients = [];
  sent.clear();
  written = [];
  vi.spyOn(Accounts.prototype, 'writeAudit').mockImplementation((entries) => {
    written.push(...entries);
    return Promise.resolve();
  });
  server = createApp({ clientDir: 'gibt-es-nicht', ownerPassword: 'test-passwort-nur-im-test', production: false });
  await new Promise<void>((r) => server.listen(0, r));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
  clients.forEach((c) => c.close());
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  vi.restoreAllMocks();
});

async function pokerTable() {
  const host = await enter('lobby:create', { name: 'Host' });
  const guest = await enter('lobby:join', { code: host.seat.code, name: 'Gast' });
  const watcher = await enter('lobby:join', { code: host.seat.code, name: 'Zuschauer' });
  await watcher.socket.emitWithAck('lobby:role', 'spectator');
  await host.socket.emitWithAck('lobby:game', 'poker');
  expect(await host.socket.emitWithAck('game:start', { small: 5, seconds: 0 })).toMatchObject({ ok: true });
  await vi.waitFor(() => [host, guest, watcher].forEach((p) => expect(p.table()).not.toBeNull()));
  const active = host.table().view.turn === host.view().youId ? host : guest;
  return { host, guest, watcher, active, idle: active === host ? guest : host };
}

describe('Gefälschte Nachrichten', () => {
  it('wertet einen doppelt gesendeten Zug nur einmal', async () => {
    const { active } = await pokerTable();
    const move = { key: active.table().key, move: { type: 'call' } };
    const answers = (await Promise.all([1, 2, 3].map(() => active.socket.emitWithAck('game:move', move)))) as Result[];
    expect(answers.filter((a) => a.ok)).toHaveLength(1);
    expect(answers.filter((a) => !a.ok && a.error === 'stale')).toHaveLength(2);
  });

  it('lässt niemanden für andere ziehen, auch nicht mit fremdem Schlüssel oder Namen', async () => {
    const { active, idle, watcher } = await pokerTable();
    const { key } = active.table();
    for (const liar of [idle, watcher]) {
      for (const k of [key, liar.table().key]) {
        const answer = await liar.socket.emitWithAck('game:move', { key: k, move: { type: 'fold', player: active.view().youId }, memberId: active.view().youId, youId: active.view().youId });
        expect(answer.ok).toBe(false);
      }
    }
    await settle();
    expect(active.table().view).toMatchObject({ phase: 'play', turn: active.view().youId });
  });

  it('schickt fremde Karten an niemanden, in keiner Nachricht', async () => {
    const { active, idle, watcher } = await pokerTable();
    const cards = (p: Person) => p.table().view.seats.find((s) => s.id === p.view().youId)!.cards as string[];
    for (const [who, others] of [[active, [idle]], [idle, [active]], [watcher, [active, idle]]] as const) {
      const all = sent.get(who.socket)!.join('');
      for (const other of others) for (const card of cards(other)) expect(all).not.toContain(`"${card}"`);
      expect(all).not.toMatch(/"(deck|token|device|from|account|secret)"/);
    }
  });

  it('weist Rechte ab, die nur Host oder Besitzer haben', async () => {
    const { host, guest } = await pokerTable();
    const id = guest.view().youId;
    const tries: [Person, string, unknown][] = [
      [guest, 'lobby:chips', { memberId: id, amount: 500, isOwner: true }],
      [host, 'lobby:chips', { memberId: id, amount: 500 }],
      [guest, 'lobby:game', 'go'],
      [guest, 'game:start', { small: 5, seconds: 0 }],
      [guest, 'lobby:release', host.view().youId],
      [host, 'lobby:release', id],
      [guest, 'lobby:nudge', host.view().youId],
    ];
    for (const [who, event, input] of tries) expect(await who.socket.emitWithAck(event, input), event).toMatchObject({ ok: false });
    expect(await host.socket.emitWithAck('game:end')).toEqual({ ok: false, error: 'handRunning' });
    await settle();
    expect(guest.view().members.map((m) => m.chips)).toEqual([1_000, 1_000, 1_000]);
  });

  it('gibt Chips nach Gehen und Wiederkommen nicht neu aus', async () => {
    const host = await enter('lobby:create', { name: 'Host' });
    const cookie = { cookie: `zh_device=${'x'.repeat(43)}` };
    const guest = await enter('lobby:join', { code: host.seat.code, name: 'Gast' }, cookie);
    await host.socket.emitWithAck('lobby:game', 'poker');
    await host.socket.emitWithAck('game:start', { small: 5, seconds: 0 });
    await guest.socket.emitWithAck('lobby:leave');
    const back = await enter('lobby:join', { code: host.seat.code, name: 'Anders' }, cookie);
    const me = back.view().members.find((m) => m.id === back.view().youId)!;
    expect(me.chips).toBeLessThan(1_000);
    expect(me.id).toBe(guest.view().youId);
  });

  it('gibt demselben Browser keinen zweiten Platz', async () => {
    const cookie = { cookie: `anderes=1; zh_device=${'y'.repeat(43)}` };
    const first = await enter('lobby:create', { name: 'A' }, cookie);
    const ended = new Promise((r) => first.socket.on('lobby:ended', r));
    const second = await enter('lobby:join', { code: first.seat.code, name: 'B' }, cookie);
    expect(await ended).toBe('elsewhere');
    expect(second.view().members).toHaveLength(1);
  });

  it('setzt die Gerätekennung so, dass Skripte sie nicht lesen', async () => {
    const answer = await fetch(`${url}/socket.io/?EIO=4&transport=polling`);
    expect(answer.headers.get('set-cookie')).toMatch(/^zh_device=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax/);
  });
});

describe('Grenzen', () => {
  it('bremst das Raten von Codes pro Anschluss, auch über neue Verbindungen', async () => {
    const answers: string[] = [];
    for (let i = 0; i < 4; i++) {
      const socket = connect();
      for (let n = 0; n < 10; n++) {
        const code = `AAA${'ABCDEFGHJK'[i]}${'ABCDEFGHJK'[n]}`;
        const result = (await socket.emitWithAck('lobby:join', { code, name: 'X', avatar: 'a' })) as Result;
        answers.push(result.ok ? 'ok' : result.error);
      }
    }
    expect(answers.slice(0, 30).every((a) => a === 'lobbyNotFound')).toBe(true);
    expect(answers.slice(31).every((a) => a === 'tooFast')).toBe(true);
  });

  it('trennt Verbindungen, die den Server fluten', async () => {
    const socket = connect();
    await new Promise<void>((r) => socket.on('connect', r));
    const gone = new Promise((r) => socket.on('disconnect', r));
    for (let i = 0; i < 400; i++) socket.emit('gibt:es:nicht', i);
    await gone;
    await server.finish();
    expect(written.map((e) => e.kind)).toContain('flood');
  });

  it('füllt den Eimer mit der Zeit wieder', () => {
    let now = 0;
    const limit = new Limiter(2, 1, () => now);
    expect([limit.take('a'), limit.take('a'), limit.take('a'), limit.take('b')]).toEqual([true, true, false, true]);
    now = 1_000;
    expect([limit.take('a'), limit.take('a')]).toEqual([true, false]);
  });

  it('sperrt beim Besitzer-Passwort nur den Anschluss, der rät', () => {
    const owner = new Owner('test-passwort-nur-im-test', false, () => 0);
    for (let i = 0; i < 10; i++) expect(owner.login('falsch', 'dieb')).toMatchObject({ ok: false, reason: 'wrong' });
    expect(owner.login('test-passwort-nur-im-test', 'dieb')).toMatchObject({ ok: false, reason: 'wait' });
    expect(owner.login('test-passwort-nur-im-test', 'zuhause')).toMatchObject({ ok: true });
  });
});

describe('Protokoll', () => {
  it('hält Start und abgewiesene Rechte fest, ohne Karten und Adressen', async () => {
    const { host, guest } = await pokerTable();
    await guest.socket.emitWithAck('lobby:game', 'go');
    await server.finish();
    expect(written.map((e) => e.kind)).toEqual(expect.arrayContaining(['start', 'denied', 'sameNetwork']));
    expect(written.find((e) => e.kind === 'start')).toMatchObject({ lobby: host.seat.code, game: 'poker', by: { account: null, name: 'Host' } });
    expect(JSON.stringify(written)).not.toMatch(/127\.0\.0|::1|"cards"|"token"|"device"/);
  });

  it('behält Einträge, wenn die Datenbank gerade nicht antwortet, und zählt Wiederholungen nicht', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const write = vi.fn<(e: StoredEntry[]) => Promise<void>>().mockRejectedValueOnce(new Error('weg')).mockResolvedValue();
    const audit = new Audit(write, () => 5);
    audit.add({ kind: 'start', lobby: 'AAAAA' });
    for (let i = 0; i < 50; i++) audit.add({ kind: 'denied', lobby: 'AAAAA', by: { account: null, name: 'X' } });
    await audit.flush();
    await audit.close();
    expect(write.mock.calls[1]![0].map((e) => e.kind)).toEqual(['start', 'denied']);
  });
});
