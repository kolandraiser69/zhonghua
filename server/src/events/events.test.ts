import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOURNAMENT_GAMES, type EventInput, type EventMode, type EventView, type GameId, type LobbyView, type Result, type Seat } from 'shared';
import { migrate, open, type Database } from '../account/database.ts';
import { createApp, type App } from '../app.ts';
import { FORFEIT_MS, Lobbies, type Lobby } from '../lobby/lobbies.ts';
import { Events, type GameEvent, type Viewer } from './events.ts';
import { EventStore } from './store.ts';

const WIN = [0, 1, 0, 1, 0, 1, 0];
/** Volles Brett ohne Reihe: 42 Steine in dieser Spaltenfolge. */
const DRAW = (() => {
  const order: number[] = [];
  const cells: number[] = Array(42).fill(-1);
  const line = (at: number, me: number) =>
    [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) => {
      let n = 1;
      for (const way of [1, -1]) for (let x = (at % 7) + dx! * way, y = Math.floor(at / 7) + dy! * way; x >= 0 && x < 7 && y >= 0 && y < 6 && cells[y * 7 + x] === me; x += dx! * way, y += dy! * way) n++;
      return n >= 4;
    });
  const go = (turn: number): boolean => {
    if (order.length === 42) return true;
    for (const col of [3, 2, 4, 1, 5, 0, 6]) {
      let row = 5;
      while (row >= 0 && cells[row * 7 + col] !== -1) row--;
      if (row < 0) continue;
      const at = row * 7 + col;
      cells[at] = turn;
      order.push(col);
      if (!line(at, turn) && go(1 - turn)) return true;
      cells[at] = -1;
      order.pop();
    }
    return false;
  };
  go(0);
  return order;
})();

