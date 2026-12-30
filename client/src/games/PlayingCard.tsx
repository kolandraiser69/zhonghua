import * as m from 'motion/react-m';
import type { HiddenCard } from 'shared';

export const SUITS: Record<string, string> = {
  s: 'M0-11C4-6 11-2 11 4 11 9 5 11 1.500 7 2 10 3 12 5 13H-5C-3 12-2 10-1.500 7-5 11-11 9-11 4-11-2-4-6 0-11Z',
  h: 'M0 12C-5 7-12 2-12-4-12-11-3-12 0-6 3-12 12-11 12-4 12 2 5 7 0 12Z',
  d: 'M0-13 10 0 0 13-10 0Z',
  c: 'M0-12A5.800 5.800 0 0 1 4.800-3 5.800 5.800 0 1 1 1.600 6.500C2 10 3 12 5 13H-5C-3 12-2 10-1.600 6.500A5.800 5.800 0 1 1-4.800-3 5.800 5.800 0 0 1 0-12Z',
};

interface PlayingCardProps {
  card: HiddenCard;
  /** Verzögerung in Karten, damit sie nacheinander kommen. */
  order?: number;
}

/** Neue Karten gleiten ein (220 ms), aufgedeckte drehen sich um (280 ms). */
export function PlayingCard({ card, order = 0 }: PlayingCardProps) {
  return (
    <m.span
      className="card"
      initial={{ y: -32, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut', delay: order * 0.12 }}
    >
      {card === null ? (
        <span className="face back" />
      ) : (
        <m.span
          key={card}
          className={'hd'.includes(card[1]!) ? 'face red' : 'face'}
          initial={{ rotateY: 90 }}
          animate={{ rotateY: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut', delay: order * 0.12 }}
          role="img"
          aria-label={card}
        >
          <span className="rank">{card[0] === 'T' ? '10' : card[0]}</span>
          <svg viewBox="-14 -14 28 28" aria-hidden>
            <path d={SUITS[card[1]!]} />
          </svg>
        </m.span>
      )}
    </m.span>
  );
}
