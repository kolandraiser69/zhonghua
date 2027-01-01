import { createHash } from 'node:crypto';
import {
  EVENT_CHESS,
  EVENT_CODE_LENGTH,
  EVENT_MAX,
  EVENT_MIN,
  KNOCKOUT_GAMES,
  swissLimit,
  type ErrorCode,
  type EventAction,
  type EventCard,
  type EventGame,
  type EventInput,
  type EventMatchView,
  type EventRow,
  type EventStatus,
  type EventView,
  type GameId,
  type Profile,
  type Result,
} from 'shared';
import type { Face } from '../account/pictures.ts';
import type { Entry, Lobbies, Lobby, Visitor } from '../lobby/lobbies.ts';
import type { MatchReport } from '../lobby/matches.ts';
import { newCode, newId, newToken, random } from '../random.ts';
import type { EventStore } from './store.ts';
import * as cup from './tournament.ts';

interface Player {
  id: string;
  name: string;
  avatar: string;
  account: string | null;
  /** Nur der Fingerabdruck. Das Token selbst kennt allein der Browser. */
  token: string | null;
  out: boolean;
}
export interface EventData {
  title: string;
  game: GameId;
  mode: EventInput['mode'];
  setting: number;
  hostName: string;
  players: Player[];
  rounds: cup.Match[][];
  totalRounds: number;
  games: EventGame[];
}
export interface GameEvent extends EventData {
  code: string;
  hostId: string | null;
  startsAt: number;
  status: EventStatus;
}
/** Wer gerade auf einen Abend schaut. */
export interface Viewer {
  account: string | null;
  admin: boolean;
  player: string | null;
}

/** So viele offene Abende darf ein Konto haben. */
export const EVENTS_EACH = 10;
const GAMES_MAX = 200;
const AGAIN_MS = 10_000;
const RETRY_MS = 30_000;
const IDLE_MS = 60 * 60_000;
const fail = (error: ErrorCode): { ok: false; error: ErrorCode } => ({ ok: false, error });
const done: Result = { ok: true, data: null };
export const fingerprint = (token: string): string => createHash('sha256').update(token).digest('base64url');

/** Startoptionen für eine Paarung. `first` macht den ersten Zug. */
export function matchOptions(game: GameId, setting: number, first: string, second: string): object {
  if (game === 'chess') return { white: first, black: second, minutes: setting, increment: EVENT_CHESS[setting as keyof typeof EVENT_CHESS], shuffled: false };
  if (game === 'go') return { black: first, white: second, size: setting, komi: 7.5 };
  if (game === 'shogi') return { sente: first, gote: second };
  return game === 'connect' || game === 'ships' ? { first, second } : { white: first, black: second };
}

/** Spieleabende und Turniere. Geplante liegen in der Datenbank, offene zusätzlich im Arbeitsspeicher. */
export class Events {
  private readonly byCode = new Map<string, { event: GameEvent; usedAt: number }>();
  private readonly loading = new Map<string, Promise<GameEvent | null>>();
  /** Tisch zu jeder Paarung, beim offenen Abend unter `''`. */
  private readonly tables = new Map<string, string>();
  private readonly seen = new Map<string, string>();
  private readonly dirty = new Set<string>();
  private writing: Promise<void> = Promise.resolve();
  private retry: NodeJS.Timeout | null = null;
  /** Der Abend hat sich geändert, alle Zuschauenden brauchen eine neue Sicht. `null`: gelöscht. */
  onChange: (code: string, event: GameEvent | null) => void = () => undefined;
  /** An diesem Tisch hat sich von außen etwas geändert. */
  onTable: (lobby: Lobby) => void = () => undefined;

  face: Face = (_, avatar) => avatar;

  constructor(
    private readonly lobbies: Lobbies,
    /** Ohne Datenbank gibt es keine Abende, denn ein Neustart würde sie löschen. */
    private readonly store: EventStore | null,
    private readonly now: () => number = Date.now,
  ) {
    lobbies.onFinished = (lobby, report) => this.finished(lobby, report);
  }

  get enabled(): boolean {
    return this.store !== null;
  }

  async find(code: string): Promise<GameEvent | null> {
    const known = this.byCode.get(code);
    if (known) {
      known.usedAt = this.now();
      return known.event;
    }
    if (!this.store) return null;
    let loading = this.loading.get(code);
    if (!loading) {
      loading = this.store
        .load(code)
        .then((event) => {
          if (event) this.byCode.set(code, { event, usedAt: this.now() });
          return event;
        })
        .finally(() => this.loading.delete(code));
      this.loading.set(code, loading);
    }
    return loading;
  }

