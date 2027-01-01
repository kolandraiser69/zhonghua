import type { Emote } from 'shared';

/** Twitch erlaubt höchstens 24 Stunden Zwischenspeicher. Wir holen früher neu, damit auch der Browser darunter bleibt. */
export const EMOTES_KEEP_MS = 24 * 60 * 60_000;
const REFRESH_MS = 12 * 60 * 60_000;
const RETRY_MS = 60_000;
const CDN = 'https://static-cdn.jtvnw.net/emoticons/v2/';

type Load = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * Die globalen Emotes von Twitch. Die Schlüssel bleiben hier, der Browser bekommt nur Namen und Bildadressen.
 * Bilder laden die Geräte direkt bei Twitch, wir speichern keine. Ohne Schlüssel gibt es keine Emotes.
 */
export class Emotes {
  private emotes: Emote[] = [];
  private loadedAt = -Infinity;
  private retryAt = -Infinity;
  private token: { value: string; until: number } | null = null;
  private asking: Promise<void> | null = null;

  constructor(
    private readonly id: string | undefined,
    private readonly secret: string | undefined,
    private readonly load: Load = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(5_000) }),
    private readonly now: () => number = Date.now,
  ) {}

  async list(): Promise<Emote[]> {
    if (!this.id || !this.secret) return [];
    if (this.now() - this.loadedAt > REFRESH_MS && this.now() >= this.retryAt) {
      this.asking ??= this.refresh().finally(() => (this.asking = null));
      await this.asking;
    }
    if (this.now() - this.loadedAt > EMOTES_KEEP_MS) this.emotes = [];
    return this.emotes;
  }

  private async refresh(): Promise<void> {
    try {
      let response = await this.ask();
      if (response.status === 401) {
        this.token = null;
        response = await this.ask();
      }
      if (!response.ok) throw new Error(`Status ${response.status}`);
      this.emotes = read(await response.json());
      this.loadedAt = this.now();
    } catch (error) {
      this.retryAt = this.now() + RETRY_MS;
      console.error('Emotes nicht geladen:', error instanceof Error ? error.message : 'unbekannt');
    }
  }

  private async ask(): Promise<Response> {
    const token = await this.access();
    return this.load('https://api.twitch.tv/helix/chat/emotes/global', {
      headers: { authorization: `Bearer ${token}`, 'client-id': this.id! },
    });
  }

  private async access(): Promise<string> {
    if (this.token && this.token.until > this.now()) return this.token.value;
    const body = new URLSearchParams({ client_id: this.id!, client_secret: this.secret!, grant_type: 'client_credentials' });
    const response = await this.load('https://id.twitch.tv/oauth2/token', { method: 'POST', body });
    if (!response.ok) throw new Error(`Anmeldung ${response.status}`);
    const data = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
    if (typeof data.access_token !== 'string' || typeof data.expires_in !== 'number') throw new Error('Anmeldung unlesbar');
    this.token = { value: data.access_token, until: this.now() + (data.expires_in - 60) * 1_000 };
    return this.token.value;
  }
}

function read(input: unknown): Emote[] {
  const { data, template } = input as { data?: unknown; template?: unknown };
  if (!Array.isArray(data) || typeof template !== 'string') throw new Error('Antwort unlesbar');
  return data.flatMap((entry: unknown) => {
    const { id, name, format } = entry as { id?: unknown; name?: unknown; format?: unknown };
    if (typeof id !== 'string' || !/^\w{1,80}$/.test(id) || typeof name !== 'string' || !/^\S{1,40}$/.test(name)) return [];
    const url = (kind: string, theme: string) =>
      template.replace('{{id}}', id).replace('{{format}}', kind).replace('{{theme_mode}}', theme).replace('{{scale}}', '2.0');
    const best = Array.isArray(format) && format.includes('animated') ? 'animated' : 'static';
    const emote = { name, dark: url(best, 'dark'), light: url(best, 'light'), still: { dark: url('static', 'dark'), light: url('static', 'light') } };
    return emote.dark.startsWith(CDN) && !emote.dark.includes('{') ? [emote] : [];
  });
}
