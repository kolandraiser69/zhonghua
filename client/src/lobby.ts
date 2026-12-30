import { io, type Socket } from 'socket.io-client';
import { useSyncExternalStore } from 'react';
import {
  parseCode,
  type ClientEvents,
  type EndReason,
  type ErrorCode,
  type GameId,
  type LobbyView,
  type Profile,
  type Result,
  type Role,
  type Seat,
  type ServerEvents,
} from 'shared';
import { watchVersion } from './install.ts';
import { savedToken, saveToken } from './storage.ts';

export type Problem = ErrorCode | 'offline';
export type Phase = 'start' | 'join' | 'resuming' | 'lobby' | 'gone' | EndReason;

export interface State {
  phase: Phase;
  code: string | null;
  connected: boolean;
  /** Schon einige Sekunden ohne Verbindung, meist weil der Server aufwacht. */
  waiting: boolean;
  view: LobbyView | null;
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

let state: State = { ...fromAddress(), connected: false, waiting: false, view: null };

let outdated = false;
const checkVersion = watchVersion(() => {
  outdated = true;
  set({});
});

function set(next: Partial<State>): void {
  state = { ...state, ...next };
  // Eine neue Fassung nie mitten in einer Lobby laden.
  if (outdated && state.phase !== 'lobby') return location.reload();
  listeners.forEach((listener) => listener());
}

function fromAddress(): Pick<State, 'phase' | 'code'> {
  const code = parseCode(location.pathname.slice(1));
  if (!code) return { phase: 'start', code: null };
  return { phase: savedToken(code) ? 'resuming' : 'join', code };
}

/** Wartet auf die Antwort des Servers, aber nie endlos. */
async function ask<T>(send: (ack: (result: Result<T>) => void) => void): Promise<{ data: T } | { problem: Problem }> {
  const result = await new Promise<Result<T> | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), ANSWER_MS);
    send((answer) => {
      clearTimeout(timer);
      resolve(answer);
    });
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

const problemOf = async (answer: Promise<{ data: unknown } | { problem: Problem }>): Promise<Problem | null> => {
  const result = await answer;
  return 'problem' in result ? result.problem : null;
};

async function resume(): Promise<void> {
  const { code } = state;
  const token = code && savedToken(code);
  if (!code || !token) return;
  const problem = await problemOf(ask((ack) => socket.emit('lobby:resume', { code, token }, ack)));
  if (state.code !== code || !problem) return;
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
  set({ connected: false });
});
socket.on('lobby:state', (view) => {
  clockOffset = view.now - Date.now();
  // Eine Sicht kann vor der Antwort auf "beitreten" eintreffen, daher zählt hier der Code der Sicht.
  set({ phase: 'lobby', code: view.code, view });
});
socket.on('lobby:ended', (reason) => {
  if (reason === 'released' && state.code) saveToken(state.code, null);
  set({ phase: reason, view: null });
});

window.addEventListener('popstate', () => {
  const next = fromAddress();
  if (next.code === state.code) return;
  set({ ...next, view: null });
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
    const problem = await problemOf(ask<null>((ack) => socket.emit('lobby:leave', ack)));
    if (problem) return problem;
    if (code) saveToken(code, null);
    lobby.home();
    return null;
  },
  setRole: (role: Role) => problemOf(ask<null>((ack) => socket.emit('lobby:role', role, ack))),
  setGame: (game: GameId) => problemOf(ask<null>((ack) => socket.emit('lobby:game', game, ack))),
  startGame: (options: unknown) => problemOf(ask<null>((ack) => socket.emit('game:start', options, ack))),
  move: (key: string, move: unknown) => problemOf(ask<null>((ack) => socket.emit('game:move', { key, move }, ack))),
  endGame: () => problemOf(ask<null>((ack) => socket.emit('game:end', ack))),
  release: (memberId: string) => problemOf(ask<null>((ack) => socket.emit('lobby:release', memberId, ack))),
  giveChips: (memberId: string, amount: number) =>
    problemOf(ask<null>((ack) => socket.emit('lobby:chips', { memberId, amount }, ack))),
  /** Nach An- oder Abmeldung des Besitzers neu verbinden, damit der Server das Cookie sieht. */
  reconnect: () => socket.disconnect().connect(),
};
