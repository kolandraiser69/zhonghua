import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  AUDIT_KINDS,
  cleanText,
  parseCode,
  parseEventCode,
  SWITCHES,
  type AccountView,
  type AdminAction,
  type AdminAnswers,
  type AdminError,
  type AuditKind,
  type PublicMessage,
  type TableRow,
} from 'shared';
import { LOG_PAGE, type Accounts } from '../account/accounts.ts';
import { PICTURE_URL_MAX, type Pictures } from '../account/pictures.ts';
import type { Audit, Person } from '../audit.ts';
import type { Events } from '../events/events.ts';
import { json, readJson } from '../http.ts';
import type { Lobbies, Lobby, Member } from '../lobby/lobbies.ts';
import { sameOrigin } from '../net/origin.ts';
import type { TableHands } from '../net/sockets.ts';
import type { Owner } from '../owner.ts';
import type { Bans } from './bans.ts';
import type { Switches } from './switches.ts';

export interface AdminDeps {
  accounts: Accounts;
  owner: Owner;
  audit: Audit;
  lobbies: Lobbies;
  events: Events;
  bans: Bans;
  switches: Switches;
  pictures: Pictures;
  hands: TableHands;
}
/** Wer gerade fragt. Der Besitzer ist ein Admin, der in diesem Browser auch sein Passwort eingegeben hat. */
interface Boss {
  owner: boolean;
  me: AccountView | null;
}
type Input = Record<string, unknown>;
type Refusal = { error: AdminError };
type Actions = { [A in AdminAction]: (input: Input, boss: Boss) => Promise<AdminAnswers[A] | Refusal> };

const STATUS: Record<AdminError, number> = { invalid: 400, denied: 403, offline: 503, gone: 404, protected: 403, tooFast: 429, noPicture: 422 };
const fine = { ok: true } as const;
const no = (error: AdminError): Refusal => ({ error });
const text = (v: unknown, max = 64): string => (typeof v === 'string' ? cleanText(v.slice(0, max * 4), max) : '');

/** Alles unter `/api/admin`. Die Rechte prüft der Server bei jeder Anfrage neu. */
export async function adminRoute(req: IncomingMessage, res: ServerResponse, action: string, deps: AdminDeps): Promise<void> {
  const { accounts, owner, audit } = deps;
  res.setHeader('Cache-Control', 'no-store');
  const fail = (error: AdminError) => json(res, STATUS[error], { error });
  if (req.method !== 'POST') return json(res, 405, { error: 'invalid' });
  // Formulare fremder Seiten können weder JSON noch unsere Herkunft vortäuschen.
  if (!sameOrigin(req) || !req.headers['content-type']?.startsWith('application/json')) return fail('denied');
  const { cookie } = req.headers;
  const me = await accounts.of(cookie);
  const admin = me?.role === 'admin' && !me.blocked;
  // Die Verwaltung gehört zum Konto. Das Passwort allein genügt nur ohne Datenbank, denn dort gibt es keine Konten.
  const boss: Boss = { owner: owner.check(cookie) && (admin || !accounts.enabled), me };
  if (!boss.owner && !admin) {
    if (me) audit.add({ kind: 'denied', by: { account: me.id, name: me.username }, detail: { what: 'admin' } });
    return fail('denied');
  }
  const run = Object.hasOwn(actions(deps), action) ? actions(deps)[action as AdminAction] : null;
  const input = await readJson(req);
  if (!run || !input) return fail('invalid');
  try {
    const answer = await run(input, boss);
    if ('error' in answer) return fail(answer.error);
    json(res, 200, answer);
  } catch (error) {
    console.error('Adminpanel:', error instanceof Error ? error.message : error);
    fail('offline');
  }
}

