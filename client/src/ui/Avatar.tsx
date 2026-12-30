import { memo, useEffect, useState } from 'react';

type Draw = (typeof import('./avatarDrawing.ts'))['draw'];
let draw: Draw | null = null;
/** Lädt gleich beim Start, hält aber den ersten Screen nicht auf. */
const loading = import('./avatarDrawing.ts').then((file) => (draw = file.draw));

export const Avatar = memo(function Avatar({ seed, size }: { seed: string; size: number }) {
  const [ready, setReady] = useState(draw !== null);
  useEffect(() => {
    if (!ready) void loading.then(() => setReady(true));
  }, [ready]);
  // Ohne Quelle zeigt das Bild nur seinen runden Grund.
  return <img className="avatar" src={draw?.(seed, size) ?? EMPTY} width={size} height={size} alt="" />;
});

const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
