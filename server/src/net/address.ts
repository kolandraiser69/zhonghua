import type { IncomingMessage } from 'node:http';
import { isIPv6 } from 'node:net';

/**
 * Woher eine Verbindung kommt, für Limits. Bleibt im Arbeitsspeicher und geht an niemanden.
 * Vor Render sitzt Cloudflare und überschreibt `CF-Connecting-IP`. Ohne Cloudflare davor könnte jeder den Wert fälschen.
 */
export function addressOf(req: IncomingMessage, behindProxy: boolean): string {
  const header = behindProxy ? req.headers['cf-connecting-ip'] : undefined;
  return network(typeof header === 'string' ? header : (req.socket.remoteAddress ?? ''));
}

/** Ein IPv6-Anschluss hat ein ganzes /64, darum zählen dort nur die ersten vier Blöcke. */
export function network(ip: string): string {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1]!;
  const plain = ip.split('%')[0]!;
  if (!isIPv6(plain)) return ip;
  const [head = '', tail] = new URL(`http://[${plain}]`).hostname.slice(1, -1).split('::');
  const blocks = (part: string) => (part ? part.split(':') : []);
  const [first, last] = [blocks(head), blocks(tail ?? '')];
  const gap = Array<string>(8 - first.length - last.length).fill('0');
  // Mit `::` bleibt es eine gültige Adresse. Better Auth wirft sonst alle in einen Topf.
  return `${[...first, ...gap, ...last].slice(0, 4).join(':')}::`;
}
