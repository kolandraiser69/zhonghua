import type { IncomingMessage } from 'node:http';

/** Kommt die Anfrage von unserer eigenen Seite? Browser schicken `Origin` bei jedem POST und jedem Socket mit. */
export function sameOrigin({ headers }: Pick<IncomingMessage, 'headers'>): boolean {
  const { origin, host } = headers;
  return origin !== undefined && URL.canParse(origin) && new URL(origin).host === host;
}
