import { useEffect, useRef, useState } from 'react';
import { PEG_BALLS, PEG_GAP_MS, PEG_RISKS, PEG_ROWS, PEG_STEP_MS, pegSlot, PEGS, type PegRisk, type PegsMine, type SoloView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { play } from '../sound.ts';
import { calm } from '../theme.ts';
import { Button, Choice } from '../ui/controls.tsx';
import { SoloSeats, StakeBar, useSolo } from './Solo.tsx';
import { Status } from './useTable.tsx';

const SLOT = 26;
const ROW = 21;
const TOP = 20;
const WIDTH = SLOT * (PEG_ROWS + 1);
const FLOOR = TOP + PEG_ROWS * ROW;
const HEIGHT = FLOOR + 32;
const middle = WIDTH / 2;

export function PegsGame({ view }: { view: SoloView<PegsMine> }) {
  const { t, number } = useI18n();
  const solo = useSolo(view);
  const { mine } = solo;
  const [wish, setWish] = useState<PegRisk | null>(null);
  const [count, setCount] = useState<number>(mine?.balls.length || 1);
  const falling = mine?.busy ?? false;
  const risk = falling ? mine!.risk : (wish ?? mine?.risk ?? 'low');
  const balls = mine && risk === mine.risk ? mine.balls : [];
  const landed = useLanded(mine?.n ?? 0, falling, balls.length);
  const done = balls.slice(0, landed);
  const won = done.reduce((sum, path) => sum + Math.round(PEGS[risk][pegSlot(path)]! * 10), 0) * (solo.mine?.stake ?? 0) / 10;
  const cost = solo.stake * count;
  const poor = !falling && solo.chips < cost;

  const note = solo.broke ? t('noChips') : done.length > 0 ? t('pgWon', { n: number(won) }) : poor ? t('pgPoor', { n: number(cost) }) : falling ? '' : t('pgHint');
  return (
    <>
      <SoloSeats view={view} />
      <div className="soloStage pegStage">
        <PegBoard risk={risk} balls={balls} landed={landed} round={mine?.n ?? 0} falling={falling} />
        <Choice label={t('ckLevel')} value={risk} off={falling || !mine} onChange={setWish} options={PEG_RISKS.map((value) => ({ value, label: t(`pg.${value}`) }))} />
        <Choice label={t('pgBalls')} value={count} off={falling || !mine} onChange={setCount} options={PEG_BALLS.map((n) => ({ value: n, label: number(n) }))} />
      </div>
      <StakeBar solo={solo} />
      <Status turn={null} note={note} />
      {mine && (
        <div className="actions">
          {falling ? (
            <Button busy={solo.busy} onClick={() => solo.play('skip')}>
              {t('soSkip')}
            </Button>
          ) : (
            <Button main busy={!solo.canBet || poor} onClick={() => solo.play('drop', { risk, balls: count })}>
              {t('pgDrop', { n: number(cost) })}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/** Wie viele Kugeln schon unten sind. Ohne laufenden Wurf alle. */
function useLanded(n: number, falling: boolean, balls: number): number {
  const [shown, setShown] = useState({ n: -1, landed: 0 });
  useEffect(() => {
    if (!falling) return;
    const timers = Array.from({ length: balls }, (_, i) =>
      setTimeout(
        () => {
          setShown({ n, landed: i + 1 });
          play('place');
        },
        calm() ? 0 : i * PEG_GAP_MS + (PEG_ROWS + 1) * PEG_STEP_MS,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [n, falling, balls]);
  return !falling ? balls : shown.n === n ? shown.landed : 0;
}

const PEG_SPOTS = Array.from({ length: PEG_ROWS }, (_, row) => Array.from({ length: row + 3 }, (_, k) => [middle + (k - (row + 2) / 2) * SLOT, TOP + row * ROW] as const)).flat();

interface BoardProps {
  risk: PegRisk;
  balls: number[];
  landed: number;
  round: number;
  falling: boolean;
}
function PegBoard({ risk, balls, landed, round, falling }: BoardProps) {
  const { t, number } = useI18n();
  const hits = balls.slice(0, landed).map(pegSlot);
  return (
    <svg className="pegBoard" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={t('game.pegs')}>
      {PEG_SPOTS.map(([x, y], i) => (
        <circle key={i} className="peg" cx={x} cy={y} r="2.6" />
      ))}
      {PEGS[risk].map((factor, slot) => {
        const here = hits.filter((h) => h === slot).length;
        return (
          <g key={slot} className={`pegSlot ${factor >= 10 ? 'top' : factor >= 2 ? 'good' : factor >= 1 ? 'even' : 'low'}${here ? ' hit' : ''}`} transform={`translate(${slot * SLOT} ${FLOOR})`}>
            <rect x="1.500" y="1.500" width={SLOT - 3} height="28" rx="6" />
            <text x={SLOT / 2} y="20" textAnchor="middle">
              {number(factor)}
            </text>
          </g>
        );
      })}
      {falling && !calm() && balls.map((path, i) => <Ball key={`${round}-${i}`} path={path} delay={i * PEG_GAP_MS} />)}
    </svg>
  );
}

/** Der Server kennt den Weg schon. Hier springt die Kugel ihn nur nach. */
function Ball({ path, delay }: { path: number; delay: number }) {
  const ref = useRef<SVGCircleElement>(null);
  useEffect(() => {
    const steps = PEG_ROWS + 1;
    const at = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    const frames: Keyframe[] = [{ transform: at(middle, -8), offset: 0, easing: 'ease-in' }];
    let x = middle;
    for (let row = 0; row < PEG_ROWS; row++) {
      const y = TOP + row * ROW - 9;
      const side = ((path >> row) & 1) === 1 ? 1 : -1;
      frames.push({ transform: at(x, y), offset: (row + 1) / steps, easing: 'ease-out' });
      frames.push({ transform: at(x + (side * SLOT) / 4, y - 4), offset: (row + 1.35) / steps, easing: 'ease-in' });
      x += (side * SLOT) / 2;
    }
    // Der letzte Sprung landet im Fach.
    frames.splice(-1, 1, { ...frames.at(-1)!, offset: (PEG_ROWS + 0.35) / steps }, { transform: at(x, FLOOR + 6), offset: 1 });
    const run = ref.current?.animate(frames, { duration: steps * PEG_STEP_MS, delay, fill: 'both' });
    const gone = ref.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: delay + steps * PEG_STEP_MS, fill: 'forwards' });
    return () => {
      run?.cancel();
      gone?.cancel();
    };
  }, [path, delay]);
  return <circle ref={ref} className="pegBall" r="6.500" transform={`translate(${middle} -20)`} />;
}
