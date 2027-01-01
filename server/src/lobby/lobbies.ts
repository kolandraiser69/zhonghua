import {
  MAX_CHIP_GIFT,
  MAX_PLAYERS,
  MAX_SPECTATORS,
  PHOTO_EACH,
  START_CHIPS,
  type ErrorCode,
  type GameId,
  type LobbyView,
  type Profile,
  type Result,
  type Role,
  type TableView,
} from 'shared';
import { GAME_MODULES, type Ctx, type Step } from 'shared/games';
import { Scorer, type MatchReport } from './matches.ts';
import { newCode, newId, newPhotoId, newToken, random } from '../random.ts';

/** So lange darf der Host kurz weg sein, bevor jemand nachrückt. */
export const HOST_GRACE_MS = 20_000;
/** So lange bleibt eine Lobby ohne verbundene Person bestehen. */
export const EMPTY_LOBBY_MS = 30 * 60_000;
export const MAX_LOBBIES = 200;
/** Offene Lobbys pro Anschluss, sonst könnte eine Person alle Plätze belegen. */
export const MAX_LOBBIES_EACH = 10;
/** Alle Bilder aller Lobbys zusammen. Der Server hat 512 MB. */
export const MAX_PHOTO_BYTES = 96_000_000;

export interface Member extends Profile {
  id: string;
  token: string;
  /** Konto dieser Person, `null` bei Gästen. Geht nicht an andere. */
  account: string | null;
  role: Role;
  chips: number;
  connected: boolean;
  disconnectedAt: number;
}

export interface Lobby {
  code: string;
  /** Anschluss, von dem aus die Lobby eröffnet wurde. Verlässt den Server nie. */
  from: string;
  version: number;
  hostId: string;
  game: GameId | null;
  /** Laufendes Spiel. Den Zustand deutet nur das Spielmodul. */
  table: { game: GameId; state: unknown; scorer: Scorer } | null;
  /** In Beitrittsreihenfolge. */
  members: Member[];
  emptySince: number | null;
  /** Bilder zum laufenden Spiel, nur im Arbeitsspeicher. */
  photos: Map<string, { by: string; data: Buffer }>;
}

const fail = (error: ErrorCode): { ok: false; error: ErrorCode } => ({ ok: false, error });
const done: Result = { ok: true, data: null };

