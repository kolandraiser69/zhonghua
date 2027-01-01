import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type { ClientEvents, EndReason, ErrorCode, Result, ServerEvents } from 'shared';
import type { Lobbies, Lobby, Member } from '../lobby/lobbies.ts';
import type { Accounts } from '../account/accounts.ts';
import type { Owner } from '../owner.ts';
import { addressOf } from './address.ts';
import { sameOrigin } from './origin.ts';
import * as parse from './parse.ts';

interface SocketData {
  /** Darf Chips vergeben: Passwort des Besitzers oder Konto mit der Rolle Admin. */
  isOwner: boolean;
  account: string | null;
  code?: string;
  memberId?: string;
}
type Io = Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>;
type Client = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;

const SWEEP_MS = 2_000;
const BURST = 20;
const REFILL_PER_SECOND = 5;
/** Wie viele Werte jede Nachricht vor der Rückmeldung mitbringt. Alles andere stammt nicht von unserem Client. */
const INPUTS: Record<keyof ClientEvents, 0 | 1> = {
  'lobby:create': 1,
  'lobby:join': 1,
  'lobby:resume': 1,
  'lobby:leave': 0,
  'lobby:profile': 1,
  'lobby:role': 1,
  'lobby:game': 1,
  'game:start': 1,
  'game:move': 1,
  'game:end': 0,
  'lobby:release': 1,
  'lobby:chips': 1,
};
const inputsOf = new Map<string, number>(Object.entries(INPUTS));
const LOBBY_GONE: Result = { ok: false, error: 'seatLost' };

/** Ein Fehler in einem Spiel darf nie alle anderen Lobbys mitreißen. */
const guard =
  <A extends unknown[]>(run: (...args: A) => void) =>
  (...args: A): void => {
    try {
      run(...args);
    } catch (error) {
      console.error(error);
      const ack = args.at(-1);
      if (typeof ack === 'function') ack({ ok: false, error: 'invalid' });
    }
  };

