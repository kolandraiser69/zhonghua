import { Drop, Fire, Mountains, Skull, Wind, type Icon } from '@phosphor-icons/react';
import { useState, type CSSProperties } from 'react';
import { RINGS, type RingSign, type RingsMine, type SoloView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button } from '../ui/controls.tsx';
import { SoloSeats, StakeBar, useSolo } from './Solo.tsx';
import { Status } from './useTable.tsx';

const SIGNS: Record<RingSign, Icon> = { water: Drop, earth: Mountains, fire: Fire, wind: Wind, skull: Skull };
/** Farbe und Schrift pro Ring, von innen nach außen. */
const LOOK = [
  { sign: 'water', fill: 'var(--blue)', inner: 48, outer: 78 },
  { sign: 'earth', fill: 'var(--green)', inner: 82, outer: 112 },
  { sign: 'fire', fill: 'var(--red)', inner: 116, outer: 146 },
] as const;
/** Lücke oben, in der das Zeichen des Rings steht. */
const GAP = [44, 28, 21];

const at = (angle: number, r: number) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [r * Math.cos(rad), r * Math.sin(rad)] as const;
};
const point = (angle: number, r: number) => at(angle, r).map((n) => n.toFixed(2)).join(' ');

export function RingsGame({ view }: { view: SoloView<RingsMine> }) {
  const { t, number, language } = useI18n();
  const solo = useSolo(view);
  const { mine, worth } = solo;
  // Nur eine neue Drehung bewegt etwas, nicht das Laden der Seite.
  const [first] = useState(mine?.n);
  const shows = mine !== null && mine !== undefined && mine.n !== first;
  const Sign = mine?.sign ? SIGNS[mine.sign] : null;
  const note = solo.broke
    ? t('noChips')
    : !mine
      ? ''
      : mine.full !== null
        ? t('rgFull', { n: number(solo.paid) })
        : mine.sign
          ? t(`rg.${mine.sign}` as MessageKey)
          : t('rgHint');

  return (
    <>
      <SoloSeats view={view} />
      <div className="soloStage">
        <svg className="ringWheel" viewBox="-150 -150 300 300" role="img" aria-label={t('game.rings')}>
          {LOOK.map(({ sign, fill, inner, outer }, ring) => {
            const Mark = SIGNS[sign];
            const values = RINGS[ring]!;
            const step = (360 - GAP[ring]!) / values.length;
            const middle = (inner + outer) / 2;
            const filled = mine?.filled[ring] ?? 0;
            return (
              <g key={sign}>
                <Mark x={-9} y={-middle - 9} width={18} height={18} color="var(--text)" />
                {values.map((value, i) => {
                  const from = GAP[ring]! / 2 + i * step + 90 / middle;
                  const to = GAP[ring]! / 2 + (i + 1) * step - 90 / middle;
                  const big = to - from > 180 ? 1 : 0;
                  const [x, y] = at((from + to) / 2, middle);
                  const on = i < filled;
                  // Ein voller Ring geht nur ein Feld zurück: Das letzte füllt sich kurz und leert sich wieder.
                  const back = shows && mine?.full === ring && i === filled;
                  return (
                    <g key={back ? `${value}-${mine.n}` : value} className={back ? 'back' : ''}>
                      <path
                        d={`M${point(from, outer)}A${outer} ${outer} 0 ${big} 1 ${point(to, outer)}L${point(to, inner)}A${inner} ${inner} 0 ${big} 0 ${point(from, inner)}Z`}
                        className="segment"
                        style={{ fill: on ? fill : 'var(--surface)', '--fill': fill } as CSSProperties}
                      />
                      <text
                        x={x}
                        y={y + 4.5}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight={i === filled - 1 ? 600 : 400}
                        className="value"
                        style={{ fill: on ? 'var(--piece)' : 'var(--muted)' }}
                      >
                        {number(value)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
          {Sign && (
            <g key={mine!.n} className={shows ? 'drawn' : ''}>
              <circle r="34" fill="var(--piece)" stroke="var(--edge)" />
              <Sign x={-20} y={-20} width={40} height={40} color={mine!.sign === 'skull' ? 'var(--red)' : 'var(--ink)'} />
            </g>
          )}
        </svg>
      </div>
      <StakeBar solo={solo} />
      <Status turn={null} note={note} />
      {mine && (
        <div className="actions evenActions">
          <Button busy={solo.busy || worth === 0} onClick={() => solo.play('cash')}>
            {worth > 0 ? t('soCashN', { n: number(worth) }) : t('soCash')}
          </Button>
          <Button main busy={!solo.canBet} onClick={() => solo.play('spin', language === 'de-x-weeb' ? { lucky: true } : {})}>
            {t('soSpin')}
          </Button>
        </div>
      )}
    </>
  );
}
