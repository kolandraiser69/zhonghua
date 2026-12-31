import { Flag, MagnifyingGlassMinus, MagnifyingGlassPlus, SkipForward } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { GoView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Quiet, Round } from '../ui/controls.tsx';
import { Resign } from './ChessGame.tsx';
import { Side } from './Seat.tsx';
import { Status, useResultText, useTable } from './useTable.tsx';

type Point = { x: number; y: number };
const STARS: Record<number, number[]> = { 9: [2, 4, 6], 13: [3, 6, 9], 19: [3, 9, 15] };
const same = (a: Point | null, b: Point) => a?.x === b.x && a.y === b.y;

export function GoGame({ view }: { view: GoView }) {
  const { t, number } = useI18n();
  const { you, base, nameOf, send, busy } = useTable();
  const resultText = useResultText();
  const [preview, setPreview] = useState<Point | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const [resigning, setResigning] = useState(false);

  const plays = you === view.black || you === view.white;
  const mine = view.turn === you;
  const last = view.last ? `${view.last.x},${view.last.y}` : '';
  // Nach jedem Zug gilt eine alte Vorschau nicht mehr.
  useEffect(() => setPreview(null), [last, view.turn]);

  const tap = (point: Point) => {
    const stone = view.board[point.y]?.[point.x];
    if (view.phase === 'count' && plays && stone) send({ type: 'dead', ...point });
    if (mine && !stone) setPreview(point);
  };
  // Beim Vergrößern bleibt die Vorschau oder sonst der letzte Stein in der Mitte.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !zoomed) return;
    const center = preview ?? view.last ?? { x: view.size / 2, y: view.size / 2 };
    const cell = box.scrollWidth / view.size;
    box.scrollTo((center.x + 0.5) * cell - box.clientWidth / 2, (center.y + 0.5) * cell - box.clientHeight / 2);
    // Nur beim Umschalten, sonst springt das Brett beim Tippen.
  }, [zoomed]);
  const place = () => preview && send({ type: 'place', ...preview });

  const other = you === view.black ? view.white : view.black;
  const note = view.result
    ? resultText(
        view.result,
        view.score ? { a: number(Math.max(view.score.black, view.score.white)), b: number(Math.min(view.score.black, view.score.white)) } : undefined,
      )
    : view.phase === 'count'
      ? view.agreed.includes(you)
        ? t('agreed')
        : t('markDead')
      : view.passed
        ? `${t('passed', { name: nameOf(mine ? other : (view.turn === view.black ? view.white : view.black)) })}. ${mine ? t('yourTurn') : t('turnOf', { name: nameOf(view.turn ?? '') })}`
        : null;

  const [top, bottom] = base === view.white ? (['black', 'white'] as const) : (['white', 'black'] as const);
  const side = (color: 'black' | 'white') => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      <span className="small muted tabular">
        {view.score ? number(view.score[color]) : `${t('captures')} ${view.captures[color]}`}
      </span>
    </Side>
  );

  return (
    <>
      {side(top)}
      <div className="arena">
        <div ref={scroller} className={zoomed ? 'goScroll zoomed' : 'goScroll'}>
          <Board view={view} preview={mine ? preview : null} onTap={tap} onEnter={place} />
        </div>
        {view.size === 19 && (
          <Quiet
            icon={zoomed ? MagnifyingGlassMinus : MagnifyingGlassPlus}
            label={t(zoomed ? 'zoomOut' : 'zoomIn')}
            onClick={() => setZoomed(!zoomed)}
          />
        )}
      </div>
      {side(bottom)}
      <Status turn={view.turn} note={note} />
      {plays && (
        <div className="actions">
          {view.phase === 'done' && (
            <Button main busy={busy} onClick={() => send({ type: 'rematch' })}>
              {t('again')}
            </Button>
          )}
          {view.phase === 'count' && (
            <>
              <Button busy={busy} onClick={() => send({ type: 'resume' })}>
                {t('resume')}
              </Button>
              <Button main busy={busy || view.agreed.includes(you)} onClick={() => send({ type: 'agree' })}>
                {t('agree')}
              </Button>
            </>
          )}
          {view.phase === 'play' && (
            <>
              <Round icon={SkipForward} label={t('pass')} busy={busy || !mine} onClick={() => send({ type: 'pass' })} />
              <Button main busy={busy || !mine || !preview} onClick={place}>
                {t('place')}
              </Button>
              <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />
            </>
          )}
        </div>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

interface BoardProps {
  view: GoView;
  preview: Point | null;
  onTap: (point: Point) => void;
  onEnter: () => void;
}

function Board({ view, preview, onTap, onEnter }: BoardProps) {
  const { t } = useI18n();
  const ref = useRef<SVGSVGElement>(null);
  const { size } = view;
  const sign = view.turn === view.black ? 1 : -1;

  const click = (event: MouseEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const at = (n: number, start: number, length: number) =>
      Math.min(size - 1, Math.max(0, Math.floor(((n - start) / length) * size)));
    onTap({ x: at(event.clientX, box.left, box.width), y: at(event.clientY, box.top, box.height) });
  };
  // Mit der Tastatur: Pfeile bewegen die Vorschau, Enter setzt.
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (event.key === 'Enter') onEnter();
    if (!step) return;
    event.preventDefault();
    let { x, y } = preview ?? { x: (size - 1) / 2, y: (size - 1) / 2 };
    do {
      x += step[0]!;
      y += step[1]!;
    } while (view.board[y]?.[x]);
    if (view.board[y]?.[x] === 0) onTap({ x, y });
  };

  const lines = Array.from({ length: size }, (_, i) => `M${i} 0V${size - 1}M0 ${i}H${size - 1}`).join('');
  const stars = STARS[size] ?? [];
  return (
    <svg
      ref={ref}
      className="goBoard"
      viewBox={`-0.5 -0.5 ${size} ${size}`}
      tabIndex={0}
      role="application"
      aria-label={`${t('game.go')} ${size} × ${size}`}
      onClick={click}
      onKeyDown={key}
    >
      <path d={lines} className="lines" />
      {stars.flatMap((x) => stars.map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={0.09} className="star" />))}
      {view.board.flatMap((row, y) =>
        row.map((stone, x) => {
          const owner = view.area?.[y]?.[x];
          const dead = view.dead.some((p) => p.x === x && p.y === y);
          return (
            <g key={`${x}-${y}`}>
              {stone !== 0 && (
                <circle
                  cx={x}
                  cy={y}
                  r={0.47}
                  className={`stone ${stone === 1 ? 'black' : 'white'}${dead ? ' dead' : ''}`}
                />
              )}
              {owner !== undefined && owner !== 0 && (stone === 0 || dead) && (
                <rect
                  x={x - 0.14}
                  y={y - 0.14}
                  width={0.28}
                  height={0.28}
                  className={`stone ${owner === 1 ? 'black' : 'white'}`}
                />
              )}
              {same(view.last, { x, y }) && (
                <circle cx={x} cy={y} r={0.2} className={stone === 1 ? 'lastStone onBlack' : 'lastStone onWhite'} />
              )}
            </g>
          );
        }),
      )}
      {preview && (
        <circle cx={preview.x} cy={preview.y} r={0.47} className={`stone preview ${sign === 1 ? 'black' : 'white'}`} />
      )}
    </svg>
  );
}
