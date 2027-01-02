import {
  CHAT_KEEP,
  PLAIN,
  EFFECT_MS,
  EFFECT_TABLE_MS,
  TINT_MS,
  TWIST_GAMES,
  hushed,
  mayWhisper,
  type ChatMessage,
  MAX_CHIP_GIFT,
  MAX_PLAYERS,
  MAX_SPECTATORS,
  MAX_WISHES,
  NUDGE_AFTER_MS,
  NUDGE_ANSWER_MS,
  NUDGE_EXCUSES,
  PHOTO_EACH,
  START_CHIPS,
  waitingFor,
  type EffectWish,
  type EffectsView,
  type ErrorCode,
  type GameId,
  type LobbyView,
  type Look,
  type Profile,
  type Result,
  type Role,
  type Switch,
  type TableView,
  LUCK_GAMES,
  PRANK_MS,
  ADMIN_TITLE,
  type Prank,
  type Reveal,
  type TrollView,
  type TrollWish,
} from 'shared';
import { CHIP_GAMES, GAME_MODULES, type Ctx, type Step } from 'shared/games';
import { Scorer, type MatchReport } from './matches.ts';
import { newCode, newId, newPhotoId, newToken, random } from '../random.ts';
import { Flags } from '../flags.ts';
import { Diary } from './diary.ts';
import type { Face } from '../account/pictures.ts';
import { steer, type Troll } from './troll.ts';

/** So lange darf der Host kurz weg sein, bevor jemand nachrückt. */
export const HOST_GRACE_MS = 20_000;
/** So lange bleibt eine Lobby ohne verbundene Person bestehen. */
export const EMPTY_LOBBY_MS = 30 * 60_000;
export const MAX_LOBBIES = 200;
/** Wer im Turnierspiel so lange keine Verbindung hat, verliert, wenn die andere Person da ist. */
export const FORFEIT_MS = 3 * 60_000;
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
  /** Browser und Anschluss, um denselben Menschen wiederzuerkennen. Verlassen den Server nie. */
  device: string;
  from: string;
  muted: string[];
  /** Von Admins stummgeschaltet: kann nichts schreiben, nichts zurufen und keine Effekte auslösen. */
  silenced: boolean;
  /** Letzter Effekt dieser Person. */
  effectAt: number;
  /** Kennung am Spieleabend. */
  player: string | null;
  /** Zier aus Trophäen, gehört zum Konto. */
  look: Look;
  admin: boolean;
  /** Von Admins als Freund markiert. */
  friend: boolean;
  wishes: GameId[];
}

/** Gehört ein Tisch zu einem Abend, steht hier alles, was er dafür wissen muss. */
export interface EventLink {
  code: string;
  title: string;
  /** Ein Turnierspiel. Dort gibt es keinen Host, der Server beginnt von selbst. */
  match: {
    id: string;
    /** Kennungen am Abend. Wer zuerst steht, beginnt das erste Spiel. */
    players: [string, string];
    names: [string, string];
    options: (first: string, second: string) => object;
    over: boolean;
    againAt: number | null;
  } | null;
}

/** Wer gerade an die Tür klopft. */
export interface Visitor {
  account?: string | null;
  device?: string;
  from?: string;
  look?: Look;
  admin?: boolean;
  friend?: boolean;
}

/** Auf wen das Spiel wartet und wie oft schon nachgefragt wurde. */
interface Wait {
  since: number;
  excuses: number;
  until: number | null;
}

export interface Lobby {
  code: string;
  /** Anschluss, von dem aus die Lobby eröffnet wurde. Verlässt den Server nie. */
  from: string;
  version: number;
  hostId: string;
  game: GameId | null;
  /** Laufendes Spiel. Den Zustand deutet nur das Spielmodul. */
  table: {
    game: GameId;
    state: unknown;
    scorer: Scorer;
    /** Angenommene Züge pro Person. Steckt im Schlüssel, damit jeder Zug nur einmal zählt. */
    turns: Map<string, number>;
    waits: Map<string, Wait>;
    /** Schlüssel der Stellung, zu der `waits` gehört. */
    waitKey: string;
    /** Zuschauer, die einen Eingriff ins Spiel wollen. */
    votes: Set<string>;
  } | null;
  /** In Beitrittsreihenfolge. */
  members: Member[];
  /** Wer gegangen ist. Kommt dieselbe Person zurück, gelten ihre alten Chips. */
  gone: Member[];
  /** Nur im Arbeitsspeicher, endet mit der Lobby. */
  chat: ChatMessage[];
  whisperInRound: boolean;
  /** Was Zuschauer dürfen. Beides erlaubt nur der Host. */
  effects: { calm: boolean; twists: boolean; at: number; twistAt: number; tint: EffectsView['tint'] };
  event: EventLink | null;
  /** Der geheime Trollmodus eines Admins. */
  troll: Troll | null;
  prank: { kind: Prank; until: number } | null;
  reveal: Reveal | null;
  emptySince: number | null;
  /** Bilder zum laufenden Spiel, nur im Arbeitsspeicher. */
  photos: Map<string, { by: string; data: Buffer }>;
}

