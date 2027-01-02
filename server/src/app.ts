import { existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import sirv from 'sirv';
import { Accounts } from './account/accounts.ts';
import { Pictures, pictureRoute } from './account/pictures.ts';
import { accountRoute } from './account/route.ts';
import { Trophies } from './account/trophies.ts';
import { Bans } from './admin/bans.ts';
import { adminRoute } from './admin/route.ts';
import { Switches } from './admin/switches.ts';
import { Audit } from './audit.ts';
import { Bets } from './bets/bets.ts';
import { Feed } from './bets/feed.ts';
import { betRoute } from './bets/route.ts';
import { Events } from './events/events.ts';
import { EventStore } from './events/store.ts';
import { json, readJson } from './http.ts';
import { Emotes } from './emotes.ts';
import { Diary } from './lobby/diary.ts';
import { Lobbies } from './lobby/lobbies.ts';
import { Memes } from './memes.ts';
import { addressOf } from './net/address.ts';
import { Limiter } from './net/limits.ts';
import { attachSockets } from './net/sockets.ts';
import { Owner } from './owner.ts';
import { photoRoute } from './photos.ts';
import { Songs } from './songs.ts';

export interface AppOptions {
  clientDir: string;
  ownerPassword: string | undefined;
  production: boolean;
  /** Ohne Datenbank gibt es keine Konten, nur Gäste. */
  database?: string | undefined;
  authSecret?: string | undefined;
  /** Ohne beide Werte gibt es keine Emotes. */
  twitchId?: string | undefined;
  twitchSecret?: string | undefined;
  /** The Odds API. Ohne Schlüssel gibt es keine Sportwetten. */
  oddsKey?: string | undefined;
  /** Darf der Server Meme-Vorlagen aus dem Netz holen? In Tests nicht. */
  memes?: boolean;
  /** Andere Adresse statt der echten, nur zum Testen. */
  oddsUrl?: string | undefined;
}

const HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: https://static-cdn.jtvnw.net; connect-src 'self'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  // Daran erkennt sw.js unsere Seiten, denn Render zeigt beim Aufwachen eine eigene.
  'X-Zhonghua': '1',
};

export interface App extends Server {
  /** Schreibt offene Chipstände weg, bevor der Server endet. */
  finish: () => Promise<void>;
}

