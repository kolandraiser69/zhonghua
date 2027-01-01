import { useRef } from 'react';
import type { GameId, PairsView } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { Flip } from './Fly.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';

/** Motive sind die Zeichen der Spiele. Die Reihenfolge ist die Nummer vom Server. */
const MOTIFS: readonly GameId[] = [
  'chess', 'go', 'shogi', 'mahjong', 'backgammon', 'race', 'lastcard', 'songs', 'impostor', 'wolves', 'world', 'connect',
  'tictactoe', 'ships', 'code', 'fives', 'roulette', 'gems', 'rings', 'chicken', 'pegs', 'ludo', 'halma', 'mill', 'blackjack',
];

export function PairsGame({ view }: { view: PairsView }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const note = useRoundNote(view, view.winners);
  /** Was gerade offen lag, damit es sich sichtbar wieder zudreht. */
  const seen = useRef(new Map<string, number>());
  const mine = view.turn === you && view.open.length < 2;
  const back = <span className="pairBack" />;
  const front = (motif: number) => (
    <span className="pairFront">
      <GamePiece game={MOTIFS[motif]!} />
    </span>
  );

  return (
    <>
      <TurnSeats seats={view.seats} turn={view.turn} winners={view.winners} mark={(seat) => number(seat.pairs)} />
      <div className={`pairTable n${view.cards.length}`} role="group" aria-label={t('game.pairs')}>
        {view.cards.map(({ motif, owner }, at) => {
          const key = `${view.round}-${at}`;
          const before = seen.current.get(key);
          if (motif !== null) seen.current.set(key, motif);
          const name = motif === null ? t('prClosed') : t(`game.${MOTIFS[motif]!}`);
          return (
            <Press
              kind="play"
              key={key}
              className={owner ? 'claimed' : ''}
              aria-label={`${t('cellN', { n: at + 1 })}, ${name}`}
              disabled={busy || !mine || motif !== null}
              onClick={() => void send({ type: 'flip', at })}
            >
              {motif !== null ? (
                <Flip key="open" delay={0} back={back}>
                  {front(motif)}
                </Flip>
              ) : before !== undefined ? (
                <Flip key="shut" delay={0} back={front(before)}>
                  {back}
                </Flip>
              ) : (
                back
              )}
            </Press>
          );
        })}
      </div>
      <Status turn={view.turn} note={note ?? (view.open.length === 2 ? t('prNoPair') : null)} />
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}
