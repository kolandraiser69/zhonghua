import { io, type Socket } from 'socket.io-client';
import { useSyncExternalStore } from 'react';
import {
  parseCode,
  type ChatMessage,
  type ClientEvents,
  type EndReason,
  type ErrorCode,
  type GameId,
  type LobbyView,
  type Profile,
  type Reaction,
  type Result,
  type Role,
  type Seat,
  type ServerEvents,
} from 'shared';
import { watchVersion } from './install.ts';
import { savedToken, saveToken } from './storage.ts';

export type Problem = ErrorCode | 'offline';
export type Phase = 'start' | 'join' | 'resuming' | 'lobby' | 'device' | 'gone' | EndReason;

/** Zusatz zur Sicht, wenn alle an diesem Gerät spielen. */
export interface DeviceInfo {
  many: boolean;
  /** Der Zug ist gemacht, danach geht das Gerät an diese Person. */
  hold: string | null;
  /** Zwischenbild für die Person mit dieser Kennung. */
  cover: string | null;
  /** Das Brett bleibt liegen, egal wer zieht. */
  flat: boolean;
  resumable: GameId | null;
}

export interface State {
  phase: Phase;
  code: string | null;
  connected: boolean;
  /** Schon einige Sekunden ohne Verbindung, meist weil der Server aufwacht. */
  waiting: boolean;
  view: LobbyView | null;
  device: DeviceInfo | null;
}

const ANSWER_MS = 8_000;
const WAITING_MS = 2_500;
/** Render weckt einen schlafenden Server in bis zu einer Minute. */
const WAKE_MS = 90_000;
const socket: Socket<ServerEvents, ClientEvents> = io({ transports: ['websocket', 'polling'] });
/** Unterschied zwischen Server- und Gerätezeit, für Uhren und Zugzeiten. */
let clockOffset = 0;
export const serverNow = (): number => Date.now() + clockOffset;

const listeners = new Set<() => void>();

let state: State = { ...fromAddress(), connected: false, waiting: false, view: null, device: null };

let outdated = false;
const checkVersion = watchVersion(() => {
  outdated = true;
  set({});
});

function set(next: Partial<State>): void {
  state = { ...state, ...next };
  // Eine neue Fassung nie mitten in einer Lobby laden.
  if (outdated && state.phase !== 'lobby' && state.phase !== 'device') return location.reload();
  listeners.forEach((listener) => listener());
}

function fromAddress(): Pick<State, 'phase' | 'code'> {
  const code = parseCode(location.pathname.slice(1));
  if (!code) return { phase: 'start', code: null };
  return { phase: savedToken(code) ? 'resuming' : 'join', code };
}

/** Offene Fragen. Bricht die Verbindung ab, kommt auf sie keine Antwort mehr. */
const unanswered = new Set<() => void>();

/** Wartet auf die Antwort des Servers, aber nie endlos. */
async function ask<T>(send: (ack: (result: Result<T>) => void) => void): Promise<{ data: T } | { problem: Problem }> {
  const result = await new Promise<Result<T> | null>((resolve) => {
    const settle = (answer: Result<T> | null) => {
      clearTimeout(timer);
      unanswered.delete(lost);
      resolve(answer);
    };
    const lost = () => settle(null);
    const timer = setTimeout(lost, ANSWER_MS);
    unanswered.add(lost);
    send(settle);
  });
  if (!result) return { problem: 'offline' };
  return result.ok ? { data: result.data } : { problem: result.error };
}

/** Erst senden, wenn die Verbindung steht. Sonst entstünde später eine Lobby, auf die niemand mehr wartet. */
async function online(): Promise<boolean> {
  if (socket.connected) return true;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      socket.off('connect', done);
      resolve(socket.connected);
    };
    const timer = setTimeout(done, WAKE_MS);
    socket.on('connect', done);
  });
}
const offline = { problem: 'offline' } as const;

