import { useSyncExternalStore } from 'react';

/** Nur Chrome, Edge und Samsung Internet kennen dieses Ereignis. */
interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
}
let offer: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const setOffer = (next: InstallPrompt | null) => {
  offer = next;
  listeners.forEach((listener) => listener());
};
window.addEventListener('beforeinstallprompt', (event) => setOffer(event as InstallPrompt));
window.addEventListener('appinstalled', () => setOffer(null));

/** Safari leert den Speicher nicht installierter Seiten nach sieben Tagen ohne Besuch. */
export const forgets = () => apple && !installed;
const installed = matchMedia('(display-mode: standalone)').matches;
/** iPads melden sich als Mac, haben aber einen Touchscreen. */
const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Womit man die App auf diesem Gerät installiert: Knopf, Anleitung oder gar nicht. */
export function useInstall(): (() => void) | 'manual' | null {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => offer,
  );
  if (installed) return null;
  if (current) return () => void current.prompt().finally(() => setOffer(null));
  return apple ? 'manual' : null;
}

/** Meldet, wenn der Server eine neuere Fassung hat als die geöffnete Seite. */
export function watchVersion(onOutdated: () => void): () => void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return () => undefined;
  const own = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  const path = own && new URL(own).pathname;
  navigator.serviceWorker.addEventListener('message', ({ data }: MessageEvent<{ type: string; files: string[] }>) => {
    if (data.type === 'files' && path && !data.files.includes(path)) onOutdated();
  });
  const registration = navigator.serviceWorker.register('/sw.js').catch(() => null);
  return () => void registration.then((r) => r?.update()).catch(() => undefined);
}
