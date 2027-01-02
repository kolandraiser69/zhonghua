import { MEME_MARK } from 'shared';

const LIST = 'https://api.imgflip.com/get_memes';
const HOST = 'i.imgflip.com';
export const MEMES_KEEP_MS = 24 * 60 * 60_000;
const RETRY_MS = 30_000;
/** Größer ist keine der Vorlagen. */
const IMAGE_BYTES = 4_000_000;
/** So viel Platz bekommen die Bilder im Arbeitsspeicher. */
const KEEP_BYTES = 32_000_000;
/** Über den Anschlag muss hier niemand Witze schreiben. */
const LEFT_OUT = /9\s*\/\s*11/;

type Load = (url: string) => Promise<Response>;
export interface MemeImage {
  type: 'image/jpeg' | 'image/png';
  data: Buffer;
}

/**
 * Bekannte Meme-Vorlagen von Imgflip. Ihre Schnittstelle erlaubt, die Bilder zu laden und selbst auszuliefern.
 * So berühren die Geräte der Freunde die fremde Seite nie. Im Repo liegt kein einziges Bild.
 */
export class Memes {
  private readonly known = new Map<string, string>();
  private current: string[] = [];
  private loadedAt = -Infinity;
  private retryAt = -Infinity;
  private asking: Promise<void> | null = null;
  private readonly images = new Map<string, MemeImage>();
  private readonly loading = new Map<string, Promise<MemeImage | null>>();

  constructor(
    private readonly load: Load = (url) => fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8_000) }),
    private readonly now: () => number = Date.now,
  ) {}

  ids = (): string[] => this.current;

  /** Holt die Liste, wenn sie fehlt oder alt ist. Die alte gilt weiter, bis die neue da ist. */
  warm = (): Promise<void> => {
    if (this.now() - this.loadedAt < MEMES_KEEP_MS || this.now() < this.retryAt) return this.asking ?? Promise.resolve();
    return (this.asking ??= this.refresh().finally(() => (this.asking = null)));
  };

  private async refresh(): Promise<void> {
    try {
      const response = await this.load(LIST);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const found = readMemes(await response.json());
      if (found.length < 10) throw new Error('Liste unlesbar');
      for (const { id, url } of found) this.known.set(id, url);
      this.current = found.map((m) => m.id);
      this.loadedAt = this.now();
    } catch (error) {
      this.retryAt = this.now() + RETRY_MS;
      console.error('Meme-Vorlagen nicht geladen:', error instanceof Error ? error.message : 'unbekannt');
    }
  }

  /** Nur Bilder aus der Liste, `null` wenn es keins gibt. */
  async image(id: string): Promise<MemeImage | null> {
    const kept = this.images.get(id);
    if (kept) {
      this.images.delete(id);
      this.images.set(id, kept);
      return kept;
    }
    const url = this.known.get(id);
    if (!url) return null;
    let asking = this.loading.get(id);
    if (!asking) this.loading.set(id, (asking = this.fetchImage(id, url).finally(() => this.loading.delete(id))));
    return asking;
  }

  private async fetchImage(id: string, url: string): Promise<MemeImage | null> {
    try {
      const response = await this.load(url);
      if (!response.ok || Number(response.headers.get('content-length') ?? 0) > IMAGE_BYTES) return null;
      const data = Buffer.from(await response.arrayBuffer());
      const type = kindOf(data);
      if (!type || data.length > IMAGE_BYTES) return null;
      const image = { type, data };
      this.images.set(id, image);
      let bytes = 0;
      for (const other of this.images.values()) bytes += other.data.length;
      for (const [old, { data: gone }] of this.images) {
        if (bytes <= KEEP_BYTES) break;
        this.images.delete(old);
        bytes -= gone.length;
      }
      return image;
    } catch {
      return null;
    }
  }
}

function kindOf(data: Buffer): MemeImage['type'] | null {
  if (data.length < 100) return null;
  if (data.readUInt16BE(0) === 0xffd8) return 'image/jpeg';
  return data.readUInt32BE(0) === 0x89504e47 ? 'image/png' : null;
}

/** Nimmt nur, was wie erwartet aussieht: Bilder vom bekannten Server in einem Format, das auf ein Handy passt. */
export function readMemes(input: unknown): { id: string; url: string }[] {
  const list = (input as { data?: { memes?: unknown } } | null)?.data?.memes;
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry: unknown) => {
    const { id, name, url, width, height } = (entry ?? {}) as Record<string, unknown>;
    if (typeof id !== 'string' || !/^\d{1,20}$/.test(id) || typeof url !== 'string' || typeof width !== 'number' || typeof height !== 'number') return [];
    const ratio = width / height;
    if (!(ratio >= 0.5 && ratio <= 2.2) || (typeof name === 'string' && LEFT_OUT.test(name))) return [];
    const address = URL.parse(url);
    return address?.protocol === 'https:' && address.host === HOST ? [{ id: MEME_MARK + id, url: address.href }] : [];
  });
}
