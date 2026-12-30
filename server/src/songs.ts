import { VIDEO_ID } from 'shared';

export type SongInfo = { status: 'ok'; title: string } | { status: 'missing' | 'blocked' | 'unknown' };

const REMEMBER = 500;
const PER_MINUTE = 60;

/** Fragt bei YouTube Titel und Einbettbarkeit ab, ohne Schlüssel. Von den Freunden wird nichts übertragen. */
export class Songs {
  private readonly known = new Map<string, SongInfo>();
  private window = { start: 0, count: 0 };

  constructor(
    private readonly load: (url: string) => Promise<Response> = (url) => fetch(url, { signal: AbortSignal.timeout(5000) }),
    private readonly now: () => number = Date.now,
  ) {}

  async info(id: string | null): Promise<SongInfo> {
    if (!id || !VIDEO_ID.test(id)) return { status: 'missing' };
    const known = this.known.get(id);
    if (known) return known;
    if (this.now() - this.window.start > 60_000) this.window = { start: this.now(), count: 0 };
    if (++this.window.count > PER_MINUTE) return { status: 'unknown' };

    const info = await this.ask(id);
    // Nur sichere Antworten merken, Störungen nicht.
    if (info.status === 'unknown') return info;
    if (this.known.size >= REMEMBER) this.known.delete(this.known.keys().next().value!);
    this.known.set(id, info);
    return info;
  }

  private async ask(id: string): Promise<SongInfo> {
    try {
      const video = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
      const response = await this.load(`https://www.youtube.com/oembed?format=json&url=${video}`);
      if (response.status === 400 || response.status === 404) return { status: 'missing' };
      if (response.status === 401) return { status: 'blocked' };
      if (!response.ok) return { status: 'unknown' };
      const data: unknown = await response.json();
      const title = typeof data === 'object' && data !== null && 'title' in data ? data.title : null;
      return typeof title === 'string' ? { status: 'ok', title: title.slice(0, 200) } : { status: 'unknown' };
    } catch {
      return { status: 'unknown' };
    }
  }
}
