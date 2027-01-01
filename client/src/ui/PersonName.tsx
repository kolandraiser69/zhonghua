import type { ReactNode } from 'react';
import { GLYPHS } from '../brand/glyphs.ts';

interface Props {
  admin: boolean | undefined;
  friend?: boolean | undefined;
  children: ReactNode;
}

/** Ein Name. Admins tragen die Marke in Rot davor, ihr Name wandert durch die Farben. Freunde haben 友 und Gold. */
export function PersonName({ admin, friend, children }: Props) {
  if (admin) return <AdminName>{children}</AdminName>;
  return friend ? (
    <span className="marked">
      <Tiles glyphs={[GLYPHS.you]} tile="var(--piece)" ink="var(--red)" label="友" />
      <span className="friendName">{children}</span>
    </span>
  ) : (
    children
  );
}

export function AdminName({ children }: { children: ReactNode }) {
  return (
    <span className="marked">
      <Tiles glyphs={[GLYPHS.zhong, GLYPHS.hua]} tile="var(--red)" ink="var(--piece)" label="Admin" />
      <span className="adminName">{children}</span>
    </span>
  );
}

function Tiles({ glyphs, tile, ink, label }: { glyphs: string[]; tile: string; ink: string; label: string }) {
  return (
    <svg viewBox={`-2 -2 ${glyphs.length * 112 - 8} 132`} role="img" aria-label={label}>
      {glyphs.map((glyph, i) => (
        <g key={i} transform={`translate(${i * 112} 0)`}>
          <rect width="100" height="128" rx="14" fill={tile} stroke="var(--edge)" strokeWidth="4" />
          <path transform="translate(11 21) scale(.078 .086)" fill={ink} d={glyph} />
        </g>
      ))}
    </svg>
  );
}
