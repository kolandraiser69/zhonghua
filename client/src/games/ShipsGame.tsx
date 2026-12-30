import { Flag, Shuffle } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { FLEET, misplaced, SEA, shipCells, type Ship, type ShipsView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Resign } from './ChessGame.tsx';
import { Side } from './Seat.tsx';
import { Status, useResultText, useTable } from './useTable.tsx';

type SeaView = ShipsView['seas'][number];
const spot = (cell: number) => ({ x: (cell % SEA) * 10, y: Math.floor(cell / SEA) * 10 });

/** Hält ein Schiff beim Schieben und Drehen im Feld. */
function fit({ at, size, down }: Ship): Ship {
  const row = Math.min(Math.floor(at / SEA), SEA - (down ? size : 1));
  const col = Math.min(at % SEA, SEA - (down ? 1 : size));
  return { at: row * SEA + col, size, down };
}

export function ShipsGame({ view }: { view: ShipsView }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const resultText = useResultText();
  const [resigning, setResigning] = useState(false);
  const mineAt = view.seas[1].id === you ? 1 : 0;
  const mine = view.seas[mineAt];
  const foe = view.seas[mineAt === 0 ? 1 : 0];
  const plays = mine.id === you;
  const placing = view.phase === 'place' && plays && !mine.ready;

  // Bis „Bereit“ schiebt man nur auf dem eigenen Gerät.
  const dealt = JSON.stringify(mine.ships);
  const [fleet, setFleet] = useState<Ship[]>(mine.ships ?? []);
  useEffect(() => setFleet((JSON.parse(dealt) as Ship[] | null) ?? []), [dealt]);
  const wrong = placing ? misplaced(fleet) : [];

  const note = view.result
    ? resultText(view.result)
    : placing
      ? wrong.length > 0
        ? t('shTouch')
        : t('shPlace')
      : view.phase === 'place'
        ? t('shWait', { name: nameOf(plays || mine.ready ? foe.id : mine.id) })
        : view.turn === you
          ? t('shAim')
          : null;
  const lastOn = (sea: SeaView) => (view.last && view.last.by !== sea.id ? view.last.at : null);

  return (
    <>
      <Side id={foe.id} active={view.turn === foe.id} label={foe.ready && view.phase === 'place' ? t('shReady') : ''}>
        <Afloat sea={foe} />
      </Side>
      <div className="arena">
        {view.phase === 'place' ? (
          plays ? (
            <Sea label={t('shSea', { name: nameOf(you) })}>
              {fleet.map((ship, i) => (
                <Movable
                  key={i}
                  ship={ship}
                  wrong={wrong.includes(i)}
                  locked={!placing}
                  onChange={(next) => setFleet(fleet.map((old, j) => (i === j ? next : old)))}
                />
              ))}
            </Sea>
          ) : (
            <Sea label={t('shSea', { name: nameOf(mine.id) })} />
          )
        ) : (
          <Sea
            label={t('shSea', { name: nameOf(foe.id) })}
            {...(view.turn === you && !busy ? { onShoot: (at: number) => void send({ type: 'shoot', at }) } : {})}
            sea={foe}
            last={lastOn(foe)}
          />
        )}
      </div>
      <div className="ownSea">
        {view.phase !== 'place' && (
          <Sea label={t('shSea', { name: nameOf(mine.id) })} sea={mine} last={lastOn(mine)} />
        )}
        <Side id={mine.id} active={view.turn === mine.id} label="">
          <Afloat sea={mine} />
        </Side>
      </div>
      <Status turn={view.turn} note={note} />
      {plays && (
        <div className="actions">
          {view.result ? (
            <Button main busy={busy} onClick={() => void send({ type: 'rematch' })}>
              {t('again')}
            </Button>
          ) : placing ? (
            <>
              <Round icon={Shuffle} label={t('shShuffle')} busy={busy} onClick={() => void send({ type: 'shuffle' })} />
              <Button main busy={busy || wrong.length > 0} onClick={() => void send({ type: 'ready', ships: fleet })}>
                {t('shReady')}
              </Button>
            </>
          ) : (
            <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />
          )}
        </div>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

/** Welche Schiffe noch schwimmen. */
function Afloat({ sea }: { sea: SeaView }) {
  const sunk = sea.sunk.map((s) => s.size);
  return (
    <span className="afloat" role="img" aria-label={`${FLEET.length - sunk.length} / ${FLEET.length}`}>
      {FLEET.map((size, i) => {
        const at = sunk.indexOf(size);
        if (at >= 0) sunk.splice(at, 1);
        return <span key={i} className={`f${size}${at >= 0 ? ' gone' : ''}`} />;
      })}
    </span>
  );
}

interface SeaProps {
  label: string;
  sea?: SeaView;
  last?: number | null;
  onShoot?: (at: number) => void;
  children?: ReactNode;
}

function Sea({ label, sea, last = null, onShoot, children }: SeaProps) {
  const { t } = useI18n();
  const shots = new Set(sea?.shots);
  const hits = new Set(sea?.hits);
  const whole = [...(sea?.ships ?? sea?.sunk ?? [])];
  return (
    <svg className="sea" viewBox="0 0 100 100" role="group" aria-label={label}>
      {Array.from({ length: SEA * SEA }, (_, cell) => {
        const { x, y } = spot(cell);
        const open = onShoot && !shots.has(cell);
        return (
          <rect
            key={cell}
            className={open ? 'water open' : 'water'}
            x={x + 0.4}
            y={y + 0.4}
            width="9.2"
            height="9.2"
            rx="1.5"
            {...(open && {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${'ABCDEFGHIJ'[cell % SEA]}${Math.floor(cell / SEA) + 1}`,
              onClick: () => onShoot(cell),
              onKeyDown: (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && onShoot(cell),
            })}
          />
        );
      })}
      <g pointerEvents={children ? undefined : 'none'}>
        {whole.map((ship) => (
          <Hull key={ship.at} ship={ship} />
        ))}
        {children}
        {[...shots].map((cell) => {
          const { x, y } = spot(cell);
          if (!hits.has(cell)) return <circle key={cell} cx={x + 5} cy={y + 5} r="1.3" className="miss" />;
          const covered = whole.some((s) => shipCells(s)?.includes(cell));
          return (
            <g key={cell}>
              {!covered && <rect x={x + 1} y={y + 1} width="8" height="8" rx="2" className="hull" />}
              <circle cx={x + 5} cy={y + 5} r="2.6" fill="var(--red)" />
              <title>{t('sayHit')}</title>
            </g>
          );
        })}
        {last !== null && <rect {...pad(last)} className="aimed" />}
      </g>
    </svg>
  );
}
const pad = (cell: number) => ({ x: spot(cell).x + 0.4, y: spot(cell).y + 0.4, width: 9.2, height: 9.2, rx: 1.5 });

function Hull({ ship, wrong = false }: { ship: Ship; wrong?: boolean }) {
  const { x, y } = spot(ship.at);
  const long = ship.size * 10 - 2;
  return (
    <rect
      className={wrong ? 'hull wrongPlace' : 'hull'}
      x={x + 1}
      y={y + 1}
      width={ship.down ? 8 : long}
      height={ship.down ? long : 8}
      rx="4"
    />
  );
}

interface MovableProps {
  ship: Ship;
  wrong: boolean;
  locked: boolean;
  onChange: (ship: Ship) => void;
}

/** Ziehen verschiebt, Antippen dreht. Mit der Tastatur: Pfeile und Enter. */
function Movable({ ship, wrong, locked, onChange }: MovableProps) {
  const { t } = useI18n();
  const drag = useRef<{ x: number; y: number; from: Ship; moved: boolean } | null>(null);
  const shift = (from: Ship, dx: number, dy: number) => {
    const col = Math.max(0, Math.min(SEA - 1, (from.at % SEA) + dx));
    const row = Math.max(0, Math.min(SEA - 1, Math.floor(from.at / SEA) + dy));
    onChange(fit({ ...from, at: row * SEA + col }));
  };
  const move = (event: PointerEvent<SVGGElement>) => {
    const start = drag.current;
    if (!start) return;
    const cell = event.currentTarget.ownerSVGElement!.getBoundingClientRect().width / SEA;
    const dx = Math.round((event.clientX - start.x) / cell);
    const dy = Math.round((event.clientY - start.y) / cell);
    if (!start.moved && !dx && !dy) return;
    start.moved = true;
    shift(start.from, dx, dy);
  };
  const turn = () => onChange(fit({ ...ship, down: !ship.down }));
  const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (locked) return <Hull ship={ship} />;
  return (
    <g
      className="movable"
      role="button"
      tabIndex={0}
      aria-label={t('shShip', { n: ship.size })}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, from: ship, moved: false };
      }}
      onPointerMove={move}
      onPointerUp={() => {
        if (drag.current && !drag.current.moved) turn();
        drag.current = null;
      }}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(event) => {
        const way = arrows[event.key];
        if (way) shift(ship, ...way);
        else if (event.key === 'Enter' || event.key === ' ') turn();
        else return;
        event.preventDefault();
      }}
    >
      <Hull ship={ship} wrong={wrong} />
    </g>
  );
}
