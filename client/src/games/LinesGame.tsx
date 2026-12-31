import { Flag } from '@phosphor-icons/react';
import { useState } from 'react';
import type { LinesView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Resign } from './ChessGame.tsx';
import { Side } from './Seat.tsx';
import { Status, useResultText, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

/** Vier gewinnt (`falls`) und Tic-Tac-Toe. */
export function LinesGame({ view, falls }: { view: LinesView; falls: boolean }) {
  const { t, number } = useI18n();
  const { you, base, send, busy } = useTable();
  const resultText = useResultText();
  const [resigning, setResigning] = useState(false);
  const { cols, rows, cells } = view;
  const plays = you === view.first || you === view.second;
  const myTurn = view.turn === you;
  const names = falls ? (['color.r', 'color.y'] as const) : (['sideX', 'sideO'] as const);
  const side = (seat: 0 | 1) => {
    const id = seat === 0 ? view.first : view.second;
    return (
      <Side id={id} active={view.turn === id} label={falls ? t(names[seat]) : `${seat === 0 ? '×' : '○'}`}>
        <span className="time tabular">{number(view.score[id] ?? 0)}</span>
      </Side>
    );
  };
  const mine = base === view.second ? 1 : 0;
  const piece = (cell: number) => {
    const owner = cells[cell];
    if (owner === null || owner === undefined) return null;
    return <Piece key={owner} owner={owner} falls={falls} row={Math.floor(cell / cols)} won={view.line?.includes(cell) ?? false} last={view.last === cell} />;
  };

  return (
    <>
      {side(mine === 0 ? 1 : 0)}
      <div className="arena">
        {falls ? (
          <div className="dropBoard" role="group" aria-label={t('game.connect')}>
            {Array.from({ length: cols }, (_, col) => (
              <Press
                kind="field"
                key={col}
                aria-label={t('columnN', { n: col + 1 })}
                disabled={!myTurn || busy || cells[col] !== null}
                onClick={() => void send({ type: 'place', at: col })}
              >
                {Array.from({ length: rows }, (_, row) => (
                  <span key={row} className="hole">
                    {piece(row * cols + col)}
                  </span>
                ))}
              </Press>
            ))}
          </div>
        ) : (
          <div className="crossBoard" role="group" aria-label={t('game.tictactoe')}>
            {cells.map((owner, cell) => (
              <Press
                kind="field"
                key={cell}
                aria-label={`${t('cellN', { n: cell + 1 })}${owner === null ? '' : `, ${owner === 0 ? '×' : '○'}`}`}
                disabled={!myTurn || busy || owner !== null}
                onClick={() => void send({ type: 'place', at: cell })}
              >
                {piece(cell)}
              </Press>
            ))}
          </div>
        )}
      </div>
      {side(mine)}
      <Status turn={view.turn} note={view.result && resultText(view.result)} />
      {plays && (
        <div className="actions">
          {view.result ? (
            <Button main busy={busy} onClick={() => void send({ type: 'rematch' })}>
              {t('again')}
            </Button>
          ) : (
            <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />
          )}
        </div>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

interface PieceProps {
  owner: 0 | 1;
  falls: boolean;
  row: number;
  won: boolean;
  last: boolean;
}

/** Fällt nur, wenn der Stein gerade gelegt wurde, nicht beim Laden der Seite. */
function Piece({ owner, falls, row, won, last }: PieceProps) {
  const { lively } = useTable();
  const [fresh] = useState(lively);
  const classes = ['linePiece', fresh && (falls ? `drop d${row}` : 'set'), won && 'won', last && 'latestPiece'];
  return (
    <svg className={classes.filter(Boolean).join(' ')} viewBox="0 0 40 40" aria-hidden>
      {falls ? (
        <>
          <circle cx="20" cy="20" r="19" fill={owner === 0 ? 'var(--red)' : 'var(--yellow)'} />
          {owner === 0 ? (
            <circle cx="20" cy="20" r="10" fill="none" stroke="var(--piece)" strokeWidth="3" />
          ) : (
            <path d="M20 8 32 20 20 32 8 20Z" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
          )}
        </>
      ) : (
        <>
          <rect width="40" height="40" rx="6" fill="var(--piece)" />
          {owner === 0 ? (
            <path d="M12 12 28 28M28 12 12 28" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
          ) : (
            <circle cx="20" cy="20" r="9" fill="none" stroke="var(--red)" strokeWidth="5" />
          )}
        </>
      )}
    </svg>
  );
}
