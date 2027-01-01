import type { Socket } from 'socket.io';
import type { Ack, ClientEvents, ErrorCode, Result, ServerEvents, Switch } from 'shared';
import type { Audit } from '../audit.ts';
import type { Events, GameEvent, Viewer } from '../events/events.ts';
import type { Entry, Visitor } from '../lobby/lobbies.ts';
import { Limiter } from './limits.ts';
import * as parse from './parse.ts';
import { guard, type SocketData } from './sockets.ts';

type Client = Socket<ClientEvents, ServerEvents, Record<string, never>, SocketData>;
interface Deps {
  events: Events;
  audit: Audit;
  /** Zählt falsche Codes, gemeinsam mit denen der Lobbys. */
  wrongCodes: Limiter;
  /** Hat ein Admin das abgeschaltet? */
  off: (name: Switch) => boolean;
}
const reject = (error: ErrorCode) => ({ ok: false as const, error });
const fine: Result = { ok: true, data: null };

/** Alles rund um Spieleabende. Wer zusieht, bekommt jede Änderung als eigene Sicht. */
export function eventSockets({ events, audit, wrongCodes, off }: Deps) {
  const watching = new Map<string, Set<Client>>();
  const creates = new Limiter(10, 1 / 300);

  const viewer = ({ data }: Client): Viewer => ({ account: data.account, admin: data.isOwner, player: data.event?.player ?? null });
  const show = (socket: Client, event: GameEvent) => events.view(event, viewer(socket));
  const unwatch = (socket: Client) => {
    const code = socket.data.event?.code;
    delete socket.data.event;
    const all = code && watching.get(code);
    if (!all) return;
    all.delete(socket);
    if (all.size === 0) watching.delete(code);
  };
  events.onChange = (code, event) => {
    for (const socket of watching.get(code) ?? []) {
      if (event) socket.emit('event:state', show(socket, event));
      else {
        socket.emit('event:state', null);
        delete socket.data.event;
      }
    }
    if (!event) watching.delete(code);
  };

  /** Antwortet auch dann, wenn die Datenbank ausfällt. */
  const later = <T>(ack: Ack<T>, run: () => Promise<Result<T>>): void => {
    void run()
      .catch((error: unknown): Result<T> => {
        console.error('Abend:', error instanceof Error ? error.message : error);
        return reject('eventsOff');
      })
      .then(ack);
  };

  const attach = (socket: Client, from: string, visitor: Visitor, enter: (entry: Entry) => void) => {
    const current = async (): Promise<GameEvent | null> => (socket.data.event ? events.find(socket.data.event.code) : null);

    socket.on('event:create', guard((input, ack) => {
      const wish = parse.event(input);
      const { account } = socket.data;
      if (!events.enabled) return ack(reject('eventsOff'));
      if (off('evenings')) return ack(reject('switchedOff'));
      if (!account) return ack(reject('accountNeeded'));
      if (!wish) return ack(reject('invalid'));
      if (off(wish.game)) return ack(reject('switchedOff'));
      if (!creates.take(account)) return ack(reject('tooManyEvents'));
      later(ack, async () => {
        const { profile, ...event } = wish;
        return events.create(account, event, profile);
      });
    }));

    socket.on('event:list', guard((input, ack) => {
      const codes = parse.eventCodes(input);
      if (!codes) return ack(reject('invalid'));
      if (!events.enabled) return ack(reject('eventsOff'));
      later(ack, async () => ({ ok: true, data: await events.list(socket.data.account, codes) }));
    }));

    socket.on('event:open', guard((input, ack) => {
      const code = parse.eventCode(input);
      if (!code) return ack(reject('eventNotFound'));
      if (!events.enabled) return ack(reject('eventsOff'));
      if (!wrongCodes.has(from)) {
        audit.add({ kind: 'codeGuessing' });
        return ack(reject('tooFast'));
      }
      later(ack, async () => {
        const event = await events.find(code);
        if (!event) {
          wrongCodes.take(from);
          return reject('eventNotFound');
        }
        unwatch(socket);
        // Während des Ladens kann die Verbindung abgebrochen sein.
        if (!socket.connected) return reject('invalid');
        socket.data.event = { code, player: events.whoIs(event, socket.data.account, parse.token(input)) };
        watching.set(code, (watching.get(code) ?? new Set()).add(socket));
        return { ok: true, data: show(socket, event) };
      });
    }));

    socket.on('event:close', guard((ack) => {
      unwatch(socket);
      ack(fine);
    }));

    socket.on('event:join', guard((input, ack) => {
      const profile = parse.profile(input);
      if (!profile) return ack(reject('invalid'));
      later(ack, async () => {
        const event = await current();
        if (!event) return reject('eventNotFound');
        const result = events.join(event, viewer(socket), profile);
        if (!result.ok) return result;
        // Mit demselben Konto können mehrere Geräte zusehen, alle sind jetzt diese Person.
        for (const other of watching.get(event.code) ?? []) {
          if (other === socket || (socket.data.account && other.data.account === socket.data.account)) other.data.event!.player = result.data.player;
        }
        events.onChange(event.code, event);
        return { ok: true, data: { token: result.data.token } };
      });
    }));

    socket.on('event:leave', guard((ack) => {
      later(ack, async () => {
        const event = await current();
        return event ? events.leave(event, socket.data.event!.player) : reject('eventNotFound');
      });
    }));

    socket.on('event:act', guard((input, ack) => {
      const action = parse.eventAction(input);
      if (!action) return ack(reject('invalid'));
      later(ack, async () => {
        const event = await current();
        if (!event) return reject('eventNotFound');
        const result = events.act(event, viewer(socket), action);
        const by = { account: socket.data.account, name: event.players.find((p) => p.id === socket.data.event?.player)?.name ?? '' };
        if (result.ok) audit.add({ kind: 'evening', game: event.game, by, detail: { what: action.type, code: event.code } });
        else if (result.error === 'notAllowed') audit.add({ kind: 'denied', by, detail: { code: event.code } });
        return result;
      });
    }));

    socket.on('event:seat', guard((input, ack) => {
      const wish = parse.eventSeat(input);
      if (!wish) return ack(reject('invalid'));
      later(ack, async () => {
        const event = await current();
        if (!event) return reject('eventNotFound');
        const result = events.seat(event, viewer(socket), wish.match, wish.profile, visitor);
        if (!result.ok) return result;
        enter(result.data);
        return { ok: true, data: { code: result.data.lobby.code, token: result.data.member.token } };
      });
    }));

    socket.on('disconnect', () => unwatch(socket));
  };
  return { attach, watched: (code: string) => watching.has(code) };
}
