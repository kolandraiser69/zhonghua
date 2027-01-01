import { useLayoutEffect, useRef, useState } from 'react';
import {
  isRed,
  ROULETTE_NUMBERS,
  ROULETTE_OUTSIDE,
  ROULETTE_WHEEL,
  rouletteHits,
  type RouletteView,
} from 'shared';
import { useI18n } from '../i18n/index.ts';
import { BetControls, BetSeats, useBets } from './Bets.tsx';
import { Press } from '../ui/Press.tsx';
import { calm } from '../theme.ts';
import { ChipFace, chipOf } from './Chip.tsx';

/** Zahlen und Dutzende oben, die einfachen Chancen darunter. */
const NUMBERS = Array.from({ length: ROULETTE_NUMBERS + 3 }, (_, spot) => spot);
const CHANCES = Array.from({ length: 6 }, (_, i) => ROULETTE_NUMBERS + 3 + i);
const colorOf = (n: number) => (n === 0 ? 'zero' : isRed(n) ? 'red' : 'black');

export function RouletteGame({ view }: { view: RouletteView }) {
  const { t, number } = useI18n();
  const bets = useBets(view);
  const [chip, setChip] = useState(10);
  const { phase } = view;
  const done = phase === 'done';
  const outside: Record<(typeof ROULETTE_OUTSIDE)[number], string> = {
    dozen1: '1–12',
    dozen2: '13–24',
    dozen3: '25–36',
    low: '1–18',
    even: t('rlEven'),
    red: t('color.r'),
    black: t('rlBlack'),
    odd: t('rlOdd'),
    high: '19–36',
  };
  const colorName = (n: number) => t(n === 0 ? 'color.g' : isRed(n) ? 'color.r' : 'rlBlack');
  const label = (spot: number) =>
    spot < ROULETTE_NUMBERS ? `${spot} ${colorName(spot)}` : outside[ROULETTE_OUTSIDE[spot - ROULETTE_NUMBERS]!];
  const change = bets.change === 0 ? '' : ` (${bets.change > 0 ? '+' : ''}${number(bets.change)})`;

  const field = (spot: number) => {
    const inside = spot < ROULETTE_NUMBERS;
    const name = inside ? `n ${colorOf(spot)}` : ROULETTE_OUTSIDE[spot - ROULETTE_NUMBERS]!;
    const bet = bets.bets[spot] ?? 0;
    return (
      <Press
        kind="play"
        key={spot}
        className={`${name}${done && view.number !== null && rouletteHits(spot, view.number) ? ' hit' : ''}`}
        style={inside && spot > 0 ? { gridColumn: ((spot - 1) % 6) + 2, gridRow: Math.floor((spot - 1) / 6) + 2 } : undefined}
        aria-label={`${label(spot)}${bet ? `, ${number(bet)}` : ''}`}
        disabled={!view.mayBet || chip > bets.rest}
        onClick={() => bets.put(spot, chip)}
      >
        {inside ? spot : label(spot)}
        {bet > 0 && (
          <span className="stack">
            <ChipFace value={chipOf(bet)} text={bet < 10_000 ? bet : `${Math.floor(bet / 1000)}k`} />
          </span>
        )}
      </Press>
    );
  };

  return (
    <>
      <BetSeats view={view} />
      <div className={`wheelAndCloth ${phase}`}>
        <Wheel view={view} />
        <div className="cloth" role="group" aria-label={t('betAmount')}>
          <div className="numbers">{NUMBERS.map(field)}</div>
          <div className="chances">{CHANCES.map(field)}</div>
        </div>
      </div>
      <ol className="history tabular" aria-label={t('rlHistory')}>
        {(done && view.number !== null ? [view.number, ...view.history] : view.history).slice(0, 10).map((n, i) => (
          <li key={`${view.round}-${i}`} className={colorOf(n)}>
            {n}
          </li>
        ))}
      </ol>
      <BetControls
        view={view}
        bets={bets}
        chip={chip}
        onChip={setChip}
        note={
          phase === 'run'
            ? t('rlSpin')
            : done && view.number !== null
              ? `${view.number} ${colorName(view.number)}${change}`
              : null
        }
      />
    </>
  );
}

const STEP = 360 / ROULETTE_NUMBERS;
const at = (angle: number, r: number) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return `${(r * Math.cos(rad)).toFixed(2)} ${(r * Math.sin(rad)).toFixed(2)}`;
};

