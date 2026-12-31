import { Flag } from '@phosphor-icons/react';
import { useState } from 'react';
import type { CheckersView, DraughtsMan } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { DrawButton, Resign } from './ChessGame.tsx';
import { Glide } from './Fly.tsx';
import { Side } from './Seat.tsx';
import { Status, useResultText, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

const isWhite = (man: DraughtsMan) => man === 'w' || man === 'W';
const isKing = (man: DraughtsMan) => man === 'W' || man === 'B';

export function CheckersGame({ view }: { view: CheckersView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const resultText = useResultText();
  const [selected, setSelected] = useState<number | null>(null);
  const [resigning, setResigning] = useState(false);
  const flipped = you === view.black;
  const plays = flipped || you === view.white;
  // Beim Weiterschlagen ist der Stein schon gewählt.
  const chosen = selected !== null && view.legal[selected] ? selected : view.turn === you ? view.chain : null;
  const targets = (chosen !== null && view.legal[chosen]) || [];

  const tap = (cell: number) => {
    if (chosen !== null && targets.includes(cell)) {
      void send({ type: 'move', from: chosen, to: cell });
      setSelected(null);
    } else setSelected(view.legal[cell] && cell !== selected ? cell : null);
  };

  const note = view.result
    ? resultText(view.result)
    : view.drawOffer
      ? view.drawOffer === you
        ? t('drawSent')
        : t('drawOffered', { name: nameOf(view.drawOffer) })
      : view.turn === you && view.chain !== null
        ? t('dmChain')
        : view.mustJump
          ? t('dmMust')
          : null;
  const [top, bottom] = flipped ? (['white', 'black'] as const) : (['black', 'white'] as const);
  const side = (color: 'white' | 'black') => {
    const left = view.board.filter((man) => man && isWhite(man) === (color === 'white')).length;
    return (
      <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
        <Man man={color === 'white' ? 'w' : 'b'} />
        <span className="time tabular">{number(left)}</span>
      </Side>
    );
  };

  return (
    <>
      {side(top)}
      <div className="arena">
        <div className="chessBoard" role="group" aria-label={t('game.checkers')}>
          {Array.from({ length: 64 }, (_, i) => (flipped ? 63 - i : i)).map((cell) => {
            const man = view.board[cell];
            const dark = (cell + Math.floor(cell / 8)) % 2 === 1;
            if (!dark) return <span key={cell} className="light" />;
            const classes = [
              'dark',
              cell === chosen && 'selected',
              (view.last?.from === cell || view.last?.to === cell) && 'last',
              targets.includes(cell) && 'target',
            ];
            const name = `${'abcdefgh'[cell % 8]}${8 - Math.floor(cell / 8)}`;
            return (
              <Press
                kind="field"
                key={cell}
                data-at={`dm${cell}`}
                className={classes.filter(Boolean).join(' ')}
                aria-label={man ? `${name} ${t(isWhite(man) ? 'white' : 'black')} ${t(isKing(man) ? 'dmKing' : 'dmMan')}` : name}
                aria-pressed={cell === chosen}
                disabled={busy}
                onClick={() => tap(cell)}
              >
                {man && (
                  <Glide key={isWhite(man) ? 'w' : 'b'} from={view.last?.to === cell ? `dm${view.last.from}` : null}>
                    <Man man={man} />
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
            <Button main busy={busy} onClick={() => void send({ type: 'rematch' })}>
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
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

/** Eine Dame liegt auf einem zweiten Stein und trägt eine Krone. */
function Man({ man }: { man: DraughtsMan }) {
  const [fill, line] = isWhite(man) ? ['var(--piece)', 'var(--ink)'] : ['var(--ink)', 'var(--piece)'];
  const king = isKing(man);
  return (
    <svg className="draughtsMan" viewBox="0 0 40 40" aria-hidden>
      {king && <circle cx="20" cy="23" r="16" fill={fill} stroke={line} strokeWidth="1.2" />}
      <circle cx="20" cy={king ? 18 : 20} r="16" fill={fill} stroke={line} strokeWidth="1.2" />
      {king ? (
        <path d="M11 13.500 15.500 17 20 10.500 24.500 17 29 13.500 27 24H13Z" fill={line} strokeLinejoin="round" />
      ) : (
        <circle cx="20" cy="20" r="10.5" fill="none" stroke={line} strokeWidth="1" opacity="0.55" />
      )}
    </svg>
  );
}
