import { MIST_WAITING, type MistSave, type MistView } from 'shared';
import { readMistSaves, writeMistSaves } from '../storage.ts';

export const SAVES_MAX = 8;
export interface SavedMist {
  /** Zeitpunkt, zugleich die Kennung. */
  at: number;
  save: MistSave;
}

/** Neueste zuerst. Ob die Werte stimmen, prüft der Server beim Laden. */
export function mistSaves(): SavedMist[] {
  try {
    const list: unknown = JSON.parse(readMistSaves() ?? '[]');
    return Array.isArray(list) ? list.filter((s: SavedMist | null) => typeof s?.at === 'number' && Array.isArray(s.save?.heroes) && typeof s.save.place === 'string') : [];
  } catch {
    return [];
  }
}

/** Die Leitung sieht ohnehin alles, darum entsteht der Spielstand aus ihrer Sicht. */
export function saveOf(view: MistView): MistSave {
  return {
    v: 1,
    place: view.place,
    open: view.open,
    tale: view.scene && { id: view.scene.tale, at: view.scene.at },
    heroes: [
      ...view.units.flatMap(({ hero, life, at }) => (hero ? [{ name: hero.name, role: hero.role, stats: hero.stats, life, at }] : [])),
      ...view.waiting.map(({ name, role, stats, life, at }) => ({ name, role, stats, life, at })).reverse(),
    ].slice(0, MIST_WAITING),
    foes: view.units.flatMap(({ foe, at, life }) => (foe ? [{ foe, at, life }] : [])),
  };
}

export function addMistSave(view: MistView): boolean {
  const list = mistSaves();
  if (list.length >= SAVES_MAX) return false;
  // Bittet den Browser, den Speicher nicht von selbst zu leeren.
  void navigator.storage?.persist?.().catch(() => false);
  return writeMistSaves(JSON.stringify([{ at: Date.now(), save: saveOf(view) }, ...list]));
}
export const dropMistSave = (at: number): boolean => writeMistSaves(JSON.stringify(mistSaves().filter((s) => s.at !== at)));
