/** Kennung eines YouTube-Videos. Nur solche Zeichen landen je in einer Adresse. */
export const VIDEO_ID = /^[\w-]{11}$/;

/** Liest die Kennung aus einem YouTube-Link: normal, kurz, Shorts, Live oder YouTube Music. */
export function parseVideo(input: string): string | null {
  const link = /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(youtube\.com|youtu\.be)\/([^\s]{1,500})$/i.exec(input.trim());
  if (!link) return null;
  const [, host, rest] = link as unknown as [string, string, string];
  const id =
    host.toLowerCase() === 'youtu.be'
      ? /^([\w-]{11})(?![\w-])/.exec(rest)
      : (/^(?:shorts|embed|live)\/([\w-]{11})(?![\w-])/.exec(rest) ?? /^watch\?(?:[^#]*&)?v=([\w-]{11})(?![\w-])/.exec(rest));
  return id?.[1] ?? null;
}
