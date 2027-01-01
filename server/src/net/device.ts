import type { IncomingMessage } from 'node:http';
import { newToken } from '../random.ts';

const COOKIE = 'zh_device';
const known = new WeakMap<IncomingMessage, string>();

/**
 * Erkennt denselben Browser wieder, damit niemand darin zwei Plätze am selben Tisch belegt.
 * Ein privates Fenster umgeht das. Die Kennung bleibt im Arbeitsspeicher und geht an niemanden.
 */
export function deviceOf(req: IncomingMessage): string {
  const sent = /(?:^|;\s*)zh_device=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  const id = sent ?? known.get(req) ?? newToken();
  known.set(req, id);
  return id;
}

export const deviceCookie = (req: IncomingMessage, secure: boolean): string =>
  `${COOKIE}=${deviceOf(req)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? '; Secure' : ''}`;
