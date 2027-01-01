import { useRef, type CSSProperties, type ReactNode } from 'react';
import { canastaRank, canastaSuit, type WattenCard, type WattenSuit } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { Fly, rememberTap, useCloseUp } from './Fly.tsx';
import { SUITS } from './PlayingCard.tsx';
import { Bubble, useTable } from './useTable.tsx';

/** Eigene Zeichnungen für Eichel, Laub, Herz und Schelln. */
const GERMAN: Record<WattenSuit, ReactNode> = {
  E: (
    <>
      <path d="M-7-1H7C7 6 3 10 0 13-3 10-7 6-7-1Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.2" />
      <path d="M-9.500-1C-9.500-8-4-9-1.200-9V-13H1.200V-9C4-9 9.500-8 9.500-1Z" fill="var(--ink)" />
    </>
  ),
  L: (
    <>
      <path d="M0-13C4-9 11-8 11-1 11 5 5 7 1 6.500 1 9 2 11 5 12L3 13.500C-1 12-1.500 9-1 6.500-5 7-11 5-11-1-11-8-4-9 0-13Z" fill="var(--green)" />
      <path d="M0-9V6M0 1 6-3M0 1-6-3M0-4 4-7M0-4-4-7" stroke="var(--piece)" strokeWidth="1.300" fill="none" />
    </>
  ),
  H: <path d={SUITS.h} fill="var(--red)" />,
  S: (
    <>
      <circle r="11" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.500" />
      <path d="M-11-2H11M-11 2H11M0 2V9" stroke="var(--ink)" strokeWidth="1.500" fill="none" />
      <circle cy="6" r="2" fill="var(--ink)" />
    </>
  ),
};
export const GermanSign = ({ suit }: { suit: WattenSuit }) => (
  <svg className="suitSign" viewBox="-14 -14 28 28" aria-hidden>
    {GERMAN[suit]}
  </svg>
);
export const FrenchSign = ({ suit }: { suit: string }) => (
  <svg className="suitSign" viewBox="-14 -14 28 28" aria-hidden>
    <path d={SUITS[suit]} fill={'hd'.includes(suit) ? 'var(--red)' : 'var(--ink)'} />
  </svg>
);

/** Karte aus einem Guss, damit sie in jeder Größe gleich aussieht. Die Breite gibt `--w` vor. */
function Shape({ rank, sign, color, label }: { rank: string; sign: ReactNode; color: string; label: string }) {
  return (
    <svg className="deckCard" viewBox="0 0 60 84" role="img" aria-label={label}>
      <rect x=".5" y=".5" width="59" height="83" rx="9" fill="var(--piece)" stroke="var(--edge)" />
      <text x="6" y="25" fontSize="26" fontWeight="600" letterSpacing="-1.500" fill={color}>
        {rank}
      </text>
      <g transform="translate(15 40) scale(.72)">{sign}</g>
      <g transform="translate(38 61) scale(1.15)">{sign}</g>
    </svg>
  );
}

const ten = (rank: string) => (rank === 'T' || rank === 'X' ? '10' : rank);

export function GermanCard({ card }: { card: WattenCard }) {
  const { t } = useI18n();
  const suit = card[0] as WattenSuit;
  const rank = ten(card[1]!);
  return <Shape rank={rank} sign={GERMAN[suit]} color={suit === 'H' ? 'var(--red)' : suit === 'L' ? 'var(--green)' : 'var(--ink)'} label={`${t(`wtSuit.${suit}`)} ${rank}`} />;
}

/** `card`: Wert plus Farbe, wie überall. */
export function FrenchCard({ card }: { card: string }) {
  const { t } = useI18n();
  const suit = card[1] as 'c' | 's' | 'h' | 'd';
  const color = 'hd'.includes(suit) ? 'var(--red)' : 'var(--ink)';
  return <Shape rank={ten(card[0]!)} sign={<path d={SUITS[suit]} fill={color} />} color={color} label={`${t(`skGame.${suit}`)} ${ten(card[0]!)}`} />;
}

