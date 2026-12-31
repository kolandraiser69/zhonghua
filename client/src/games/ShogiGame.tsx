import { Crown, Flag, TextAa } from '@phosphor-icons/react';
import { useState } from 'react';
import type { ShogiRole, ShogiView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { savedAid, saveAid } from '../storage.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { DrawButton, Resign } from './ChessGame.tsx';
import { Glide } from './Fly.tsx';
import { Side } from './Seat.tsx';
import { SHOGI_GLYPHS } from './shogiGlyphs.ts';
import { Status, useResultText, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

type Color = 'sente' | 'gote';
type BaseRole = 'king' | 'rook' | 'bishop' | 'gold' | 'silver' | 'knight' | 'lance' | 'pawn';

const PROMOTED: Partial<Record<ShogiRole, BaseRole>> = {
  dragon: 'rook',
  horse: 'bishop',
  promotedsilver: 'silver',
  promotedknight: 'knight',
  promotedlance: 'lance',
  tokin: 'pawn',
};
const UPGRADE: Partial<Record<ShogiRole, ShogiRole>> = {
  rook: 'dragon',
  bishop: 'horse',
  silver: 'promotedsilver',
  knight: 'promotedknight',
  lance: 'promotedlance',
  pawn: 'tokin',
};
const LETTER: Record<BaseRole, string> = {
  king: 'K',
  rook: 'R',
  bishop: 'B',
  gold: 'G',
  silver: 'S',
  knight: 'N',
  lance: 'L',
  pawn: 'P',
};
const baseOf = (role: ShogiRole): BaseRole => PROMOTED[role] ?? (role as BaseRole);
const squareName = (index: number): string => `${9 - (index % 9)}${'abcdefghi'[Math.floor(index / 9)]}`;

interface PieceProps {
  role: ShogiRole;
  color: Color;
  /** Zeigt zum Gegner, steht also auf dem Kopf. */
  turned: boolean;
  aid: boolean;
}

function Piece({ role, color, turned, aid }: PieceProps) {
  const promoted = role in PROMOTED;
  const glyph = role === 'king' && color === 'sente' ? SHOGI_GLYPHS.jeweled : SHOGI_GLYPHS[role];
  return (
    <svg viewBox="0 0 100 108" className={turned ? 'shogiPiece turned' : 'shogiPiece'} aria-hidden>
      <path d="M50 4 82 18 94 104H6L18 18Z" fill="var(--piece)" />
      <path
        transform={aid ? 'translate(21 19) scale(.058 .056)' : 'translate(18 26) scale(.064 .072)'}
        fill={promoted ? 'var(--red)' : 'var(--ink)'}
        d={glyph}
      />
      {aid && (
        <text
          x="50"
          y="98"
          textAnchor="middle"
          fontSize="27"
          fontWeight="600"
          fill={promoted ? 'var(--red)' : 'var(--ink)'}
          // Buchstaben bleiben auch auf gegnerischen Steinen lesbar.
          transform={turned ? 'rotate(180 50 88.500)' : undefined}
        >
          {promoted ? '+' : ''}
          {LETTER[baseOf(role)]}
        </text>
      )}
    </svg>
  );
}

type Selection = { from: string } | { drop: ShogiRole } | null;

export function ShogiGame({ view }: { view: ShogiView }) {
  const { t } = useI18n();
  const { you, base, nameOf, send, busy } = useTable();
  const resultText = useResultText();
  const [selected, setSelected] = useState<Selection>(null);
  const [choice, setChoice] = useState<{ from: string; to: string; role: ShogiRole } | null>(null);
  const [resigning, setResigning] = useState(false);
  const [aid, setAid] = useState(savedAid);

  const plays = you === view.sente || you === view.gote;
  const flipped = base === view.gote;
  /** Diese Seite liegt unten. */
  const near: Color = flipped ? 'gote' : 'sente';
  const mine: Color = you === view.gote ? 'gote' : 'sente';
  const moves = selected && 'from' in selected ? (view.legal[selected.from] ?? []) : [];
  const targets = selected ? ('drop' in selected ? (view.drops[selected.drop] ?? []) : moves.map((m) => m.to)) : [];
  const nameOfPiece = (role: ShogiRole): string => {
    const name = t(`shogi.${baseOf(role)}` as MessageKey);
    return role in PROMOTED ? t('promoted', { piece: name }) : name;
  };
  const chosen = selected && ('drop' in selected ? selected.drop : view.board[indexOf(selected.from)]?.role);

  const tap = (square: string) => {
    if (selected && targets.includes(square)) {
      if ('drop' in selected) {
        send({ type: 'drop', role: selected.drop, to: square });
      } else {
        const move = moves.find((m) => m.to === square)!;
        const { from } = selected;
        if (move.promote === 'may') setChoice({ from, to: square, role: view.board[indexOf(from)]!.role });
        else send({ type: 'move', from, to: square, promote: move.promote === 'must' });
      }
      setSelected(null);
      return;
    }
    const again = selected && 'from' in selected && selected.from === square;
    setSelected(view.legal[square] && !again ? { from: square } : null);
  };

  const turnText = view.turn === you ? t('yourTurn') : t('turnOf', { name: nameOf(view.turn ?? '') });
  const note = view.result
    ? resultText(view.result)
    : aid && chosen
      ? `${nameOfPiece(chosen)}. ${turnText}`
      : view.drawOffer
        ? view.drawOffer === you
          ? t('drawSent')
          : t('drawOffered', { name: nameOf(view.drawOffer) })
        : view.check
          ? `${t('inCheck')}. ${turnText}`
          : null;

  const hand = (color: Color) => (
    <Side id={view[color]} active={view.turn === view[color]} label={t(color)}>
      {view.hands[color].map(([role, count]) => {
        const usable = color === mine && view.drops[role] !== undefined;
        const active = selected !== null && 'drop' in selected && selected.drop === role && color === mine;
        return (
          <Press
            kind="field"
            key={role}
            className={active ? 'held selected' : 'held'}
            disabled={!usable || busy}
            aria-label={`${nameOfPiece(role)} ${count}`}
            aria-pressed={active}
            onClick={() => setSelected(active ? null : { drop: role })}
          >
            <Piece role={role} color={color} turned={color !== near} aid={aid} />
            {count > 1 && <span className="count tabular">{count}</span>}
          </Press>
        );
      })}
    </Side>
  );
  const order = Array.from({ length: 81 }, (_, i) => (flipped ? 80 - i : i));

  return (
    <>
      {hand(flipped ? 'sente' : 'gote')}
      <div className="arena">
        <div className="shogiBoard" role="group" aria-label={t('game.shogi')}>
          {order.map((index) => {
            const square = squareName(index);
            const piece = view.board[index] ?? null;
            const classes = [
              selected && 'from' in selected && selected.from === square && 'selected',
              (view.last?.from === square || view.last?.to === square) && 'last',
              targets.includes(square) && (piece ? 'capture' : 'target'),
            ];
            return (
              <Press
                kind="field"
                key={square}
                data-at={square}
                className={classes.filter(Boolean).join(' ')}
                aria-label={piece ? `${square} ${t(piece.color)} ${nameOfPiece(piece.role)}` : square}
                disabled={busy}
                onClick={() => tap(square)}
              >
                {piece && (
                  <Glide key={`${piece.color}${piece.role}`} from={view.last?.to === square ? (view.last.from ?? view[piece.color]) : null}>
                    <Piece {...piece} turned={piece.color !== near} aid={aid} />
                  </Glide>
                )}
              </Press>
            );
          })}
        </div>
      </div>
      {hand(near)}
      <Status turn={view.turn} note={note} />
      <div className="actions">
        <Round
          icon={TextAa}
          label={t('readingAid')}
          pressed={aid}
          onClick={() => {
            saveAid(!aid);
            setAid(!aid);
          }}
        />
        {plays && view.result && (
          <Button main busy={busy} onClick={() => send({ type: 'rematch' })}>
            {t('again')}
          </Button>
        )}
        {plays && !view.result && (
          <>
            {view.mayDeclare && (
              <Round icon={Crown} label={t('declare')} busy={busy} onClick={() => send({ type: 'declare' })} />
            )}
            <DrawButton offer={view.drawOffer} />
            <Round icon={Flag} label={t('resign')} onClick={() => setResigning(true)} />
          </>
        )}
      </div>
      {choice && (
        <Sheet title={t('promoteAsk')} onClose={() => setChoice(null)}>
          <div className="promotions two">
            {[true, false].map((promote) => (
              <Press
                kind="play"
                key={String(promote)}
                onClick={() => {
                  send({ type: 'move', from: choice.from, to: choice.to, promote });
                  setChoice(null);
                }}
              >
                <Piece role={promote ? UPGRADE[choice.role]! : choice.role} color={mine} turned={false} aid={aid} />
                <span className="small">{t(promote ? 'promote' : 'keep')}</span>
              </Press>
            ))}
          </div>
        </Sheet>
      )}
      {resigning && <Resign onClose={() => setResigning(false)} />}
    </>
  );
}

const indexOf = (square: string): number => 'abcdefghi'.indexOf(square[1]!) * 9 + 9 - Number(square[0]);