function actions({ accounts, audit, lobbies, events, bans, switches, pictures, hands }: AdminDeps): Actions {
  const by = ({ me }: Boss): { by?: Person } => (me ? { by: { account: me.id, name: me.username } } : {});
  const person = (m: Member): Person => ({ account: m.account, name: m.name });
  const at = (lobby: Lobby) => ({ lobby: lobby.code, game: lobby.table?.game ?? lobby.game });
  const lobbyOf = (input: Input): Lobby | undefined => lobbies.get(parseCode(input.code) ?? '');
  const seatOf = (input: Input): { lobby: Lobby; member: Member } | null => {
    const lobby = lobbyOf(input);
    const member = lobby?.members.find((m) => m.id === input.member);
    return lobby && member ? { lobby, member } : null;
  };
  /** Sich selbst sperrt niemand, und Admins sperrt nur der Besitzer. So kann niemand den Besitzer aussperren. */
  const safe = (boss: Boss, { id, role }: { id: string; role: AccountView['role'] }) => id === boss.me?.id || (role === 'admin' && !boss.owner);
  const admins = async (ids: string[]): Promise<Set<string>> => {
    const all = await Promise.all(ids.map((id) => accounts.find(id).catch(() => null)));
    return new Set(all.flatMap((a) => (a?.role === 'admin' ? [a.id] : [])));
  };

  const block = async (boss: Boss, id: string, on: boolean) => {
    const target = await accounts.find(id);
    if (!target) return no('gone');
    if (on && safe(boss, target)) return no('protected');
    await accounts.setBlocked(id, on);
    if (on) {
      const seats = lobbies.all().flatMap((lobby) => lobby.members.filter((m) => m.account === id).map((member) => ({ lobby, member })));
      // Sonst ginge es im selben Browser sofort als Gast weiter.
      for (const device of [...hands.devicesOf(id), ...seats.map((s) => s.member.device)]) bans.add(device, target.username, id);
      // Erst den Grund melden, dann trennen.
      for (const { lobby, member } of seats) hands.kick(lobby, member);
      accounts.onRevoked(id);
    } else bans.liftAccount(id);
    audit.add({ kind: on ? 'block' : 'unblock', ...by(boss), to: { account: id, name: target.username } });
    return fine;
  };

  return {
    people: async (input, boss) => {
      const guests = bans.list();
      if (!accounts.enabled) return { people: [], guests };
      const rows = await accounts.search(text(input.search, 40));
      return { people: rows.map((p) => ({ ...p, avatar: pictures.face(p.id, p.avatar), protected: safe(boss, p) })), guests };
    },

    link: async (input, boss) => {
      const id = text(input.id);
      const target = await accounts.find(id);
      if (!target) return no('gone');
      // Ein Link setzt ein neues Passwort und übernimmt damit das Konto. Für andere Admins erzeugt ihn nur der Besitzer.
      if (target.role === 'admin' && !boss.owner && id !== boss.me?.id) return no('protected');
      const token = await accounts.resetToken(id);
      if (!token) return no('gone');
      audit.add({ kind: 'link', ...by(boss), to: { account: id, name: target.username } });
      return { token };
    },

    block: (input, boss) => (typeof input.on === 'boolean' ? block(boss, text(input.id), input.on) : Promise.resolve(no('invalid'))),

    friend: async (input, boss) => {
      const target = await accounts.find(text(input.id));
      if (!target) return no('gone');
      if (typeof input.on !== 'boolean' || target.role === 'admin') return no('invalid');
      const look = await accounts.setFriend(target.id, input.on);
      hands.wear(target.id, look, input.on);
      audit.add({ kind: 'friend', ...by(boss), to: { account: target.id, name: target.username }, detail: { on: input.on } });
      return fine;
    },

    /** Nur das eigene Bild. Ohne `url` zeigt es nur den Stand, mit `null` kommt der Avatar zurück. */
    picture: async (input, { me }) => {
      if (!me) return no('denied');
      if (input.url !== undefined) {
        const url = input.url === null ? null : typeof input.url === 'string' && input.url.length <= PICTURE_URL_MAX ? input.url.trim() : '';
        if (!(await pictures.set(me.id, url))) return no('noPicture');
        audit.add({ kind: 'picture', by: { account: me.id, name: me.username }, detail: { on: url !== null } });
        hands.broadcastAll();
      }
      return pictures.of(me.id);
    },

    /** Hebt die Sperre eines Browsers auf. */
    guest: async (input, boss) => {
      const ban = bans.lift(text(input.id));
      if (!ban) return no('gone');
      audit.add({ kind: 'unblock', ...by(boss), to: { account: null, name: ban.name } });
      return fine;
    },

    tables: async (_, boss) => {
      const open = lobbies.all();
      const ids = [...new Set(open.flatMap((l) => l.members.flatMap((m) => m.account ?? [])))];
      const bosses = boss.owner ? new Set<string>() : await admins(ids);
      const rows = open.map((lobby): TableRow => ({
        code: lobby.code,
        game: lobby.table?.game ?? lobby.game,
        running: !!lobby.table,
        event: lobby.event?.title ?? null,
        people: lobby.members.map((m) => ({
          id: m.id,
          name: m.name,
          avatar: pictures.face(m.account, m.avatar),
          role: m.role,
          host: m.id === lobby.hostId,
          connected: m.connected,
          guest: m.account === null,
          silenced: m.silenced,
          protected: m.account !== null && (m.account === boss.me?.id || bosses.has(m.account)),
        })),
      }));
      return { tables: rows.sort((a, b) => b.people.length - a.people.length) };
    },

    kick: async (input, boss) => {
      const seat = seatOf(input);
      if (!seat) return no('gone');
      const { lobby, member } = seat;
      if (input.block === true) {
        if (member.account) return block(boss, member.account, true);
        bans.add(member.device, member.name);
        audit.add({ kind: 'block', ...at(lobby), ...by(boss), to: person(member) });
      } else audit.add({ kind: 'kicked', ...at(lobby), ...by(boss), to: person(member) });
      hands.kick(lobby, member);
      if (input.block === true) hands.cut(member.device);
      return fine;
    },

    close: async (input, boss) => {
      const lobby = lobbyOf(input);
      if (!lobby) return no('gone');
      audit.add({ kind: 'closed', ...at(lobby), ...by(boss) });
      hands.close(lobby);
      return fine;
    },

    /** Nur Öffentliches. Dass jemand geflüstert hat, erfahren Admins nicht. */
    chat: async (input, boss) => {
      const lobby = lobbyOf(input);
      if (!lobby) return no('gone');
      audit.add({ kind: 'chatRead', ...at(lobby), ...by(boss) });
      const messages = lobby.chat.filter((m) => !m.to).map(({ id, at, from, name, text }): PublicMessage => ({ id, at, from, name, text }));
      return { messages };
    },

    silence: async (input, boss) => {
      const seat = seatOf(input);
      if (!seat || typeof input.on !== 'boolean') return no(seat ? 'invalid' : 'gone');
      lobbies.silence(seat.lobby, seat.member.id, input.on);
      audit.add({ kind: 'silenced', ...at(seat.lobby), ...by(boss), to: person(seat.member), detail: { on: input.on } });
      return fine;
    },

    erase: async (input, boss) => {
      const lobby = lobbyOf(input);
      const message = lobby && lobbies.erase(lobby, text(input.message));
      if (!message) return no('gone');
      const author = [...lobby.members, ...lobby.gone].find((m) => m.id === message.from);
      audit.add({ kind: 'erased', ...at(lobby), ...by(boss), to: { account: author?.account ?? null, name: message.name } });
      hands.rechat(lobby);
      return fine;
    },

    events: async () => ({ events: events.enabled ? await events.recent() : [] }),

    event: async (input, boss) => {
      const code = parseEventCode(input.code);
      const event = code && (await events.find(code));
      if (!event) return no('gone');
      const type = input.type;
      if (type !== 'finish' && type !== 'cancel') return no('invalid');
      const result = events.act(event, { account: boss.me?.id ?? null, admin: true, player: null }, { type });
      if (!result.ok) return no('invalid');
      audit.add({ kind: 'evening', game: event.game, ...by(boss), detail: { what: type, code: event.code } });
      return fine;
    },

    switches: async () => ({ off: switches.off() }),

    switch: async (input, boss) => {
      const name = SWITCHES.find((s) => s === input.name);
      if (!name || typeof input.on !== 'boolean') return no('invalid');
      await switches.set(name, input.on);
      audit.add({ kind: 'switched', ...by(boss), detail: { name, on: input.on } });
      return fine;
    },

    log: async (input) => {
      if (!accounts.enabled) return { rows: [], more: false };
      const { skip, kinds } = input;
      if (typeof skip !== 'number' || !Number.isSafeInteger(skip) || skip < 0 || skip > 100_000 || !Array.isArray(kinds)) return no('invalid');
      // Was noch nicht geschrieben ist, soll auch schon dastehen.
      await audit.flush();
      const wanted = AUDIT_KINDS.filter((k): k is AuditKind => kinds.includes(k));
      const rows = await accounts.log({ person: text(input.person, 40), lobby: text(input.lobby, 10).toUpperCase(), kinds: wanted, skip });
      return { rows: rows.slice(0, LOG_PAGE), more: rows.length > LOG_PAGE };
    },
  };
}
