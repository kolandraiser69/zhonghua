import { useSyncExternalStore } from 'react';
import { cleanName, type Profile } from 'shared';
import { lobby } from './lobby.ts';
import { savedProfile, saveProfile } from './storage.ts';

/** Name und Avatar dieser Person. Leerer Name: noch nie gefragt. */
let profile: Profile = savedProfile();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Hört auf eigene Änderungen, nicht auf die aus dem Konto. */
let tell: (profile: Profile) => void = () => undefined;
export const onProfile = (listen: (profile: Profile) => void): void => void (tell = listen);

/** Gilt sofort auf diesem Gerät und kurz darauf für alle in der Lobby. */
export function setProfile(next: Partial<Profile>): void {
  const name = next.name === undefined ? profile.name : cleanName(next.name);
  // Ein leeres Feld beim Tippen löscht den alten Namen nicht.
  keep({ name: name || profile.name, avatar: next.avatar ?? profile.avatar });
  clearTimeout(timer);
  timer = setTimeout(() => {
    void lobby.setProfile(profile);
    tell(profile);
  }, 350);
}

/** Name und Avatar kommen aus dem Konto. */
export function adoptProfile({ name, avatar }: Profile): void {
  if (name === profile.name && avatar === profile.avatar) return;
  clearTimeout(timer);
  keep({ name, avatar });
  void lobby.setProfile(profile);
}

function keep(next: Profile): void {
  profile = next;
  saveProfile(profile);
  listeners.forEach((listener) => listener());
}

export const useProfile = (): Profile =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => profile,
  );
