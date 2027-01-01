import { SWITCHES, type Switch } from 'shared';
import type { Accounts } from '../account/accounts.ts';

const RETRY_MS = 15_000;

/** Was Admins abgeschaltet haben. Liegt in der Datenbank und hält auch nach einem Neustart. */
export class Switches {
  private names: Switch[] = [];
  private timer: NodeJS.Timeout | null = null;
  /** Nach dem Laden und nach jeder Änderung. */
  onChange: () => void = () => undefined;

  constructor(private readonly accounts: Accounts) {
    if (accounts.enabled) void this.load();
  }

  private async load(): Promise<void> {
    try {
      const names = await this.accounts.loadSwitches();
      // Spiele können umbenannt werden oder wegfallen.
      this.names = SWITCHES.filter((s) => names.includes(s));
      if (this.names.length) this.onChange();
    } catch {
      this.timer = setTimeout(() => void this.load(), RETRY_MS);
      this.timer.unref();
    }
  }

  off = (): Switch[] => this.names;

  /** Speichert zuerst. Klappt das nicht, ändert sich nichts. */
  async set(name: Switch, on: boolean): Promise<void> {
    if (this.accounts.enabled) await this.accounts.saveSwitch(name, on);
    this.names = [...this.names.filter((s) => s !== name), ...(on ? [] : [name])];
    this.onChange();
  }

  close(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}