/** `same`: saß schon da, `back`: war schon einmal da. */
export interface Entry {
  lobby: Lobby;
  member: Member;
  how: 'new' | 'same' | 'back';
}
/** So viele Gegangene merkt sich eine Lobby. */
const GONE_MAX = 50;

const fail = (error: ErrorCode): { ok: false; error: ErrorCode } => ({ ok: false, error });
const done: Result = { ok: true, data: null };

/** Verwaltet alle Lobbys im Arbeitsspeicher. Kennt weder Netzwerk noch Spielregeln. */
export class Lobbies {
  readonly flags = new Flags();
  /** Meme-Vorlagen aus dem Netz. `warm` holt die Liste, `ids` sagt, was da ist. */
  memes: { warm: () => void; ids: () => string[] } = { warm: () => undefined, ids: () => [] };
  private readonly byCode = new Map<string, Lobby>();
  /** Eine Partie ging zu Ende, auch ohne Konten. */
  onFinished: (lobby: Lobby, match: MatchReport) => void = () => undefined;

  /** Setzt das Profilbild eines Kontos an den Avatar, wenn es eines hat. */
  face: Face = (_, avatar) => avatar;

  constructor(
    private readonly now: () => number = Date.now,
    private readonly report: (match: MatchReport) => void = () => undefined,
    /** Hat ein Admin das abgeschaltet? */
    private readonly off: () => Switch[] = () => [],
    private readonly diary = new Diary(),
  ) {}

  get(code: string): Lobby | undefined {
    return this.byCode.get(code);
  }

  create(profile: Profile, from: string, visitor: Visitor = {}): Result<Entry> {
    const mine = [...this.byCode.values()].filter((l) => l.from === from).length;
    if (this.byCode.size >= MAX_LOBBIES || mine >= MAX_LOBBIES_EACH) return fail('lobbyFull');
    const member = this.newMember(profile, 'player', { ...visitor, from });
    const lobby = this.add({ from, hostId: member.id, members: [member] });
    return { ok: true, data: { lobby, member, how: 'new' } };
  }

  private add(more: Partial<Lobby>): Lobby {
    let code = newCode();
    while (this.byCode.has(code)) code = newCode();
    const lobby: Lobby = {
      code,
      from: '',
      version: 1,
      hostId: '',
      game: null,
      table: null,
      members: [],
      gone: [],
      chat: [],
      whisperInRound: false,
      effects: { calm: false, twists: false, at: -Infinity, twistAt: -Infinity, tint: null },
      event: null,
      troll: null,
      prank: null,
      reveal: null,
      emptySince: null,
      photos: new Map(),
      ...more,
    };
    this.byCode.set(code, lobby);
    return lobby;
  }

  /** Ein leerer Tisch für einen Abend. Die Plätze vergibt `takeSeat`. */
  openTable(game: GameId, event: EventLink): Lobby | null {
    return this.byCode.size >= MAX_LOBBIES ? null : this.add({ game, event, emptySince: this.now() });
  }

  /** Setzt jemanden vom Abend an seinen Tisch. `plays`: darf mitspielen, `leads`: leitet den offenen Abend. */
  takeSeat(lobby: Lobby, player: string | null, { plays, leads }: { plays: boolean; leads: boolean }, profile: Profile, visitor: Visitor): Result<Entry> {
    if (player === null) return this.join(lobby.code, profile, visitor);
    const same = (m: Member) => (!!visitor.account && m.account === visitor.account) || (!!visitor.device && m.device === visitor.device);
    let member = lobby.members.find((m) => m.player === player) ?? lobby.members.find((m) => m.player === null && same(m));
    const how = member ? 'same' : 'new';
    const match = lobby.event?.match;
    if (member) Object.assign(member, { ...profile, connected: true, account: visitor.account ?? null, look: visitor.look ?? PLAIN, admin: visitor.admin ?? false, friend: visitor.friend ?? false, device: visitor.device ?? '', player });
    else {
      const role = match ? (plays ? 'player' : 'spectator') : (['player', 'spectator'] as const).find((r) => hasRoom(lobby, r));
      if (!role || !hasRoom(lobby, role)) return fail('lobbyFull');
      const before = lobby.gone.find((m) => m.player === player);
      member = { ...this.newMember(profile, role, visitor), player, ...(before ? { id: before.id, chips: before.chips, muted: before.muted, silenced: before.silenced, effectAt: before.effectAt } : {}) };
      lobby.gone = lobby.gone.filter((m) => m !== before);
      lobby.members.push(member);
    }
    if (match && plays && !lobby.table) member.role = 'player';
    if (!match && (leads || !lobby.members.some((m) => m.id === lobby.hostId))) lobby.hostId = member.id;
    this.changed(lobby);
    this.beginMatch(lobby);
    return { ok: true, data: { lobby, member, how } };
  }

  /** Sitzen beide, geht es los. Nach einem Remis tauschen sie die Seiten. */
  private beginMatch(lobby: Lobby): void {
    const match = lobby.event?.match;
    if (!match || match.over || lobby.table || !lobby.game) return;
    const pair = match.players.map((id) => lobby.members.find((m) => m.player === id && m.role === 'player' && m.connected));
    const [first, second] = pair;
    if (!first || !second) return;
    this.openGame(lobby, match.options(first.id, second.id));
  }