export function createApp(options: AppOptions): App {
  const songs = new Songs();
  const emotes = new Emotes(options.twitchId, options.twitchSecret);
  const owner = new Owner(options.ownerPassword, options.production);
  // Bei lokaler Entwicklung liefert Vite den Client, dann fehlt der Build.
  const files = existsSync(options.clientDir)
    ? sirv(options.clientDir, {
        single: true,
        dev: !options.production,
        setHeaders: (res, path) => {
          const hashed = path.startsWith('/assets/');
          res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
        },
      })
    : (_req: IncomingMessage, res: ServerResponse) => json(res, 404, { error: 'notBuilt' });

  const accounts = new Accounts({ database: options.database, secret: options.authSecret, production: options.production });
  const audit = new Audit((entries) => accounts.writeAudit(entries));
  const requests = new Limiter(600, 10);
  const songRequests = new Limiter(40, 0.5);
  const bans = new Bans();
  const switches = new Switches(accounts);
  const writing = new Set<Promise<void>>();
  const trophies = new Trophies(() => accounts.db());
  /** Merkt sich, was noch zu speichern ist, damit der Server erst danach endet. */
  const later = (work: Promise<void>, problem: string) => {
    const write = work.catch((error: unknown) => console.error(problem, error)).finally(() => writing.delete(write));
    writing.add(write);
  };
  const award = async (ids: string[]) => {
    for (const [id, won] of await trophies.check(ids)) sockets.won(id, won);
  };
  const bets = new Bets(() => accounts.db(), new Feed(options.oddsKey, options.oddsUrl || undefined));
  bets.onWon = (ids) => later(award(ids), 'Trophäen nicht geprüft:');
  const diary = new Diary(
    options.authSecret,
    accounts.enabled ? { load: () => accounts.loadDaily(), save: (row) => accounts.saveDaily(row) } : null,
  );
  const lobbies = new Lobbies(Date.now, (match) => {
    if (!accounts.enabled) return;
    const fair = match.people.filter((p) => p.fair).map((p) => p.account);
    later(accounts.record(match).then(() => award(fair)), 'Partie nicht gespeichert:');
  }, switches.off, diary);
  const events = new Events(lobbies, accounts.enabled ? new EventStore(() => accounts.db(), (ids) => later(award(ids), 'Trophäen nicht geprüft:')) : null);
  const pictures = new Pictures(accounts);
  const memes = new Memes();
  if (options.memes) lobbies.memes = { warm: () => void memes.warm(), ids: memes.ids };
  lobbies.face = events.face = bets.face = pictures.face;
  accounts.onDelete = async (id) => {
    await events.forget(id);
    pictures.forget(id);
  };
  const failed = (res: ServerResponse) => (error: unknown) => {
    console.error(error);
    if (!res.headersSent) json(res, 500, { error: 'invalid' });
    else res.end();
  };
  const http = createServer((req, res) => {
    for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/healthz') return void res.end('ok');
    const from = addressOf(req, options.production);
    if (path?.startsWith('/api/') && !requests.take(from)) return json(res, 429, { error: 'tooFast' });
    if (path === '/api/owner') return void ownerRoute(req, res, owner, accounts, audit, from, options.production).catch(failed(res));
    const account = path?.match(/^\/api\/account(?:\/([a-z]{1,10}))?$/);
    if (account) {
      const deps = { accounts, owner, audit, behindProxy: options.production, closed: () => switches.off().includes('signup'), trophies, pictures, onLook: sockets.wear, onVisit: () => bets.tick() };
      return void accountRoute(req, res, account[1] ?? '', deps).catch(failed(res));
    }
    const bet = path?.match(/^\/api\/bets\/([a-z]{1,10})$/);
    if (bet) return void betRoute(req, res, bet[1]!, { bets, accounts, closed: () => switches.off().includes('sport') }).catch(failed(res));
    const admin = path?.match(/^\/api\/admin\/([a-z]{1,10})$/);
    if (admin) {
      const deps = { accounts, owner, audit, lobbies, events, bans, switches, pictures, hands: sockets };
      return void adminRoute(req, res, admin[1]!, deps).catch(failed(res));
    }
    if (path === '/api/song' && req.method === 'GET') {
      if (!songRequests.take(from)) return json(res, 200, { status: 'unknown' });
      const id = new URLSearchParams(req.url?.split('?')[1]).get('id');
      return void songs.info(id).then((info) => json(res, 200, info));
    }
    if (path === '/api/emotes' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return void emotes.list().then((list) => json(res, 200, { emotes: list })).catch(failed(res));
    }
    const picture = path?.match(/^\/api\/picture\/([\w-]{1,40})$/);
    if (picture) return void pictureRoute(req, res, picture[1]!, pictures).catch(failed(res));
    const meme = path?.match(/^\/api\/meme\/(m-\d{1,20})$/);
    if (meme && req.method === 'GET') {
      return void memes
        .image(meme[1]!)
        .then((image) => {
          if (!image) return json(res, 404, { error: 'notFound' });
          res.setHeader('Content-Type', image.type);
          res.setHeader('Cache-Control', 'private, max-age=86400');
          res.end(image.data);
        })
        .catch(failed(res));
    }
    const flag = path?.match(/^\/api\/flag\/([\w-]{1,40})$/);
    if (flag && req.method === 'GET') {
      const svg = lobbies.flags.svg(flag[1]!);
      if (!svg) return json(res, 404, { error: 'notFound' });
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'private, max-age=600');
      return void res.end(svg);
    }
    const photo = path?.match(/^\/api\/photo(?:\/([\w-]{1,40}))?$/);
    if (photo) return void photoRoute(req, res, photo[1] ?? '', lobbies, sockets.broadcast).catch(failed(res));
    if (path?.startsWith('/api/')) return json(res, 404, { error: 'notFound' });
    files(req, res);
  });
  const sockets = attachSockets(http, lobbies, events, owner, accounts, audit, options.production, bans, switches.off);
  switches.onChange = sockets.broadcastAll;
  const finish = async () => {
    switches.close();
    lobbies.closeAll();
    await Promise.all(writing);
    await diary.close();
    await events.flush();
    await Promise.all(writing);
    await audit.close();
    await accounts.close();
  };
  return Object.assign(http, { finish });
}

/** GET: Status, POST: anmelden, DELETE: abmelden. */
async function ownerRoute(
  req: IncomingMessage,
  res: ServerResponse,
  owner: Owner,
  accounts: Accounts,
  audit: Audit,
  from: string,
  secure: boolean,
) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const { cookie } = req.headers;
    const me = accounts.enabled ? await accounts.of(cookie) : null;
    return json(res, 200, { enabled: owner.enabled, owner: accounts.enabled ? me?.role === 'admin' : owner.check(cookie), account: !accounts.enabled || me !== null });
  }
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', owner.cookie(null, secure));
    return json(res, 200, { owner: false });
  }
  // Der JSON-Typ verhindert Anmeldungen über Formulare fremder Seiten.
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
    return json(res, 405, { error: 'invalid' });
  }
  // Die Verwaltung gehört immer zu einem Konto.
  const account = await accounts.of(req.headers.cookie);
  if (accounts.enabled && (!account || account.blocked)) return json(res, 403, { error: 'account' });
  const password = (await readJson(req))?.password;
  if (typeof password !== 'string') return json(res, 400, { error: 'invalid' });
  const result = owner.login(password, from);
  if (!result.ok) {
    if (result.reason !== 'off') audit.add({ kind: result.reason === 'wait' ? 'ownerBlocked' : 'ownerWrong' });
    return json(res, { off: 503, wrong: 401, wait: 429 }[result.reason], { error: result.reason });
  }
  // Wer das Passwort des Besitzers kennt, wird mit diesem Konto Admin.
  const by = account && { account: account.id, name: account.username };
  audit.add({ kind: 'ownerLogin', ...(by ? { by } : {}) });
  if (account && account.role !== 'admin') {
    await accounts.setRole(account.id, 'admin');
    audit.add({ kind: 'admin', to: by! });
  }
  res.setHeader('Set-Cookie', owner.cookie(result.session, secure));
  json(res, 200, { owner: true });
}