  async create(host: string, input: EventInput, profile: Profile): Promise<Result<{ code: string; token: string }>> {
    if (!this.store) return fail('eventsOff');
    if (!profile.name) return fail('nameNeeded');
    if ((await this.store.openOf(host)) >= EVENTS_EACH) return fail('tooManyEvents');
    let code = newCode(EVENT_CODE_LENGTH);
    while (await this.find(code)) code = newCode(EVENT_CODE_LENGTH);
    const event: GameEvent = { code, hostId: host, hostName: profile.name, status: 'planned', ...input, players: [], rounds: [], totalRounds: 0, games: [] };
    this.byCode.set(code, { event, usedAt: this.now() });
    const joined = this.join(event, { account: host, admin: false, player: null }, profile);
    if (!joined.ok) return joined;
    await this.flush();
    // Steht der Abend nicht in der Datenbank, wäre er nach dem nächsten Neustart weg.
    if (this.dirty.has(code)) {
      this.dirty.delete(code);
      this.byCode.delete(code);
      return fail('eventsOff');
    }
    return { ok: true, data: { code, token: joined.data.token } };
  }

  async list(account: string | null, codes: string[]): Promise<EventCard[]> {
    return this.cards((await this.store?.list(account, codes)) ?? []);
  }

  async recent(): Promise<EventCard[]> {
    await this.flush();
    return this.cards((await this.store?.recent()) ?? []);
  }

  private cards(rows: GameEvent[]): EventCard[] {
    return rows.map((row) => {
      const { code, title, game, mode, startsAt, status, players } = this.byCode.get(row.code)?.event ?? row;
      return { code, title, game, mode, startsAt, status, players: players.filter((p) => !p.out).length };
    });
  }

  /** Konto vor Token: So findet man sich auch auf einem anderen Gerät wieder. */
  whoIs(event: GameEvent, account: string | null, token: string | null): string | null {
    const mine = (account && event.players.find((p) => p.account === account)) || (token && event.players.find((p) => p.token === fingerprint(token)));
    return mine ? mine.id : null;
  }

  private manages(event: GameEvent, { account, admin }: Viewer): boolean {
    return admin || (account !== null && account === event.hostId);
  }

  join(event: GameEvent, viewer: Viewer, profile: Profile): Result<{ token: string; player: string }> {
    if (!profile.name) return fail('nameNeeded');
    if (event.status === 'done') return fail('tooLate');
    const token = newToken();
    const old = event.players.find((p) => p.id === viewer.player);
    if (old) {
      // Ein zweites Gerät desselben Kontos lässt das erste gelten.
      if (!old.out) return fail('invalid');
      if (event.mode === 'knockout' || (event.mode === 'swiss' && event.rounds.length >= event.totalRounds)) return fail('tooLate');
      Object.assign(old, profile, { out: false, token: fingerprint(token) });
      this.changed(event);
      return { ok: true, data: { token, player: old.id } };
    }
    if (event.players.filter((p) => !p.out).length >= EVENT_MAX[event.mode]) return fail('eventFull');
    const player: Player = { id: newId(), name: profile.name, avatar: profile.avatar, account: viewer.account, token: fingerprint(token), out: false };
    if (event.status === 'running') {
      const late =
        event.mode === 'knockout'
          ? cup.joinKnockout(event.rounds, player.id, (m) => this.live(event, m))
          : event.mode === 'open' || event.rounds.length < event.totalRounds;
      if (!late) return fail('tooLate');
    }
    event.players.push(player);
    this.changed(event);
    return { ok: true, data: { token, player: player.id } };
  }

  /** Vor dem Beginn verschwindet die Person ganz, danach verliert sie ihr offenes Spiel und wird nicht mehr gepaart. */
  leave(event: GameEvent, playerId: string | null): Result {
    const player = event.players.find((p) => p.id === playerId && !p.out);
    if (!player || event.status === 'done') return fail('notAllowed');
    if (event.status === 'planned') event.players = event.players.filter((p) => p !== player);
    else player.out = true;
    this.settle(event);
    return done;
  }

