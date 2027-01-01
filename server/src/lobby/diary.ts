import { createHmac } from 'node:crypto';

/** Wer spielt: ein Konto, sonst der Browser. */
export interface DiaryPerson {
  account: string | null;
  device: string;
}
export interface DiaryRow {
  userId: string;
  key: string;
  tries: string;
}
/** Zugang zur Datenbank. Ohne sie liegt alles nur im Arbeitsspeicher. */
export interface DiaryStore {
  load: () => Promise<DiaryRow[]>;
  save: (row: DiaryRow) => Promise<void>;
}
/** So lange hebt der Server Eingaben auf. Gebraucht wird nur der laufende Tag. */
export const DIARY_MS = 3 * 86_400_000;
const RETRY_MS = 15_000;
const KEEP_KEYS = 6;

/**
 * Was jemand zum Tageswort schon eingegeben hat. So gibt es pro Tag nur sechs Versuche, egal in welcher Lobby.
 * Bei Konten hält das auch nach einem Neustart, bei Gästen gilt es pro Browser und bis zum Neustart.
 */
export class Diary {
  private readonly pages = new Map<string, Map<string, string[]>>();
  private timer: NodeJS.Timeout | null = null;
  private readonly writing = new Set<Promise<void>>();

  constructor(
    private readonly secret = '',
    private readonly store: DiaryStore | null = null,
  ) {
    if (store) void this.load(store);
  }

  private async load(store: DiaryStore): Promise<void> {
    try {
      for (const { userId, key, tries } of await store.load()) {
        const page = this.page(key);
        const words = tries.split(' ').filter(Boolean);
        // Wer inzwischen weitergespielt hat, behält den neueren Stand.
        if ((page.get(`k:${userId}`)?.length ?? 0) < words.length) page.set(`k:${userId}`, words);
      }
    } catch {
      this.timer = setTimeout(() => void this.load(store), RETRY_MS);
      this.timer.unref();
    }
  }

  private page(key: string): Map<string, string[]> {
    const old = this.pages.get(key);
    if (old) return old;
    const page = new Map<string, string[]>();
    this.pages.set(key, page);
    while (this.pages.size > KEEP_KEYS) this.pages.delete(this.pages.keys().next().value!);
    return page;
  }

  read({ account, device }: DiaryPerson, key: string): string[] | null {
    const page = this.pages.get(key);
    return (account ? page?.get(`k:${account}`) : undefined) ?? (device ? page?.get(`b:${device}`) : undefined) ?? null;
  }

  write({ account, device }: DiaryPerson, key: string, tries: string[]): void {
    const who = account ? `k:${account}` : device ? `b:${device}` : null;
    if (who === null || tries.length === 0) return;
    const page = this.page(key);
    if ((page.get(who)?.length ?? 0) >= tries.length) return;
    page.set(who, [...tries]);
    if (!account || !this.store) return;
    const write = this.store
      .save({ userId: account, key, tries: tries.join(' ') })
      .catch((error: unknown) => console.error('Tageswort nicht gespeichert:', error))
      .finally(() => this.writing.delete(write));
    this.writing.add(write);
  }

  /** Immer dieselbe Zahl zum selben Text, ohne das Geheimnis nicht vorherzusagen. */
  fixed = (label: string, max: number): number =>
    createHmac('sha256', this.secret).update(label).digest().readUInt32BE(0) % max;

  async close(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    await Promise.all(this.writing);
  }
}
