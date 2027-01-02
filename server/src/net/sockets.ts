import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { PLAIN, REACTION_MS, type ClientEvents, type EndReason, type ErrorCode, type Look, type Result, type ServerEvents, type Switch, type TrophyId } from 'shared';
import type { Audit, AuditEntry, AuditKind } from '../audit.ts';
import type { Entry, Lobbies, Lobby, Member } from '../lobby/lobbies.ts';
import type { Accounts } from '../account/accounts.ts';
import type { Events } from '../events/events.ts';
import type { Owner } from '../owner.ts';
import type { Bans } from '../admin/bans.ts';
import { addressOf } from './address.ts';
import { deviceCookie, deviceOf } from './device.ts';
import { eventSockets } from './eventSockets.ts';
import { Limiter } from './limits.ts';
import { sameOrigin } from './origin.ts';
import * as parse from './parse.ts';

export interface SocketData {
  /** Darf Chips vergeben: Passwort des Besitzers oder Konto mit der Rolle Admin. */
  isOwner: boolean;
  /** Angemeldet mit einem Konto, das Admin ist. */
  admin: boolean;
  friend: boolean;
  account: string | null;
  look: Look;
  code?: string;
  memberId?: string;
  /** Welchen Abend diese Verbindung gerade ansieht und wer sie dort ist. */
  event?: { code: string; player: string | null };
}
type Io = Server<ClientEvents, ServerEvents, Record<string, never>, SocketData>;
type Client = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;

const SWEEP_MS = 2_000;
const BURST = 20;
const REFILL_PER_SECOND = 5;
/** Ein Anschluss trägt auch einen Abend, an dem alle im selben WLAN sitzen. */
export const MAX_SOCKETS_EACH = 40;
/** So viele verworfene Nachrichten verträgt eine Verbindung, dann ist sie zu. */
const MAX_DROPPED = 300;
/** Abgelehnte Züge in einem Spiel, ab denen es nicht mehr nach Vertippen aussieht. */
const MANY_REJECTED = 25;
/** Wie viele Werte jede Nachricht vor der Rückmeldung mitbringt. Alles andere stammt nicht von unserem Client. */
const INPUTS: Record<keyof ClientEvents, 0 | 1> = {
  'lobby:create': 1,
  'lobby:join': 1,
  'lobby:resume': 1,
  'lobby:leave': 0,
  'lobby:profile': 1,
  'lobby:role': 1,
  'lobby:game': 1,
  'lobby:wish': 1,
  'lobby:card': 1,
  'game:start': 1,
  'game:move': 1,
  'game:end': 0,
  'lobby:release': 1,
  'lobby:nudge': 1,
  'lobby:here': 0,
  'lobby:chips': 1,
  'chat:say': 1,
  'chat:react': 1,
  'chat:mute': 1,
  'chat:whisper': 1,
  'effect:allow': 1,
  'effect:send': 1,
  'effect:vote': 1,
  'troll:act': 1,
  'event:create': 1,
  'event:list': 1,
  'event:open': 1,
  'event:close': 0,
  'event:join': 1,
  'event:leave': 0,
  'event:act': 1,
  'event:seat': 1,
};
const inputsOf = new Map<string, number>(Object.entries(INPUTS));
const LOBBY_GONE: Result = { ok: false, error: 'seatLost' };

/** Ein Fehler in einem Spiel darf nie alle anderen Lobbys mitreißen. */
export const guard =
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

/** Was das Adminpanel an Tischen und Verbindungen tun kann. */
export interface TableHands {
  broadcast: (lobby: Lobby) => void;
  broadcastAll: () => void;
  kick: (lobby: Lobby, member: Member) => void;
  close: (lobby: Lobby) => void;
  /** Der Chat hat sich geändert, alle bekommen ihn neu. */
  rechat: (lobby: Lobby) => void;
  /** Trennt alle Verbindungen dieses Browsers. Der Client meldet sich neu und erfährt dann den Grund. */
  cut: (device: string) => void;
  /** Alle Browser, in denen dieses Konto gerade offen ist. */
  devicesOf: (account: string) => string[];
  /** Meldet neue Trophäen auf allen Geräten des Kontos. */
  won: (account: string, trophies: TrophyId[]) => void;
  wear: (account: string, look: Look, friend?: boolean) => void;
}