  act(event: GameEvent, viewer: Viewer, action: EventAction): Result {
    if (!this.manages(event, viewer)) return fail('notAllowed');
    if (action.type === 'cancel') {
      this.drop(event.code);
      return done;
    }
    if (action.type === 'remove') return this.leave(event, action.player);
    if (action.type === 'result') return this.setResult(event, action.match, action.winner);
    if (event.status === 'done') return fail('notAllowed');
    const ids = event.players.filter((p) => !p.out).map((p) => p.id);
    if (action.type === 'start') {
      if (event.status !== 'planned' || ids.length < EVENT_MIN[event.mode]) return fail('cannotStart');
      if (event.mode === 'swiss') {
        if (!Number.isInteger(action.rounds) || action.rounds < 1 || action.rounds > swissLimit(ids.length)) return fail('invalid');
        event.totalRounds = action.rounds;
        event.rounds = [cup.swissRound(ids, [], random)!];
      } else if (event.mode === 'knockout') {
        event.rounds = cup.knockout(ids, random);
        event.totalRounds = event.rounds.length;
      }
      event.status = 'running';
    } else if (event.status !== 'running') return fail('notAllowed');
    else if (action.type === 'next') {
      if (!this.canNext(event)) return fail('notAllowed');
      const round = ids.length >= 2 ? cup.swissRound(ids, event.rounds, random) : null;
      // Gibt es keine neue Paarung mehr, ist das Turnier zu Ende.
      if (round) event.rounds.push(round);
      else this.close(event);
    } else this.close(event);
    this.settle(event);
    return done;
  }

  private canNext({ status, mode, rounds, totalRounds }: GameEvent): boolean {
    return status === 'running' && mode === 'swiss' && rounds.length < totalRounds && rounds.at(-1)!.every((m) => m.result);
  }

  private setResult(event: GameEvent, matchId: string, winner: string): Result {
    const match = this.matchOf(event, matchId);
    if (event.mode === 'open' || event.status === 'planned' || !match || !this.editable(event, match)) return fail('notAllowed');
    if (winner === 'open') {
      if (event.status === 'done' || [match.a, match.b].some((id) => this.isOut(event, id))) return fail('notAllowed');
      match.result = null;
      match.draws = 0;
      // Der alte Tisch zeigt noch das alte Ergebnis, das neue Spiel bekommt einen eigenen.
      this.endTable(event, match.id);
    } else if (winner === 'draw') {
      if (event.mode === 'knockout') return fail('notAllowed');
      match.result = { winner: null, how: 'host' };
    } else if (winner === match.a || winner === match.b) match.result = { winner, how: 'host' };
    else return fail('invalid');
    this.settle(event);
    return done;
  }

  /** Setzt an den Tisch einer Paarung, oder ohne Paarung an den gemeinsamen. Öffnet ihn, wenn es ihn noch nicht gibt. */
  seat(event: GameEvent, viewer: Viewer, matchId: string | null, profile: Profile, visitor: Visitor): Result<Entry> {
    if (event.status !== 'running') return fail('notAllowed');
    const player = event.players.find((p) => p.id === viewer.player && !p.out) ?? null;
    const who = { ...profile, name: profile.name || player?.name || '' };
    if (!who.name) return fail('nameNeeded');
    if (event.mode === 'open') {
      if (!player || matchId !== null) return fail('notAllowed');
      const lobby = this.table(event, '') ?? this.openTable(event, '', () => this.lobbies.openTable(event.game, { code: event.code, title: event.title, match: null }));
      return lobby ? this.lobbies.takeSeat(lobby, player.id, { plays: true, leads: this.manages(event, viewer) }, who, visitor) : fail('lobbyFull');
    }
    const match = matchId === null ? null : this.matchOf(event, matchId);
    if (!match?.a || !match.b) return fail('notAllowed');
    const plays = player !== null && (player.id === match.a || player.id === match.b) && !match.result;
    let lobby = this.table(event, match.id);
    if (!lobby && plays) {
      const [a, b] = event.mode === 'knockout' && random(2) ? [match.b, match.a] : [match.a, match.b];
      const names: [string, string] = [this.nameOf(event, a), this.nameOf(event, b)];
      lobby = this.openTable(event, match.id, () =>
        this.lobbies.openTable(event.game, {
          code: event.code,
          title: event.title,
          match: { id: match.id, players: [a, b], names, over: false, againAt: null, options: (first, second) => matchOptions(event.game, event.setting, first, second) },
        }),
      );
      if (!lobby) return fail('lobbyFull');
    }
    if (!lobby) return fail('lobbyNotFound');
    return this.lobbies.takeSeat(lobby, player?.id ?? null, { plays, leads: false }, who, visitor);
  }

