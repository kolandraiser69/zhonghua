import { useState } from 'react';
import { HALMA_CELLS, halmaCorner, halmaTurn, type HalmaView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Glide } from './Fly.tsx';
import { PointBoard } from './PointBoard.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';

const place = ({ q, r }: { q: number; r: number }) => ({ x: q + r / 2, y: r * 0.866 });

export function HalmaGame({ view }: { view: HalmaView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const [selected, setSelected] = useState<number | null>(null);
  const mine = view.seats.find((s) => s.id === you);
  const note = useRoundNote(view, view.winner ? [view.winner] : []);
  // Die eigene Zacke liegt unten, das Ziel oben.
  const turn = 3 - (mine?.corner ?? 3);
  const spots = HALMA_CELLS.map((h) => place(halmaTurn(h, turn)));
  const targets = (selected !== null && view.legal[selected]) || [];
  const goal = mine && (mine.corner + 3) % 6;

  const tap = (at: number) => {
    if (selected !== null && targets.includes(at)) {
      void send({ type: 'move', from: selected, to: at });
      setSelected(null);
    } else setSelected(view.legal[at] && at !== selected ? at : null);
  };
  const [from, to] = [view.path[0], view.path.at(-1)];

  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={view.turn}
        winners={view.winner ? [view.winner] : []}
        mark={(seat) => `${number(seat.home)}/10`}
        token={(seat) => seat.corner}
      />
      <div className="arena">
        <PointBoard
          className="halmaBoard"
          label={t('game.halma')}
          box={[-6.6, -7.5, 13.2, 15]}
          size={1}
          points={spots.map((spot, at) => {
            const corner = view.cells[at] ?? null;
            const owner = view.seats.find((s) => s.corner === corner);
            const open = targets.includes(at);
            return {
              id: `hm${at}`,
              ...spot,
              label: `${t('cellN', { n: at + 1 })}${owner ? `, ${nameOf(owner.id)}` : ''}`,
              className: open ? 'reach' : '',
              selected: at === selected && targets.length > 0,
              onClick: !busy && (open || view.legal[at]) ? () => tap(at) : undefined,
              children: corner !== null && (
                <Glide key={corner} from={at === to ? `hm${from}` : null}>
                  <svg className="stone" viewBox="-17 -17 34 34" aria-hidden>
                    <Token seat={corner} />
                  </svg>
                </Glide>
              ),
            };
          })}
        >
          <path d="M0-7.400 2.100-3.960H6.500L4.350 0 6.500 3.960H2.100L0 7.400-2.100 3.960H-6.500L-4.350 0-6.500-3.960H-2.100Z" fill="var(--surface)" stroke="var(--surface)" strokeWidth="0.500" strokeLinejoin="round" />
          {spots.map(({ x, y }, at) => (
            <circle key={at} cx={x} cy={y} r="0.330" fill={halmaCorner(HALMA_CELLS[at]!) === goal ? 'var(--square-light)' : 'var(--table)'} stroke="var(--muted)" strokeWidth="0.040" />
          ))}
          <polyline className="trail" points={view.path.map((at) => `${spots[at]!.x},${spots[at]!.y}`).join(' ')} />
        </PointBoard>
      </div>
      <Status turn={view.turn} note={note} />
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}