export function attachSockets(
  http: HttpServer,
  lobbies: Lobbies,
  events: Events,
  owner: Owner,
  accounts: Accounts,
  audit: Audit,
  behindProxy: boolean,
  bans: Bans,
  off: () => Switch[],
): TableHands {
  const socketsFrom = new Map<string, number>();
  const connects = new Limiter(80, 1);
  const messages = new Limiter(160, 40);
  /** Nur Fehlversuche zählen. Bei 28 Millionen Codes dauert Raten damit Jahrzehnte. */
  const says = new Limiter(6, 0.5);
  const reacts = new Limiter(1, 1_000 / REACTION_MS);
  const wrongCodes = new Limiter(30, 1 / 20);

  const evenings = eventSockets({ events, audit, wrongCodes, off: (name) => off().includes(name) });

  const io: Io = new Server(http, {
    maxHttpBufferSize: 10_000,
    serveClient: false,
    allowRequest: (req, done) => {
      const from = addressOf(req, behindProxy);
      const open = (socketsFrom.get(from) ?? 0) < MAX_SOCKETS_EACH;
      if (!open) audit.add({ kind: 'flood', detail: { what: 'sockets' } });
      done(null, (!req.headers.origin || sameOrigin(req)) && open && connects.take(from));
    },
  });
  io.engine.on('initial_headers', (headers: Record<string, string>, req: IncomingMessage) => {
    headers['set-cookie'] = deviceCookie(req, behindProxy);
  });

  const note = (kind: AuditKind, lobby: Lobby, more: Partial<AuditEntry> = {}) => {
    const person = (p: AuditEntry['by']) => p && { account: p.account, name: p.name };
    const [by, to] = [person(more.by), person(more.to)];
    audit.add({ kind, lobby: lobby.code, game: lobby.table?.game ?? lobby.game, ...more, ...(by ? { by } : {}), ...(to ? { to } : {}) });
  };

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
      for (const member of lobbies.wake(lobby)) {
        end(member.id, 'released');
        note('idle', lobby, { to: member });
      }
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
    events.lobbyChanged(lobby);
  };
  events.onTable = broadcast;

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
    remember(lobby, member);
  };

  const remember = (lobby: Lobby, member: Member) =>
    seats.get(member.id)?.emit('chat:history', lobby.chat.filter((m) => lobbies.hears(member, m)));

  io.use((socket, next) => {
    const { cookie } = socket.handshake.headers;
    void accounts.of(cookie).then((account) => {
      socket.data.account = account?.id ?? null;
      socket.data.look = account?.look ?? PLAIN;
      socket.data.friend = account?.friend ?? false;
      const isOwner = owner.check(cookie);
      socket.data.admin = account?.role === 'admin' && !account.blocked;
      // Mit Datenbank hängt die Verwaltung allein am Konto. Ohne sie gibt es keine Konten, dann genügt das Passwort.
      socket.data.isOwner = socket.data.admin || (isOwner && !accounts.enabled);
      if (!isOwner && (account?.blocked || bans.has(deviceOf(socket.request)))) return next(new Error('blocked'));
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
    const visitor = { account, from, device: deviceOf(socket.request), admin: socket.data.admin, get look() { return socket.data.look; }, get friend() { return socket.data.friend; } };
    socketsFrom.set(from, (socketsFrom.get(from) ?? 0) + 1);
    socket.on('disconnect', () => {
      const left = (socketsFrom.get(from) ?? 1) - 1;
      if (left > 0) socketsFrom.set(from, left);
      else socketsFrom.delete(from);
    });

    let budget = BURST;
    let last = Date.now();
    let dropped = 0;
    let rejected = 0;
    let table: Lobby['table'] = null;
    const drop = () => {
      if (++dropped < MAX_DROPPED) return;
      const seat = current();
      const by = seat?.lobby.members.find((m) => m.id === seat.id);
      audit.add({ kind: 'flood', ...(seat ? { lobby: seat.lobby.code } : {}), ...(by ? { by: { account: by.account, name: by.name } } : {}), detail: { what: 'messages' } });
      socket.disconnect(true);
    };
    socket.use((packet, next) => {
      const now = Date.now();
      budget = Math.min(BURST, budget + ((now - last) / 1000) * REFILL_PER_SECOND);
      last = now;
      const ack: unknown = packet.at(-1);
      if (typeof ack !== 'function' || packet.length - 2 !== inputsOf.get(String(packet[0]))) return drop();
      if (budget < 1 || !messages.take(from)) {
        drop();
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
    const nameOf = (lobby: Lobby, id: string) => lobby.members.find((m) => m.id === id);

    /** Hält fest, was nach zwei Plätzen für eine Person aussieht. Im selben WLAN ist das normal, darum nur ein Vermerk. */
    const arrived = ({ lobby, member, how }: Entry) => {
      if (how === 'same') note('sameSeat', lobby, { by: member });
      if (how === 'back') note('returned', lobby, { by: member, detail: { chips: member.chips } });
      const near = lobby.members.find((m) => m !== member && m.from === from);
      if (how === 'new' && near) note('sameNetwork', lobby, { by: member, to: near });
    };

    evenings.attach(socket, from, visitor, (entry) => {
      if (current()?.id !== entry.member.id) leaveCurrent();
      sit(socket, entry);
      broadcast(entry.lobby);
    });

    socket.on('lobby:create', guard((input, ack) => {
      const profile = parse.profile(input);
      if (!profile) return ack(reject('invalid'));
      if (!profile.name) return ack(reject('nameNeeded'));
      const result = lobbies.create(profile, from, visitor);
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
      if (!wrongCodes.has(from)) {
        audit.add({ kind: 'codeGuessing' });
        return ack(reject('tooFast'));
      }
      const result = lobbies.join(code, profile, visitor);
      if (!result.ok) {
        if (result.error === 'lobbyNotFound') wrongCodes.take(from);
        return ack(result);
      }
      leaveCurrent();
      sit(socket, result.data);
      arrived(result.data);
      ack({ ok: true, data: { code, token: result.data.member.token } });
      broadcast(result.data.lobby);
    }));

    socket.on('lobby:resume', guard((input, ack) => {
      const code = parse.code(input);
      const token = parse.token(input);
      if (!code || !token) return ack(reject('invalid'));
      // Jeder Neustart lässt alte Codes ins Leere laufen, darum bremst `resume` hier nicht. Ohne Token verrät es nichts.
      const result = lobbies.resume(code, token, visitor);
      if (!result.ok) {
        const lobby = lobbies.get(code);
        if (lobby) broadcast(lobby);
        return ack(result);
      }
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
      else if (result.error === 'notAllowed') note('denied', seat.lobby, { by: nameOf(seat.lobby, seat.id)! });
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

    socket.on('lobby:wish', guard((input, ack) => {
      const wish = parse.wish(input);
      change(ack, (lobby, id) => (wish ? lobbies.wish(lobby, id, wish.game, wish.on) : reject('invalid')));
    }));

    socket.on('lobby:card', guard((input, ack) => {
      const member = current()?.lobby.members.find((m) => m.id === input);
      if (!member) return ack(reject('seatLost'));
      const { account } = member;
      if (!account) return ack({ ok: true, data: null });
      void accounts.card(account, member.admin).then(
        (data) => ack({ ok: true, data }),
        () => ack(reject('invalid')),
      );
    }));

    socket.on('game:start', guard((input, ack) => {
      change(ack, (lobby, id) => {
        const result = lobbies.startGame(lobby, id, input);
        if (result.ok) note('start', lobby, { by: nameOf(lobby, id)!, detail: { players: lobby.members.filter((m) => m.role === 'player').length } });
        return result;
      });
    }));

    socket.on('game:move', guard((input, ack) => {
      const key = parse.key(input);
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      const result = key === null ? reject('invalid') : lobbies.move(seat.lobby, seat.id, key, input.move);
      if (table !== seat.lobby.table) [table, rejected] = [seat.lobby.table, 0];
      if (!result.ok) {
        if (result.error === 'illegal' && ++rejected === MANY_REJECTED) note('rejected', seat.lobby, { by: nameOf(seat.lobby, seat.id)!, detail: { count: rejected } });
        return ack(result);
      }
      // Erst der neue Stand, dann die Antwort: Danach gilt auf dem Gerät schon der neue Schlüssel.
      if (!result.data) broadcast(seat.lobby);
      else {
        for (const { id } of seat.lobby.members) {
          if (id !== seat.id) seats.get(id)?.emit('game:relay', { key: lobbies.keyFor(seat.lobby, id), data: result.data.relay });
        }
      }
      ack({ ok: true, data: null });
    }));

    socket.on('game:end', guard((ack) => {
      change(ack, (lobby, id) => {
        const game = lobby.table?.game ?? null;
        const result = lobbies.endGame(lobby, id);
        if (result.ok) note('end', lobby, { by: nameOf(lobby, id)!, game });
        return result;
      });
    }));

    socket.on('lobby:release', guard((input, ack) => {
      const target = parse.memberId(input);
      change(ack, (lobby, id) => {
        const to = target ? nameOf(lobby, target) : undefined;
        const result = target ? lobbies.release(lobby, id, target) : reject('invalid');
        if (result.ok && to) note('released', lobby, { by: nameOf(lobby, id)!, to });
        return result;
      });
    }));

    socket.on('lobby:nudge', guard((input, ack) => {
      const target = parse.memberId(input);
      change(ack, (lobby, id) => {
        const result = target ? lobbies.nudge(lobby, id, target) : reject('invalid');
        if (result.ok) note('nudged', lobby, { by: nameOf(lobby, id)!, to: nameOf(lobby, target!)! });
        return result;
      });
    }));

    socket.on('lobby:here', guard((ack) => {
      change(ack, (lobby, id) => lobbies.here(lobby, id));
    }));

    socket.on('lobby:chips', guard((input, ack) => {
      const gift = parse.gift(input);
      change(ack, (lobby, id) => {
        if (!gift) return reject('invalid');
        const result = lobbies.giveChips(lobby, socket.data.isOwner, gift.memberId, gift.amount);
        if (result.ok) note('chips', lobby, { by: nameOf(lobby, id)!, to: nameOf(lobby, gift.memberId)!, detail: { amount: gift.amount } });
        return result;
      });
    }));

    socket.on('chat:say', guard((input, ack) => {
      const words = parse.say(input);
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      if (!words) return ack(reject('invalid'));
      if (!says.take(seat.id)) return ack(reject('tooFast'));
      const result = lobbies.say(seat.lobby, seat.id, words.text, words.to);
      if (!result.ok) return ack(result);
      for (const member of seat.lobby.members) if (lobbies.hears(member, result.data)) seats.get(member.id)?.emit('chat:message', result.data);
      ack({ ok: true, data: null });
    }));

    socket.on('chat:react', guard((input, ack) => {
      const reaction = parse.reaction(input);
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      if (!reaction) return ack(reject('invalid'));
      const mayNot = lobbies.speechless(nameOf(seat.lobby, seat.id)!);
      if (mayNot) return ack(reject(mayNot));
      if (lobbies.silent(seat.lobby, seat.id)) return ack(reject('hushed'));
      if (!reacts.take(seat.id)) return ack(reject('tooFast'));
      for (const { id, muted } of seat.lobby.members) if (!muted.includes(seat.id)) seats.get(id)?.emit('chat:reaction', { from: seat.id, reaction });
      ack({ ok: true, data: null });
    }));

    socket.on('chat:mute', guard((input, ack) => {
      const wish = parse.mute(input);
      change(ack, (lobby, id) => {
        const result = wish ? lobbies.mute(lobby, id, wish.memberId, wish.on) : reject('invalid');
        if (result.ok) remember(lobby, nameOf(lobby, id)!);
        return result;
      });
    }));

    socket.on('chat:whisper', guard((input: unknown, ack) => {
      change(ack, (lobby, id) => {
        const result = typeof input === 'boolean' ? lobbies.allowWhisper(lobby, id, input) : reject('invalid');
        if (result.ok) note('whisper', lobby, { by: nameOf(lobby, id)!, detail: { allowed: input === true } });
        return result;
      });
    }));

    socket.on('effect:allow', guard((input, ack) => {
      const wish = parse.allow(input);
      change(ack, (lobby, id) => {
        const result = wish ? lobbies.allowEffects(lobby, id, wish.calm, wish.on) : reject('invalid');
        if (result.ok) note('effects', lobby, { by: nameOf(lobby, id)!, detail: { calm: wish!.calm, on: wish!.on } });
        return result;
      });
    }));

    socket.on('effect:send', guard((input, ack) => {
      const wish = parse.effect(input);
      const seat = current();
      if (!seat) return ack(LOBBY_GONE);
      if (!wish) return ack(reject('invalid'));
      const result = lobbies.effect(seat.lobby, seat.id, wish);
      ack(result);
      if (!result.ok) return;
      if (wish.type === 'tint') return broadcast(seat.lobby);
      for (const { id, muted } of seat.lobby.members) {
        if (!muted.includes(seat.id)) seats.get(id)?.emit('effect', { ...wish, by: seat.id });
      }
    }));

    socket.on('effect:vote', guard((input: unknown, ack) => {
      change(ack, (lobby, id) => {
        if (typeof input !== 'boolean') return reject('invalid');
        const result = lobbies.vote(lobby, id, input);
        if (!result.ok) return result;
        const { table } = lobby;
        if (result.data.done && table) {
          note('twist', lobby, { by: nameOf(lobby, id)! });
          for (const m of lobby.members) seats.get(m.id)?.emit('effect', { type: 'twist', game: table.game });
        }
        return { ok: true, data: null };
      });
    }));

    socket.on('troll:act', guard((input, ack) => {
      const wish = parse.troll(input);
      change(ack, (lobby, id) => {
        const game = lobby.table?.game ?? null;
        const result = wish ? lobbies.prankster(lobby, socket.data.isOwner, id, wish) : reject('invalid');
        if (result.ok) {
          const to = wish!.type === 'luck' ? nameOf(lobby, wish!.to) : undefined;
          const what = wish!.type === 'prank' ? wish!.prank : wish!.type;
          note('troll', lobby, { by: nameOf(lobby, id)!, game, ...(to ? { to } : {}), detail: { what } });
        }
        return result;
      });
    }));

    socket.on('disconnect', guard(() => {
      const seat = current();
      if (!seat || seats.get(seat.id) !== socket) return;
      seats.delete(seat.id);
      lobbies.disconnect(seat.lobby, seat.id);
      broadcast(seat.lobby);
    }));
  });

  const timer = setInterval(guard(() => {
    lobbies.sweep().forEach(broadcast);
    events.sweep(evenings.watched);
  }), SWEEP_MS);
  const devices = (account: string) => [...io.sockets.sockets.values()].filter((s) => s.data.account === account);
  http.on('close', () => {
    clearInterval(timer);
    alarms.forEach((alarm) => clearTimeout(alarm));
  });
  return {
    broadcast,
    broadcastAll: () => lobbies.all().forEach(broadcast),
    kick: (lobby, member) => {
      end(member.id, 'kicked');
      lobbies.leave(lobby, member.id);
      broadcast(lobby);
    },
    close: (lobby) => {
      for (const member of lobbies.shut(lobby)) end(member.id, 'closed');
      broadcast(lobby);
    },
    rechat: (lobby) => lobby.members.forEach((member) => remember(lobby, member)),
    cut: (device) => {
      for (const socket of io.sockets.sockets.values()) if (deviceOf(socket.request) === device) socket.conn.close();
    },
    devicesOf: (account) => devices(account).map((s) => deviceOf(s.request)),
    won: (account, trophies) => devices(account).forEach((s) => s.emit('trophy', trophies)),
    wear: (account, look, friend) => {
      for (const socket of devices(account)) Object.assign(socket.data, { look }, friend === undefined ? {} : { friend });
      lobbies.wear(account, look, friend).forEach(broadcast);
    },
  };
}
