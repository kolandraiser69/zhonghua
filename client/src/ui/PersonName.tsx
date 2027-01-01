import type { ReactNode } from 'react';
import { GLYPHS } from '../brand/glyphs.ts';

/** Ein Name. Admins tragen die Marke in Rot davor, ihr Name wandert durch die Farben. */
export function PersonName({ admin, children }: { admin: boolean | undefined; children: ReactNode }) {
  return admin ? <AdminName>{children}</AdminName> : children;
}

export function AdminName({ children }: { children: ReactNode }) {
  return (
    <span className="admin">
      <svg viewBox="0 0 212 128" role="img" aria-label="Admin">
        {[GLYPHS.zhong, GLYPHS.hua].map((glyph, i) => (
          <g key={i} transform={`translate(${i * 112} 0)`}>
            <rect width="100" height="128" rx="14" fill="var(--red)" />
            <path transform="translate(11 21) scale(.078 .086)" fill="var(--piece)" d={glyph} />
          </g>
        ))}
      </svg>
      <span className="adminName">{children}</span>
    </span>
  );
}
