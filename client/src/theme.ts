import { savedMotion, savedTheme, saveMotion, saveTheme, type Motion, type Theme } from './storage.ts';

const system = matchMedia('(prefers-color-scheme: light)');
const TABLE = { light: '#FAF9F5', dark: '#1E2226' };

/** Setzt Hell oder Dunkel am html-Element. Dasselbe tut schon beim Laden das kleine Skript aus vite.config.ts. */
export function applyTheme(): void {
  const saved = savedTheme();
  const theme = saved === 'auto' ? (system.matches ? 'light' : 'dark') : saved;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', TABLE[theme]);
}
system.addEventListener('change', applyTheme);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
/** Keine Bewegung, weil das Gerät oder diese Person es so will. */
export function calm(): boolean {
  const saved = savedMotion();
  return saved === 'auto' ? reduced.matches : saved === 'off';
}
/** Für CSS. */
export const applyMotion = (): void => void document.documentElement.toggleAttribute('data-calm', calm());
reduced.addEventListener('change', applyMotion);

export function setMotion(motion: Motion): void {
  saveMotion(motion);
  applyMotion();
}

let shift: ReturnType<typeof setTimeout> | undefined;
export function setTheme(theme: Theme): void {
  saveTheme(theme);
  // Nur Farben blenden über. Eine View Transition würde so lange alle Klicks schlucken.
  const root = document.documentElement;
  if (!calm()) {
    root.dataset.shift = '';
    clearTimeout(shift);
    shift = setTimeout(() => delete root.dataset.shift, 250);
  }
  applyTheme();
}
