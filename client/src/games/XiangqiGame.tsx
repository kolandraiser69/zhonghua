import { TextAa } from '@phosphor-icons/react';
import { useState } from 'react';
import type { DuelColor, XiangqiRole, XiangqiView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { savedAid, saveAid } from '../storage.ts';
import { Round } from '../ui/controls.tsx';
import { DuelActions, useDuelNote } from './ChessGame.tsx';
import { Glide } from './Fly.tsx';
import { PointBoard } from './PointBoard.tsx';
import { Side } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';
import { RIVER, XIANGQI_GLYPHS } from './xiangqiGlyphs.ts';

const LINES = [
  ...Array.from({ length: 10 }, (_, y) => `M0 ${y}H8`),
  'M0 0V9M8 0V9',
  ...[1, 2, 3, 4, 5, 6, 7].map((x) => `M${x} 0V4M${x} 5V9`),
  'M3 0 5 2M5 0 3 2M3 7 5 9M5 7 3 9',
].join('');

export function XiangqiGame({ view }: { view: XiangqiView }) {
  const { t } = useI18n();
  const { you, base, nameOf, send, busy } = useTable();
  const duelNote = useDuelNote(view);
  const [selected, setSelected] = useState<number | null>(null);
  const [aid, setAid] = useState(savedAid);
  const flipped = base === view.black;
  const targets = (selected !== null && view.legal[selected]) || [];

  const tap = (at: number) => {
    if (selected !== null && targets.includes(at)) {
      void send({ type: 'move', from: selected, to: at });
      setSelected(null);
    } else setSelected(view.legal[at] && at !== selected ? at : null);
  };
  const check =
    view.check && view.turn
      ? `${t('inCheck')}. ${view.turn === you ? t('yourTurn') : t('turnOf', { name: nameOf(view.turn) })}`
      : null;
  const [top, bottom]: DuelColor[] = flipped ? ['white', 'black'] : ['black', 'white'];
  const label = (color: DuelColor) => t(color === 'white' ? 'color.r' : 'black');
  const side = (color: DuelColor) => <Side id={view[color]} active={view.turn === view[color]} label={label(color)} />;

  return (
    <>
      {side(top!)}
      <div className="arena">
        <PointBoard
          className="xiangqiBoard"
          label={t('game.xiangqi')}
          box={[-0.5, -0.5, 9, 10]}
          size={0.94}
          points={view.board.map((piece, i) => {
            const at = flipped ? 89 - i : i;
            const [x, y] = [at % 9, Math.floor(at / 9)];
            const open = targets.includes(i);
            return {
              id: `xq${i}`,
              x,
              y,
              label: `${'abcdefghi'[i % 9]}${10 - Math.floor(i / 9)}${piece ? ` ${label(piece.color)} ${t(`xq.${piece.role}`)}` : ''}`,
              className: [open && (piece ? 'takeable' : 'reach'), (view.last?.from === i || view.last?.to === i) && 'fresh'].filter(Boolean).join(' '),
              selected: i === selected && targets.length > 0,
              onClick: !busy && (open || view.legal[i]) ? () => tap(i) : undefined,
              children: piece && (
                <Glide key={piece.color + piece.role} from={view.last?.to === i ? `xq${view.last.from}` : null}>
                  <XiangqiPiece {...piece} letter={aid ? t(`xqLetter.${piece.role}`) : null} />
                </Glide>
              ),
            };
          })}
        >
          <path className="boardLines" d={LINES} />
          {RIVER.map((d, i) => (
            <path key={d} transform={`translate(${[0.8, 2.2, 5.1, 6.5][i]} 4.15) scale(.0007)`} d={d} fill="var(--muted)" />
          ))}
        </PointBoard>
      </div>
      {side(bottom!)}
      <Status turn={view.turn} note={duelNote ?? check} />
      <DuelActions view={view}>
        <Round
          icon={TextAa}
          label={t('readingAid')}
          pressed={aid}
          onClick={() => {
            saveAid(!aid);
            setAid(!aid);
          }}
        />
      </DuelActions>
    </>
  );
}

function XiangqiPiece({ color, role, letter }: { color: DuelColor; role: XiangqiRole; letter: string | null }) {
  const ink = color === 'white' ? 'var(--red)' : 'var(--ink)';
  return (
    <svg className="stone" viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="19" fill="var(--piece)" stroke="var(--edge)" />
      <circle cx="20" cy="20" r="16.5" fill="none" stroke={ink} strokeWidth="1.3" />
      <path transform={letter ? 'translate(8 5) scale(.024)' : 'translate(7 7.200) scale(.026)'} d={XIANGQI_GLYPHS[color][role]} fill={ink} />
      {letter && (
        <text x="20" y="35" textAnchor="middle" fontSize="9" fontWeight="600" fill={ink}>
          {letter}
        </text>
      )}
    </svg>
  );
}