  /** Das Ergebnis steht fest, ohne dass zu Ende gespielt wurde. */
  endMatch(lobby: Lobby): void {
    if (lobby.event?.match) Object.assign(lobby.event.match, { over: true, againAt: null });
    lobby.version++;
  }

  playerAt(lobby: Lobby, memberId: string): string | null {
    return [...lobby.members, ...lobby.gone].find((m) => m.id === memberId)?.player ?? null;
  }

  /**
   * Setzt an den Tisch, solange Platz ist, sonst zu den Zuschauern.
   * Wer mit demselben Konto oder Browser schon dort sitzt, bekommt seinen Platz statt eines zweiten.
   */
  join(code: string, profile: Profile, visitor: Visitor = {}): Result<Entry> {
    const lobby = this.byCode.get(code);
    if (!lobby) return fail('lobbyNotFound');
    const same = (m: Member) => (!!visitor.account && m.account === visitor.account) || (!!visitor.device && m.device === visitor.device);
    const seated = lobby.members.find(same);
    if (seated) {
      Object.assign(seated, { ...profile, connected: true, account: visitor.account ?? null, look: visitor.look ?? PLAIN, admin: visitor.admin ?? false, friend: visitor.friend ?? false, device: visitor.device ?? '' });
      this.changed(lobby);
      return { ok: true, data: { lobby, member: seated, how: 'same' } };
    }
    // An einem Turniertisch spielen nur die beiden vom Abend.
    const role = (['player', 'spectator'] as const).find((r) => hasRoom(lobby, r) && (r === 'spectator' || !lobby.event?.match));
    if (!role) return fail('lobbyFull');
    const fresh = this.newMember(profile, role, visitor);
    const before = lobby.gone.find(same);
    // Kennung und Chips bleiben, damit Gehen und Wiederkommen nichts einbringt. Das Token ist neu.
    const member = before ? { ...fresh, id: before.id, chips: before.chips, muted: before.muted, silenced: before.silenced, effectAt: before.effectAt, player: before.player } : fresh;
    lobby.gone = lobby.gone.filter((m) => m !== before);
    lobby.members.push(member);
    this.changed(lobby);
    return { ok: true, data: { lobby, member, how: before ? 'back' : 'new' } };
  }

