import type { IncomingMessage, ServerResponse } from 'node:http';
import { isRecord } from './net/parse.ts';

export function json(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

/** Liest ein kleines JSON-Objekt. `null` bei allem anderen. */
export async function readJson(req: IncomingMessage): Promise<Record<string, unknown> | null> {
  try {
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of req as AsyncIterable<Buffer>) {
      size += part.length;
      if (size > 2_000) return null;
      parts.push(part);
    }
    const data: unknown = JSON.parse(Buffer.concat(parts).toString('utf8'));
    return isRecord(data) ? data : null;
  } catch {
    return null;
  }
}
