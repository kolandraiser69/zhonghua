import { memo, useEffect, useState } from 'react';
import { splitAvatar, type Frame } from 'shared';
import { calm } from '../theme.ts';

type Draw = (typeof import('./avatarDrawing.ts'))['draw'];
let draw: Draw | null = null;
/** Lädt gleich beim Start, hält aber den ersten Screen nicht auf. */
const loading = import('./avatarDrawing.ts').then((file) => (draw = file.draw));

/** Profilbilder, die schon geladen sind. Bis dahin und bei einem Fehler gilt der gezeichnete Avatar. */
const pictures = new Map<string, Promise<string | null>>();
const RETRY_MS = 5 * 60_000;
function picture(id: string): Promise<string | null> {
  const known = pictures.get(id);
  if (known) return known;
  const url = `/api/picture/${id}`;
  const image = new Image();
  image.src = url;
  const next = image.decode().then(
    () => (calm() ? still(image) : url),
    () => {
      setTimeout(() => pictures.delete(id), RETRY_MS);
      return null;
    },
  );
  pictures.set(id, next);
  return next;
}
/** Ohne Animationen steht auch ein bewegtes Bild still. */
function still(image: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  canvas.getContext('2d')?.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
  return canvas.toDataURL();
}

export const Avatar = memo(function Avatar({ seed, size, frame }: { seed: string; size: number; frame?: Frame | null | undefined }) {
  const { code, picture: id } = splitAvatar(seed);
  const [ready, setReady] = useState(draw !== null);
  const [photo, setPhoto] = useState<{ id: string; src: string } | null>(null);
  useEffect(() => {
    if (!ready) void loading.then(() => setReady(true));
  }, [ready]);
  useEffect(() => {
    let here = true;
    if (id) void picture(id).then((src) => here && src && setPhoto({ id, src }));
    return () => void (here = false);
  }, [id]);
  // Ohne Quelle zeigt das Bild nur seinen runden Grund.
  const src = (photo && photo.id === id ? photo.src : draw?.(code, size)) ?? EMPTY;
  return <img className="avatar" data-frame={frame ?? undefined} style={frame ? { padding: Math.round(size * 0.09) } : undefined} src={src} width={size} height={size} alt="" />;
});

const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
