import { useSyncExternalStore } from 'react';
import { cleanName, type Profile } from 'shared';
import { lobby } from './lobby.ts';
import { savedProfile, saveProfile } from './storage.ts';

/** Name und Avatar dieser Person. Leerer Name: noch nie gefragt. */
let profile: Profile = savedProfile();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Gilt sofort auf diesem Gerät und kurz darauf für alle in der Lobby. */
export function setProfile(next: Partial<Profile>): void {
  const name = next.name === undefined ? profile.name : cleanName(next.name);
  // Ein leeres Feld beim Tippen löscht den alten Namen nicht.
  profile = { name: name || profile.name, avatar: next.avatar ?? profile.avatar };
  saveProfile(profile);
  listeners.forEach((listener) => listener());
  clearTimeout(timer);
  timer = setTimeout(() => void lobby.setProfile(profile), 350);
}

export const useProfile = (): Profile =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => profile,
  );
