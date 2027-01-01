import type { ReactNode } from 'react';
import type { JadeCard } from 'shared';

/** Eigene Zeichnungen im Raster 48 × 48. Personen sind Köpfe, Werkzeuge und Orte stehen für sich. */
const SKIN = 'var(--yellow)';
const head = (more: ReactNode, body: string) => (
  <>
    <path d="M8 48C8 37 15 33 24 33S40 37 40 48Z" fill={body} />
    <path d="M15 20C15 31 19 36 24 36S33 31 33 20 30 10 24 10 15 12 15 20Z" fill={SKIN} />
    <path d="M20 23V24M28 23V24" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
    {more}
  </>
);
const line = { fill: 'none', stroke: 'var(--ink)', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ART: Record<JadeCard, ReactNode> = {
  cook: head(
    <>
      <path d="M14 16V11C8 10 9 2 16 4 18 0 30 0 32 4 39 2 40 10 34 11V16Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M19 29C21 27 23 28 24 29 25 28 27 27 29 29" {...line} />
    </>,
    'var(--red)',
  ),
  captain: head(
    <>
      <path d="M12 15C12 7 17 5 24 5S36 7 36 15Z" fill="var(--blue)" />
      <path d="M11 15H37V18H11Z" fill="var(--ink)" />
      <path d="M16 26C17 36 31 36 32 26 30 30 27 28 24 28S18 30 16 26Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.2" />
    </>,
    'var(--blue)',
  ),
  singer: head(
    <>
      <path d="M13 30C9 12 16 5 24 5S39 12 35 30C32 28 34 20 31 15 27 18 20 17 17 15 14 20 16 28 13 30Z" fill="var(--red)" />
      <ellipse cx="24" cy="30" rx="2.6" ry="2.2" fill="var(--ink)" />
      <circle cx="33" cy="9" r="3.4" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.2" />
    </>,
    'var(--green)',
  ),
  collector: head(
    <>
      <path d="M14 18C14 10 18 7 24 7S34 10 34 18C31 13 17 13 14 18Z" fill="var(--back)" />
      <circle cx="28.5" cy="23.5" r="5" fill="none" stroke="var(--ink)" strokeWidth="2" />
      <path d="M33 26 36 36M21 30H26" {...line} />
    </>,
    'var(--ink)',
  ),
  juggler: head(
    <>
      <path d="M14 17C7 14 6 8 10 5 13 11 19 8 24 11 29 8 35 11 38 5 42 8 41 14 34 17 30 13 18 13 14 17Z" fill="var(--green)" />
      <circle cx="9" cy="5" r="2.6" fill="var(--red)" />
      <circle cx="39" cy="5" r="2.6" fill="var(--red)" />
      <path d="M19 28C22 32 26 32 29 28" {...line} />
    </>,
    'var(--red)',
  ),
  doctor: head(
    <>
      <path d="M14 17C14 8 19 6 24 6S34 8 34 17C32 12 27 13 24 13S16 12 14 17Z" fill="var(--ink)" />
      <path d="M15.5 23.5H22.5M25.5 23.5H32.5M22.5 23H25.5" {...line} />
      <path d="M21 30H27" {...line} />
      <path d="M24 38V46M20 42H28" stroke="var(--red)" strokeWidth="3" strokeLinecap="round" />
    </>,
    'var(--back)',
  ),
  painter: head(
    <>
      <path d="M10 14C10 6 18 3 27 5 35 7 39 12 36 15 30 11 18 12 10 14Z" fill="var(--blue)" />
      <path d="M26 5 28 1" {...line} />
      <path d="M14 19C11 26 13 31 15 32M34 19C37 26 35 31 33 32" stroke="var(--ink)" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <path d="M21 29C23 31 26 31 28 29" {...line} />
    </>,
    'var(--yellow)',
  ),
  ladder: <path d="M15 44 20 4M33 44 28 4M18.5 12H29.5M17.5 20H30.5M16.5 28H31.5M15.5 36H32.5" {...line} strokeWidth="3.4" />,
  rod: (
    <>
      <path d="M8 44 36 6" {...line} strokeWidth="3.4" />
      <path d="M36 6C43 14 42 24 41 31C41 36 35 36 35 32" {...line} strokeWidth="1.8" />
      <circle cx="16" cy="36" r="4" fill="var(--red)" stroke="var(--ink)" strokeWidth="1.8" />
    </>
  ),
  key: (
    <>
      <circle cx="15" cy="16" r="9" fill="none" stroke="var(--yellow)" strokeWidth="6" />
      <path d="M22 23 41 42M34 35 39 30M28.5 29.5 33 25" fill="none" stroke="var(--yellow)" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  smoke: (
    <>
      <path d="M11 31H37C37 39 33 44 24 44S11 39 11 31Z" fill="var(--green)" />
      <path d="M8 31H40" {...line} strokeWidth="3.4" />
      <path d="M17 25C12 19 22 17 17 9M26 25C21 18 32 14 26 5M34 25C30 20 38 18 34 12" {...line} stroke="var(--back)" strokeWidth="3" />
    </>
  ),
  kite: (
    <>
      <path d="M28 3 42 18 26 32 13 15Z" fill="var(--blue)" />
      <path d="M28 3 26 32M13 15 42 18" stroke="var(--piece)" strokeWidth="2" />
      <path d="M26 32C18 34 26 40 17 42 12 43 9 40 7 45" {...line} strokeWidth="2" />
      <path d="M16 34 23 41M23 34 17 41" stroke="var(--red)" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  magnet: (
    <>
      <path d="M8 24A16 16 0 0 1 40 24V40H30V24A6 6 0 0 0 18 24V40H8Z" fill="var(--red)" />
      <path d="M8 32H18V40H8ZM30 32H40V40H30Z" fill="var(--back)" />
    </>
  ),
  tea: (
    <>
      <path d="M9 22H34V30C34 38 28 42 21.5 42S9 38 9 30Z" fill="var(--green)" />
      <path d="M34 25C43 23 43 35 33 35" {...line} strokeWidth="3" stroke="var(--green)" />
      <path d="M16 17C13 13 20 11 16 6M26 17C23 13 30 11 26 6" {...line} stroke="var(--back)" />
    </>
  ),
  temple: (
    <>
      <path d="M4 18C12 17 18 12 24 4 30 12 36 17 44 18L41 23H7Z" fill="var(--red)" />
      <path d="M11 23H16V40H11ZM21.5 23H26.5V40H21.5ZM32 23H37V40H32Z" fill="var(--back)" />
      <path d="M7 40H41V44H7Z" fill="var(--ink)" />
    </>
  ),
  harbor: (
    <>
      <path d="M6 32H42L36 42H12Z" fill="var(--blue)" />
      <path d="M23 5V29H9C11 19 16 11 23 5Z" fill="var(--yellow)" />
      <path d="M27 9C34 14 38 21 39 29H27Z" fill="var(--red)" />
    </>
  ),
  theater: (
    <>
      <path d="M6 8C14 11 22 11 28 8 30 24 26 34 17 36 8 34 4 24 6 8Z" fill="var(--red)" />
      <path d="M12 18V19M22 18V19M12 26C15 30 19 30 22 26" {...line} stroke="var(--piece)" />
      <path d="M32 16C37 17 40 17 43 16 44 30 41 39 33 42 29 41 27 39 25 37 32 33 33 24 32 16Z" fill="var(--blue)" />
    </>
  ),
  bridge: (
    <>
      <path d="M3 32C12 14 36 14 45 32H38C33 24 15 24 10 32Z" fill="var(--red)" />
      <path d="M13 21V12M24 17V8M35 21V12" stroke="var(--red)" strokeWidth="3" strokeLinecap="round" />
      <path d="M4 41C9 37 13 45 18 41S27 45 32 41 39 45 44 41" {...line} stroke="var(--blue)" strokeWidth="3" />
    </>
  ),
  stall: (
    <>
      <path d="M8 24H40C40 35 34 41 24 41S8 35 8 24Z" fill="var(--blue)" />
      <path d="M12 24C12 17 18 20 19 17 22 13 27 20 31 17 36 16 36 21 36 24Z" fill="var(--yellow)" />
      <path d="M29 20 41 4M34 21 45 8" {...line} />
    </>
  ),
  garden: (
    <>
      <path d="M16 45V4M28 45V10" stroke="var(--green)" strokeWidth="5" />
      <path d="M13 17H19M13 31H19M25 23H31M25 36H31" stroke="var(--piece)" strokeWidth="2" />
      <path d="M30 20C34 10 40 10 45 12 42 19 37 22 30 20ZM30 34C34 27 40 27 44 29 41 35 36 37 30 34ZM14 13C10 5 6 6 3 7 4 13 9 16 14 13Z" fill="var(--green)" />
    </>
  ),
  roof: (
    <>
      <path d="M3 30C10 29 14 26 17 22H31C34 26 38 29 45 30L42 36H6Z" fill="var(--ink)" />
      <path d="M10 36H38V44H10Z" fill="var(--back)" />
      <path d="M35 3A9 9 0 1 0 43 15 8 8 0 0 1 35 3Z" fill="var(--yellow)" />
    </>
  ),
};

export const JadeArt = ({ card }: { card: JadeCard }) => (
  <svg className="jadeArt" viewBox="0 0 48 48" aria-hidden>
    {ART[card]}
  </svg>
);