  /** Jemand hat sich gesetzt, ist gegangen oder das Spiel hat begonnen. Züge allein ändern hier nichts. */
  lobbyChanged(lobby: Lobby): void {
    const known = lobby.event && this.byCode.get(lobby.event.code);
    if (!known) return;
    const state = [!!lobby.table, lobby.event?.match?.over, ...lobby.members.map((m) => `${m.player}${m.connected}${m.role}`)].join();
    if (this.seen.get(lobby.code) === state) return;
    this.seen.set(lobby.code, state);
    known.usedAt = this.now();
    this.onChange(known.event.code, known.event);
  }

  /** Ein Tisch meldet sein Ergebnis. */
  private finished(lobby: Lobby, report: MatchReport): void {
    const event = lobby.event && this.byCode.get(lobby.event.code)?.event;
    if (!event || event.status !== 'running') return;
    const people = report.seats.flatMap((s) => {
      const id = this.lobbies.playerAt(lobby, s.id);
      return id ? [{ id, result: s.result }] : [];
    });
    const link = lobby.event!.match;
    if (!link) {
      const winners = people.filter((p) => p.result === 'win').map((p) => p.id);
      if (people.length < 2) return;
      event.games = [{ game: report.game, at: report.endedAt, players: people.map((p) => p.id), winners }, ...event.games].slice(0, GAMES_MAX);
      return this.changed(event);
    }
    const match = this.matchOf(event, link.id);
    if (!match || match.result || this.tables.get(`${event.code}:${match.id}`) !== lobby.code) return;
    const winner = people.find((p) => p.result === 'win')?.id ?? null;
    if (winner) match.result = { winner, how: 'played' };
    else if (event.mode === 'swiss') match.result = { winner: null, how: 'played' };
    else if (++match.draws >= KNOCKOUT_GAMES) match.result = { winner: random(2) ? match.a : match.b, how: 'lot' };
    else {
      link.againAt = this.now() + AGAIN_MS;
      return this.changed(event);
    }
    link.over = true;
    this.settle(event);
  }

  /** Zieht alle Folgen nach: kampflose Siege, nächste Runde im Baum, Tische schließen, Turnierende. */
  private settle(event: GameEvent): void {
    if (event.status !== 'planned' && event.mode !== 'open') {
      const out = new Set(event.players.filter((p) => p.out).map((p) => p.id));
      if (event.mode === 'knockout') cup.settleKnockout(event.rounds, out);
      else cup.settleSwiss(event.rounds, out);
      for (const match of event.rounds.flat()) if (match.result) this.endTable(event, match.id, true);
      if (event.rounds.length === event.totalRounds && event.rounds.at(-1)!.every((m) => m.result)) event.status = 'done';
    }
    this.changed(event);
  }

  private close(event: GameEvent): void {
    event.status = 'done';
    for (const match of event.rounds.flat()) this.endTable(event, match.id);
  }

  private endTable(event: GameEvent, matchId: string, keep = false): void {
    const key = `${event.code}:${matchId}`;
    const lobby = this.table(event, matchId);
    if (!keep) this.tables.delete(key);
    if (!lobby?.event?.match || lobby.event.match.over) return;
    this.lobbies.endMatch(lobby);
    this.onTable(lobby);
  }

  private table(event: GameEvent, matchId: string): Lobby | undefined {
    const lobby = this.lobbies.get(this.tables.get(`${event.code}:${matchId}`) ?? '');
    return lobby?.event?.code === event.code ? lobby : undefined;
  }
  private openTable(event: GameEvent, matchId: string, open: () => Lobby | null): Lobby | undefined {
    const lobby = open() ?? undefined;
    if (lobby) this.tables.set(`${event.code}:${matchId}`, lobby.code);
    return lobby;
  }
  private live(event: GameEvent, match: cup.Match): boolean {
    const lobby = this.table(event, match.id);
    return !!lobby?.table && !lobby.event?.match?.over;
  }
  private matchOf(event: GameEvent, id: string): cup.Match | undefined {
    return event.rounds.flat().find((m) => m.id === id);
  }
  private nameOf(event: GameEvent, id: string): string {
    return event.players.find((p) => p.id === id)?.name ?? '';
  }
  private isOut(event: GameEvent, id: string | null): boolean {
    return !!event.players.find((p) => p.id === id)?.out;
  }
  private editable(event: GameEvent, match: cup.Match): boolean {
    return event.mode !== 'open' && cup.editable(event.mode, event.rounds, match, (m) => this.live(event, m));
  }

