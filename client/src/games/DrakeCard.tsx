import type { ReactNode } from 'react';
import { DRAKE_SUITS, drakeNumber, drakeSuit, type DrakeCard as Card, type DrakeSuit } from 'shared';
import { useI18n } from '../i18n/index.ts';

/** Flamme, Welle, Blatt und Stern: Jede Farbe hat ihre Form. */
const SIGNS: Record<DrakeSuit, ReactNode> = {
  r: <path d="M1-13C3-7 9-4 9 4 9 9 5 13 0 13-5 13-9 9-9 4-9 0-6-2-5-6-3-5-2-3-2-1 1-4 2-8 1-13Z" fill="var(--red)" />,
  b: (
    <path
      d="M-12-4C-8-10-4-10 0-5 4 0 8 0 12-5M-12 6C-8 0-4 0 0 5 4 10 8 10 12 5"
      fill="none"
      stroke="var(--blue)"
      strokeWidth="5"
      strokeLinecap="round"
    />
  ),
  g: (
    <>
      <path d="M-10 11C-12-3-4-12 11-12 12 3 4 12-10 11Z" fill="var(--green)" />
      <path d="M-11 12 5-6" stroke="var(--piece)" strokeWidth="1.8" />
    </>
  ),
  y: <path d="M0-13 3.800-4.500 13-4 5.800 2 8.200 11.500 0 6.300-8.200 11.500-5.800 2-13-4-3.800-4.500Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round" />,
};
const INK: Record<DrakeSuit, string> = { r: 'var(--red)', b: 'var(--blue)', g: 'var(--green)', y: 'var(--ink)' };

/** Kopf von vorn, mit Hörnern, Kamm und Bart. */
const DRAGON = (
  <>
    <path d="M-13 11C-21 10-24 16-20 23M13 11C21 10 24 16 20 23" stroke="var(--piece)" strokeWidth="2.400" strokeLinecap="round" fill="none" />
    <path d="M-13-8C-15-10-18-15-19-24-14-21-9-18-7-13L0-23 7-13C9-18 14-21 19-24 18-15 15-10 13-8L11 2C17 5 17 15 8 18 4 20-4 20-8 18-17 15-17 5-11 2Z" fill="var(--piece)" />
    <path d="M-10-6-3-2-8 1ZM10-6 3-2 8 1Z" fill="var(--red)" />
    <path d="M-4 9v.1M4 9v.1" stroke="var(--red)" strokeWidth="3.600" strokeLinecap="round" />
  </>
);
const FROG = (
  <>
    <circle cx="-10" cy="-11" r="7" fill="var(--piece)" />
    <circle cx="10" cy="-11" r="7" fill="var(--piece)" />
    <path d="M-21 3C-21-8-12-12 0-12S21-8 21 3 12 17 0 17-21 14-21 3Z" fill="var(--piece)" />
    <circle cx="-10" cy="-11" r="3" fill="var(--green)" />
    <circle cx="10" cy="-11" r="3" fill="var(--green)" />
    <path d="M-12 4C-7 10 7 10 12 4" stroke="var(--green)" strokeWidth="2.600" strokeLinecap="round" fill="none" />
  </>
);

export const DrakeSign = ({ suit }: { suit: DrakeSuit }) => (
  <svg className="suitSign" viewBox="-14 -14 28 28" aria-hidden>
    {SIGNS[suit]}
  </svg>
);

export function DrakeCard({ card }: { card: Card }) {
  const { t } = useI18n();
  const suit = drakeSuit(card);
  if (!suit) {
    const dragon = card[0] === 'D';
    const figure = dragon ? DRAGON : FROG;
    return (
      <svg className="deckCard" viewBox="0 0 60 84" role="img" aria-label={t(dragon ? 'drDragon' : 'drFrog')}>
        <rect x=".5" y=".5" width="59" height="83" rx="9" fill={dragon ? 'var(--red)' : 'var(--green)'} stroke="var(--edge)" />
        {/* Klein in der Ecke, damit man die Karte auch im Fächer erkennt. */}
        <g transform="translate(15 17) scale(.42)">{figure}</g>
        <g transform="translate(31 54) scale(.95)">{figure}</g>
      </svg>
    );
  }
  const n = drakeNumber(card);
  return (
    <svg className="deckCard" viewBox="0 0 60 84" role="img" aria-label={`${t(`drSuit.${suit}`)} ${n}`}>
      <rect x=".5" y=".5" width="59" height="83" rx="9" fill="var(--piece)" stroke="var(--edge)" />
      <text x="5" y="25" fontSize="26" fontWeight="600" letterSpacing="-2" fill={INK[suit]}>
        {n}
      </text>
      <g transform="translate(15 40) scale(.72)">{SIGNS[suit]}</g>
      <g transform="translate(38 61) scale(1.15)">{SIGNS[suit]}</g>
    </svg>
  );
}

const SORTED = [...DRAKE_SUITS];
/** Drachen zuerst, dann Trumpf, die Farben und zuletzt die Frösche. */
export function sortDrakes(hand: readonly Card[], trump: DrakeSuit | null): Card[] {
  const place = (c: Card) => {
    const suit = drakeSuit(c);
    if (!suit) return c[0] === 'D' ? drakeNumber(c) : 1_000 + drakeNumber(c);
    return (suit === trump ? 100 : 200 + 100 * SORTED.indexOf(suit)) - drakeNumber(c);
  };
  return [...hand].sort((a, b) => place(a) - place(b));
}