  resume(code: string, token: string, { account = null, device = '', look = PLAIN, admin = false, friend = false }: Visitor = {}): Result<Entry> {
    const lobby = this.byCode.get(code);
    if (!lobby) return fail('lobbyNotFound');
    const member = lobby.members.find((m) => m.token === token);
    if (!member) return fail('seatLost');
    // Meldet sich jemand auf einem zweiten Gerät mit einem Konto an, das schon am Tisch sitzt, gilt der ältere Platz.
    if (account && lobby.members.some((m) => m !== member && m.account === account)) {
      this.remove(lobby, member.id);
      return fail('seatLost');
    }
    member.connected = true;
    member.account = account;
    member.look = look;
    member.admin = admin;
    member.friend = friend;
    member.device = device;
    this.changed(lobby);
    this.beginMatch(lobby);
    return { ok: true, data: { lobby, member, how: 'same' } };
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

  /** Zieht das Konto überall um, wo es gerade sitzt. Liefert die Tische. */
  wear(account: string, look: Look, friend?: boolean): Lobby[] {
    return this.all().filter((lobby) => {
      const mine = lobby.members.filter((m) => m.account === account);
      for (const member of mine) Object.assign(member, { look }, friend === undefined ? {} : { friend });
      if (mine.length) lobby.version++;
      return mine.length > 0;
    });
  }

  setRole(lobby: Lobby, memberId: string, role: Role): Result {
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return fail('seatLost');
    if (member.role === role) return done;
    if (lobby.event?.match) return fail('notAllowed');
    if (!hasRoom(lobby, role)) return fail('noSeatFree');
    member.role = role;
    this.changed(lobby);
    return done;
  }

  setGame(lobby: Lobby, byId: string, game: GameId): Result {
    if (lobby.hostId !== byId || lobby.table) return fail('notAllowed');
    if (this.off().includes(game)) return fail('switchedOff');
    lobby.game = game;
    if (game === 'memes') this.memes.warm();
    this.changed(lobby);
    return done;
  }

  startGame(lobby: Lobby, byId: string, input: unknown): Result {
    if (lobby.hostId !== byId || lobby.table || !lobby.game) return fail('notAllowed');
    if (this.off().includes(lobby.game)) return fail('switchedOff');
    const result = this.openGame(lobby, input);
    // Der Wunsch ist erfüllt, die anderen Hände bleiben oben.
    if (result.ok) for (const member of lobby.members) member.wishes = member.wishes.filter((g) => g !== lobby.game);
    return result;
  }

  /** Hand heben für ein Spiel. Nur ein Hinweis, wählen kann weiter nur der Host. */
  wish(lobby: Lobby, byId: string, game: GameId, on: boolean): Result {
    const member = lobby.members.find((m) => m.id === byId);
    if (!member) return fail('seatLost');
    if (lobby.event?.match) return fail('notAllowed');
    if (on && this.off().includes(game)) return fail('switchedOff');
    const rest = member.wishes.filter((g) => g !== game);
    if (on && rest.length >= MAX_WISHES) return fail('tooManyWishes');
    member.wishes = on ? [...rest, game] : rest;
    lobby.version++;
    return done;
  }

  private openGame(lobby: Lobby, input: unknown): Result {
    if (!lobby.game) return fail('cannotStart');
    const module = GAME_MODULES[lobby.game];
    const options = module?.parseOptions(input);
    if (!module || !options) return fail('cannotStart');
    const step = module.start(options, this.ctx(lobby));
    if (!step) return fail('cannotStart');
    lobby.reveal = null;
    lobby.table = { game: lobby.game, state: null, scorer: new Scorer(lobby.game, this.now()), turns: new Map(), waits: new Map(), waitKey: '', votes: new Set() };
    this.apply(lobby, step);
    this.watch(lobby);
    lobby.version++;
    return done;
  }

  /** `key` stammt aus der Sicht, auf die sich der Zug bezieht, und gilt für genau einen Zug. */
  /** Mit `relay` genügt den anderen ein kleiner Nachtrag statt des ganzen Stands. */
  move(lobby: Lobby, byId: string, key: string, input: unknown): Result<{ relay: unknown } | null> {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return fail('stale');
    if (!lobby.members.some((m) => m.id === byId)) return fail('seatLost');
    // Im Turnier zählt jede Partie einmal, auch keine Revanche.
    if (lobby.event?.match && (lobby.event.match.over || lobby.event.match.againAt !== null)) return fail('notAllowed');
    const { state, turns } = lobby.table;
    const base = module.key(state);
    if (key.slice(0, key.lastIndexOf('#')) !== base) return fail('stale');
    const move = module.parseMove(input);
    if (move === null) return fail('illegal');
    const relay = module.relay?.(move) ?? null;
    const once = relay === null && !module.repeatable?.(move);
    if (once && key !== this.keyFor(lobby, byId)) return fail('stale');
    const step = steer(lobby.table.game, lobby.troll?.luck, this.ctx(lobby), (ctx) => module.move(state, byId, move, ctx));
    if (!step) return fail('illegal');
    lobby.table.scorer.moved(byId);
    if (once) turns.set(byId, (turns.get(byId) ?? 0) + 1);
    this.apply(lobby, step);
    lobby.version++;
    this.watch(lobby, byId);
    return relay === null ? done : { ok: true, data: { relay } };
  }

  keyFor(lobby: Lobby, memberId: string): string {
    const { table } = lobby;
    return table ? `${GAME_MODULES[table.game].key(table.state)}#${table.turns.get(memberId) ?? 0}` : '';
  }

  /** Fragt bei jemandem nach, auf den alle schon lange warten. Ohne Antwort wird der Platz frei. */
  nudge(lobby: Lobby, byId: string, memberId: string): Result {
    const by = lobby.members.find((m) => m.id === byId);
    const member = lobby.members.find((m) => m.id === memberId);
    const wait = lobby.table?.waits.get(memberId);
    if (!by || !member || by === member || (by.role !== 'player' && lobby.hostId !== byId)) return fail('notAllowed');
    if (!member.connected || !wait || wait.until !== null || this.now() - wait.since < NUDGE_AFTER_MS) return fail('notAllowed');
    wait.until = this.now() + NUDGE_ANSWER_MS;
    lobby.version++;
    return done;
  }

  /** „Ich bin da“. Hilft nur ein paar Mal hintereinander, sonst könnte man ewig aufhalten. */
  here(lobby: Lobby, memberId: string): Result {
    const wait = lobby.table?.waits.get(memberId);
    if (!wait || wait.until === null) return done;
    if (this.mustMove(lobby, wait)) return fail('notAllowed');
    Object.assign(wait, { since: this.now(), excuses: wait.excuses + 1, until: null });
    lobby.version++;
    return done;
  }

  /** Wer die Nachricht liest, entscheidet `hears`. Auch wer stummgeschaltet wurde, erfährt davon nichts. */
  say(lobby: Lobby, byId: string, text: string, toId: string | null): Result<ChatMessage> {
    const by = lobby.members.find((m) => m.id === byId);
    const to = toId === null ? null : lobby.members.find((m) => m.id === toId);
    if (!by || to === undefined || to === by) return fail('invalid');
    const mayNot = this.speechless(by);
    if (mayNot) return fail(mayNot);
    const table = this.tableView(lobby, byId);
    if (hushed(table, byId)) return fail('hushed');
    // Im Turnier dürfen auch Zuschauer den Spielenden nichts einflüstern.
    const all = lobby.event?.match ? { role: 'player' } : null;
    if (to && !mayWhisper(table, lobby.whisperInRound, all ?? by, all ?? to)) return fail('noWhisper');
    const message = { id: newId(), at: this.now(), from: by.id, name: by.name, to: to && { id: to.id, name: to.name }, text };
    lobby.chat = [...lobby.chat, message].slice(-CHAT_KEEP);
    return { ok: true, data: message };
  }

  /** Ein Admin hat den Chat abgeschaltet oder diese Person stummgeschaltet. */
  speechless(member: Member): ErrorCode | null {
    return this.off().includes('chat') ? 'switchedOff' : member.silenced ? 'silenced' : null;
  }

  silence(lobby: Lobby, memberId: string, on: boolean): boolean {
    const member = lobby.members.find((m) => m.id === memberId);
    if (member) member.silenced = on;
    return !!member;
  }

  /** Löscht eine öffentliche Nachricht. Geflüstertes sehen Admins nicht, also löschen sie es auch nicht. */
  erase(lobby: Lobby, messageId: string): ChatMessage | null {
    const message = lobby.chat.find((m) => m.id === messageId && !m.to);
    lobby.chat = lobby.chat.filter((m) => m !== message);
    return message ?? null;
  }

  allowEffects(lobby: Lobby, byId: string, calm: boolean, on: boolean): Result {
    if (lobby.hostId !== byId) return fail('notAllowed');
    lobby.effects[calm ? 'calm' : 'twists'] = on;
    if (!on) {
      if (calm) lobby.effects.tint = null;
      else lobby.table?.votes.clear();
    }
    lobby.version++;
    return done;
  }

  /** Was für beide Arten von Effekten gilt. */
  private mayAct(lobby: Lobby, byId: string): ErrorCode | null {
    const by = lobby.members.find((m) => m.id === byId);
    if (!by) return 'seatLost';
    if (this.off().includes('effects')) return 'switchedOff';
    if (lobby.event?.match || !lobby.table || by.role !== 'spectator') return 'effectsOff';
    return by.silenced ? 'silenced' : null;
  }

  /** Ein harmloser Effekt. Er geht nur an die Anzeige, nie an das Spiel. */
  effect(lobby: Lobby, byId: string, wish: EffectWish): Result {
    const problem = this.mayAct(lobby, byId) ?? (lobby.effects.calm ? null : 'effectsOff');
    if (problem) return fail(problem);
    if (wish.type === 'cheer' && !lobby.members.some((m) => m.id === wish.to && m.role === 'player')) return fail('invalid');
    const by = lobby.members.find((m) => m.id === byId)!;
    const now = this.now();
    if (now - by.effectAt < EFFECT_MS || now - lobby.effects.at < EFFECT_TABLE_MS) return fail('tooFast');
    by.effectAt = lobby.effects.at = now;
    if (wish.type === 'tint') {
      lobby.effects.tint = { tint: wish.tint, until: now + TINT_MS };
      lobby.version++;
    }
    return done;
  }

  /** Stimmt mehr als die Hälfte der Zuschauer zu, greift das Spielmodul ein. `done`: Der Eingriff ist passiert. */
  vote(lobby: Lobby, byId: string, yes: boolean): Result<{ done: boolean }> {
    const problem = this.mayAct(lobby, byId) ?? (this.twistable(lobby) ? null : 'effectsOff');
    if (problem) return fail(problem);
    const table = lobby.table!;
    if (yes) table.votes.add(byId);
    else table.votes.delete(byId);
    lobby.version++;
    const { count, needed } = this.votes(lobby);
    // Zieht jemand die Stimme zurück oder geht, löst das nie etwas aus.
    if (!yes || count < needed) return { ok: true, data: { done: false } };
    const now = this.now();
    if (now - lobby.effects.twistAt < EFFECT_TABLE_MS) {
      table.votes.delete(byId);
      return fail('tooFast');
    }
    lobby.effects.twistAt = now;
    table.votes.clear();
    table.scorer.spoil();
    this.apply(lobby, GAME_MODULES[table.game].twist!(table.state, this.ctx(lobby))!);
    this.watch(lobby);
    return { ok: true, data: { done: true } };
  }

  private votes({ members, table }: Lobby): { count: number; needed: number } {
    const watching = members.filter((m) => m.role === 'spectator' && m.connected);
    return { count: watching.filter((m) => table?.votes.has(m.id)).length, needed: Math.floor(watching.length / 2) + 1 };
  }

  /** Am Tisch eines Spieleabends zählt jede Partie, darum gibt es dort keine Eingriffe ins Spiel. */
  private twistable(lobby: Lobby): boolean {
    const { table, event, effects } = lobby;
    if (!effects.twists || event || !table || !TWIST_GAMES.includes(table.game) || this.off().includes('effects')) return false;
    return !!GAME_MODULES[table.game].twist?.(table.state, this.ctx(lobby));
  }

  private effectsView(lobby: Lobby, memberId: string): EffectsView {
    const { calm, twists, tint } = lobby.effects;
    const { count, needed } = this.votes(lobby);
    const off = this.off().includes('effects') || !!lobby.event?.match;
    return {
      calm: calm && !off,
      twists: twists && !off && !lobby.event,
      tint: tint && !off && lobby.table && tint.until > this.now() ? tint : null,
      vote: this.twistable(lobby) ? { yes: count, needed, mine: lobby.table!.votes.has(memberId) } : null,
      // Solange der Trollmodus läuft, verrät ihn auch das nicht.
      unranked: (lobby.table?.scorer.spoiled ?? false) && !lobby.troll,
    };
  }

  /** Alle offenen Lobbys, für das Adminpanel. */
  all(): Lobby[] {
    return [...this.byCode.values()];
  }

  /** Schließt einen Tisch sofort. Gewonnene und verlorene Chips zählen wie beim Beenden durch den Host. */
  shut(lobby: Lobby): Member[] {
    const { members, table } = lobby;
    const payouts = table && GAME_MODULES[table.game].close?.(table.state, this.ctx(lobby));
    if (table && payouts) this.apply(lobby, { state: table.state, payouts });
    this.unmask(lobby);
    this.closeTable(lobby);
    Object.assign(lobby, { members: [], table: null });
    lobby.photos.clear();
    this.byCode.delete(lobby.code);
    return members;
  }

  silent(lobby: Lobby, memberId: string): boolean {
    return hushed(this.tableView(lobby, memberId), memberId);
  }

  hears({ id, muted }: Member, message: ChatMessage): boolean {
    return !muted.includes(message.from) && (!message.to || message.from === id || message.to.id === id);
  }

  mute(lobby: Lobby, byId: string, memberId: string, on: boolean): Result {
    const by = lobby.members.find((m) => m.id === byId);
    if (!by || byId === memberId || !lobby.members.some((m) => m.id === memberId)) return fail('invalid');
    by.muted = [...by.muted.filter((id) => id !== memberId), ...(on ? [memberId] : [])];
    return done;
  }

  allowWhisper(lobby: Lobby, byId: string, allowed: boolean): Result {
    if (lobby.hostId !== byId) return fail('notAllowed');
    lobby.whisperInRound = allowed;
    lobby.version++;
    return done;
  }

  private mustMove(lobby: Lobby, wait: Wait): boolean {
    return wait.excuses >= NUDGE_EXCUSES && this.awaited(lobby) !== null;
  }

  private awaited(lobby: Lobby): string[] | null {
    return waitingFor(this.tableView(lobby, '')!, Object.fromEntries(lobby.members.map((m) => [m.id, m.chips])));
  }

  /** Merkt sich nach jeder Änderung, auf wen das Spiel seit wann wartet. */
  private watch(lobby: Lobby, moved?: string): void {
    const { table } = lobby;
    if (!table) return;
    const key = GAME_MODULES[table.game].key(table.state);
    const ids = this.awaited(lobby);
    const now = this.now();
    // Wer gezogen hat, sagt das Spiel in geheimen Phasen nicht. Dann zählt für alle dieselbe Zeit.
    if (ids === null ? key !== table.waitKey : moved) {
      if (ids === null) table.waits.clear();
      else table.waits.delete(moved!);
    }
    table.waitKey = key;
    const open = new Set(ids ?? lobby.members.filter((m) => m.role === 'player').map((m) => m.id));
    for (const id of [...table.waits.keys()]) if (!open.has(id)) table.waits.delete(id);
    for (const id of open) if (!table.waits.has(id)) table.waits.set(id, { since: now, excuses: 0, until: null });
  }

  endGame(lobby: Lobby, byId: string): Result {
    if (lobby.hostId !== byId || !lobby.table) return fail('notAllowed');
    const { game, state } = lobby.table;
    if (GAME_MODULES[game].locked?.(state)) return fail('handRunning');
    const payouts = GAME_MODULES[game]?.close?.(state, this.ctx(lobby));
    if (payouts) this.apply(lobby, { state, payouts });
    this.unmask(lobby);
    this.closeTable(lobby);
    lobby.table = null;
    lobby.photos.clear();
    this.changed(lobby);
    return done;
  }

  private trollable(lobby: Lobby): boolean {
    return !!lobby.table && !lobby.event;
  }

  /** `byOwner` kommt aus der Anmeldung am Server. Am Spielzustand vorbei ändert sich nie etwas, gelenkt wird nur der Zufall. */
  prankster(lobby: Lobby, byOwner: boolean, byId: string, wish: TrollWish): Result {
    const by = lobby.members.find((m) => m.id === byId);
    if (!byOwner || !by || !this.trollable(lobby)) return fail('notAllowed');
    const { game, scorer } = lobby.table!;
    if (wish.type === 'reveal') {
      if (!lobby.troll) return fail('invalid');
      const rigged = lobby.troll.before !== null;
      // Chips springen nur zurück, wenn nichts mehr auf dem Tisch liegt. Darum endet das Spiel dann.
      if (rigged) this.closeTable(lobby);
      this.unmask(lobby);
      if (rigged) {
        lobby.table = null;
        lobby.photos.clear();
      }
      this.changed(lobby);
      return done;
    }
    const target = wish.type === 'luck' ? lobby.members.find((m) => m.id === wish.to && m.role === 'player') : null;
    if (wish.type === 'luck' && (!target || !LUCK_GAMES.includes(game))) return fail('invalid');
    if (wish.type === 'prank' && lobby.prank) return fail('tooFast');
    if (wish.type === 'luck' && !wish.luck && !lobby.troll) return done;
    lobby.reveal = null;
    const troll = (lobby.troll ??= { by: by.id, name: by.name, used: new Set(), luck: new Map(), steered: new Map(), before: null });
    scorer.spoil();
    if (wish.type === 'prank') {
      lobby.prank = { kind: wish.prank, until: this.now() + PRANK_MS };
      troll.used.add(wish.prank);
    } else if (!wish.luck) troll.luck.delete(wish.to);
    else {
      if (CHIP_GAMES.has(game)) troll.before ??= this.worthNow(lobby);
      troll.luck.set(wish.to, wish.luck);
      troll.steered.set(wish.to, { name: target!.name, luck: wish.luck });
    }
    lobby.version++;
    return done;
  }

  /** Chips samt allem, was gerade auf dem Tisch liegt. */
  private worthNow(lobby: Lobby): Map<string, number> {
    const { game, state } = lobby.table!;
    const open = GAME_MODULES[game].close?.(state, this.ctx(lobby)) ?? {};
    return new Map([...lobby.members, ...lobby.gone].map((m) => [m.id, m.chips + (open[m.id] ?? 0)]));
  }

  /** Sagt allen, wer es war, und stellt die Chips zurück. Wer erst danach kam, bekommt den Anfangsbestand. */
  private unmask(lobby: Lobby): void {
    const { troll } = lobby;
    if (!troll) return;
    lobby.troll = null;
    lobby.prank = null;
    const { before } = troll;
    if (before) for (const m of [...lobby.members, ...lobby.gone]) m.chips = before.get(m.id) ?? START_CHIPS;
    lobby.reveal = { id: newId(), by: troll.by, name: troll.name, pranks: [...troll.used], luck: [...troll.steered.values()], restored: before !== null };
  }

  private trollView(lobby: Lobby, isOwner: boolean): TrollView | null {
    if (!isOwner || !this.trollable(lobby)) return null;
    const { troll } = lobby;
    return { used: [...(troll?.used ?? [])], luck: Object.fromEntries(troll?.luck ?? []), steers: LUCK_GAMES.includes(lobby.table!.game), active: !!troll };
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
    if (!lobby.table) return null;
    const game = GAME_MODULES[lobby.table.game].wakeAt(lobby.table.state);
    const times = [...lobby.table.waits.values()].flatMap((w) => (w.until === null ? [] : [w.until]));
    if (game !== null) times.push(game);
    const again = lobby.event?.match?.againAt;
    if (again) times.push(again);
    if (lobby.prank) times.push(lobby.prank.until);
    return times.length ? Math.min(...times) : null;
  }

  /** Liefert, wer auf die Nachfrage nicht geantwortet und darum seinen Platz verloren hat. */
  wake(lobby: Lobby): Member[] {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return [];
    const now = this.now();
    if (lobby.prank && lobby.prank.until <= now) lobby.prank = null;
    const match = lobby.event?.match;
    if (match?.againAt && match.againAt <= now) {
      match.againAt = null;
      match.players.reverse();
      match.names.reverse();
      lobby.table = null;
      lobby.version++;
      this.beginMatch(lobby);
      return [];
    }
    const at = module.wakeAt(lobby.table.state);
    if (at !== null && at <= now) {
      const { game, state } = lobby.table;
      this.apply(lobby, steer(game, lobby.troll?.luck, this.ctx(lobby), (ctx) => module.wake(state, ctx))!);
      this.watch(lobby);
    }
    const late = lobby.members.filter((m) => {
      const wait = lobby.table?.waits.get(m.id);
      if (!wait || wait.until === null || wait.until > now) return false;
      wait.until = null;
      // Wer gerade keine Verbindung hat, konnte nicht antworten. Diesen Platz gibt der Host frei.
      return m.connected;
    });
    for (const member of late) this.remove(lobby, member.id);
    lobby.version++;
    return late;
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
    // Ein Geschenk bleibt auch nach einem Streich.
    const { before } = lobby.troll ?? {};
    if (before) before.set(memberId, (before.get(memberId) ?? START_CHIPS) + amount);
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
      if (lobby.event?.match) {
        if (this.forfeit(lobby)) updated.push(lobby);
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

  /** Wer im Turnierspiel zu lange weg ist, verliert. Sind beide weg, liegt es eher am Netz, dann wartet der Tisch. */
  private forfeit(lobby: Lobby): boolean {
    const { match } = lobby.event!;
    if (!lobby.table || !match || match.over || match.againAt !== null) return false;
    const pair = lobby.members.filter((m) => m.role === 'player');
    const away = pair.find((m) => !m.connected && this.now() - m.disconnectedAt >= FORFEIT_MS);
    if (!away || !pair.some((m) => m.connected)) return false;
    this.remove(lobby, away.id);
    return true;
  }

  view(lobby: Lobby, memberId: string, isOwner: boolean): LobbyView {
    const face = (m: Pick<Member, 'account' | 'avatar'>) => this.face(m.account, m.avatar);
    return {
      code: lobby.code,
      version: lobby.version,
      youId: memberId,
      hostId: lobby.hostId,
      game: lobby.game,
      table: this.tableView(lobby, memberId),
      whisperInRound: lobby.whisperInRound,
      muted: lobby.members.find((m) => m.id === memberId)?.muted ?? [],
      felt: lobby.members.find((m) => m.id === memberId)?.look.felt ?? null,
      event: lobby.event && {
        code: lobby.event.code,
        title: lobby.event.title,
        match: lobby.event.match && {
          names: lobby.event.match.names,
          missing: lobby.event.match.names.filter((_, i) => !lobby.members.some((m) => m.connected && m.player === lobby.event!.match!.players[i])),
          over: lobby.event.match.over,
          againAt: lobby.event.match.againAt,
        },
      },
      now: this.now(),
      canGiveChips: isOwner,
      effects: this.effectsView(lobby, memberId),
      off: this.off(),
      prank: lobby.prank && { ...lobby.prank },
      reveal: lobby.reveal,
      troll: this.trollView(lobby, isOwner),
      members: lobby.members.map(({ id, account, name, avatar, role, connected, chips, look, admin, friend, wishes }, i) => {
        const wait = lobby.table?.waits.get(id);
        return {
          id,
          name: lobby.prank?.kind === 'names' ? [...name].reverse().join('') : name,
          avatar: face(lobby.prank?.kind === 'swap' ? lobby.members[(i + 1) % lobby.members.length]! : { account, avatar }),
          role,
          connected,
          chips,
          waitingSince: wait?.since ?? null,
          nudgedUntil: wait?.until ?? null,
          mustMove: !!wait && this.mustMove(lobby, wait),
          title: look.title === ADMIN_TITLE && !admin ? null : look.title,
          frame: look.frame,
          admin,
          friend: friend && !admin,
          wishes,
        };
      }),
    };
  }

  private tableView(lobby: Lobby, memberId: string): TableView | null {
    const module = lobby.table && GAME_MODULES[lobby.table.game];
    if (!lobby.table || !module) return null;
    const { game, state } = lobby.table;
    return { game, key: this.keyFor(lobby, memberId), view: module.view(state, memberId) } as TableView;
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
    const diary = (id: string, key: string) => {
      const member = lobby.members.find((m) => m.id === id);
      return member ? this.diary.read(member, key) : null;
    };
    return { now: this.now(), random, seats, photos, diary, fixed: this.diary.fixed, seal: this.flags.seal, memes: lobby.game === 'memes' ? this.memes.ids() : [] };
  }

  private apply(lobby: Lobby, step: Step<unknown>): void {
    if (!lobby.table) return;
    lobby.table.state = step.state;
    const page = GAME_MODULES[lobby.table.game].diary?.(step.state);
    for (const member of page ? lobby.members : []) this.diary.write(member, page!.key, page!.tries[member.id] ?? []);
    for (const [id, change] of Object.entries(step.payouts ?? {})) {
      // Auch wer gegangen ist, zahlt noch, was auf dem Tisch lag.
      const member = lobby.members.find((m) => m.id === id) ?? lobby.gone.find((m) => m.id === id);
      if (member) member.chips += change;
    }
    const { scorer } = lobby.table;
    if (lobby.troll) scorer.spoil();
    const match = scorer.follow(lobby.members, () => this.tableView(lobby, '')!, step.payouts ?? {}, this.now());
    if (match) this.done(lobby, match);
  }

  /** Meldet, was an Chips gewonnen und verloren wurde. Auch beim Herunterfahren des Servers. */
  private closeTable(lobby: Lobby): void {
    const match = lobby.table?.scorer.close(this.now());
    if (match) this.done(lobby, match);
  }

  private done(lobby: Lobby, match: MatchReport): void {
    match.event = lobby.event?.code ?? null;
    if (match.people.length) this.report(match);
    this.onFinished(lobby, match);
  }

  closeAll(): void {
    for (const lobby of this.byCode.values()) this.closeTable(lobby);
  }

  private newMember({ name, avatar }: Profile, role: Role, { account = null, device = '', from = '', look = PLAIN, admin = false, friend = false }: Visitor): Member {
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
      device,
      from,
      muted: [],
      silenced: false,
      effectAt: -Infinity,
      player: null,
      look,
      admin,
      friend,
      wishes: [],
    };
  }

  private remove(lobby: Lobby, memberId: string): void {
    const member = lobby.members.find((m) => m.id === memberId);
    if (!member) return;
    lobby.members = lobby.members.filter((m) => m !== member);
    lobby.gone = [...lobby.gone, member].slice(-GONE_MAX);
    if (lobby.members.length === 0) {
      this.closeTable(lobby);
      this.byCode.delete(lobby.code);
      return;
    }
    if (lobby.hostId === memberId) this.promote(lobby);
    // Geht, wer den Trollmodus führt, fliegt er auf.
    if (lobby.troll?.by === memberId) this.prankster(lobby, true, lobby.members[0]!.id, { type: 'reveal' });
    else this.changed(lobby);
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
    if (lobby.table && module) {
      const { game, state } = lobby.table;
      this.apply(lobby, steer(game, lobby.troll?.luck, this.ctx(lobby), (ctx) => module.sync(state, ctx))!);
      this.watch(lobby);
    }
    if (lobby.members.some((m) => m.connected)) lobby.emptySince = null;
    else lobby.emptySince ??= this.now();
  }
}

function hasRoom(lobby: Lobby, role: Role): boolean {
  const limit = role === 'player' ? MAX_PLAYERS : MAX_SPECTATORS;
  return lobby.members.filter((m) => m.role === role).length < limit;
}