/** Der Server kennt unseren Platz erst wieder, wenn `resume` fertig ist. Vorher würde er jeden Zug abweisen. */
let seated = false;
const seatedAgain = new Set<() => void>();
function setSeated(next: boolean): void {
  seated = next;
  if (seated) seatedAgain.forEach((go) => go());
}
/** Fragt aus der Lobby heraus. Nach einem Abbruch wartet die Frage, bis der Platz zurück ist. */
async function askSeated(send: (ack: (result: Result<null>) => void) => void): Promise<Problem | null> {
  if (!seated) {
    await new Promise<void>((resolve) => {
      const go = () => {
        clearTimeout(timer);
        seatedAgain.delete(go);
        resolve();
      };
      const timer = setTimeout(go, ANSWER_MS);
      seatedAgain.add(go);
    });
    if (!seated) return 'offline';
  }
  return problemOf(ask<null>(send));
}

const problemOf = async (answer: Promise<{ data: unknown } | { problem: Problem }>): Promise<Problem | null> => {
  const result = await answer;
  return 'problem' in result ? result.problem : null;
};

async function resume(): Promise<void> {
  const { code } = state;
  const token = code && savedToken(code);
  if (!code || !token) return;
  const problem = await problemOf(ask((ack) => socket.emit('lobby:resume', { code, token }, ack)));
  if (state.code !== code) return;
  if (!problem) return setSeated(true);
  if (problem === 'lobbyNotFound' || problem === 'seatLost' || problem === 'invalid') {
    saveToken(code, null);
    set({ phase: problem === 'seatLost' ? 'released' : 'gone', view: null });
  } else if (socket.connected) {
    setTimeout(() => void resume(), 1_000);
  }
}

async function enter(answer: Promise<{ data: Seat } | { problem: Problem }>): Promise<Problem | null> {
  const result = await answer;
  if ('problem' in result) return result.problem;
  const { code, token } = result.data;
  saveToken(code, token);
  setSeated(true);
  if (location.pathname !== `/${code}`) history.pushState(null, '', `/${code}`);
  set({ phase: 'lobby', code });
  return null;
}

let waitingTimer = setTimeout(() => set({ waiting: true }), WAITING_MS);
socket.on('connect', () => {
  clearTimeout(waitingTimer);
  set({ connected: true, waiting: false });
  checkVersion();
  if (state.phase === 'lobby' || state.phase === 'resuming') void resume();
});
socket.on('disconnect', () => {
  clearTimeout(waitingTimer);
  waitingTimer = setTimeout(() => set({ waiting: true }), WAITING_MS);
  setSeated(false);
  unanswered.forEach((lost) => lost());
  set({ connected: false });
});
socket.on('lobby:state', (view) => {
  clockOffset = view.now - Date.now();
  // Eine Sicht kann vor der Antwort auf "beitreten" eintreffen, daher zählt hier der Code der Sicht.
  set({ phase: 'lobby', code: view.code, view });
});
/** Nachträge zum Spielstand gehen am Zustand der Lobby vorbei direkt an das Spiel. */
export function onRelay(listen: (key: string, data: unknown) => void): () => void {
  const relay = (message: { key: string; data: unknown }) => listen(message.key, message.data);
  socket.on('game:relay', relay);
  return () => void socket.off('game:relay', relay);
}

/** Chat und Zurufe laufen an der Sicht vorbei, damit sie das Spiel nicht neu zeichnen. */
export function onChat(listen: {
  history: (messages: ChatMessage[]) => void;
  message: (message: ChatMessage) => void;
  reaction: (data: { from: string; reaction: Reaction }) => void;
}): void {
  socket.on('chat:history', listen.history);
  socket.on('chat:message', listen.message);
  socket.on('chat:reaction', listen.reaction);
}

socket.on('lobby:ended', (reason) => {
  if (reason === 'released' && state.code) saveToken(state.code, null);
  set({ phase: reason, view: null });
});

window.addEventListener('popstate', () => {
  const next = fromAddress();
  if (next.code === state.code) return;
  local = null;
  set({ ...next, view: null, device: null });
  if (next.phase === 'resuming') void resume();
});

export const useLobby = (): State =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );

