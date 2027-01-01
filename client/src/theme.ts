import type { Felt, Tint } from 'shared';
import { savedMotion, savedTheme, saveMotion, saveTheme, type Motion, type Theme } from './storage.ts';

const system = matchMedia('(prefers-color-scheme: light)');
const TABLE = { light: '#FAF9F5', dark: '#1E2226' };
const WEEB_TABLE = { light: '#FFEBF4', dark: '#26123A' };

/** Setzt Hell oder Dunkel am html-Element. Dasselbe tut schon beim Laden das kleine Skript aus vite.config.ts. */
export function applyTheme(): void {
  const saved = savedTheme();
  const theme = saved === 'auto' ? (system.matches ? 'light' : 'dark') : saved;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', (document.documentElement.dataset.look ? WEEB_TABLE : TABLE)[theme]);
}

/** „Doitsu für Noah“ hat ein eigenes Aussehen (weeb/weeb.css). Auch das setzt beim Laden schon das Skript aus vite.config.ts. */
export function applyLook(language: string): void {
  const { dataset } = document.documentElement;
  if (language === 'de-x-weeb') dataset.look = 'weeb';
  else delete dataset.look;
  applyTheme();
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
  blend();
  applyTheme();
}

/** Nur Farben blenden über. Eine View Transition würde so lange alle Klicks schlucken. */
function blend(): void {
  const root = document.documentElement;
  if (calm()) return;
  root.dataset.shift = '';
  clearTimeout(shift);
  shift = setTimeout(() => delete root.dataset.shift, 250);
}

/** Tischfarbe der Zuschauer, `null` stellt die eigene wieder her. Gilt nie außerhalb eines Spiels. */
export function setTint(tint: Tint | null): void {
  const { dataset } = document.documentElement;
  if ((dataset.tint ?? null) === tint) return;
  blend();
  if (tint) dataset.tint = tint;
  else delete dataset.tint;
}

/** Eigener Tischfilz aus einer Trophäe. Gilt wie die Tischfarbe nur im Spiel. */
export function setFelt(felt: Felt | null): void {
  const { dataset } = document.documentElement;
  if (felt) dataset.felt = felt;
  else delete dataset.felt;
}