const STAR = 'M0-13 3.800-4.500 13-4 5.800 2 8.200 11.500 0 6.300-8.200 11.500-5.800 2-13-4-3.800-4.500Z';
/** Canasta zählt Karten mit Nummern. Der Joker ist ein Stern. */
export function CanastaCard({ id }: { id: number }) {
  const { t } = useI18n();
  const rank = canastaRank(id);
  if (rank !== '*') return <FrenchCard card={`${rank}${canastaSuit(id)}`} />;
  return (
    <svg className="deckCard" viewBox="0 0 60 84" role="img" aria-label={t('cnJoker')}>
      <rect x=".5" y=".5" width="59" height="83" rx="9" fill="var(--piece)" stroke="var(--edge)" />
      <path transform="translate(15 17) scale(.8)" d={STAR} fill="var(--red)" />
      <path transform="translate(36 56) scale(1.3)" d={STAR} fill="var(--red)" />
    </svg>
  );
}

export const DeckBack = () => (
  <svg className="deckCard" viewBox="0 0 60 84" aria-hidden>
    <rect x=".5" y=".5" width="59" height="83" rx="9" fill="var(--piece)" stroke="var(--edge)" />
    <rect x="6" y="6" width="48" height="72" rx="6" fill="var(--back)" />
    <rect x="16" y="16" width="28" height="52" rx="4" fill="var(--piece)" />
  </svg>
);

export interface InHand {
  /** Eindeutig in dieser Hand. */
  slot: string;
  face: ReactNode;
  off?: boolean;
  picked?: boolean;
  onClick?: (() => void) | undefined;
}

/** Die eigene Hand. Karten liegen in Reihen, ausgewählte stehen etwas höher. */
export function CardHand({ cards, deal, size, dense = false }: { cards: InHand[]; deal: string; size: number; dense?: boolean }) {
  const { you, busy } = useTable();
  const { t } = useI18n();
  const fan = useRef<HTMLDivElement>(null);
  useCloseUp(fan);
  return (
    <section className="deckHand" aria-label={t('you')}>
      <Bubble id={you} />
      <div ref={fan} className={dense ? 'fan dense' : 'fan'} style={{ '--w': `${size}px` } as CSSProperties}>
        {cards.map(({ slot, face, off, picked, onClick }) => (
          <Press
            kind="play"
            key={`${deal}-${slot}`}
            data-slot={slot}
            className={`${picked ? 'picked' : ''}${off ? ' off' : ''}`}
            aria-pressed={picked}
            disabled={busy || !onClick}
            onClick={(event) => {
              rememberTap(event.currentTarget);
              onClick?.();
            }}
          >
            <Fly from="pile" gap={0.06} back={<DeckBack />}>
              {face}
            </Fly>
          </Press>
        ))}
      </div>
    </section>
  );
}

interface TrickProps<C> {
  trick: readonly { id: string; card: C }[];
  last: { cards: readonly { id: string; card: C }[]; winner: string } | null;
  deal: string;
  face: (card: C) => ReactNode;
}
/** Der laufende Stich. Ist er voll, bleibt er liegen, bis jemand neu ausspielt, und die Gewinnkarte trägt den Ring. */
export function Trick<C extends string>({ trick, last, deal, face }: TrickProps<C>) {
  const { you, nameOf } = useTable();
  const full = trick.length === 0 ? last : null;
  return (
    <div className="trick" aria-live="polite">
      {(full?.cards ?? trick).map(({ id, card }) => (
        <figure key={`${deal}-${card}`} className={full?.winner === id ? 'wins' : ''}>
          <Fly from={id === you ? 'tap' : id}>{face(card)}</Fly>
          <figcaption className="small">{nameOf(id)}</figcaption>
        </figure>
      ))}
    </div>
  );
}