describe('Abende', () => {
  let now = 1_000_000;
  let db: Database;
  let lobbies: Lobbies;
  let events: Events;
  let event: GameEvent;
  const host: Viewer = { account: 'chef', admin: false, player: null };
  const as = (i: number): Viewer => ({ account: null, admin: false, player: event.players[i]!.id });
  const view = () => events.view(event, host);

  beforeAll(async () => {
    db = await open('pglite:');
    await migrate(db);
    await db.insertInto('user').values({ id: 'chef', email: 'a@konto.invalid', name: 'Chef', username: 'chef', avatar: 'a', emailVerified: true } as never).execute();
  }, 60_000);
  afterAll(() => db.destroy());

  async function plan(mode: EventMode, guests: number, game: GameId = 'connect', setting = 0) {
    lobbies = new Lobbies(() => now);
    events = new Events(lobbies, new EventStore(async () => db), () => now);
    const input: EventInput = { title: 'Abend', game, mode, setting, startsAt: now };
    const made = await events.create('chef', input, { name: 'P0', avatar: 'a' });
    if (!made.ok) throw new Error(made.error);
    event = (await events.find(made.data.code))!;
    for (let i = 1; i <= guests; i++) expect(events.join(event, { account: null, admin: false, player: null }, { name: `P${i}`, avatar: 'a' }).ok).toBe(true);
  }
  const sit = (i: number, match: string | null) => events.seat(event, as(i), match, { name: '', avatar: 'a' }, { device: `d${i}` });
  const index = (id: string) => event.players.findIndex((p) => p.id === id);
  const match = (id: string) => view().rounds.flat().find((m) => m.id === id)!;
  /** Setzt beide und liefert den Tisch. */
  function table(id: string): Lobby {
    const { a, b } = match(id);
    const [x, y] = [sit(index(a!), id), sit(index(b!), id)];
    if (!x.ok || !y.ok) throw new Error('kein Platz');
    expect(x.data.lobby).toBe(y.data.lobby);
    return x.data.lobby;
  }
  const turnOf = (lobby: Lobby) => lobby.members.find((m) => m.id === (lobbies.view(lobby, '', false).table!.view as { turn: string }).turn)!;
  const play = (lobby: Lobby, columns: number[]) => {
    for (const at of columns) expect(lobbies.move(lobby, turnOf(lobby).id, lobbies.keyFor(lobby, turnOf(lobby).id), { type: 'place', at }).ok).toBe(true);
  };

  it('spielt einen K.-o.-Baum zu dritt zu Ende, und jedes Ergebnis steht in der Datenbank', async () => {
    await plan('knockout', 2);
    expect(events.act(event, as(1), { type: 'start', rounds: 0 })).toEqual({ ok: false, error: 'notAllowed' });
    expect(events.act(event, host, { type: 'start', rounds: 0 }).ok).toBe(true);
    const first = view().rounds[0]!.find((m) => m.state === 'ready')!;
    const resting = index(view().rounds[0]!.find((m) => m.how === 'bye')!.a!);
    expect(sit(resting, first.id)).toMatchObject({ ok: false });
    const lobby = table(first.id);
    expect(match(first.id).state).toBe('live');
    // Wer nicht dazugehört, sieht nur zu.
    const watcher = sit(resting, first.id);
    expect(watcher.ok && watcher.data.member.role).toBe('spectator');
    expect(lobbies.setRole(lobby, watcher.ok ? watcher.data.member.id : '', 'player')).toMatchObject({ ok: false });
    const winner = turnOf(lobby);
    play(lobby, WIN);
    expect(match(first.id)).toMatchObject({ state: 'done', winner: winner.player, how: 'played' });
    expect(lobbies.move(lobby, winner.id, lobbies.keyFor(lobby, winner.id), { type: 'rematch' })).toEqual({ ok: false, error: 'notAllowed' });
    const final = table('2-1');
    const champion = turnOf(final).player;
    play(final, WIN);
    expect(event.status).toBe('done');
    expect(view().table.map((r) => r.place)).toEqual([1, 2, 3]);
    expect(view().table[0]!.id).toBe(champion);

    await events.flush();
    const later = await new Events(new Lobbies(), new EventStore(async () => db)).find(event.code);
    expect(later).toEqual(event);
    const rows = await db.selectFrom('eventPlayer').selectAll().where('eventCode', '=', event.code).execute();
    expect(rows).toEqual([{ eventCode: event.code, userId: 'chef', place: view().table.find((r) => r.id === event.players[0]!.id)!.place }]);
  });

  it('wiederholt Remis im Baum mit getauschten Seiten und lost nach dem dritten', async () => {
    await plan('knockout', 1);
    events.act(event, host, { type: 'start', rounds: 0 });
    const lobby = table('1-1');
    const starters: string[] = [];
    for (let game = 1; game <= 3; game++) {
      starters.push(turnOf(lobby).id);
      play(lobby, DRAW);
      if (game === 3) break;
      expect(event.status).toBe('running');
      expect(lobbies.wakeAt(lobby)).toBe(now + 10_000);
      now += 10_000;
      lobbies.wake(lobby);
    }
    expect(starters[0]).not.toBe(starters[1]);
    expect(starters[0]).toBe(starters[2]);
    expect(event.status).toBe('done');
    expect(match('1-1').how).toBe('lot');
  });

  it('wertet lange Abbrüche kampflos, aber nicht, wenn beide weg sind', async () => {
    await plan('swiss', 2);
    expect(events.act(event, host, { type: 'start', rounds: 9 })).toEqual({ ok: false, error: 'invalid' });
    events.act(event, host, { type: 'start', rounds: 2 });
    const lobby = table('1-1');
    const [x, y] = lobby.members;
    lobbies.disconnect(lobby, x!.id);
    lobbies.disconnect(lobby, y!.id);
    now += FORFEIT_MS;
    lobbies.sweep();
    expect(match('1-1').state).toBe('live');
    lobbies.resume(lobby.code, y!.token);
    lobbies.sweep();
    expect(match('1-1')).toMatchObject({ state: 'done', winner: y!.player });
  });

  it('nimmt Nachzügler ab der nächsten Runde, paart Ausgestiegene nicht mehr und lässt den Host korrigieren', async () => {
    await plan('swiss', 3);
    events.act(event, host, { type: 'start', rounds: 3 });
    expect(events.act(event, host, { type: 'next' })).toEqual({ ok: false, error: 'notAllowed' });
    expect(events.join(event, { account: null, admin: false, player: null }, { name: 'Spät', avatar: 'a' }).ok).toBe(true);
    const live = table('1-1');
    const a = match('1-1').a!;
    expect(events.act(event, as(1), { type: 'result', match: '1-1', winner: a })).toEqual({ ok: false, error: 'notAllowed' });
    expect(events.act(event, host, { type: 'result', match: '1-1', winner: 'fremd' })).toEqual({ ok: false, error: 'invalid' });
    expect(events.act(event, host, { type: 'result', match: '1-1', winner: a }).ok).toBe(true);
    // Der Tisch läuft nicht weiter, sonst käme noch ein zweites Ergebnis.
    expect(lobbies.move(live, turnOf(live).id, lobbies.keyFor(live, turnOf(live).id), { type: 'place', at: 0 })).toEqual({ ok: false, error: 'notAllowed' });
    const gone = index(match('1-2').a!);
    expect(events.leave(event, event.players[gone]!.id).ok).toBe(true);
    expect(match('1-2')).toMatchObject({ how: 'forfeit', winner: match('1-2').b });
    expect(events.act(event, host, { type: 'next' }).ok).toBe(true);
    const ids = view().rounds[1]!.flatMap((m) => [m.a, m.b]).filter(Boolean);
    expect(ids).toHaveLength(4);
    expect(ids).toContain(event.players[4]!.id);
    expect(ids).not.toContain(event.players[gone]!.id);
    expect(events.act(event, host, { type: 'result', match: '1-1', winner: 'draw' })).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('öffnet nach einem Neustart einen neuen Tisch, das Turnier bleibt', async () => {
    await plan('knockout', 1);
    events.act(event, host, { type: 'start', rounds: 0 });
    table('1-1');
    await events.flush();
    lobbies = new Lobbies(() => now);
    events = new Events(lobbies, new EventStore(async () => db), () => now);
    event = (await events.find(event.code))!;
    expect(match('1-1').state).toBe('ready');
    const lobby = table('1-1');
    play(lobby, WIN);
    expect(event.status).toBe('done');
  });

  it('startet jedes Turnierspiel, und wer geht, verliert', async () => {
    for (const game of TOURNAMENT_GAMES) {
      for (const setting of game === 'chess' ? [3, 5, 10, 15] : game === 'go' ? [9, 13, 19] : [0]) {
        await plan('knockout', 1, game, setting);
        events.act(event, host, { type: 'start', rounds: 0 });
        const lobby = table('1-1');
        expect(lobby.table, `${game} ${setting}`).not.toBeNull();
        const [stays, goes] = lobby.members;
        lobbies.leave(lobby, goes!.id);
        expect(match('1-1'), game).toMatchObject({ state: 'done', winner: stays!.player });
      }
    }
  });

  it('zählt am offenen Abend jedes Spiel am gemeinsamen Tisch', async () => {
    await plan('open', 2, 'connect');
    expect(sit(1, null)).toEqual({ ok: false, error: 'notAllowed' });
    events.act(event, host, { type: 'start', rounds: 0 });
    const guest = sit(1, null);
    const chef = events.seat(event, { ...host, player: event.players[0]!.id }, null, { name: '', avatar: 'a' }, { device: 'd0' });
    if (!guest.ok || !chef.ok) throw new Error();
    const { lobby } = chef.data;
    expect(lobby.hostId).toBe(chef.data.member.id);
    expect(lobbies.startGame(lobby, lobby.hostId, { first: chef.data.member.id, second: guest.data.member.id }).ok).toBe(true);
    play(lobby, WIN);
    expect(view().games).toMatchObject([{ game: 'connect', winners: [event.players[0]!.id] }]);
    expect(view().table[0]).toMatchObject({ id: event.players[0]!.id, won: 1, place: 1 });
    expect(events.act(event, host, { type: 'finish' }).ok).toBe(true);
    expect(events.join(event, { account: null, admin: false, player: null }, { name: 'X', avatar: 'a' })).toEqual({ ok: false, error: 'tooLate' });
  });

  it('löscht mit dem Konto offene Abende und in beendeten den Namen', async () => {
    await plan('open', 1);
    const open = event.code;
    await plan('knockout', 1);
    events.act(event, host, { type: 'start', rounds: 0 });
    events.act(event, host, { type: 'result', match: '1-1', winner: match('1-1').a! });
    await events.flush();
    await events.forget('chef');
    expect(await events.find(open)).toBeNull();
    const left = await db.selectFrom('event').select('data').where('code', '=', event.code).executeTakeFirst();
    expect(left!.data).not.toMatch(/"P0"|chef/);
    expect(left!.data).toContain('P1');
  });
});

describe('Abende über die Verbindung', () => {
  let app: App;
  let url: string;
  const sockets: Socket[] = [];
  const PASSWORD = 'nur-im-test-123';
  beforeAll(async () => {
    app = createApp({ clientDir: 'gibt-es-nicht', ownerPassword: undefined, production: false, database: 'pglite:', authSecret: 'nur-im-test-nur-im-test-nur-im-test' });
    await new Promise<void>((r) => app.listen(0, r));
    url = `http://localhost:${(app.address() as AddressInfo).port}`;
  }, 60_000);
  afterAll(async () => {
    sockets.forEach((s) => s.close());
    await app.finish();
    app.closeAllConnections();
    await new Promise((r) => app.close(r));
  });
  async function person(account?: string) {
    let cookie = '';
    if (account) {
      const answer = await fetch(`${url}/api/account/signup`, { method: 'POST', headers: { 'content-type': 'application/json', origin: url }, body: JSON.stringify({ username: account, password: PASSWORD, name: account, avatar: 'a' }) });
      expect(answer.status).toBe(200);
      cookie = answer.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    }
    const socket = io(url, { transports: ['websocket'], forceNew: true, reconnection: false, extraHeaders: cookie ? { cookie } : {} });
    sockets.push(socket);
    const p = { ask: <T>(event: string, ...input: unknown[]) => socket.emitWithAck(event, ...input) as Promise<Result<T>>, view: null as EventView | null, lobby: null as LobbyView | null, raw: '' };
    socket.on('event:state', (v: EventView) => (p.view = v));
    socket.on('lobby:state', (v: LobbyView) => (p.lobby = v));
    socket.onAny((...args) => (p.raw += JSON.stringify(args)));
    await new Promise((r) => socket.on('connect', () => r(null)));
    return p;
  }
  const profile = (name: string) => ({ name, avatar: 'a' });
  const wish = { title: 'Turnier', game: 'connect', mode: 'knockout', setting: 0, startsAt: Date.now() + 3_600_000, profile: profile('Chefin') };
  let code: string;
  const data = <T>(r: Result<T>): T => {
    if (!r.ok) throw new Error(r.error);
    return r.data;
  };
  beforeEach(() => vi.restoreAllMocks());

  it('lässt nur Konten planen und weist Unsinn ab', async () => {
    const chef = await person('chefin');
    const guest = await person();
    expect(await guest.ask('event:create', wish)).toEqual({ ok: false, error: 'accountNeeded' });
    for (const bad of [{ title: ' ' }, { game: 'poker' }, { game: 'tictactoe' }, { mode: 'x' }, { setting: 5 }, { game: 'chess', setting: 7 }, { startsAt: 1 }, { startsAt: 'morgen' }, { startsAt: 9e15 }]) {
      expect(await chef.ask('event:create', { ...wish, ...bad }), JSON.stringify(bad)).toEqual({ ok: false, error: 'invalid' });
    }
    code = data(await chef.ask<{ code: string }>('event:create', wish)).code;
    expect(await guest.ask('event:open', { code: 'AAAAAA', token: null })).toEqual({ ok: false, error: 'eventNotFound' });
    expect(data(await chef.ask<object[]>('event:list', []))).toMatchObject([{ code, players: 1 }]);
    expect(data(await guest.ask<object[]>('event:list', []))).toEqual([]);
  });

  it('spielt über die Verbindung, hält alle aktuell und verrät weder Token noch Konto', async () => {
    const chef = await person('zweite');
    const made = data(await chef.ask<{ code: string; token: string }>('event:create', wish));
    const guest = await person();
    const nosy = await person();
    for (const p of [chef, guest, nosy]) data(await p.ask('event:open', { code: made.code, token: null }));
    const { token } = data(await guest.ask<{ token: string }>('event:join', profile('Gast')));
    await vi.waitFor(() => expect(nosy.view?.players).toHaveLength(2));
    for (const action of [{ type: 'start', rounds: 1 }, { type: 'cancel' }, { type: 'remove', player: nosy.view!.players[0]!.id }]) {
      expect(await guest.ask('event:act', action)).toEqual({ ok: false, error: 'notAllowed' });
    }
    expect(await nosy.ask('event:leave')).toMatchObject({ ok: false });
    data(await chef.ask('event:act', { type: 'start', rounds: 0 }));
    expect(await nosy.ask('event:seat', { match: '1-1', profile: profile('Neugierig') })).toEqual({ ok: false, error: 'lobbyNotFound' });
    const [x, y] = [await chef.ask<Seat>('event:seat', { match: '1-1', profile: profile('Chefin') }), await guest.ask<Seat>('event:seat', { match: '1-1', profile: profile('Gast') })];
    expect(data(x).code).toBe(data(y).code);
    await vi.waitFor(() => expect([chef, guest].every((p) => p.lobby?.table)).toBe(true));
    expect(chef.lobby!.hostId).toBe('');
    for (const bad of [['game:end'], ['lobby:game', 'chess'], ['lobby:role', 'spectator']]) expect(await chef.ask(bad[0]!, ...bad.slice(1))).toEqual({ ok: false, error: 'notAllowed' });
    for (const at of WIN) {
      const turn = (chef.lobby!.table!.view as { turn: string }).turn;
      const p = turn === chef.lobby!.youId ? chef : guest;
      data(await p.ask('game:move', { key: p.lobby!.table!.key, move: { type: 'place', at } }));
      const version = p.lobby!.version;
      await vi.waitFor(() => expect([chef, guest].every((q) => q.lobby!.version >= version)).toBe(true));
    }
    await vi.waitFor(() => expect(nosy.view?.status).toBe('done'));
    expect(nosy.view!.rounds[0]![0]).toMatchObject({ state: 'done', how: 'played' });
    for (const p of [nosy, guest]) {
      expect(p.raw).not.toMatch(/"(account|token|hostId":"[^"]{9,})"/);
      for (const secret of [made.token, token]) expect(p.raw).not.toContain(secret);
    }
    // Mit dem Token findet sich ein Gast auf einer neuen Verbindung wieder, mit einem falschen nicht.
    const again = await person();
    expect(data(await again.ask<EventView>('event:open', { code: made.code, token })).youId).toBe(guest.view!.youId);
    expect(data(await again.ask<EventView>('event:open', { code: made.code, token: 'x'.repeat(43) })).youId).toBeNull();
  });
});
