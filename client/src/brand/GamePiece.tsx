import type { GameId } from 'shared';
import type { ReactElement } from 'react';
import { GLYPHS } from './glyphs.ts';

const SPADE = 'M0-11C4-6 11-2 11 4 11 9 5 11 1.5 7 2 10 3 12 5 13H-5C-3 12-2 10-1.5 7-5 11-11 9-11 4-11-2-4-6 0-11Z';
const HEART = 'M0 12C-5 7-12 2-12-4-12-11-3-12 0-6 3-12 12-11 12-4 12 2 5 7 0 12Z';
const DIAMOND = 'M0-13 10 0 0 13-10 0Z';

interface CardProps {
  rank: string;
  suit: string;
  red?: boolean;
  transform: string;
}

/** Die Kontur in Tischfarbe trennt überlappende Karten ohne Schatten. */
function Card({ rank, suit, red = false, transform }: CardProps) {
  const color = red ? 'var(--red)' : 'var(--ink)';
  return (
    <g transform={transform} fill={color}>
      <rect width="66" height="92" rx="8" fill="var(--piece)" stroke="var(--table)" strokeWidth="3" />
      <text x="9" y="29" fontSize="25" fontWeight="600">
        {rank}
      </text>
      <path transform="translate(19 46) scale(.8)" d={suit} />
    </g>
  );
}

const PIECES: Record<GameId, ReactElement> = {
  blackjack: (
    <>
      <Card rank="A" suit={SPADE} transform="translate(14 8)" />
      <Card rank="K" suit={HEART} red transform="translate(40 20)" />
    </>
  ),
  poker: (
    <>
      <Card rank="Q" suit={SPADE} transform="translate(8 24) rotate(-14)" />
      <Card rank="Q" suit={HEART} red transform="translate(27 14)" />
      <Card rank="Q" suit={DIAMOND} red transform="translate(48 8) rotate(14)" />
    </>
  ),
  baccarat: (
    <>
      <Card rank="8" suit={DIAMOND} red transform="translate(8 14) rotate(-4)" />
      <Card rank="9" suit={SPADE} transform="translate(46 10) rotate(6)" />
    </>
  ),
  race: (
    <>
      <path d="M6 100H114M6 110H114" stroke="var(--muted)" strokeWidth="1.5" />
      <path
        transform="translate(110 4) scale(-2.3 2.3)"
        d="M13.5 37c0-7 2-10.5 6.5-14.5-3.5.3-6 1.7-8.3 4L7.5 23.5c1-5.5 4-10 8.5-12.5l.8-5.5 4.7 4C30 11 35 18.5 34 37Z"
        fill="var(--piece)"
      />
      <text x="58" y="78" textAnchor="middle" fontSize="30" fontWeight="600" fill="var(--ink)">
        1
      </text>
    </>
  ),
  lastcard: (
    <>
      <g transform="translate(12 18) rotate(-10)">
        <rect width="62" height="88" rx="9" fill="var(--piece)" stroke="var(--table)" strokeWidth="3" />
        <rect x="5" y="5" width="52" height="78" rx="6" fill="var(--blue)" />
      </g>
      <g transform="translate(46 12) rotate(8)">
        <rect width="62" height="88" rx="9" fill="var(--piece)" stroke="var(--table)" strokeWidth="3" />
        <rect x="5" y="5" width="52" height="78" rx="6" fill="var(--yellow)" />
        <text x="31" y="60" textAnchor="middle" fontSize="46" fontWeight="600" fill="var(--ink)">
          1
        </text>
      </g>
    </>
  ),
  songs: (
    <>
      <circle cx="60" cy="60" r="50" fill="var(--ink)" stroke="var(--piece)" strokeWidth="2" />
      <circle cx="60" cy="60" r="40" fill="none" stroke="var(--muted)" strokeOpacity="0.4" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="var(--muted)" strokeOpacity="0.4" />
      <circle cx="60" cy="60" r="20" fill="var(--piece)" />
      <circle cx="60" cy="60" r="4" fill="var(--ink)" />
    </>
  ),
  world: (
    <>
      <path
        d="M30 12 62 4 90 14 100 40 116 44 104 72 90 88 84 112 66 116 58 84 34 70 18 58 16 34Z"
        fill="var(--muted)"
        stroke="var(--muted)"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <circle cx="46" cy="40" r="20" fill="var(--red)" stroke="var(--piece)" strokeWidth="2" />
      <rect x="66" y="54" width="36" height="36" fill="var(--blue)" stroke="var(--piece)" strokeWidth="2" />
      <g fill="var(--piece)" fontSize="24" fontWeight="600" textAnchor="middle">
        <text x="46" y="49">
          3
        </text>
        <text x="84" y="81">
          2
        </text>
      </g>
    </>
  ),
  backgammon: (
    <>
      <path d="M4 8 22 104 40 8ZM80 8 98 104 116 8Z" fill="var(--muted)" />
      <circle cx="60" cy="88" r="20" fill="var(--piece)" />
      <circle cx="22" cy="28" r="19.5" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.5" />
      <circle cx="98" cy="28" r="20" fill="var(--piece)" />
    </>
  ),
  chess: (
    <path
      fill="var(--piece)"
      d="M60 14a18 18 0 0 1 11 32h7a4 4 0 0 1 0 9h-7c0 16 6 27 15 35H34c9-8 15-19 15-35h-7a4 4 0 0 1 0-9h7a18 18 0 0 1 11-32ZM30 94h60a4 4 0 0 1 4 4v8H26v-8a4 4 0 0 1 4-4Z"
    />
  ),
  go: (
    <>
      <path d="M36 6V114M84 6V114M6 36H114M6 84H114" stroke="var(--muted)" strokeWidth="1.5" />
      <circle cx="36" cy="84" r="23" fill="var(--piece)" />
      <circle cx="84" cy="36" r="22.5" fill="var(--ink)" stroke="var(--piece)" />
    </>
  ),
  shogi: (
    <>
      <path d="M60 6 92 22 102 114H18L28 22Z" fill="var(--piece)" />
      <path transform="translate(30 36) scale(.06 .066)" fill="var(--ink)" d={GLYPHS.wang} />
    </>
  ),
  mahjong: (
    <>
      <rect x="21" y="14" width="78" height="102" rx="8" fill="var(--muted)" />
      <rect x="21" y="4" width="78" height="102" rx="8" fill="var(--piece)" />
      <path transform="translate(28 19) scale(.063 .072)" fill="var(--ink)" d={GLYPHS.fa} />
    </>
  ),
};

export function GamePiece({ game }: { game: GameId }) {
  return (
    <svg className="piece" viewBox="0 0 120 120" aria-hidden>
      {PIECES[game]}
    </svg>
  );
}
