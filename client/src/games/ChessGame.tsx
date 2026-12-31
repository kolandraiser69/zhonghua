import { Flag, Handshake } from '@phosphor-icons/react';
import { useState } from 'react';
import type { ChessRole, ChessView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Confirm, Round, Sheet } from '../ui/controls.tsx';
import { ChessPiece } from './chessPieces.tsx';
import { Glide } from './Fly.tsx';
import { Side } from './Seat.tsx';
import { Status, useRemaining, useResultText, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

const PROMOTIONS: ChessRole[] = ['q', 'r', 'b', 'n'];
const squareName = (index: number): string => `${'abcdefgh'[index % 8]}${8 - Math.floor(index / 8)}`;

export function ChessGame({ view }: { view: ChessView }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const resultText = useResultText();
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [resigning, setResigning] = useState(false);

  const plays = you === view.white || you === view.black;
  const flipped = you === view.black;
  const myColor = flipped ? 'b' : 'w';
  // Eine Auswahl aus einer alten Stellung hat keine erlaubten Züge mehr und verfällt damit.
  const targets = (selected && view.legal[selected]) || [];

  const tap = (square: string) => {
    if (selected && targets.includes(square)) {
      const piece = view.board[indexOf(selected)];
      if (piece?.role === 'p' && (square.endsWith('8') || square.endsWith('1'))) {
        setPromotion({ from: selected, to: square });
      } else {
        send({ type: 'move', from: selected, to: square });
      }
      setSelected(null);
    } else {
      setSelected(view.legal[square] && square !== selected ? square : null);
    }
  };

  const note = view.result
    ? resultText(view.result)
    : view.drawOffer
      ? view.drawOffer === you
        ? t('drawSent')
        : t('drawOffered', { name: nameOf(view.drawOffer) })
      : view.check
        ? `${t('inCheck')}. ${view.turn === you ? t('yourTurn') : t('turnOf', { name: nameOf(view.turn ?? '') })}`
        : null;

  const order = Array.from({ length: 64 }, (_, i) => (flipped ? 63 - i : i));
  const [top, bottom] = flipped ? (['white', 'black'] as const) : (['black', 'white'] as const);
  const side = (color: 'white' | 'black') => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      {view.clock && <Clock clock={view.clock} color={color} />}
    </Side>
  );

  return (
    <>
      {side(top)}
      <div className="arena">
        <div className="chessBoard" role="group" aria-label={t('game.chess')}>
          {order.map((index) => {
            const square = squareName(index);
            const piece = view.board[index] ?? null;
            const dark = (index + Math.floor(index / 8)) % 2 === 1;
            const classes = [
              dark ? 'dark' : 'light',
              square === selected && 'selected',
              (view.last?.from === square || view.last?.to === square) && 'last',
              targets.includes(square) && (piece ? 'capture' : 'target'),
            ];
            const label = piece ? `${square} ${t(piece.color === 'w' ? 'white' : 'black')} ${t(`piece.${piece.role}`)}` : square;
            return (
              <Press
                kind="field"
                key={square}
                data-at={square}
                className={classes.filter(Boolean).join(' ')}
                aria-label={label}
                aria-pressed={square === selected}
                disabled={busy}
                onClick={() => tap(square)}
              >
                {piece && (
                  <Glide key={`${piece.color}${piece.role}`} from={view.last?.to === square ? view.last.from : null}>
                    <ChessPiece {...piece} />
                  </Glide>
                )}
              </Press>
            );
          })}
        </div>
      </div>
      {side(bottom)}
      <Status turn={view.turn} note={note} />
      {plays && (
        <div className="actions">
          {view.result ? (
            <Button main busy={busy} onClick={() => send({ type: 'rematch' })}>
              {t('again')}
            </Button>
          ) : (
            <>
              <DrawButton offer={view.drawOffer} />
              <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />
            </>
          )}
        </div>
      )}
      {promotion && (
        <Sheet title={t('promoteTo')} onClose={() => setPromotion(null)}>
          <div className="promotions">
            {PROMOTIONS.map((role) => (
              <Press
                kind="play"
                key={role}
                aria-label={t(`piece.${role}`)}
                onClick={() => {
                  send({ type: 'move', ...promotion, promotion: role });
                  setPromotion(null);
                }}
              >
                <ChessPiece color={myColor} role={role} />
                <span className="small">{t(`piece.${role}`)}</span>
              </Press>
            ))}
          </div>
        </Sheet>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

const indexOf = (square: string): number => (8 - Number(square[1])) * 8 + 'abcdefgh'.indexOf(square[0]!);

/** Bietet Remis an oder nimmt ein Angebot an. */
export function DrawButton({ offer }: { offer: string | null }) {
  const { t } = useI18n();
  const { you, send, busy } = useTable();
  const theirs = offer !== null && offer !== you;
  return (
    <Round
      icon={Handshake}
      label={theirs ? t('acceptDraw') : t('offerDraw')}
      main={theirs}
      busy={busy || offer === you}
      onClick={() => send({ type: theirs ? 'acceptDraw' : 'offerDraw' })}
    />
  );
}

export function Resign({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { send } = useTable();
  return (
    <Confirm
      title={t('resignTitle')}
      text={t('resignText')}
      action={t('resign')}
      onConfirm={() => send({ type: 'resign' })}
      onClose={onClose}
    />
  );
}

function Clock({ clock, color }: { clock: NonNullable<ChessView['clock']>; color: 'white' | 'black' }) {
  const running = clock.running === color;
  const live = useRemaining(running ? clock.since + clock[color] : null);
  const seconds = Math.ceil((live ?? Math.max(0, clock[color])) / 1000);
  return (
    <span className="time tabular" role="timer">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}
