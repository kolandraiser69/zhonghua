import { createHash } from 'node:crypto';
import { lookup } from 'node:dns';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { get } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { withPicture } from 'shared';

export const PICTURE_URL_MAX = 500;
const PICTURE_BYTES = 3_000_000;
const KEEP_MS = 24 * 60 * 60_000;
const RETRY_MS = 5 * 60_000;
const LOAD_MS = 8_000;
const REDIRECTS = 3;

/** Macht aus dem Code eines Avatars den mit Profilbild, wenn das Konto eines hat. */
export type Face = (account: string | null, avatar: string) => string;
export interface Picture {
  type: string;
  data: Buffer;
}
type Load = (url: string) => Promise<Picture | null>;
interface Store {
  enabled: boolean;
  loadPictures: () => Promise<{ id: string; picture: string | null }[]>;
  savePicture: (id: string, picture: string | null) => Promise<void>;
}
interface Entry {
  id: string;
  url: string;
  picture: Picture | null;
  triedAt: number;
  loading: Promise<void> | null;
}

/**
 * Profilbilder der Admins. In der Datenbank steht nur die Adresse. Das Bild holt der Server und reicht es weiter,
 * damit kein Gerät der Freunde die fremde Seite berührt. Lässt es sich nicht laden, zeigt der Client den Avatar.
 */
export class Pictures {
  private readonly byAccount = new Map<string, Entry>();
  private starting: Promise<void> | null = null;

  constructor(
    private readonly store: Store,
    private readonly load: Load = fetchPicture,
    private readonly now: () => number = Date.now,
  ) {
    void this.ready();
  }

  /** Scheitert das Laden der Liste, versucht es die nächste Frage noch einmal. */
  private ready(): Promise<void> {
    if (!this.store.enabled) return Promise.resolve();
    return (this.starting ??= this.store.loadPictures().then(
      (rows) => rows.forEach((r) => r.picture && !this.byAccount.has(r.id) && this.byAccount.set(r.id, this.entry(r.id, r.picture))),
      () => void (this.starting = null),
    ));
  }

  private entry(account: string, url: string): Entry {
    return { id: createHash('sha256').update(`${account} ${url}`).digest('base64url').slice(0, 20), url, picture: null, triedAt: -Infinity, loading: null };
  }

  readonly face: Face = (account, avatar) => {
    if (!this.starting) void this.ready();
    const id = account && this.idOf(account);
    return id ? withPicture(avatar, id) : avatar;
  };

  idOf(account: string): string | null {
    return this.byAccount.get(account)?.id ?? null;
  }

  async of(account: string): Promise<{ url: string | null; id: string | null }> {
    await this.ready();
    const entry = this.byAccount.get(account);
    return { url: entry?.url ?? null, id: entry?.id ?? null };
  }

  /** `false`: Das Bild ließ sich nicht laden, dann bleibt alles, wie es war. */
  async set(account: string, url: string | null): Promise<boolean> {
    await this.ready();
    if (url === null) {
      await this.store.savePicture(account, null);
      this.byAccount.delete(account);
      return true;
    }
    const entry = this.entry(account, url);
    await this.refresh(entry);
    if (!entry.picture) return false;
    await this.store.savePicture(account, url);
    this.byAccount.set(account, entry);
    return true;
  }

  forget(account: string): void {
    this.byAccount.delete(account);
  }

  async get(id: string): Promise<Picture | null> {
    await this.ready();
    const entry = [...this.byAccount.values()].find((e) => e.id === id);
    if (!entry) return null;
    const wait = entry.picture ? KEEP_MS : RETRY_MS;
    if (this.now() - entry.triedAt >= wait) await (entry.loading ??= this.refresh(entry).finally(() => (entry.loading = null)));
    return entry.picture;
  }

  /** Ein altes Bild bleibt, wenn das neue Laden scheitert. */
  private async refresh(entry: Entry): Promise<void> {
    const picture = await this.load(entry.url).catch(() => null);
    entry.triedAt = this.now();
    if (picture) entry.picture = picture;
  }
}