/** Etwas kürzer als `SPIN_MS` auf dem Server, damit das Rad steht, bevor die Zahl erscheint. */
const SPIN = 6600;
/** Ab hier liegt die Kugel im Fach und fährt mit dem Rad aus. */
const CAUGHT = 0.77;
const RIM = 136;
const POCKET = 84;
const between = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));

/** Kurz anschieben, dann gleichmäßig auslaufen. */
const roll = (p: number) => (p < 0.08 ? p ** 2 / 0.08 : 1 - (1 - p) ** 2 / 0.92);

/** Aus dem alten Fach an den Rand, später hinunter und zweimal aufspringen. */
function height(p: number): number {
  if (p < 0.06) return POCKET + (RIM - POCKET) * between(p, 0, 0.06);
  if (p < 0.7) return RIM - (RIM - POCKET) * between(p, 0.54, 0.7) ** 2;
  const hop = (from: number, to: number, up: number) => 4 * up * between(p, from, to) * (1 - between(p, from, to));
  return POCKET + hop(0.7, CAUGHT, 14) + hop(CAUGHT, 0.81, 5);
}

/** Wo Rad und Kugel im Lauf stehen. Beide beginnen, wo sie zuletzt lagen, und enden mit der Zahl oben. */
function spin(from: number, to: number) {
  const way = 1080 + ((((to - from) % 360) + 360) % 360);
  const laps = 1800 + (way % 360);
  const steps = Array.from({ length: 181 }, (_, i) => i / 180);
  return {
    disc: steps.map((p) => ({ transform: `rotate(${to - way * (1 - roll(p))}deg)` })),
    ball: steps.map((p) => {
      const angle = laps * (1 - between(p, 0, CAUGHT)) ** 2 - way * (1 - roll(p));
      return { transform: `rotate(${angle}deg) translateY(${-height(p)}px)` };
    }),
  };
}

const angleOf = (n: number) => -ROULETTE_WHEEL.indexOf(n as (typeof ROULETTE_WHEEL)[number]) * STEP;

function Wheel({ view }: { view: RouletteView }) {
  const { t } = useI18n();
  const { number, phase, history } = view;
  const disc = useRef<SVGGElement>(null);
  const ball = useRef<SVGGElement>(null);
  const [seen, setSeen] = useState({ phase, spins: false });
  if (seen.phase !== phase) setSeen({ phase, spins: phase === 'run' && seen.phase === 'bet' && !calm() });
  const { spins } = seen;
  const last = history[0];
  // Wer mitten im Lauf lädt oder keine Animationen will, sieht die Zahl erst am Ende.
  const shown = phase === 'done' || spins ? number : last;
  const turn = angleOf(shown ?? 0);

  useLayoutEffect(() => {
    if (!spins) return;
    const way = spin(angleOf(last ?? 0), turn);
    const runs = [disc.current!.animate(way.disc, SPIN), ball.current!.animate(way.ball, SPIN)];
    return () => runs.forEach((run) => run.cancel());
    // Nur der Beginn des Laufs zählt, Zahl und Verlauf stehen dann schon fest.
  }, [spins]);

  return (
    <svg className="wheel" viewBox="-150 -150 300 300" role="img" aria-label={t('game.roulette')}>
      <circle r="148" fill="var(--surface)" />
      <g ref={disc} style={{ transform: `rotate(${turn}deg)` }}>
        {ROULETTE_WHEEL.map((n, i) => (
          <g key={n} transform={`rotate(${i * STEP})`}>
            <path
              d={`M${at(-STEP / 2, 126)}A126 126 0 0 1 ${at(STEP / 2, 126)}L${at(STEP / 2, 74)}A74 74 0 0 0 ${at(-STEP / 2, 74)}Z`}
              className={colorOf(n)}
            />
            <text y="-108" textAnchor="middle" fontSize="13" fontWeight="600">
              {n}
            </text>
          </g>
        ))}
        <circle r="74" fill="var(--back)" />
        <path d="M0-74V74M-74 0H74" stroke="var(--piece)" strokeWidth="3" />
      </g>
      <circle r="46" fill="var(--table)" />
      {phase === 'done' && number !== null && (
        <>
          <circle r="40" className={colorOf(number)} />
          <text y="12" textAnchor="middle" fontSize="34" fontWeight="600">
            {number}
          </text>
        </>
      )}
      {shown !== undefined && shown !== null && (
        <g ref={ball} className="ball" style={{ transform: `translateY(${-POCKET}px)` }}>
          <circle r="8" fill="var(--piece)" stroke="var(--ink)" />
        </g>
      )}
    </svg>
  );
}
