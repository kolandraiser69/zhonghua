import type { ReactNode } from 'react';
import type { Good, TileKind } from 'shared';
import { Token } from './WorldToken.tsx';

/** Zeichen der Waren, 24 × 24. Farbe und Form gehören zusammen. */
const SIGNS: Record<Good | 'desert' | 'sea', { color: string; art: ReactNode }> = {
  bamboo: { color: 'var(--green)', art: <path d="M8 2.500v19M15.500 5v16.500M6 8.500h4M6 15h4M13.500 11h4M13.500 17h4M15.500 7c1-3 3.500-4 6-4-.3 2.700-2.500 4.500-6 4Z" /> },
  clay: { color: 'var(--red)', art: <path d="M3 13.500h8.500V20H3ZM12.500 13.500H21V20h-8.500ZM7.500 5.500h9V12h-9Z" fill="currentColor" stroke="none" /> },
  silk: { color: 'var(--blue)', art: <path d="M5 4h14M5 20h14M7.500 4v16M16.500 4v16M7.500 8l9 3M7.500 12l9 3M7.500 16l9 2.500" /> },
  rice: { color: '#8a6210', art: <path d="M12 22V9M12 9c-2-2-2-5 0-7 2 2 2 5 0 7ZM12 14c-3 0-5-1.500-5.500-4.500 3 0 5 1.500 5.500 4.500ZM12 14c3 0 5-1.500 5.500-4.500-3 0-5 1.500-5.500 4.500ZM12 19c-3 0-5-1.500-5.500-4.500 3 0 5 1.500 5.500 4.500ZM12 19c3 0 5-1.500 5.500-4.500-3 0-5 1.500-5.500 4.500Z" /> },
  ore: { color: 'var(--ink)', art: <path d="M3 17 7 7l7-3 7 7-1 8-9 2ZM7 7l5 6 9-2M12 13l-1 8M3 17l9-4" /> },
  paper: { color: 'var(--green)', art: <path d="M6 3h12v18H6ZM9 7.500h6M9 11.500h6M9 15.500h3.500" /> },
  cloth: { color: 'var(--blue)', art: <path d="M3.500 7.500c3-3 5.500 3 8.500 0s5.500 3 8.500 0v10c-3 3-5.500-3-8.500 0s-5.500-3-8.500 0ZM9 7.800v9.500M15 7.300v9.400" /> },
  coin: { color: '#8a6210', art: <path d="M12 3a9 9 0 1 0 .01 0ZM9 9h6v6H9Z" /> },
  desert: { color: 'var(--muted)', art: <path d="M2 17c4-6 7-6 11-1 3-3 6-3 9 1M6 9a2.500 2.500 0 1 0 .01 0Z" /> },
  sea: { color: 'var(--muted)', art: <path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" /> },
};
/** Als Gruppe für Zeichnungen, Mittelpunkt bei 0/0. */
export function GoodSign({ kind, size = 24 }: { kind: Good | TileKind; size?: number }) {
  const { color, art } = SIGNS[kind === 'gold' ? 'coin' : kind];
  return (
    <g className="goodSign" style={{ color }} transform={`scale(${size / 24}) translate(-12 -12)`}>
      {art}
    </g>
  );
}
export function GoodIcon({ kind }: { kind: Good }) {
  return (
    <svg className="goodIcon" viewBox="-15 -15 30 30" aria-hidden>
      <rect x="-15" y="-15" width="30" height="30" rx="7" fill="var(--piece)" />
      <GoodSign kind={kind} />
    </svg>
  );
}

const TEXT = ['var(--piece)', 'var(--piece)', 'var(--ink)', 'var(--piece)', 'var(--ink)', 'var(--piece)'];
export const SEAT_FILL = ['var(--red)', 'var(--blue)', 'var(--yellow)', 'var(--green)', 'var(--piece)', 'var(--ink)'];

/** Haus auf dem Zeichen der Person. Die Stadt ist größer und hat ein zweites Dach. */
export function House({ token, city, wall, palace }: { token: number; city: boolean; wall: boolean; palace: boolean }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      {wall && <rect x="-18.500" y="-18.500" width="37" height="37" rx="8" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.500" strokeDasharray="5 3" />}
      <circle r="17" fill="var(--table)" opacity=".25" />
      <g transform="scale(1.080)">
        <Token seat={token} />
      </g>
      <path d={city ? 'M-8-3 0-9.500 8-3ZM-5.500-3h11v3h-11ZM-10 4 0-1 10 4ZM-7 4H7v5.500H-7Z' : 'M-7.500 0 0-7 7.500 0ZM-5 0H5v6.500H-5Z'} fill={TEXT[token]} />
      {palace && <path d="m0-19.500 2 4.300 4.700.5-3.500 3.100 1 4.700L0-9.300-4.200-6.900l1-4.700-3.500-3.100 4.700-.5Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.200" />}
    </svg>
  );
}

/** Wächter: kleines Zeichen der Person mit Schild, dazu seine Stärke als Punkte. Schläft er, ist er blass. */
export function GuardPiece({ token, level, active }: { token: number; level: number; active: boolean }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      <path d="M-12-15H12V3C12 11 5 15 0 18-5 15-12 11-12 3Z" fill={SEAT_FILL[token]} stroke={token === 4 ? 'var(--ink)' : 'var(--piece)'} strokeWidth="2.500" opacity={active ? 1 : 0.55} />
      {Array.from({ length: level }, (_, i) => (
        <circle key={i} cx={(i - (level - 1) / 2) * 7} cy="-2" r="3" fill={TEXT[token]} />
      ))}
      {!active && <path d="M-4 6h7l-7 6h7" fill="none" stroke={TEXT[token]} strokeWidth="2" />}
    </svg>
  );
}

/** Räuber an Land, Pirat auf dem Meer: ein schwarzer Stein mit Tuch oder Segel. */
export function RobberPiece({ sea = false }: { sea?: boolean }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      <circle r="17" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.500" />
      {sea ? (
        <path d="M-10 6H10L7 11H-7ZM-1-11V4H-9ZM2-8 9 4H2Z" fill="var(--piece)" />
      ) : (
        <>
          <path d="M-16.500-4H16.500V4H-16.500Z" fill="var(--piece)" />
          <circle cx="-6" r="2.400" fill="var(--ink)" />
          <circle cx="6" r="2.400" fill="var(--ink)" />
        </>
      )}
    </svg>
  );
}