export async function pictureRoute(req: IncomingMessage, res: ServerResponse, id: string, pictures: Pictures): Promise<void> {
  const picture = req.method === 'GET' ? await pictures.get(id) : null;
  if (!picture) {
    res.statusCode = 404;
    res.setHeader('Cache-Control', 'no-store');
    return void res.end();
  }
  res.setHeader('Content-Type', picture.type);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.end(picture.data);
}

/** Nur was Browser als reines Bild zeigen. SVG fehlt mit Absicht, darin könnte ein Skript stecken. */
export function pictureType(data: Buffer): string | null {
  const text = (from: number, to: number) => data.subarray(from, to).toString('latin1');
  if (data.length < 24) return null;
  if (data.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (data.readUIntBE(0, 3) === 0xffd8ff) return 'image/jpeg';
  if (text(0, 4) === 'GIF8') return 'image/gif';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  return text(4, 12) === 'ftypavif' ? 'image/avif' : null;
}

/** Eigene und private Netze. Der Server darf über eine Bildadresse nichts Internes abfragen. */
const INSIDE = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
  ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) INSIDE.addSubnet(net, bits, 'ipv4');
/** Bei IPv6 ist nur 2000::/3 öffentlich. Darin sind 6to4 und Teredo Umwege zu IPv4. */
const OUTSIDE6 = new BlockList();
OUTSIDE6.addSubnet('2000::', 3, 'ipv6');
const TUNNEL6 = new BlockList();
TUNNEL6.addSubnet('2002::', 16, 'ipv6');
TUNNEL6.addSubnet('2001::', 32, 'ipv6');
export function isPublic(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !INSIDE.check(ip, 'ipv4');
  return family === 6 && OUTSIDE6.check(ip, 'ipv6') && !TUNNEL6.check(ip, 'ipv6');
}

/** Prüft genau die Adresse, mit der danach verbunden wird. Eine Prüfung davor ließe sich umgehen. */
const safeLookup: LookupFunction = (host, options, done) => {
  lookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, '', 0);
    const good = found.filter((a) => isPublic(a.address));
    const [first] = good;
    if (!first) return done(new Error('keine öffentliche Adresse'), '', 0);
    if (options.all) done(null, good);
    else done(null, first.address, first.family);
  });
};

export function parsePictureUrl(input: string): URL | null {
  if (!URL.canParse(input)) return null;
  const url = new URL(input);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  // Bei einer Zahl als Host fragt Node niemanden nach der Adresse, darum hier prüfen.
  const fine = url.protocol === 'https:' && !url.username && !url.password && !url.port && (!isIP(host) || isPublic(host));
  return fine ? url : null;
}

export async function fetchPicture(input: string): Promise<Picture | null> {
  const signal = AbortSignal.timeout(LOAD_MS);
  let url = parsePictureUrl(input);
  for (let hop = 0; url && hop <= REDIRECTS; hop++) {
    const answer: IncomingMessage = await new Promise((resolve, reject) => {
      get(url!.href, { lookup: safeLookup, signal, headers: { accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif', 'user-agent': 'Mozilla/5.0 (compatible; picture-fetch)' } }, resolve).on('error', reject);
    });
    const status = answer.statusCode ?? 0;
    if (status >= 300 && status < 400 && answer.headers.location) {
      answer.destroy();
      url = URL.canParse(answer.headers.location, url.href) ? parsePictureUrl(new URL(answer.headers.location, url).href) : null;
      continue;
    }
    if (status !== 200) {
      answer.destroy();
      return null;
    }
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of answer as AsyncIterable<Buffer>) {
      size += part.length;
      if (size > PICTURE_BYTES) return null;
      parts.push(part);
    }
    const data = Buffer.concat(parts);
    const type = pictureType(data);
    return type ? { type, data } : null;
  }
  return null;
}