export function attachSockets(
  http: HttpServer,
  lobbies: Lobbies,
  owner: Owner,
  accounts: Accounts,
  behindProxy: boolean,
): { broadcast: (lobby: Lobby) => void } {
  const io: Io = new Server(http, {
    maxHttpBufferSize: 10_000,
    serveClient: false,
    allowRequest: (req, done) => done(null, !req.headers.origin || sameOrigin(req)),
  });

  /** Genau eine Verbindung pro Platz. */
  const seats = new Map<string, Client>();

  /** Höchstens ein Wecker pro Lobby, für Uhren und Zugzeiten. */
  const alarms = new Map<string, NodeJS.Timeout>();

  const setAlarm = (lobby: Lobby) => {
    clearTimeout(alarms.get(lobby.code));
    alarms.delete(lobby.code);
    const at = lobbies.wakeAt(lobby);
    if (at === null || lobbies.get(lobby.code) !== lobby) return;
    const ring = () => {
      if (lobbies.get(lobby.code) !== lobby) return;
      lobbies.wake(lobby);
      broadcast(lobby);
    };
    alarms.set(lobby.code, setTimeout(guard(ring), Math.max(0, at - Date.now())));
  };

  const broadcast = (lobby: Lobby) => {
    setAlarm(lobby);
    for (const member of lobby.members) {
      const socket = seats.get(member.id);
      socket?.emit('lobby:state', lobbies.view(lobby, member.id, socket.data.isOwner));
    }
  };

  const unseat = (socket: Client) => {
    if (socket.data.memberId) seats.delete(socket.data.memberId);
    delete socket.data.code;
    delete socket.data.memberId;
  };

  const end = (memberId: string, reason: EndReason) => {
    const socket = seats.get(memberId);
    if (!socket) return;
    unseat(socket);
    socket.emit('lobby:ended', reason);
  };

  const sit = (socket: Client, { lobby, member }: { lobby: Lobby; member: Member }) => {
    if (seats.get(member.id) !== socket) end(member.id, 'elsewhere');
    socket.data.code = lobby.code;
    socket.data.memberId = member.id;
    seats.set(member.id, socket);
  };

  io.use((socket, next) => {
    const { cookie } = socket.handshake.headers;
    void accounts.of(cookie).then((account) => {
      socket.data.account = account?.id ?? null;
      socket.data.isOwner = owner.check(cookie) || account?.role === 'admin';
      next();
    });
  });
  // Ist ein Konto weg oder sein Passwort neu, melden sich alle seine Geräte neu. Der Client verbindet von selbst wieder.
  accounts.onRevoked = (id) => {
    for (const socket of io.sockets.sockets.values()) if (socket.data.account === id) socket.conn.close();
  };

  io.on('connection', (socket) => {
    const from = addressOf(socket.request, behindProxy);
    const { account } = socket.data;

    let budget = BURST;
    let last = Date.now();
    socket.use((packet, next) => {
      const now = Date.now();
      budget = Math.min(BURST, budget + ((now - last) / 1000) * REFILL_PER_SECOND);
      last = now;
      const ack: unknown = packet.at(-1);
      if (typeof ack !== 'function' || packet.length - 2 !== inputsOf.get(String(packet[0]))) return;
      if (budget < 1) {
        ack({ ok: false, error: 'tooFast' });
        return;
      }
      budget--;
      next();
    });

    const current = (): { lobby: Lobby; id: string } | null => {
      const { code, memberId } = socket.data;
      const lobby = code ? lobbies.get(code) : undefined;
      return lobby && memberId ? { lobby, id: memberId } : null;
    };

    /** Verlässt eine alte Lobby, bevor eine neue beginnt. */
    const leaveCurrent = () => {
      const seat = current();
      unseat(socket);
      if (!seat) return;
      lobbies.leave(seat.lobby, seat.id);
      broadcast(seat.lobby);
    };

    const reject = (error: ErrorCode) => ({ ok: false as const, error });

    socket.on('lobby:create', guard((input, ack) => {
      const profile = parse.profile(input);
      if (!profile) return ack(reject('invalid'));
      if (!profile.name) return ack(reject('nameNeeded'));
      const result = lobbies.create(profile, from, account);
      if (!result.ok) return ack(result);
      leaveCurrent();
      sit(socket, result.data);
      ack({ ok: true, data: { code: result.data.lobby.code, token: result.data.member.token } });
      broadcast(result.data.lobby);
    }));

    socket.on('lobby:join', guard((input, ack) => {
      const profile = parse.profile(input);
      const code = parse.code(input);
      if (!profile) return ack(reject('invalid'));
      if (!code) return ack(reject('lobbyNotFound'));
      if (!profile.name) return ack(reject('nameNeeded'));
      if (socket.data.code === code) return ack(reject('invalid'));
      const result = lobbies.join(code, profile, account);
      if (!result.ok) return ack(result);
      leaveCurrent();
      sit(socket, result.data);
      ack({ ok: true, data: { code, token: result.data.member.token } });
      broadcast(result.data.lobby);
    }));

    socket.on('lobby:resume', guard((input, ack) => {
      const code = parse.code(input);
      const token = parse.token(input);
      if (!code || !token) return ack(reject('invalid'));
      const result = lobbies.resume(code, token, account);
      if (!result.ok) return ack(result);
      if (socket.data.memberId && socket.data.memberId !== result.data.member.id) leaveCurrent();
      sit(socket, result.data);
      ack({ ok: true, data: null });
      broadcast(result.data.lobby);
    }));

    socket.on('lobby:leave', guard((ack) => {
      leaveCurrent();
      ack({ ok: true, data: null });
    }));

    const change = (ack: (r: Result) => void, action: (lobby: Lobby, id: string) => Result) => {
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      const result = action(seat.lobby, seat.id);
      ack(result);
      if (result.ok) broadcast(seat.lobby);
    };

    socket.on('lobby:profile', guard((input, ack) => {
      const profile = parse.profile(input);
      change(ack, (lobby, id) => (profile ? lobbies.setProfile(lobby, id, profile) : reject('invalid')));
    }));

    socket.on('lobby:role', guard((input, ack) => {
      const role = parse.role(input);
      change(ack, (lobby, id) => (role ? lobbies.setRole(lobby, id, role) : reject('invalid')));
    }));

    socket.on('lobby:game', guard((input, ack) => {
      const game = parse.game(input);
      change(ack, (lobby, id) => (game ? lobbies.setGame(lobby, id, game) : reject('invalid')));
    }));

    socket.on('game:start', guard((input, ack) => {
      change(ack, (lobby, id) => lobbies.startGame(lobby, id, input));
    }));

    socket.on('game:move', guard((input, ack) => {
      const key = parse.key(input);
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      const result = key === null ? reject('invalid') : lobbies.move(seat.lobby, seat.id, key, input.move);
      ack(result.ok ? { ok: true, data: null } : result);
      if (!result.ok) return;
      if (!result.data) return broadcast(seat.lobby);
      for (const { id } of seat.lobby.members) {
        if (id !== seat.id) seats.get(id)?.emit('game:relay', { key: input.key, data: result.data.relay });
      }
    }));

    socket.on('game:end', guard((ack) => {
      change(ack, (lobby, id) => lobbies.endGame(lobby, id));
    }));

    socket.on('lobby:release', guard((input, ack) => {
      const target = parse.memberId(input);
      change(ack, (lobby, id) => (target ? lobbies.release(lobby, id, target) : reject('invalid')));
    }));

    socket.on('lobby:chips', guard((input, ack) => {
      const gift = parse.gift(input);
      change(ack, (lobby) =>
        gift
          ? lobbies.giveChips(lobby, socket.data.isOwner, gift.memberId, gift.amount)
          : reject('invalid'),
      );
    }));

    socket.on('disconnect', guard(() => {
      const seat = current();
      if (!seat || seats.get(seat.id) !== socket) return;
      seats.delete(seat.id);
      lobbies.disconnect(seat.lobby, seat.id);
      broadcast(seat.lobby);
    }));
  });

  const timer = setInterval(guard(() => lobbies.sweep().forEach(broadcast)), SWEEP_MS);
  http.on('close', () => {
    clearInterval(timer);
    alarms.forEach((alarm) => clearTimeout(alarm));
  });
  return { broadcast };
}
