import { useSyncExternalStore } from 'react';
import type { ChatMessage, Emote, Reaction } from 'shared';
import { onChat } from './lobby.ts';

/** Was gerade kurz über dem Spiel steht: ein Zuruf oder eine neue Nachricht. */
export interface Shout {
  key: number;
  from: string;
  reaction?: Reaction;
  message?: ChatMessage;
}
interface ChatState {
  messages: ChatMessage[];
  unread: number;
  shouts: Shout[];
  emotes: ReadonlyMap<string, Emote>;
}

const SHOUT_MS = 2_600;
const MESSAGE_MS = 4_000;
let state: ChatState = { messages: [], unread: 0, shouts: [], emotes: new Map() };
let open = false;
let seenAt = 0;
let seen = new Set<string>();
let shouts = 0;
const listeners = new Set<() => void>();
const set = (next: Partial<ChatState>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};

function shout(next: Omit<Shout, 'key'>, ms: number): void {
  const key = ++shouts;
  // Pro Person ein Zuruf, und immer nur die neueste Nachricht.
  const rest = state.shouts.filter((s) => (next.message ? !s.message : s.message || s.from !== next.from));
  set({ shouts: [...rest, { ...next, key }] });
  setTimeout(() => set({ shouts: state.shouts.filter((s) => s.key !== key) }), ms);
}

onChat({
  history: (messages) => {
    // Nach einem Abbruch zählt nur, was neu dazukam. In einer anderen Lobby beginnt alles von vorn.
    const same = state.messages.some((m) => messages.some((n) => n.id === m.id));
    const unread = same && !open ? messages.filter((m) => m.at > seenAt && !seen.has(m.id)).length : 0;
    if (!same) mark(messages);
    set({ messages, unread });
    if (messages.length > 0) void loadEmotes();
  },
  message: (message) => {
    set({ messages: [...state.messages, message].slice(-100) });
    void loadEmotes();
    if (open) return mark(state.messages);
    if (message.from === ownId) return;
    set({ unread: state.unread + 1 });
    shout({ from: message.from, message }, MESSAGE_MS);
  },
  reaction: (data) => shout(data, SHOUT_MS),
});

function mark(messages: ChatMessage[]): void {
  seenAt = messages.at(-1)?.at ?? 0;
  seen = new Set(messages.map((m) => m.id));
}

let ownId = '';
export const chat = {
  /** Die eigene Kennung, damit eigene Nachrichten nicht als neu gelten. */
  setOwn: (id: string) => void (ownId = id),
  setOpen: (next: boolean) => {
    open = next;
    if (!open) return;
    mark(state.messages);
    set({ unread: 0, shouts: state.shouts.filter((s) => !s.message) });
    void loadEmotes();
  },
};

let asked = -Infinity;
/** Erst wenn jemand chattet. Der Server hält die Liste aktuell. */
async function loadEmotes(): Promise<void> {
  if (Date.now() - asked < 60 * 60_000) return;
  asked = Date.now();
  try {
    const { emotes } = (await (await fetch('/api/emotes')).json()) as { emotes: Emote[] };
    set({ emotes: new Map(emotes.map((e) => [e.name, e])) });
  } catch {
    asked = -Infinity;
  }
}

export const useChat = (): ChatState =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
