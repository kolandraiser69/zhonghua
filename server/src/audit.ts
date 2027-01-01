import type { GameId } from 'shared';

export type AuditKind =
  | 'evening' | 'whisper' | 'start' | 'end' | 'chips' | 'released' | 'nudged' | 'idle' | 'returned' | 'sameSeat' | 'sameNetwork'
  | 'rejected' | 'denied' | 'flood' | 'codeGuessing'
  | 'ownerLogin' | 'ownerWrong' | 'ownerBlocked' | 'admin' | 'link' | 'loginBlocked';

export interface Person {
  account: string | null;
  name: string;
}
export interface AuditEntry {
  kind: AuditKind;
  lobby?: string;
  game?: GameId | null;
  /** Wer es getan hat. */
  by?: Person;
  /** Wen es betrifft. */
  to?: Person;
  /** Nur Zahlen und Kürzel, nie Karten, Adressen oder Passwörter. */
  detail?: Record<string, string | number | boolean>;
}
export type StoredEntry = AuditEntry & { at: Date };

const FLUSH_MS = 30_000;
const WAITING_MAX = 1_000;
/** Dasselbe Ereignis derselben Person zählt nur einmal pro Minute, sonst ließe sich die Datenbank vollschreiben. */
const REPEAT_MS = 60_000;
const NOISY = new Set<AuditKind>(['rejected', 'denied', 'flood', 'codeGuessing', 'ownerWrong', 'ownerBlocked', 'loginBlocked', 'sameSeat', 'sameNetwork', 'returned']);

/** Sammelt, was für die Aufsicht zählt, und schreibt es gebündelt weg. Ein Ausfall der Datenbank hält nie das Spiel auf. */
export class Audit {
  private waiting: StoredEntry[] = [];
  private readonly recent = new Map<string, number>();
  private readonly timer: NodeJS.Timeout;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly write: (entries: StoredEntry[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {
    this.timer = setInterval(() => void this.flush(), FLUSH_MS);
    this.timer.unref();
  }

  add(entry: AuditEntry): void {
    const now = this.now();
    if (NOISY.has(entry.kind)) {
      const key = [entry.kind, entry.lobby, entry.by?.account, entry.by?.name, entry.to?.name].join('|');
      if (now - (this.recent.get(key) ?? -REPEAT_MS) < REPEAT_MS) return;
      if (this.recent.size > 1_000) this.recent.clear();
      this.recent.set(key, now);
    }
    this.waiting.push({ ...entry, at: new Date(now) });
    if (this.waiting.length > WAITING_MAX) this.waiting.shift();
  }

  flush(): Promise<void> {
    this.writing = this.writing.then(async () => {
      if (this.waiting.length === 0) return;
      const entries = this.waiting;
      this.waiting = [];
      try {
        await this.write(entries);
      } catch (error) {
        this.waiting = [...entries, ...this.waiting].slice(-WAITING_MAX);
        console.error('Protokoll nicht gespeichert:', error instanceof Error ? error.message : error);
      }
    });
    return this.writing;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }
}
