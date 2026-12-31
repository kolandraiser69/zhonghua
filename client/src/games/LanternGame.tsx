import { useState } from 'react';
import { LANTERN_SIZE, type DuelColor, type LanternView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { DuelActions, useDuelNote } from './ChessGame.tsx';
import { Glide } from './Fly.tsx';
import { Side } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

const CELLS = LANTERN_SIZE * LANTERN_SIZE;

export function LanternGame({ view }: { view: LanternView }) {
  const { t, number } = useI18n();
  const { you, base, send, busy } = useTable();
  const duelNote = useDuelNote(view);
  const [selected, setSelected] = useState<number | null>(null);
  const chosen = selected !== null && view.legal[selected] ? selected : null;
  const targets = chosen === null ? [] : view.legal[chosen]!;
  const mine = view.turn === you;

  const tap = (at: number) => {
    if (chosen !== null && targets.includes(at)) {
      void send({ type: 'move', from: chosen, to: at });
      setSelected(null);
    } else setSelected(view.legal[at] && at !== selected ? at : null);
  };

  const picked = chosen === null ? null : view.board[chosen];
  const hint = !mine
    ? null
    : picked
      ? t(picked.lantern ? 'lnLampMoves' : 'lnMoves', { n: view.steps[chosen!]! })
      : t(view.danger ? 'lnDanger' : 'lnChoose');
  const flipped = base === view.black;
  const [top, bottom]: DuelColor[] = flipped ? ['white', 'black'] : ['black', 'white'];
  const side = (color: DuelColor) => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      <span className="reserve" aria-label={t('lnLeft', { n: view.board.filter((p) => p?.color === color && !p.lantern).length })}>
        <Runner color={color} steps={0} />
        <span className="time tabular">× {number(view.board.filter((p) => p?.color === color && !p.lantern).length)}</span>
      </span>
    </Side>
  );

  return (
    <>
      {side(top!)}
      <div className="arena">
        <div className="chessBoard lanternBoard" role="group" aria-label={t('game.lantern')}>
          {Array.from({ length: CELLS }, (_, i) => (flipped ? CELLS - 1 - i : i)).map((at) => {
            const piece = view.board[at];
            const steps = view.steps[at]!;
            const goal = targets.includes(at);
            const classes = [
              at % 2 ? 'dark' : 'light',
              at === chosen && 'selected',
              (view.last?.from === at || view.last?.to === at) && 'last',
              goal && (piece ? 'capture' : 'target'),
            ];
            const name = `${'abcdefg'[at % LANTERN_SIZE]}${LANTERN_SIZE - Math.floor(at / LANTERN_SIZE)}, ${number(steps)}`;
            return (
              <Press
                kind="field"
                key={at}
                data-at={`ln${at}`}
                className={classes.filter(Boolean).join(' ')}
                aria-label={piece ? `${name}, ${t(piece.color)}, ${t(piece.lantern ? 'lnLamp' : 'lnRunner')}` : name}
                aria-pressed={at === chosen}
                disabled={busy}
                onClick={() => tap(at)}
              >
                {piece ? (
                  <Glide key={`${piece.color}${piece.lantern}`} from={view.last?.to === at ? `ln${view.last.from}` : null}>
                    {piece.lantern ? <Lantern color={piece.color} /> : <Runner color={piece.color} steps={steps} />}
                  </Glide>
                ) : (
                  <svg className="fieldSteps" viewBox="0 0 40 40" aria-hidden>
                    <Pips n={steps} fill="currentColor" />
                  </svg>
                )}
              </Press>
            );
          })}
        </div>
      </div>
      {side(bottom!)}
      <Status turn={view.turn} note={duelNote ?? hint} />
      <DuelActions view={view} />
    </>
  );
}

const SPOTS = [[], [[20, 20]], [[14, 20], [26, 20]], [[20, 14], [13.5, 25], [26.5, 25]]] as const;
function Pips({ n, fill }: { n: number; fill: string }) {
  return SPOTS[n as 0 | 1 | 2 | 3].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.6" fill={fill} />);
}

const inks = (color: DuelColor) => (color === 'white' ? (['var(--piece)', 'var(--ink)'] as const) : (['var(--ink)', 'var(--piece)'] as const));

/** Die Punkte auf dem Boten sind die Zahl des Feldes, auf dem er steht. */
function Runner({ color, steps }: { color: DuelColor; steps: number }) {
  const [fill, line] = inks(color);
  return (
    <svg className="courier" viewBox="0 0 40 40" aria-hidden>
      <path d="M20 3 35 12V28L20 37 5 28V12Z" fill={fill} stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
      <Pips n={steps} fill={line} />
    </svg>
  );
}

function Lantern({ color }: { color: DuelColor }) {
  const [fill, line] = inks(color);
  return (
    <svg className="courier" viewBox="0 0 40 40" aria-hidden>
      <path d="M20 1V6M20 32V39" stroke="var(--red)" strokeWidth="2.4" />
      <rect x="4" y="8" width="32" height="22" rx="10" fill={fill} stroke={line} strokeWidth="1.4" />
      <path d="M13 8.500Q8 19 13 29.500M27 8.500Q32 19 27 29.500" fill="none" stroke={line} opacity="0.5" />
      <path d="M20 12Q26 19 20 26 14 19 20 12Z" fill="var(--yellow)" stroke={line} strokeWidth="0.8" />
      <path d="M13 6.500H27M13 31.500H27" stroke="var(--red)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}
