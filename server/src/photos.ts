import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseCode, PHOTO_BYTES, PHOTO_SIDE } from 'shared';
import type { Lobbies, Lobby } from './lobby/lobbies.ts';

/** Nur JPEG in unserer Größe. Der Client verkleinert vorher, dabei fallen auch Ort und Kameradaten weg. */
export function fitsPhoto(data: Buffer): boolean {
  if (data.length < 100 || data.length > PHOTO_BYTES || data.readUInt16BE(0) !== 0xffd8) return false;
  let at = 2;
  while (at + 9 < data.length && data[at] === 0xff) {
    const marker = data[at + 1]!;
    // SOF0 bis SOF15 tragen die Maße, außer den Tabellen C4, C8 und CC.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const [height, width] = [data.readUInt16BE(at + 5), data.readUInt16BE(at + 7)];
      return width > 0 && height > 0 && width <= PHOTO_SIDE && height <= PHOTO_SIDE;
    }
    at += 2 + data.readUInt16BE(at + 2);
  }
  return false;
}

const header = (req: IncomingMessage, name: string): string => {
  const value = req.headers[name];
  return typeof value === 'string' ? value : '';
};

/** GET: Bild ansehen, POST: hochladen, DELETE: das eigene löschen. */
export async function photoRoute(req: IncomingMessage, res: ServerResponse, id: string, lobbies: Lobbies, changed: (lobby: Lobby) => void): Promise<void> {
  const end = (status: number) => {
    res.statusCode = status;
    res.end();
  };
  if (req.method === 'GET') {
    const data = lobbies.photo(id);
    if (!data) return end(404);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.end(data);
    return;
  }
  // Eigene Kopfzeilen kann eine fremde Seite nicht mitschicken.
  const code = parseCode(header(req, 'x-lobby'));
  const token = header(req, 'x-seat');
  if (!code || !token) return end(400);
  if (req.method === 'DELETE') {
    const lobby = lobbies.dropPhoto(code, token, id);
    if (lobby) changed(lobby);
    return end(lobby ? 204 : 409);
  }
  if (req.method !== 'POST' || id) return end(405);
  const data = await read(req);
  if (!data || !fitsPhoto(data)) return end(415);
  const lobby = lobbies.addPhoto(code, token, data);
  if (lobby) changed(lobby);
  end(lobby ? 204 : 409);
}

async function read(req: IncomingMessage): Promise<Buffer | null> {
  try {
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of req as AsyncIterable<Buffer>) {
      size += part.length;
      if (size > PHOTO_BYTES) return null;
      parts.push(part);
    }
    return Buffer.concat(parts);
  } catch {
    return null;
  }
}
