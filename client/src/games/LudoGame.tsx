import { useState } from 'react';
import { ludoSpot, type LudoView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button } from '../ui/controls.tsx';
import { Die } from './Die.tsx';
import { PointBoard } from './PointBoard.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';

const COLORS = ['var(--red)', 'var(--blue)', 'var(--yellow)', 'var(--green)'];
const CORNERS = [0, 1, 2, 3];

export function LudoGame({ view }: { view: LudoView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const mine = view.seats.find((s) => s.id === you);
  const roundNote = useRoundNote(view, view.winner ? [view.winner] : []);
  // Das eigene Haus liegt links unten.
  const turned = (corner: number) => corner - (mine?.corner ?? 0) + 4;
  const myTurn = view.turn === you;
  const { last } = view;
  const roller = view.seats.find((s) => s.id === last?.id);
  const corner = roller && ludoSpot(turned(roller.corner), -1, 1);
  const stuck = last?.stuck && !myTurn && last.id === you ? t('ldStuck', { n: last.die }) : null;
  const note = roundNote ?? (myTurn && view.die !== null ? t('ldPick') : stuck);

  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={view.turn}
        winners={view.winner ? [view.winner] : []}
        mark={(seat) => `${number(seat.pieces.filter((p) => p >= 40).length)}/4`}
        token={(seat) => seat.corner}
      />
      <div className="arena">
        <PointBoard
          className="ludoBoard"
          label={t('game.ludo')}
          box={[-0.6, -0.6, 11.2, 11.2]}
          size={0.94}
          points={view.seats.flatMap((seat) =>
            seat.pieces.map((progress, i) => {
              const can = seat.id === you && view.options.includes(i);
              return {
                id: `ld${seat.id}-${i}`,
                ...ludoSpot(turned(seat.corner), progress, i),
                label: `${nameOf(seat.id)}, ${t('ldPiece', { n: i + 1 })}`,
                className: can ? 'movablePiece' : '',
                slides: true,
                onClick: can && !busy ? () => void send({ type: 'move', piece: i }) : undefined,
                children: (
                  <svg className="stone" viewBox="-17 -17 34 34" aria-hidden>
                    <Token seat={seat.corner} />
                  </svg>
                ),
              };
            }),
          )}
        >
          {Array.from({ length: 40 }, (_, i) => {
            const { x, y } = ludoSpot(0, i);
            const start = i % 10 === 0 ? CORNERS.find((c) => turned(c) % 4 === i / 10) : undefined;
            return <circle key={i} cx={x} cy={y} r="0.430" fill={start === undefined ? 'var(--surface)' : COLORS[start]} stroke="var(--muted)" strokeWidth="0.040" />;
          })}
          {CORNERS.flatMap((c) => [
            ...[0, 1, 2, 3].map((i) => ({ ...ludoSpot(turned(c), -1, i), key: `h${c}${i}` })),
            ...[40, 41, 42, 43].map((p) => ({ ...ludoSpot(turned(c), p), key: `g${c}${p}` })),
          ].map(({ x, y, key }) => <circle key={key} cx={x} cy={y} r="0.390" fill="var(--table)" stroke={COLORS[c]} strokeWidth="0.100" />))}
          {corner && last && (
            <LudoDie key={view.rolls} value={last.die} x={corner.x < 5 ? 2.5 : 7.5} y={corner.y < 5 ? 2.5 : 7.5} />
          )}
        </PointBoard>
      </div>
      <Status turn={view.turn} note={note} />
      {mine && view.phase === 'play' && (
        <div className="actions">
          <Button main busy={busy || !myTurn || view.die !== null} onClick={() => void send({ type: 'roll' })}>
            {t('roll')}
          </Button>
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}

/** Liegt neben dem Haus der Person, die geworfen hat. */
function LudoDie({ value, x, y }: { value: number; x: number; y: number }) {
  const { lively } = useTable();
  const [fresh] = useState(lively);
  return (
    <g transform={`translate(${x - 0.65} ${y - 0.65}) scale(.05)`}>
      <g className={fresh ? 'rolled ludoRolled' : ''}>
        <Die value={value} x={0} y={0} />
      </g>
    </g>
  );
}
