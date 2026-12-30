import type { CardSign } from 'shared';

/** Farbe, Schrift und Form pro Platz. Die Form hilft allen, die Farben schlecht unterscheiden. */
const SEATS = [
  { fill: 'var(--red)', text: 'var(--piece)', path: 'M0-12a12 12 0 1 0 .01 0Z' },
  { fill: 'var(--blue)', text: 'var(--piece)', path: 'M-11-11h22v22h-22Z' },
  { fill: 'var(--yellow)', text: 'var(--ink)', path: 'M0-15 15 0 0 15-15 0Z' },
  { fill: 'var(--green)', text: 'var(--piece)', path: 'M-14 0-7-12H7L14 0 7 12H-7Z' },
  { fill: 'var(--piece)', text: 'var(--ink)', path: 'M-11-11h22v12c0 7-6 10-11 13-5-3-11-6-11-13Z' },
  { fill: 'var(--ink)', text: 'var(--piece)', path: 'M0-15 13-4V11H-13V-4Z' },
] as const;
const NEUTRAL = { fill: 'var(--muted)', text: 'var(--ink)', path: 'M0-10a10 10 0 1 0 .01 0Z' } as const;

/** Spielstein auf der Karte. `seat` null ist neutral. */
export function Token({ seat, troops }: { seat: number | null; troops?: number }) {
  const { fill, text, path } = seat === null ? NEUTRAL : SEATS[seat]!;
  return (
    <>
      <path d={path} fill={fill} stroke={seat === 4 ? 'var(--ink)' : 'var(--piece)'} strokeWidth="1.2" strokeLinejoin="round" />
      {troops !== undefined && (
        <text y="4.5" textAnchor="middle" fontSize={troops > 99 ? 10 : 13} fontWeight="600" fill={text}>
          {troops}
        </text>
      )}
    </>
  );
}

const SIGNS: Record<CardSign, string> = {
  circle: 'M12 5a7 7 0 1 0 .01 0Z',
  square: 'M6 6h12v12H6Z',
  triangle: 'M12 5 19 18H5Z',
  star: 'm12 3 2.6 5.8 6.4.6-4.8 4.2 1.4 6.2L12 16.6 6.4 19.8l1.4-6.2L3 9.4l6.4-.6Z',
};
export function Sign({ sign }: { sign: CardSign }) {
  return (
    <svg className="sign" viewBox="-3 -4 30 32" aria-hidden>
      <rect x="-3" y="-4" width="30" height="32" rx="6" fill="var(--piece)" />
      <path d={SIGNS[sign]} fill="var(--ink)" />
    </svg>
  );
}
