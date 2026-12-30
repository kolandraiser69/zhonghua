import { ArrowUDownLeft, Flag } from '@phosphor-icons/react';
import { useEffect, useState, type KeyboardEvent } from 'react';
import type { BackgammonView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Resign } from './ChessGame.tsx';
import { Side } from './Seat.tsx';
import { Status, useResultText, useTable } from './useTable.tsx';

const COL = 28;
const WIDTH = 14 * COL;
const HEIGHT = 324;
const R = 13;
const BAR = 25;
type Color = 'white' | 'black';

/** Spalte eines Punkts aus eigener Sicht. Das Heimfeld liegt unten rechts, Spalte 6 ist die Bar. */
const columnOf = (point: number): number => {
  const c = point <= 12 ? 12 - point : point - 13;
  return c < 6 ? c : c + 1;
};
/** Abstand vom Rand für den Stein an Stelle `i`. Ab dem sechsten bleibt es bei einer Stelle. */
const slot = (i: number): number => R + 1 + Math.min(i, 5) * 2 * R;
const isBottom = (point: number): boolean => point <= 12;

export function BackgammonGame({ view }: { view: BackgammonView }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const resultText = useResultText();
  const [selected, setSelected] = useState<number | null>(null);
  const [resigning, setResigning] = useState(false);

  const mine: Color = you === view.black ? 'black' : 'white';
  const theirs: Color = mine === 'white' ? 'black' : 'white';
  const plays = you === view.white || you === view.black;
  const myTurn = view.turn === you;
  const sources = new Set(view.legal.map((m) => m.from));
  const signature = view.men.white.join() + view.men.black.join() + view.phase;
  // Steht ein Stein auf der Bar, ist er der einzige mögliche Zug.
  useEffect(() => setSelected(sources.has(BAR) ? BAR : null), [signature, view.turn]);

  const targets = view.legal.filter((m) => m.from === selected);
  const tap = (point: number) => {
    const move = targets.find((m) => m.to === point);
    if (move) send({ type: 'move', from: move.from, die: move.die });
    else setSelected(sources.has(point) && point !== selected ? point : null);
  };

  const note = view.result
    ? resultText(view.result)
    : myTurn && view.mayFinish && view.left.length > 0
      ? t('noMove')
      : null;
  const side = (color: Color) => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      <span className="small muted tabular">{t('borneOffCount', { n: number(view.men[color][0]!) })}</span>
    </Side>
  );

  return (
    <>
      {side(theirs)}
      <div className="arena">
        <Board view={view} mine={mine} selected={selected} sources={sources} targets={targets.map((m) => m.to)} onTap={tap} />
      </div>
      {side(mine)}
      <Status turn={view.turn} note={note} />
      {plays && (
        <div className="actions">
          {view.result && (
            <Button main busy={busy} onClick={() => send({ type: 'rematch' })}>
              {t('again')}
            </Button>
          )}
          {myTurn && view.phase === 'roll' && (
            <Button main busy={busy} onClick={() => send({ type: 'roll' })}>
              {t('roll')}
            </Button>
          )}
          {myTurn && view.phase === 'move' && (
            <>
              {view.mayUndo && (
                <Round icon={ArrowUDownLeft} label={t('undo')} busy={busy} onClick={() => send({ type: 'undo' })} />
              )}
              <Button main busy={busy || !view.mayFinish} onClick={() => send({ type: 'done' })}>
                {t('finishTurn')}
              </Button>
            </>
          )}
          {!view.result && <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />}
        </div>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

interface BoardProps {
  view: BackgammonView;
  mine: Color;
  selected: number | null;
  sources: Set<number>;
  targets: number[];
  onTap: (point: number) => void;
}

function Board({ view, mine, selected, sources, targets, onTap }: BoardProps) {
  const { t } = useI18n();
  const theirs: Color = mine === 'white' ? 'black' : 'white';
  const points = Array.from({ length: 24 }, (_, i) => i + 1);
  const hit = (point: number, x: number, y: number, height: number, label: string) => {
    const usable = sources.has(point) || targets.includes(point);
    return (
      <rect
        x={x}
        y={y}
        width={COL}
        height={height}
        fill="transparent"
        className={usable ? 'usable' : undefined}
        role="button"
        tabIndex={usable ? 0 : -1}
        aria-label={label}
        aria-pressed={point === selected}
        onClick={() => onTap(point)}
        onKeyDown={(e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && onTap(point)}
      />
    );
  };
  const rolled = [...view.dice];
  const open = [...view.left];

  return (
    <svg className="backgammonBoard" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={t('game.backgammon')}>
      <rect width={WIDTH} height={HEIGHT} rx="8" className="field" />
      <rect x={6 * COL} width={COL} height={HEIGHT} className="gap" />
      <rect x={13 * COL} width="6" height={HEIGHT} className="gap" />
      {points.map((point) => {
        const x = columnOf(point) * COL;
        const bottom = isBottom(point);
        const own = view.men[mine][point]!;
        const other = view.men[theirs][25 - point]!;
        const by = view.last.at(-1);
        const landed = by && (by.by === view[mine] ? by.to === point : 25 - by.to === point) && by.to > 0;
        return (
          <g key={point}>
            <path
              className={point % 2 ? 'spike odd' : 'spike'}
              d={
                bottom
                  ? `M${x + 1} ${HEIGHT}h${COL - 2}l${1 - COL / 2} -132Z`
                  : `M${x + 1} 0h${COL - 2}l${1 - COL / 2} 132Z`
              }
            />
            <Stack count={own || other} color={own ? mine : theirs} x={x} bottom={bottom} lifted={point === selected} last={!!landed} />
            {targets.includes(point) && (
              <circle className="goal" cx={x + COL / 2} cy={bottom ? HEIGHT - slot(own || other) : slot(own || other)} r="5" />
            )}
            {hit(point, x, bottom ? HEIGHT / 2 : 0, HEIGHT / 2, t('point', { n: point }))}
          </g>
        );
      })}
      <Stack count={view.men[mine][BAR]!} color={mine} x={6 * COL} bottom lifted={selected === BAR} last={false} />
      <Stack count={view.men[theirs][BAR]!} color={theirs} x={6 * COL} bottom={false} lifted={false} last={false} />
      {view.men[mine][BAR]! > 0 && hit(BAR, 6 * COL, HEIGHT / 2, HEIGHT / 2, t('bar'))}
      {Array.from({ length: view.men[mine][0]! }, (_, i) => (
        <rect key={i} x={13 * COL + 9} y={HEIGHT - 8 - i * 8.5} width={COL - 12} height="6" rx="2" className={`man ${mine}`} />
      ))}
      {Array.from({ length: view.men[theirs][0]! }, (_, i) => (
        <rect key={i} x={13 * COL + 9} y={2 + i * 8.5} width={COL - 12} height="6" rx="2" className={`man ${theirs}`} />
      ))}
      {targets.includes(0) && (
        <>
          <circle className="goal" cx={13.5 * COL + 3} cy={HEIGHT - 146} r="5" />
          {hit(0, 13 * COL, HEIGHT / 2, HEIGHT / 2, t('borneOffCount', { n: view.men[mine][0]! }))}
        </>
      )}
      {view.phase === 'move' && (
        <g role="img" aria-label={t('diceShown', { n: view.dice.join(', ') })} pointerEvents="none">
          {rolled.map((die, i) => {
            const at = open.indexOf(die);
            if (at >= 0) open.splice(at, 1);
            const x = 10 * COL - (rolled.length * 30) / 2 + i * 30;
            return <Die key={i} value={die} x={x} used={at < 0} />;
          })}
        </g>
      )}
    </svg>
  );
}

interface StackProps {
  count: number;
  color: Color;
  x: number;
  bottom: boolean;
  lifted: boolean;
  last: boolean;
}

/** Bis fünf Steine liegen einzeln, darüber zeigt eine Zahl, wie viele es sind. */
function Stack({ count, color, x, bottom, lifted, last }: StackProps) {
  const shown = Math.min(count, 5);
  return (
    <>
      {Array.from({ length: shown }, (_, i) => {
        const y = slot(i);
        const top = i === shown - 1;
        const cy = bottom ? HEIGHT - y : y;
        return (
          <g key={i}>
            <circle
              cx={x + COL / 2}
              cy={cy}
              r={R - 0.5}
              className={`man ${color}${top && lifted ? ' lifted' : ''}`}
            />
            {top && last && count <= 5 && <circle cx={x + COL / 2} cy={cy} r="4" className={`dot ${color}`} />}
            {top && count > 5 && (
              <text x={x + COL / 2} y={cy + 5} textAnchor="middle" fontSize="14" fontWeight="600" className={`count ${color}`}>
                {count}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function Die({ value, x, used }: { value: number; x: number; used: boolean }) {
  return (
    <g transform={`translate(${x + 2} ${HEIGHT / 2 - 13})`} opacity={used ? 0.35 : 1}>
      <rect width="26" height="26" rx="6" fill="var(--piece)" stroke="var(--surface)" />
      {PIPS[value]!.map(([px, py]) => (
        <circle key={`${px}${py}`} cx={13 + px * 6.5} cy={13 + py * 6.5} r="2.6" fill="var(--ink)" />
      ))}
    </g>
  );
}
