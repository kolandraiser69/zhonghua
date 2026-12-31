import { useState } from 'react';
import { MILLS, millSpot, type DuelColor, type MillView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { DuelActions, useDuelNote } from './ChessGame.tsx';
import { Glide } from './Fly.tsx';
import { PointBoard, Stone } from './PointBoard.tsx';
import { Side } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

export function MillGame({ view }: { view: MillView }) {
  const { t, number } = useI18n();
  const { you, base, send, busy } = useTable();
  const duelNote = useDuelNote(view);
  const [selected, setSelected] = useState<number | null>(null);
  const mine = view.turn === you;
  const chosen = selected !== null && view.legal[selected] ? selected : null;
  const targets = chosen === null ? [] : view.legal[chosen]!;

  const tap = (at: number) => {
    if (view.spots.includes(at)) void send({ type: view.phase === 'take' ? 'take' : 'place', at });
    else if (chosen !== null && targets.includes(at)) {
      void send({ type: 'move', from: chosen, to: at });
      setSelected(null);
    } else setSelected(view.legal[at] && at !== selected ? at : null);
  };
  const [top, bottom]: DuelColor[] = base === view.black ? ['white', 'black'] : ['black', 'white'];
  const side = (color: DuelColor) => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      <span className="reserve" data-at={`hand-${color}`} aria-label={t('mlLeft', { n: view.hand[color] })}>
        {view.hand[color] > 0 ? (
          <>
            <Stone color={color} />
            <span className="time tabular">× {number(view.hand[color])}</span>
          </>
        ) : (
          <span className="time tabular">{number(view.cells.filter((c) => c === color).length)}</span>
        )}
      </span>
    </Side>
  );
  const hint = mine ? t(view.phase === 'take' ? 'mlTake' : view.phase === 'place' ? 'mlPlace' : 'mlMove') : null;

  return (
    <>
      {side(top!)}
      <div className="arena">
        <PointBoard
          className="millBoard"
          label={t('game.mill')}
          box={[-0.5, -0.5, 7, 7]}
          size={0.86}
          points={view.cells.map((color, at) => {
            const taking = view.phase === 'take' && view.spots.includes(at);
            const open = targets.includes(at);
            return {
              id: `ml${at}`,
              ...millSpot(at),
              label: `${t('cellN', { n: at + 1 })}${color ? `, ${t(color)}` : ''}`,
              className: [taking && 'takeable', open && 'reach', view.last?.to === at && 'fresh'].filter(Boolean).join(' '),
              selected: at === chosen,
              onClick: !busy && (view.spots.includes(at) || open || view.legal[at]) ? () => tap(at) : undefined,
              children: color && (
                <Glide key={color} from={view.last?.to === at ? (view.last.from === null ? `hand-${color}` : `ml${view.last.from}`) : null}>
                  <Stone color={color} />
                </Glide>
              ),
            };
          })}
        >
          <path
            className="boardLines"
            d={MILLS.map((line) => {
              const [a, b] = [millSpot(line[0]!), millSpot(line[2]!)];
              return `M${a.x} ${a.y}L${b.x} ${b.y}`;
            }).join('')}
          />
          {view.cells.map((_, at) => {
            const { x, y } = millSpot(at);
            return <circle key={at} cx={x} cy={y} r="0.1" fill="var(--muted)" />;
          })}
        </PointBoard>
      </div>
      {side(bottom!)}
      <Status turn={view.turn} note={duelNote ?? hint} />
      <DuelActions view={view} />
    </>
  );
}
