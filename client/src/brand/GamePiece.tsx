import type { GameId } from 'shared';
import type { ReactElement } from 'react';
import { GLYPHS } from './glyphs.ts';

const STAR = 'M60 4 77 32H109L93 60 109 88H77L60 116 43 88H11L27 60 11 32H43Z';

const SPADE = 'M0-11C4-6 11-2 11 4 11 9 5 11 1.5 7 2 10 3 12 5 13H-5C-3 12-2 10-1.5 7-5 11-11 9-11 4-11-2-4-6 0-11Z';
const HEART = 'M0 12C-5 7-12 2-12-4-12-11-3-12 0-6 3-12 12-11 12-4 12 2 5 7 0 12Z';
const CLUB = 'M0-12A5.800 5.800 0 0 1 4.800-3 5.800 5.800 0 1 1 1.600 6.500C2 10 3 12 5 13H-5C-3 12-2 10-1.600 6.500A5.800 5.800 0 1 1-4.800-3 5.800 5.800 0 0 1 0-12Z';
const JOKER = 'M0-13 3.800-4.500 13-4 5.800 2 8.200 11.500 0 6.300-8.200 11.500-5.800 2-13-4-3.800-4.500Z';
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
      <rect width="66" height="92" rx="8" fill="var(--piece)" className="cut" strokeWidth="3" />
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
        <rect width="62" height="88" rx="9" fill="var(--piece)" className="cut" strokeWidth="3" />
        <rect x="5" y="5" width="52" height="78" rx="6" fill="var(--blue)" />
      </g>
      <g transform="translate(46 12) rotate(8)">
        <rect width="62" height="88" rx="9" fill="var(--piece)" className="cut" strokeWidth="3" />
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
  clues: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <g key={i} transform={`translate(${4 + (i % 3) * 38} ${17 + Math.floor(i / 3) * 30})`}>
          <rect width="35" height="26" rx="5" fill={['var(--piece)', 'var(--red)', 'var(--piece)', 'var(--blue)', 'var(--piece)', 'var(--red)', 'var(--back)', 'var(--piece)', 'var(--blue)'][i]} />
          <path d="M9 13H26" stroke={[1, 3, 5, 8].includes(i) ? 'var(--piece)' : 'var(--ink)'} strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  impostor: (
    <>
      {[4, 80].map((x) => (
        <g key={x} transform={`translate(${x} 24)`}>
          <rect width="36" height="72" rx="7" fill="var(--piece)" />
          <path d="M8 36H28" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
      <rect x="38" y="12" width="44" height="88" rx="8" fill="var(--red)" className="cut" strokeWidth="3" />
      <text x="60" y="71" textAnchor="middle" fontSize="44" fontWeight="600" fill="var(--piece)">
        ?
      </text>
    </>
  ),
  blanks: (
    <>
      <g transform="translate(6 14) rotate(-8 30 44)">
        <rect width="62" height="88" rx="8" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.5" />
        <path d="M10 20H50M10 34H38" stroke="var(--piece)" strokeWidth="5" strokeLinecap="round" />
        <path d="M10 56H44" stroke="var(--red)" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g transform="translate(52 18) rotate(9 30 44)">
        <rect width="62" height="88" rx="8" fill="var(--piece)" className="cut" strokeWidth="3" />
        <path d="M10 20H52M10 34H46M10 48H30" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      </g>
    </>
  ),
  wolves: (
    <>
      <circle cx="66" cy="54" r="48" fill="var(--yellow)" />
      <path
        d="M16 114C18 86 28 72 44 64L40 36 58 50 76 26 80 54C94 62 104 70 112 78L96 92 76 94 88 114Z"
        fill="var(--ink)"
        stroke="var(--piece)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M72 64 82 68 72 72Z" fill="var(--piece)" />
    </>
  ),
  world: (
    <>
      <path
        d="M30 12 62 4 90 14 100 40 116 44 104 72 90 88 84 112 66 116 58 84 34 70 18 58 16 34Z"
        fill="var(--back)"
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
      <path d="M4 8 22 104 40 8ZM80 8 98 104 116 8Z" fill="var(--back)" />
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
      <rect x="21" y="14" width="78" height="102" rx="8" fill="var(--back)" />
      <rect x="21" y="4" width="78" height="102" rx="8" fill="var(--piece)" />
      <path transform="translate(28 19) scale(.063 .072)" fill="var(--ink)" d={GLYPHS.fa} />
    </>
  ),
  connect: (
    <>
      <rect x="4" y="14" width="112" height="92" rx="12" fill="var(--back)" />
      {[22, 47, 73, 98].flatMap((x, i) =>
        [38, 82].map((y, j) => (
          <circle key={`${i}${j}`} cx={x} cy={y} r="10.5" fill={[['var(--red)', 'var(--yellow)'], ['var(--table)', 'var(--red)'], ['var(--table)', 'var(--yellow)'], ['var(--yellow)', 'var(--red)']][i]![j]} />
        )),
      )}
    </>
  ),
  tictactoe: (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <rect key={i} x={6 + (i % 3) * 37} y={6 + Math.floor(i / 3) * 37} width="34" height="34" rx="6" fill={[0, 2, 4, 6].includes(i) ? 'var(--piece)' : 'var(--back)'} />
      ))}
      <path d="M16 16 30 30M30 16 16 30M53 53 67 67M67 53 53 67" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="97" cy="23" r="8" fill="none" stroke="var(--red)" strokeWidth="5" />
      <circle cx="23" cy="97" r="8" fill="none" stroke="var(--red)" strokeWidth="5" />
    </>
  ),
  checkers: (
    <>
      <path d="M8 60h52v52H8ZM60 8h52v52H60Z" fill="var(--back)" />
      <circle cx="34" cy="90" r="19" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.5" />
      <circle cx="34" cy="83" r="19" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.5" />
      <path d="M23 78 28.500 82 34 74 39.500 82 45 78 42.500 91H25.500Z" fill="var(--ink)" />
      <circle cx="86" cy="34" r="19" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.5" />
      <circle cx="86" cy="34" r="12" fill="none" stroke="var(--piece)" strokeOpacity="0.55" />
    </>
  ),
  ships: (
    <>
      <path d="M8 34H112M8 60H112M8 86H112M34 8V112M60 8V112M86 8V112" stroke="var(--muted)" strokeWidth="1.5" />
      <rect x="11" y="37" width="98" height="20" rx="10" fill="var(--piece)" />
      <rect x="63" y="63" width="20" height="46" rx="10" fill="var(--piece)" />
      <circle cx="47" cy="47" r="6" fill="var(--red)" />
      <circle cx="73" cy="47" r="6" fill="var(--red)" />
      <circle cx="21" cy="99" r="4" fill="var(--muted)" />
    </>
  ),
  code: (
    <>
      <rect x="4" y="34" width="112" height="52" rx="12" fill="var(--back)" />
      <circle cx="24" cy="60" r="11" fill="var(--red)" stroke="var(--piece)" strokeWidth="1.5" />
      <rect x="38" y="50" width="20" height="20" fill="var(--blue)" stroke="var(--piece)" strokeWidth="1.5" />
      <path d="M72 47 85 60 72 73 59 60Z" fill="var(--yellow)" stroke="var(--piece)" strokeWidth="1.5" />
      <path d="M84 60 90 49H102L108 60 102 71H90Z" fill="var(--green)" stroke="var(--piece)" strokeWidth="1.5" />
    </>
  ),
  lock: (
    <>
      <path d="M36 50V34A24 24 0 0 1 84 34V50" fill="none" stroke="var(--back)" strokeWidth="11" />
      <rect x="8" y="46" width="104" height="62" rx="12" fill="var(--ink)" stroke="var(--piece)" strokeWidth="2" />
      {['A', 'H', 'A'].map((c, i) => (
        <g key={i} transform={`translate(${18 + i * 29} 58)`}>
          <rect width="26" height="38" rx="6" fill="var(--piece)" />
          <text x="13" y="27" textAnchor="middle" fontSize="23" fontWeight="600" fill="var(--ink)">
            {c}
          </text>
        </g>
      ))}
    </>
  ),
  sudoku: (
    <>
      <rect x="10" y="10" width="100" height="100" rx="10" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M43 10V110M77 10V110M10 43H110M10 77H110" stroke="var(--ink)" strokeWidth="2.5" />
      {[['5', 26, 37], ['9', 94, 37], ['3', 60, 71], ['7', 26, 104], ['1', 94, 104]].map(([d, x, y]) => (
        <text key={d} x={x} y={y} textAnchor="middle" fontSize="28" fontWeight="600" fill={d === '3' ? 'var(--red)' : 'var(--ink)'}>
          {d}
        </text>
      ))}
    </>
  ),
  jade: (
    <>
      <circle cx="52" cy="50" r="40" fill="var(--piece)" stroke="var(--back)" strokeWidth="9" />
      <path d="M82 80 108 108" stroke="var(--back)" strokeWidth="13" strokeLinecap="round" />
      <path d="M32 68C52 74 70 64 60 52 50 44 38 46 42 34 48 24 64 26 72 34" fill="none" stroke="var(--green)" strokeWidth="10" strokeLinecap="round" />
      <path d="M66 24 76 18 78 30 86 36 74 42Z" fill="var(--green)" />
      <circle cx="74" cy="32" r="2.5" fill="var(--piece)" />
    </>
  ),
  fives: (
    <>
      <g transform="translate(8 44) rotate(-8 30 30)">
        <rect width="62" height="62" rx="14" fill="var(--piece)" />
        {[[16, 16], [46, 16], [31, 31], [16, 46], [46, 46]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill="var(--ink)" />
        ))}
      </g>
      <g transform="translate(68 12) rotate(12 22 22)">
        <rect width="44" height="44" rx="10" fill="var(--piece)" className="cut" strokeWidth="3" />
        <circle cx="22" cy="22" r="6" fill="var(--red)" />
      </g>
    </>
  ),
  roulette: (
    <>
      <circle cx="60" cy="60" r="54" fill="var(--back)" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 30} 60 60)`}
          d="M48.100 15.600A46 46 0 0 1 71.900 15.600L66.500 35.900A25 25 0 0 0 53.500 35.900Z"
          fill={i === 0 ? 'var(--green)' : i % 2 ? 'var(--red)' : 'var(--ink)'}
          stroke="var(--piece)"
        />
      ))}
      <circle cx="60" cy="60" r="11" fill="var(--piece)" />
      <circle cx="83" cy="22" r="6" fill="var(--piece)" stroke="var(--ink)" />
    </>
  ),
  gems: (
    <>
      <path d="M22 8H42L56 22V42L42 56H22L8 42V22Z" fill="var(--red)" />
      <path d="M24 22H40L45 27V37L40 42H24L19 37V27Z" fill="var(--piece)" opacity="0.3" />
      <path d="M88 6 114 33 88 60 62 33Z" fill="var(--yellow)" />
      <path d="M88 20 101 33 88 46 75 33Z" fill="var(--ink)" opacity="0.25" />
      <path d="M44 64H76L88 76V104L76 116H44L32 104V76Z" fill="var(--blue)" />
      <path d="M49 77H71V103H49Z" fill="var(--piece)" opacity="0.3" />
    </>
  ),
  rings: (
    <>
      <circle cx="60" cy="60" r="50" fill="none" stroke="var(--back)" strokeWidth="11" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="var(--back)" strokeWidth="11" />
      <path d="M60 10A50 50 0 0 1 103.300 85" fill="none" stroke="var(--red)" strokeWidth="11" />
      <path d="M60 26A34 34 0 1 1 26 60" fill="none" stroke="var(--green)" strokeWidth="11" />
      <circle cx="60" cy="60" r="18" fill="none" stroke="var(--blue)" strokeWidth="11" />
    </>
  ),
  chicken: (
    <g transform="translate(4 2) scale(1.9)">
      <path d="M24 52V44M34 52V44M20 53H27M30 53H37" stroke="var(--yellow)" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 11C35 5 41 4 42 8 46 5 49 10 45 14Z" fill="var(--red)" />
      <path
        d="M8 20C12 24 18 26 25 24 30 22 31 10 41 10 49 10 51 18 48 25 47 38 41 46 28 46 14 46 6 36 8 20Z"
        fill="var(--piece)"
        stroke="var(--ink)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M49 17 57 20 49 23Z" fill="var(--yellow)" />
      <circle cx="43" cy="17" r="2" fill="var(--ink)" />
    </g>
  ),
  pegs: (
    <>
      <circle cx="60" cy="34" r="4" fill="var(--muted)" /><circle cx="48" cy="56" r="4" fill="var(--muted)" /><circle cx="72" cy="56" r="4" fill="var(--muted)" /><circle cx="36" cy="78" r="4" fill="var(--muted)" /><circle cx="60" cy="78" r="4" fill="var(--muted)" /><circle cx="84" cy="78" r="4" fill="var(--muted)" />
      <circle cx="69" cy="17" r="10" fill="var(--red)" stroke="var(--piece)" strokeWidth="2" />
      <path d="M10 96H42V116H10Z" fill="var(--piece)" />
      <path d="M44 96H76V116H44Z" fill="var(--yellow)" />
      <path d="M78 96H110V116H78Z" fill="var(--piece)" />
    </>
  ),
  mill: (
    <>
      <path d="M12 12H108V108H12ZM34 34H86V86H34ZM60 12V34M60 86V108M12 60H34M86 60H108" fill="none" stroke="var(--muted)" strokeWidth="2.5" />
      {[12, 60, 108].map((x) => (
        <circle key={x} cx={x} cy="12" r="11.500" fill="var(--piece)" />
      ))}
      <circle cx="86" cy="86" r="11" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.500" />
      <circle cx="34" cy="60" r="11" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.500" />
    </>
  ),
  xiangqi: (
    <>
      <path d="M6 30H114M6 90H114M30 6V114M90 6V114" stroke="var(--muted)" strokeWidth="1.500" />
      <circle cx="60" cy="60" r="46" fill="var(--piece)" />
      <circle cx="60" cy="60" r="39" fill="none" stroke="var(--red)" strokeWidth="3" />
      <path transform="translate(31 32) scale(.058)" fill="var(--red)" d={GLYPHS.shuai} />
    </>
  ),
  lantern: (
    <>
      <path d="M60 4V20M60 94V116" stroke="var(--red)" strokeWidth="5" />
      <rect x="14" y="26" width="92" height="62" rx="28" fill="var(--piece)" />
      <path d="M40 27Q26 57 40 87M80 27Q94 57 80 87" fill="none" stroke="var(--back)" strokeWidth="3" />
      <path d="M60 36Q78 57 60 78 42 57 60 36Z" fill="var(--yellow)" />
      <path d="M40 22H80M40 92H80" stroke="var(--red)" strokeWidth="9" strokeLinecap="round" />
    </>
  ),
  mist: (
    <>
      <path d="M60 6 106 32V88L60 114 14 88V32Z" fill="var(--ink)" stroke="var(--piece)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 96C70 84 36 74 58 60 74 50 56 42 64 26" fill="none" stroke="var(--yellow)" strokeWidth="8" strokeLinecap="round" />
      <path d="M24 50H50M74 58H96M24 78H40M70 82H92" stroke="var(--back)" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  halma: (
    <>
      <path d={STAR} fill="var(--back)" />
      {[[60, 18, 'red'], [51, 33, 'red'], [69, 33, 'red'], [60, 102, 'blue'], [51, 87, 'blue'], [69, 87, 'blue'], [60, 60, 'yellow']].map(([x, y, c]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="8" fill={`var(--${c})`} stroke="var(--piece)" strokeWidth="1.500" />
      ))}
    </>
  ),
  ludo: (
    <>
      <path d="M42 6H78V42H114V78H78V114H42V78H6V42H42Z" fill="var(--back)" />
      {[[24, 60, 'blue'], [60, 24, 'yellow'], [96, 60, 'green'], [60, 96, 'red']].map(([x, y, c]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="13" fill={`var(--${c})`} stroke="var(--piece)" strokeWidth="1.500" />
      ))}
      <rect x="46" y="46" width="28" height="28" rx="6" fill="var(--piece)" />
      <circle cx="60" cy="60" r="4" fill="var(--ink)" />
    </>
  ),
  doodles: (
    <>
      <path d="M8 14H70V54H36L24 68V54H8Z" fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M20 28H58M20 40H46" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <rect x="44" y="46" width="68" height="60" rx="7" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M54 92C60 66 68 98 76 78S92 70 102 84" fill="none" stroke="var(--red)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="98" cy="62" r="6" fill="var(--yellow)" />
    </>
  ),
  tales: (
    <>
      {[[18, 8, -4], [26, 42, 3], [20, 76, -2]].map(([x, y, r], i) => (
        <g key={y} transform={`rotate(${r} 60 60)`}>
          <path d={`M${x} ${y}h80v34l-8 -4 -8 4 -8 -4 -8 4 -8 -4 -8 4 -8 -4 -8 4 -8 -4 -8 4Z`} fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
          <path d={`M${x! + 12} ${y! + 11}h56M${x! + 12} ${y! + 21}h${[40, 30, 48][i]}`} stroke={['var(--ink)', 'var(--blue)', 'var(--red)'][i]} strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  songspy: (
    <>
      <circle cx="60" cy="60" r="50" fill="var(--ink)" stroke="var(--piece)" strokeWidth="2" />
      <circle cx="60" cy="60" r="38" fill="none" stroke="var(--back)" strokeWidth="3" />
      <circle cx="60" cy="60" r="25" fill="var(--red)" />
      <text x="60" y="73" textAnchor="middle" fontSize="36" fontWeight="600" fill="var(--piece)">
        ?
      </text>
    </>
  ),
  sketch: (
    <>
      <rect x="10" y="22" width="100" height="80" rx="8" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M22 82C34 44 46 90 56 62S78 50 84 74" fill="none" stroke="var(--blue)" strokeWidth="6" strokeLinecap="round" />
      <path d="M84 74 92 48 108 20 116 25 100 53Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  city: (
    <>
      {[[8, 'A'], [44, 'B'], [80, 'C']].map(([x, letter], i) => (
        <g key={letter} transform={`rotate(${(i - 1) * 7} 60 60)`}>
          <rect x={x} y={28} width="34" height="62" rx="7" fill="var(--piece)" className="cut" strokeWidth="3" />
          <text x={Number(x) + 17} y="70" textAnchor="middle" fontSize="30" fontWeight="600" fill="var(--ink)">
            {letter}
          </text>
        </g>
      ))}
    </>
  ),
  bluff: (
    <>
      <path d="M14 26H76V66H40L28 80V66H14Z" fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M106 50H48V88H80L92 102V88H106Z" fill="var(--red)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 46 36 56 56 36" fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68 60 86 78M86 60 68 78" stroke="var(--piece)" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  flags: (
    <>
      <path d="M22 10V110" stroke="var(--piece)" strokeWidth="7" strokeLinecap="round" />
      <path d="M26 18C50 6 74 32 106 18V72C74 86 50 60 26 72Z" fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 18C36 13 44 14 52 16.500V67.500C44 65 36 67 26 72Z" fill="var(--blue)" />
      <path d="M79 23C88 24 97 22 106 18V72C97 76 88 78 79 77Z" fill="var(--red)" />
    </>
  ),
  runes: (
    <>
      <path d="M60 6 104 36V84L60 114 16 84V36Z" fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M60 22 90 43V77L60 98 30 77V43Z" fill="var(--blue)" />
      <path d="M50 84V36L72 52 50 64" fill="none" stroke="var(--yellow)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  memes: (
    <>
      <rect x="18" y="12" width="84" height="96" rx="9" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M30 24H90M42 34H78" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <rect x="28" y="44" width="64" height="54" rx="4" fill="var(--blue)" />
      <circle cx="76" cy="58" r="6" fill="var(--yellow)" />
      <path d="M28 98V86L48 64 64 82 74 74 92 90V98Z" fill="var(--green)" />
    </>
  ),
  whoami: (
    <>
      <circle cx="60" cy="72" r="42" fill="var(--back)" />
      <rect x="28" y="18" width="64" height="44" rx="6" fill="var(--piece)" className="cut" strokeWidth="3" />
      <text x="60" y="53" textAnchor="middle" fontSize="36" fontWeight="600" fill="var(--ink)">
        ?
      </text>
      <path d="M44 88Q60 100 76 88" fill="none" stroke="var(--piece)" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  fortune: (
    <>
      {['red', 'blue', 'yellow', 'green', 'red', 'blue', 'yellow', 'green'].map((color, i) => (
        <path key={i} d="M60 62V14A48 48 0 0 1 93.900 28.100Z" transform={`rotate(${i * 45} 60 62)`} fill={`var(--${color})`} stroke="var(--piece)" strokeWidth="1.500" />
      ))}
      <circle cx="60" cy="62" r="9" fill="var(--piece)" />
      <path d="M50 4H70L60 24Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.500" />
    </>
  ),
  beans: (
    <>
      {[[6, 16, 'blue'], [40, 40, 'yellow'], [10, 70, 'red']].map(([x, y, color]) => (
        <path key={color} transform={`translate(${x} ${y}) scale(1.45)`} d="M12 3C3 3 1 12 3 19c3 10 12 13 23 12 12-1 20-7 20-16C46 7 39 2 32 5c-5 2-7 5-10 3C19 6 17 3 12 3Z" fill={`var(--${color})`} stroke="var(--piece)" />
      ))}
    </>
  ),
  life: (
    <>
      <circle cx="60" cy="60" r="48" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M60 60V12A48 48 0 0 1 101.600 36ZM60 60 101.600 84A48 48 0 0 1 60 108ZM60 60 18.400 84A48 48 0 0 1 18.400 36Z" fill="var(--green)" />
      <circle cx="60" cy="60" r="14" fill="var(--ink)" />
      <path d="M60 30 48 2H72Z" fill="var(--red)" stroke="var(--piece)" strokeWidth="3" strokeLinejoin="round" />
    </>
  ),
  isles: (
    <>
      <path d="M60 6 106 33V87L60 114 14 87V33Z" fill="var(--piece)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 78 60 95 90 78V62H30Z" fill="var(--green)" />
      <path d="M60 24 92 48H28ZM38 48H82V70H38Z" fill="var(--red)" />
      <path d="M53 54H67V70H53Z" fill="var(--piece)" />
    </>
  ),
  streets: (
    <>
      <rect x="10" y="10" width="100" height="100" rx="10" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M10 38V20A10 10 0 0 1 20 10H100A10 10 0 0 1 110 20V38Z" fill="var(--green)" />
      <path d="M32 98V70L60 50 88 70V98H68V80H52V98Z" fill="var(--red)" />
    </>
  ),
  watten: (
    <>
      <Card rank="K" suit={HEART} red transform="translate(8 16) rotate(-6)" />
      <g transform="translate(48 10) rotate(6)">
        <rect width="66" height="92" rx="8" fill="var(--piece)" className="cut" strokeWidth="3" />
        <text x="9" y="29" fontSize="25" fontWeight="600" fill="var(--ink)">
          7
        </text>
        <g transform="translate(36 60) scale(1.700)">
          <path d="M-7-1H7C7 6 3 10 0 13-3 10-7 6-7-1Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.2" />
          <path d="M-9.500-1C-9.500-8-4-9-1.200-9V-13H1.200V-9C4-9 9.500-8 9.500-1Z" fill="var(--ink)" />
        </g>
      </g>
    </>
  ),
  skat: (
    <>
      <Card rank="J" suit={CLUB} transform="translate(10 18) rotate(-8)" />
      <Card rank="J" suit={DIAMOND} red transform="translate(46 10) rotate(6)" />
    </>
  ),
  drakes: (
    <>
      <g transform="translate(8 18) rotate(-7)">
        <rect width="62" height="88" rx="8" fill="var(--green)" className="cut" strokeWidth="3" />
        <path d="M12 50a7 7 0 0 1 8-10c4-3 18-3 22 0a7 7 0 0 1 8 10c4 12-6 20-19 20S8 62 12 50Z" fill="var(--piece)" />
        <path d="M21 56c5 6 15 6 20 0" fill="none" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(46 8) rotate(6)">
        <rect width="66" height="94" rx="8" fill="var(--red)" className="cut" strokeWidth="3" />
        <g transform="translate(33 50) scale(1.15)">
          <path d="M-13 11C-21 10-24 16-20 23M13 11C21 10 24 16 20 23" stroke="var(--piece)" strokeWidth="2.400" strokeLinecap="round" fill="none" />
          <path d="M-13-8C-15-10-18-15-19-24-14-21-9-18-7-13L0-23 7-13C9-18 14-21 19-24 18-15 15-10 13-8L11 2C17 5 17 15 8 18 4 20-4 20-8 18-17 15-17 5-11 2Z" fill="var(--piece)" />
          <path d="M-10-6-3-2-8 1ZM10-6 3-2 8 1Z" fill="var(--red)" />
          <path d="M-4 9v.1M4 9v.1" stroke="var(--red)" strokeWidth="3.600" strokeLinecap="round" />
        </g>
      </g>
    </>
  ),
  pablo: (
    <>
      <path d="M12 58V108H58V58Z" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M8 58 35 36 62 58Z" fill="var(--blue)" className="cut" strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 52V108H108V52Z" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M58 52V40H112V52Z" fill="var(--green)" className="cut" strokeWidth="3" />
      <path d="M28 108V84H42V108ZM76 66H94V82H76Z" fill="var(--ink)" />
      <path d="M38 24C38 4 50 6 60 10 70 6 82 4 82 24Z" fill="var(--yellow)" className="cut" strokeWidth="3" />
      <path d="M22 28C40 18 80 18 98 28 80 38 40 38 22 28Z" fill="var(--yellow)" className="cut" strokeWidth="3" />
      <path d="M38 19C50 15 70 15 82 19V24C70 20 50 20 38 24Z" fill="var(--ink)" />
    </>
  ),
  thread: (
    <>
      <path d="M22 12H98V26H22ZM22 94H98V108H22Z" fill="var(--yellow)" className="cut" strokeWidth="3" />
      <path d="M30 26H90V94H30Z" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M36 32H84V42H36Z" fill="var(--red)" />
      <path d="M36 46H84V56H36Z" fill="var(--blue)" />
      <path d="M36 60 44 70 52 60 60 70 68 60 76 70 84 60" fill="none" stroke="var(--green)" strokeWidth="5" strokeLinejoin="round" />
      <path d="M42 76V94M50 76V94M58 76V94M66 76V94M74 76V94M82 76V94" stroke="var(--ink)" strokeWidth="2.600" />
      <path d="M60 82C76 74 92 82 100 72S112 52 104 48" fill="none" stroke="var(--red)" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  fever: (
    <>
      <Card rank="A" suit={DIAMOND} red transform="translate(8 20) rotate(-10)" />
      <g transform="translate(50 12) rotate(7)">
        <rect width="62" height="90" rx="8" fill="var(--piece)" className="cut" strokeWidth="3" />
        <path d="M31 22V29M31 65V76" stroke="var(--yellow)" strokeWidth="4" strokeLinecap="round" />
        <path d="M21 29H41C56 38 56 56 41 65H21C6 56 6 38 21 29Z" fill="var(--red)" />
        <path d="M31 29V65M21 29C16 40 16 54 21 65M41 29C46 40 46 54 41 65" fill="none" stroke="var(--piece)" strokeWidth="2.400" />
      </g>
    </>
  ),
  wires: (
    <>
      <rect x="12" y="14" width="96" height="92" rx="14" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M34 14V106" stroke="var(--blue)" strokeWidth="11" />
      <path d="M60 14V46l-9 9M60 106V76l9-8" stroke="var(--red)" strokeWidth="11" strokeLinejoin="round" fill="none" />
      <path d="M86 14V106" stroke="var(--yellow)" strokeWidth="11" />
    </>
  ),
  chase: (
    <>
      <rect x="12" y="12" width="96" height="96" rx="14" fill="var(--piece)" className="cut" strokeWidth="3" />
      <path d="M12 84 44 62 72 90 108 58M44 62 38 12" stroke="var(--yellow)" strokeWidth="6" fill="none" strokeLinejoin="round" />
      <circle cx="44" cy="62" r="9" fill="var(--blue)" />
      <circle cx="72" cy="90" r="9" fill="var(--red)" />
      <g transform="translate(76 42)">
        <circle r="25" fill="var(--ink)" />
        <path d="M-17-5H17M-9-7C-9-19 9-19 9-7Z" fill="var(--piece)" stroke="var(--piece)" strokeWidth="4" strokeLinecap="round" />
        <path d="M-7 7h.1M7 7h.1" stroke="var(--piece)" strokeWidth="7" strokeLinecap="round" />
      </g>
    </>
  ),
  canasta: (
    <>
      <Card rank="A" suit={HEART} red transform="translate(8 24) rotate(-14)" />
      <Card rank="A" suit={SPADE} transform="translate(27 14)" />
      <Card rank="" suit={JOKER} red transform="translate(48 8) rotate(14)" />
    </>
  ),
  pairs: (
    <>
      {[[8, 10, -6], [48, 18, 6]].map(([x, y, turn]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${turn} 32 45)`}>
          <rect width="64" height="90" rx="9" fill="var(--piece)" className="cut" strokeWidth="3" />
          <path d="M32 24 50 45 32 66 14 45Z" fill="var(--green)" />
        </g>
      ))}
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
