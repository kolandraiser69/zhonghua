import type { DeviceState, DeviceTable } from 'shared/games';
import { cleanName, FLAT_BOARDS, type GameId, type LobbyView } from 'shared';
import { localMode, type DeviceInfo } from './lobby.ts';
import { savedProfile, savedTurning, randomSeed, readDevice, writeDevice } from './storage.ts';

/** Spielen an einem Gerät: Die Regeln laufen hier statt auf dem Server. Alles liegt nur auf diesem Gerät. */
export interface Person {
  id: string;
  name: string;
  avatar: string;
}
interface Saved {
  people: Person[];
  /** Laufende Partie. `build` ist die Fassung der Regeln, zu der sie passt. */
  table?: { build: string; data: DeviceState } | null;
}

const SOON_MS = 900;
const load = () => import('./deviceRules.ts');
/** Holt die Regeln schon auf dem Menü, damit der Start nicht wartet. */
export const preloadRules = (): void => void load().catch(() => undefined);

const newPerson = (name = '', avatar = randomSeed()): Person => ({ id: randomSeed(), name, avatar });
function restore(): Saved {
  try {
    const saved = JSON.parse(readDevice() ?? '') as Saved;
    if (Array.isArray(saved.people) && saved.people.length > 0) return saved;
  } catch {
    // Nichts oder Unlesbares gespeichert: neu anfangen.
  }
  const me = savedProfile();
  return { people: [newPerson(me.name, me.avatar), newPerson()] };
}

let saved: Saved = { people: [] };
let table: DeviceTable | null = null;
let game: GameId | null = null;
let version = 0;
let label = (n: number) => String(n);
let alarm: ReturnType<typeof setTimeout> | undefined;
let soon: ReturnType<typeof setTimeout> | undefined;

const nameAt = (i: number) => cleanName(saved.people[i]?.name ?? '') || label(i + 1);
const nameById = (id: string) => nameAt(saved.people.findIndex((p) => p.id === id));

function view(): LobbyView {
  const you = table?.data.you ?? saved.people[0]!.id;
  return {
    code: '',
    version: ++version,
    youId: you,
    // Wer das Gerät hält, darf es auch beenden.
    hostId: you,
    game,
    table: table?.view() ?? null,
    now: Date.now(),
    canGiveChips: false,
    whisperInRound: false,
    effects: { calm: false, twists: false, tint: null, vote: null, unranked: false },
    off: [],
    prank: null,
    reveal: null,
    troll: null,
    muted: [],
    felt: null,
    event: null,
    members: saved.people.map(({ id, avatar }, i) => ({
      id,
      name: nameAt(i),
      avatar,
      role: !table || table.data.ids.includes(id) ? 'player' : 'spectator',
      connected: true,
      chips: table?.data.chips[id] ?? 0,
      waitingSince: null,
      nudgedUntil: null,
      mustMove: false,
      title: null,
      frame: null,
      admin: false,
      friend: false,
      wishes: [],
    })),
  };
}

function info(): DeviceInfo {
  const pass = table?.data.pass;
  return {
    many: (table?.data.ids.length ?? 0) > 1,
    hold: pass?.how === 'hold' ? nameById(pass.to) : null,
    cover: pass?.how === 'cover' ? pass.to : null,
    flat: !!game && FLAT_BOARDS.includes(game) && !savedTurning(),
    resumable: !table && saved.table ? saved.table.data.game : null,
  };
}

function publish(): void {
  if (table && saved.table) saved.table = { ...saved.table, data: table.data };
  writeDevice(JSON.stringify(saved));
  localMode.show(view(), info(), actions);
  clearTimeout(alarm);
  clearTimeout(soon);
  if (!table) return;
  const at = table.wakeAt();
  if (at !== null) alarm = setTimeout(() => change(() => table?.wake()), Math.max(0, at - Date.now()));
  if (table.data.pass?.how === 'soon') soon = setTimeout(swap, SOON_MS);
}
/** Ein offenes Blatt, etwa das Menü, soll der Wechsel nicht schließen. */
function swap(): void {
  if (document.querySelector('dialog[open]')) soon = setTimeout(swap, 300);
  else change(() => table?.take());
}
function change(act: () => void): void {
  act();
  publish();
}

const actions = {
  startGame: async (options: unknown) => {
    if (!game) return 'cannotStart' as const;
    const rules = await load();
    table = rules.start(game, options, saved.people.map((p) => p.id), savedTurning());
    if (!table) return 'cannotStart' as const;
    saved.table = { build: rules.BUILD, data: table.data };
    publish();
    return null;
  },
  move: async (key: string, move: unknown) => {
    const problem = table ? table.move(key, move) : ('stale' as const);
    if (!problem) publish();
    return problem;
  },
  endGame: async () => {
    table = null;
    saved.table = null;
    publish();
    return null;
  },
};

export const device = {
  open: (person: (n: number) => string) => {
    label = person;
    saved = restore();
    table = null;
    game = null;
    preloadRules();
    publish();
  },
  close: () => {
    clearTimeout(alarm);
    clearTimeout(soon);
    table = null;
    localMode.hide();
  },
  resume: async (): Promise<boolean> => {
    const old = saved.table;
    if (!old) return false;
    const rules = await load();
    table = old.build === rules.BUILD ? rules.resume(old.data, savedTurning()) : null;
    // Nach einer Pause schaut vielleicht jemand anderes auf das Gerät.
    if (table && !table.data.open) table.data.pass = { to: table.data.pass?.to ?? table.data.you, how: 'cover' };
    if (table) game = old.data.game;
    else saved.table = null;
    publish();
    return !!table;
  },
  choose: (next: GameId) => change(() => (game = next)),
  people: () => saved.people,
  add: () => change(() => saved.people.push(newPerson())),
  remove: (id: string) => change(() => (saved.people = saved.people.filter((p) => p.id !== id))),
  rename: (id: string, name: string) => change(() => (saved.people = saved.people.map((p) => (p.id === id ? { ...p, name } : p)))),
  cover: () => change(() => table?.cover()),
  take: () => change(() => table?.take()),
  turning: (on: boolean) => change(() => table && (table.turns = on)),
};
