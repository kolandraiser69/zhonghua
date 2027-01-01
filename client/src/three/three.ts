import { useSyncExternalStore } from 'react';
import type { GameId } from 'shared';
import { savedThree, saveThree, type ThreeChoice } from '../storage.ts';
import type { Level } from './stage.ts';

/** Ob der 3D-Tisch an ist. Three.js lädt erst, wenn ihn jemand einschaltet. */
export const THREE_GAMES: readonly GameId[] = ['poker', 'blackjack'];

type Module = typeof import('./stage.ts');
interface State {
  choice: ThreeChoice | null;
  module: Module | null;
  /** Warum es gerade doch 2D ist. */
  trouble: 'noWebgl' | 'noFile' | 'lost' | null;
  /** Wie viele Stufen die Automatik schon zurückging. */
  drop: number;
}
let state: State = { choice: savedThree(), module: null, trouble: null, drop: 0 };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((listen) => listen());
};

/** Three.js braucht WebGL 2. */
function supported(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Fehlt die Datei, reicht 2D. Dafür lädt main.tsx die Seite nicht neu. */
let loading = false;
export const loadingThree = () => loading;

function load(): void {
  if (state.module || loading) return;
  if (!supported()) return set({ trouble: 'noWebgl' });
  loading = true;
  void import('./stage.ts')
    .then((module) => set({ module, trouble: null }), () => set({ trouble: 'noFile' }))
    .finally(() => (loading = false));
}
export const warmThree = (game: GameId): void => {
  if (state.choice && THREE_GAMES.includes(game)) load();
};

export function chooseThree(choice: ThreeChoice | null): void {
  saveThree(choice);
  set({ choice, trouble: null, drop: 0 });
  if (choice) load();
}
export const threeLost = (): void => set({ trouble: 'lost' });
/** Nur die Automatik geht von selbst zurück. Wer eine Stufe wählt, bekommt sie auch. */
export const threeSlow = (): void => {
  if (state.choice === 'auto' && levelOf(state) !== 'low') set({ drop: state.drop + 1 });
};

const ORDER: Level[] = ['low', 'medium', 'high'];
function levelOf({ choice, drop }: State): Level {
  if (choice && choice !== 'auto') return choice;
  // Ein Gerät mit Maus schafft fast immer mehr als ein Handy.
  return ORDER[Math.max(0, (matchMedia('(pointer: fine)').matches ? 2 : 1) - drop)]!;
}

export function useThree() {
  const now = useSyncExternalStore((listen) => {
    listeners.add(listen);
    return () => void listeners.delete(listen);
  }, () => state);
  return {
    choice: now.choice,
    trouble: now.choice ? now.trouble : null,
    level: levelOf(now),
    /** `null`, solange 2D gilt. */
    Stage: now.choice && !now.trouble ? (now.module?.Stage ?? null) : null,
  };
}
