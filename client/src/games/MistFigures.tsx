import type { MistFoeId, MistTile } from 'shared';

const line = { fill: 'none', stroke: 'var(--piece)', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const eye = (x: number, y: number) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.9" fill="var(--yellow)" />;

/** Eigene Zeichnungen, hell auf dunklem Stein. */
const FOES: Record<MistFoeId, React.ReactNode> = {
  rat: (
    <>
      <path d="M10 26C10 18 17 15 23 16L31 22 24 27H13" {...line} />
      <path d="M12 26C6 27 6 32 12 32M21 16C20 11 26 11 25 16" {...line} />
      {eye(25, 21)}
    </>
  ),
  wisp: (
    <>
      <path d="M20 7C27 15 29 19 29 24A9 9 0 0 1 11 24C11 19 16 17 20 7Z" {...line} />
      <path d="M20 19C23 23 24 25 20 29 16 25 17 23 20 19Z" fill="var(--yellow)" />
    </>
  ),
  bandit: (
    <>
      <path d="M10 30C9 16 13 9 20 9S31 16 30 30" {...line} />
      <path d="M13 22C17 25 23 25 27 22V29C23 32 17 32 13 29Z" fill="var(--red)" />
      {[eye(17, 18), eye(23, 18)]}
    </>
  ),
  scout: (
    <>
      <path d="M12 9C28 12 28 28 12 31M12 9V31" {...line} />
      <path d="M8 20H31M27 16 31 20 27 24" {...line} />
    </>
  ),
  wolf: (
    <>
      <path d="M9 8 16 14H24L31 8 30 21 23 31H17L10 21Z" {...line} />
      <path d="M18 27H22L20 30Z" fill="var(--piece)" />
      {[eye(16, 20), eye(24, 20)]}
    </>
  ),
  root: (
    <>
      <path d="M15 32V17C15 11 25 11 25 17V32M15 20 8 14M25 20 32 14M17 13 14 7M23 13 26 7" {...line} />
      {[eye(18, 20), eye(22.5, 20)]}
    </>
  ),
  grave: (
    <>
      <path d="M11 32V17A9 9 0 0 1 29 17V32Z" {...line} />
      <path d="M15 27H25M20 24V30" {...line} />
      {[eye(17, 18), eye(23, 18)]}
    </>
  ),
  giant: (
    <>
      <path d="M7 32C7 22 11 20 14 19V14C14 6 26 6 26 14V19C29 20 33 22 33 32" {...line} />
      <path d="M14 11 8 6M26 11 32 6M17 21H23" {...line} />
      {[eye(17.500, 14), eye(22.500, 14)]}
    </>
  ),
};
export function FoeFigure({ foe }: { foe: MistFoeId }) {
  return (
    <svg className="foeFigure" viewBox="0 0 40 40" aria-hidden>
      <rect x="1.500" y="1.500" width="37" height="37" rx="9" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.2" />
      {FOES[foe]}
    </svg>
  );
}

const TILES: Partial<Record<MistTile, React.ReactNode>> = {
  T: (
    <>
      <path d="M20 26V35" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 5C31 7 32 26 20 27 8 26 9 7 20 5Z" fill="var(--green)" />
    </>
  ),
  R: <path d="M6 31 11 15 22 9 32 17 35 31Z" fill="var(--back)" stroke="var(--muted)" strokeWidth="1.5" strokeLinejoin="round" />,
  W: <path d="M5 14Q10 9 15 14T25 14 35 14M5 26Q10 21 15 26T25 26 35 26" fill="none" stroke="var(--piece)" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />,
  F: <path d="M7 12H33V21H7ZM11 21V32M29 21V32" fill="var(--yellow)" stroke="var(--muted)" strokeWidth="2.4" strokeLinejoin="round" />,
};
export function TileFigure({ tile }: { tile: MistTile }) {
  const figure = TILES[tile];
  return figure ? (
    <svg className="tileFigure" viewBox="0 0 40 40" aria-hidden>
      {figure}
    </svg>
  ) : null;
}