/** Verwaltet alle Lobbys im Arbeitsspeicher. Kennt weder Netzwerk noch Spielregeln. */
export class Lobbies {
  private readonly byCode = new Map<string, Lobby>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly report: (match: MatchReport) => void = () => undefined,
  ) {}

  get(code: string): Lobby | undefined {
    return this.byCode.get(code);
  }

  create(profile: Profile, from: string, account: string | null = null): Result<{ lobby: Lobby; member: Member }> {
    const mine = [...this.byCode.values()].filter((l) => l.from === from).length;
    if (this.byCode.size >= MAX_LOBBIES || mine >= MAX_LOBBIES_EACH) return fail('lobbyFull');
    let code = newCode();
    while (this.byCode.has(code)) code = newCode();
    const member = this.newMember(profile, 'player', account);
    const lobby: Lobby = {
      code,
      from,
      version: 1,
      hostId: member.id,
      game: null,
      table: null,
      members: [member],
      emptySince: null,
      photos: new Map(),
    };
    this.byCode.set(code, lobby);
    return { ok: true, data: { lobby, member } };
  }

  /** Setzt an den Tisch, solange Platz ist, sonst zu den Zuschauern. */
  join(code: string, profile: Profile, account: string | null = null): Result<{ lobby: Lobby; member: Member }> {
    const lobby = this.byCode.get(code);
    if (!lobby) return fail('lobbyNotFound');
    const role = (['player', 'spectator'] as const).find((r) => hasRoom(lobby, r));
    if (!role) return fail('lobbyFull');
    const member = this.newMember(profile, role, account);
    lobby.members.push(member);
    this.changed(lobby);
    return { ok: true, data: { lobby, member } };
  }

  resume(code: string, token: string, account: string | null = null): Result<{ lobby: Lobby; member: Member }> {
    const lobby = this.byCode.get(code);
    if (!lobby) return fail('lobbyNotFound');
    const member = lobby.members.find((m) => m.token === token);
    if (!member) return fail('seatLost');
    member.connected = true;
    member.account = account;
    this.changed(lobby);
    return { ok: true, data: { lobby, member } };
  }

  disconnect(lobby: Lobby, memberId: string): void {
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return;
    member.connected = false;
    member.disconnectedAt = this.now();
    this.changed(lobby);
  }

  leave(lobby: Lobby, memberId: string): void {
    this.remove(lobby, memberId);
  }

  /** Geht jederzeit, auch mitten im Spiel. Das Spiel selbst merkt davon nichts. */
  setProfile(lobby: Lobby, memberId: string, { name, avatar }: Profile): Result {
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return fail('seatLost');
    if (!name) return fail('nameNeeded');
    Object.assign(member, { name, avatar });
    lobby.version++;
    return done;
  }

  setRole(lobby: Lobby, memberId: string, role: Role): Result {
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return fail('seatLost');
    if (member.role === role) return done;
    if (!hasRoom(lobby, role)) return fail('noSeatFree');
    member.role = role;
    this.changed(lobby);
    return done;
  }

  setGame(lobby: Lobby, byId: string, game: GameId): Result {
    if (lobby.hostId !== byId || lobby.table) return fail('notAllowed');
    lobby.game = game;
    this.changed(lobby);
    return done;
  }

  startGame(lobby: Lobby, byId: string, input: unknown): Result {
    if (lobby.hostId !== byId || lobby.table || !lobby.game) return fail('notAllowed');
    const module = GAME_MODULES[lobby.game];
    const options = module?.parseOptions(input);
    if (!module || !options) return fail('cannotStart');
    const step = module.start(options, this.ctx(lobby));
    if (!step) return fail('cannotStart');
    lobby.table = { game: lobby.game, state: null, scorer: new Scorer(lobby.game, this.now()) };
    this.apply(lobby, step);
    lobby.version++;
    return done;
  }

  /** `key` stammt aus der Sicht, auf die sich der Zug bezieht. */
  /** Mit `relay` genügt den anderen ein kleiner Nachtrag statt des ganzen Stands. */
  move(lobby: Lobby, byId: string, key: string, input: unknown): Result<{ relay: unknown } | null> {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return fail('stale');
    if (module.key(lobby.table.state) !== key) return fail('stale');
    const move = module.parseMove(input);
    const step = move === null ? null : module.move(lobby.table.state, byId, move, this.ctx(lobby));
    if (!step) return fail('illegal');
    this.apply(lobby, step);
    lobby.version++;
    const relay = module.relay?.(move) ?? null;
    return relay === null ? done : { ok: true, data: { relay } };
  }

  endGame(lobby: Lobby, byId: string): Result {
    if (lobby.hostId !== byId || !lobby.table) return fail('notAllowed');
    const { game, state } = lobby.table;
    const payouts = GAME_MODULES[game]?.close?.(state);
    if (payouts) this.apply(lobby, { state, payouts });
    this.closeTable(lobby);
    lobby.table = null;
    lobby.photos.clear();
    this.changed(lobby);
    return done;
  }

  /** Wer gerade Bilder hochladen oder löschen darf, weist sich mit dem Token des Platzes aus. */
  private photographer(code: string, token: string): { lobby: Lobby; member: Member } | null {
    const lobby = this.byCode.get(code);
    const member = lobby?.members.find((m) => m.token === token);
    const module = lobby?.table && GAME_MODULES[lobby.table.game];
    if (!lobby?.table || member?.role !== 'player' || !module?.takesPhotos?.(lobby.table.state)) return null;
    return { lobby, member };
  }

  addPhoto(code: string, token: string, data: Buffer): Lobby | null {
    const found = this.photographer(code, token);
    if (!found) return null;
    const { lobby, member } = found;
    if ([...lobby.photos.values()].filter((p) => p.by === member.id).length >= PHOTO_EACH) return null;
    let bytes = data.length;
    for (const other of this.byCode.values()) for (const p of other.photos.values()) bytes += p.data.length;
    if (bytes > MAX_PHOTO_BYTES) return null;
    lobby.photos.set(newPhotoId(), { by: member.id, data });
    this.changed(lobby);
    return lobby;
  }

  dropPhoto(code: string, token: string, id: string): Lobby | null {
    const found = this.photographer(code, token);
    if (!found || found.lobby.photos.get(id)?.by !== found.member.id) return null;
    found.lobby.photos.delete(id);
    this.changed(found.lobby);
    return found.lobby;
  }

  /** Die Kennung ist geheim und steht nur in den Sichten dieser Lobby. */
  photo(id: string): Buffer | null {
    for (const lobby of this.byCode.values()) {
      const photo = lobby.photos.get(id);
      if (photo) return photo.data;
    }
    return null;
  }

  /** Wann das Spiel von selbst weitergeht, zum Beispiel wenn die Zugzeit abläuft. */
  wakeAt(lobby: Lobby): number | null {
    return (lobby.table && GAME_MODULES[lobby.table.game]?.wakeAt(lobby.table.state)) ?? null;
  }

  wake(lobby: Lobby): void {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return;
    this.apply(lobby, module.wake(lobby.table.state, this.ctx(lobby)));
    lobby.version++;
  }

  /** Der Host gibt den Platz einer getrennten Person frei. */
  release(lobby: Lobby, byId: string, memberId: string): Result {
    if (lobby.hostId !== byId || byId === memberId) return fail('notAllowed');
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return fail('invalid');
    if (member.connected) return fail('stillConnected');
    this.remove(lobby, memberId);
    return done;
  }

  /** `byOwner` kommt aus der Anmeldung am Server, nie aus der Nachricht des Clients. */
  giveChips(lobby: Lobby, byOwner: boolean, memberId: string, amount: number): Result {
    if (!byOwner) return fail('notAllowed');
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_CHIP_GIFT) return fail('invalid');
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member || !Number.isSafeInteger(member.chips + amount)) return fail('invalid');
    member.chips += amount;
    this.changed(lobby);
    return done;
  }

  /** Regelmäßig aufrufen. Liefert Lobbys, deren Host gewechselt hat. */
  sweep(): Lobby[] {
    const now = this.now();
    const updated: Lobby[] = [];
    for (const lobby of this.byCode.values()) {
      if (lobby.emptySince !== null) {
        if (now - lobby.emptySince >= EMPTY_LOBBY_MS) {
          this.closeTable(lobby);
          this.byCode.delete(lobby.code);
        }
        continue;
      }
      const host = lobby.members.find((m) => m.id === lobby.hostId);
      if (host && (host.connected || now - host.disconnectedAt < HOST_GRACE_MS)) continue;
      if (this.promote(lobby)) {
        this.changed(lobby);
        updated.push(lobby);
      }
    }
    return updated;
  }

  view(lobby: Lobby, memberId: string, isOwner: boolean): LobbyView {
    return {
      code: lobby.code,
      version: lobby.version,
      youId: memberId,
      hostId: lobby.hostId,
      game: lobby.game,
      table: this.tableView(lobby, memberId),
      now: this.now(),
      canGiveChips: isOwner,
      members: lobby.members.map(({ id, name, avatar, role, connected, chips }) => ({
        id,
        name,
        avatar,
        role,
        connected,
        chips,
      })),
    };
  }

  private tableView(lobby: Lobby, memberId: string): TableView | null {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return null;
    const { game, state } = lobby.table;
    return { game, key: module.key(state), view: module.view(state, memberId) } as TableView;
  }

  private ctx(lobby: Lobby): Ctx {
    const seats = lobby.members.map(({ id, role, connected, chips }) => ({
      id,
      role,
      connected,
      chips,
      host: id === lobby.hostId,
    }));
    const photos = [...lobby.photos].map(([id, { by }]) => ({ id, by }));
    return { now: this.now(), random, seats, photos };
  }

  private apply(lobby: Lobby, step: Step<unknown>): void {
    if (!lobby.table) return;
    lobby.table.state = step.state;
    for (const [id, change] of Object.entries(step.payouts ?? {})) {
      const member = lobby.members.find((m) => m.id === id);
      if (member) member.chips += change;
    }
    const { scorer } = lobby.table;
    const match = scorer.follow(lobby.members, () => this.tableView(lobby, '')!, step.payouts ?? {}, this.now());
    if (match) this.report(match);
  }

  /** Meldet, was an Chips gewonnen und verloren wurde. Auch beim Herunterfahren des Servers. */
  private closeTable(lobby: Lobby): void {
    const match = lobby.table?.scorer.close(this.now());
    if (match) this.report(match);
  }

  closeAll(): void {
    for (const lobby of this.byCode.values()) this.closeTable(lobby);
  }

  private newMember({ name, avatar }: Profile, role: Role, account: string | null): Member {
    return {
      id: newId(),
      token: newToken(),
      account,
      name,
      avatar,
      role,
      chips: START_CHIPS,
      connected: true,
      disconnectedAt: 0,
    };
  }

  private remove(lobby: Lobby, memberId: string): void {
    lobby.members = lobby.members.filter((m) => m.id !== memberId);
    if (lobby.members.length === 0) {
      this.closeTable(lobby);
      this.byCode.delete(lobby.code);
      return;
    }
    if (lobby.hostId === memberId) this.promote(lobby);
    this.changed(lobby);
  }

  /** Nächster Host: verbunden vor getrennt, Spieler vor Zuschauer, dann Beitrittsreihenfolge. */
  private promote(lobby: Lobby): boolean {
    const rank = (m: Member) => (m.connected ? 0 : 2) + (m.role === 'player' ? 0 : 1);
    const next = [...lobby.members].sort((a, b) => rank(a) - rank(b))[0];
    if (!next || next.id === lobby.hostId) return false;
    lobby.hostId = next.id;
    return true;
  }

  private changed(lobby: Lobby): void {
    lobby.version++;
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (lobby.table && module) this.apply(lobby, module.sync(lobby.table.state, this.ctx(lobby)));
    if (lobby.members.some((m) => m.connected)) lobby.emptySince = null;
    else lobby.emptySince ??= this.now();
  }
}

function hasRoom(lobby: Lobby, role: Role): boolean {
  const limit = role === 'player' ? MAX_PLAYERS : MAX_SPECTATORS;
  return lobby.members.filter((m) => m.role === role).length < limit;
}
