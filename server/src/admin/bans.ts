import type { GuestBan } from 'shared';
import { newId } from '../random.ts';

/** Gesperrte Browser, nur bis zum nächsten Neustart. Ein privates Fenster umgeht das, mehr geht bei Gästen nicht. */
export class Bans {
  private readonly byDevice = new Map<string, GuestBan & { account: string | null }>();

  /** `account`: Der Browser gehört zu einem gesperrten Konto und wird mit ihm wieder frei. */
  add(device: string, name: string, account: string | null = null): void {
    if (device && !this.byDevice.has(device)) this.byDevice.set(device, { id: newId(), name, account });
  }

  has(device: string): boolean {
    return this.byDevice.has(device);
  }

  /** Die Kennung des Browsers bleibt hier, Admins sehen nur eine eigene für die Sperre. */
  list(): GuestBan[] {
    return [...this.byDevice.values()].filter((b) => b.account === null).map(({ id, name }) => ({ id, name }));
  }

  lift(id: string): GuestBan | null {
    return this.drop((b) => b.id === id && b.account === null);
  }

  liftAccount(account: string): void {
    while (this.drop((b) => b.account === account));
  }

  private drop(match: (ban: GuestBan & { account: string | null }) => boolean): GuestBan | null {
    for (const [device, ban] of this.byDevice) {
      if (!match(ban)) continue;
      this.byDevice.delete(device);
      return ban;
    }
    return null;
  }
}