async function photo(method: string, path: string, body: Blob | null = null): Promise<boolean> {
  const { code } = state;
  const token = code && savedToken(code);
  if (!code || !token) return false;
  try {
    return (await fetch(`/api/photo${path}`, { method, body, headers: { 'x-lobby': code, 'x-seat': token } })).ok;
  } catch {
    return false;
  }
}

/** Beim Spielen an einem Gerät gehen Start, Züge und Ende an `device.ts` statt an den Server. */
interface LocalActions {
  startGame: (options: unknown) => Promise<Problem | null>;
  move: (key: string, move: unknown) => Promise<Problem | null>;
  endGame: () => Promise<Problem | null>;
}
let local: LocalActions | null = null;
export const localMode = {
  show: (view: LobbyView, device: DeviceInfo, actions: LocalActions) => {
    local = actions;
    clockOffset = 0;
    set({ phase: 'device', code: null, view, device });
  },
  hide: () => {
    local = null;
    set({ phase: 'start', view: null, device: null });
  },
};

export const lobby = {
  create: async (profile: Profile) =>
    enter((await online()) ? ask<Seat>((ack) => socket.emit('lobby:create', profile, ack)) : Promise.resolve(offline)),
  join: async (code: string, profile: Profile) =>
    enter(
      (await online())
        ? ask<Seat>((ack) => socket.emit('lobby:join', { ...profile, code }, ack))
        : Promise.resolve(offline),
    ),
  open: (code: string) => {
    history.pushState(null, '', `/${code}`);
    set({ ...fromAddress(), view: null });
    if (state.phase === 'resuming') void resume();
  },
  resumeHere: () => {
    set({ phase: 'resuming' });
    void resume();
  },
  rejoin: () => set({ phase: 'join' }),
  home: () => {
    history.pushState(null, '', '/');
    set({ phase: 'start', code: null, view: null });
  },
  leave: async () => {
    const { code } = state;
    const problem = await askSeated((ack) => socket.emit('lobby:leave', ack));
    if (problem) return problem;
    if (code) saveToken(code, null);
    lobby.home();
    return null;
  },
  /** Außerhalb einer Lobby reicht das Speichern auf dem Gerät. */
  setProfile: async (profile: Profile) =>
    state.phase === 'lobby' && profile.name
      ? askSeated((ack) => socket.emit('lobby:profile', profile, ack))
      : null,
  setRole: (role: Role) => askSeated((ack) => socket.emit('lobby:role', role, ack)),
  setGame: (game: GameId) => askSeated((ack) => socket.emit('lobby:game', game, ack)),
  startGame: (options: unknown) => local ? local.startGame(options) : askSeated((ack) => socket.emit('game:start', options, ack)),
  move: (key: string, move: unknown) => local ? local.move(key, move) : askSeated((ack) => socket.emit('game:move', { key, move }, ack)),
  endGame: () => local ? local.endGame() : askSeated((ack) => socket.emit('game:end', ack)),
  release: (memberId: string) => askSeated((ack) => socket.emit('lobby:release', memberId, ack)),
  nudge: (memberId: string) => askSeated((ack) => socket.emit('lobby:nudge', memberId, ack)),
  here: () => askSeated((ack) => socket.emit('lobby:here', ack)),
  giveChips: (memberId: string, amount: number) =>
    askSeated((ack) => socket.emit('lobby:chips', { memberId, amount }, ack)),
  say: (text: string, to: string | null) => askSeated((ack) => socket.emit('chat:say', { text, to }, ack)),
  react: (reaction: Reaction) => askSeated((ack) => socket.emit('chat:react', reaction, ack)),
  mute: (memberId: string, on: boolean) => askSeated((ack) => socket.emit('chat:mute', { memberId, on }, ack)),
  allowWhisper: (allowed: boolean) => askSeated((ack) => socket.emit('chat:whisper', allowed, ack)),
  /** Bilder gehen nicht über den Socket, damit sie das Spiel nicht aufhalten. */
  addPhoto: async (image: Blob) => photo('POST', '', image),
  dropPhoto: async (id: string) => photo('DELETE', `/${id}`),
  /** Nach An- oder Abmeldung des Besitzers neu verbinden, damit der Server das Cookie sieht. */
  reconnect: () => socket.disconnect().connect(),
};