  private ranking(event: GameEvent): EventRow[] {
    const ids = event.players.map((p) => p.id);
    if (event.mode === 'open') return cup.openTable(ids, event.games);
    return event.mode === 'swiss' ? cup.swissTable(ids, event.rounds) : event.rounds.length ? cup.knockoutTable(ids, event.rounds) : [];
  }

  view(event: GameEvent, viewer: Viewer): EventView {
    const match = (m: cup.Match): EventMatchView => {
      const lobby = m.result ? undefined : this.table(event, m.id);
      const seated = (lobby?.members ?? []).filter((x) => x.role === 'player' && x.connected && x.player).map((x) => x.player!);
      const state = m.result ? 'done' : !m.a || !m.b ? 'open' : this.live(event, m) ? 'live' : 'ready';
      return { id: m.id, a: m.a, b: m.b, state, winner: m.result?.winner ?? null, how: m.result?.how ?? null, seated, editable: event.status !== 'planned' && this.editable(event, m) };
    };
    const { code, title, game, mode, setting, startsAt, status, hostName, totalRounds, games } = event;
    return {
      code, title, game, mode, setting, startsAt, status, hostName, totalRounds,
      youId: viewer.player && event.players.some((p) => p.id === viewer.player) ? viewer.player : null,
      manages: this.manages(event, viewer),
      players: event.players.map(({ id, name, avatar, account, out }) => ({ id, name, avatar: this.face(account, avatar), out })),
      rounds: event.rounds.map((round) => round.map(match)),
      canNext: this.canNext(event),
      table: this.ranking(event),
      games: games.slice(0, 30),
    };
  }

  /** Ein Konto wird gelöscht: Offene Abende verschwinden mit ihm, in beendeten bleibt nur ein Platz ohne Namen. */
  async forget(account: string): Promise<void> {
    if (!this.store) return;
    await this.flush();
    for (const row of await this.store.list(account, [], 10_000)) {
      const event = (await this.find(row.code)) ?? row;
      if (event.hostId === account && event.status !== 'done') {
        this.drop(event.code);
        continue;
      }
      if (event.hostId === account) Object.assign(event, { hostId: null, hostName: '' });
      for (const p of event.players) if (p.account === account) Object.assign(p, { name: '', avatar: 'leer', account: null, token: null, out: true });
      this.settle(event);
    }
    await this.flush();
    if (this.dirty.size) throw new Error('Abende nicht gespeichert');
  }

  private drop(code: string): void {
    const event = this.byCode.get(code)?.event;
    if (event) this.close(event);
    this.tables.delete(`${code}:`);
    this.byCode.delete(code);
    this.onChange(code, null);
    this.dirty.add(code);
    void this.flush();
  }

  private changed(event: GameEvent): void {
    this.byCode.set(event.code, { event, usedAt: this.now() });
    this.dirty.add(event.code);
    void this.flush();
    this.onChange(event.code, event);
  }

  /** Schreibt alles Offene weg. Klappt es nicht, folgt ein neuer Versuch. */
  flush(): Promise<void> {
    this.writing = this.writing.then(async () => {
      for (const code of [...this.dirty]) {
        this.dirty.delete(code);
        const event = this.byCode.get(code)?.event;
        try {
          if (event) await this.store?.save(structuredClone(event), event.status === 'done' ? new Map(this.ranking(event).map((r) => [r.id, r.place])) : new Map());
          else await this.store?.remove(code);
        } catch (error) {
          this.dirty.add(code);
          console.error('Abend nicht gespeichert:', error instanceof Error ? error.message : error);
        }
      }
      if (this.dirty.size && !this.retry) {
        this.retry = setTimeout(() => {
          this.retry = null;
          void this.flush();
        }, RETRY_MS);
        this.retry.unref();
      }
    });
    return this.writing;
  }

  /** Vergisst, was lange niemand brauchte. In der Datenbank bleibt es. */
  sweep(watched: (code: string) => boolean): void {
    for (const [key, code] of this.tables) if (!this.lobbies.get(code)) {
      this.tables.delete(key);
      this.seen.delete(code);
    }
    for (const [code, { usedAt }] of this.byCode) {
      if (this.now() - usedAt < IDLE_MS || this.dirty.has(code) || watched(code)) continue;
      if ([...this.tables.keys()].some((key) => key.startsWith(`${code}:`))) continue;
      this.byCode.delete(code);
    }
  }
}
