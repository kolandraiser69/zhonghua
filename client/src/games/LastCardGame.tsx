import { ArrowClockwise, ArrowCounterClockwise, Cards, HandPointing, Megaphone, SkipForward } from '@phosphor-icons/react';
import * as m from 'motion/react-m';
import { useEffect, useState } from 'react';
import type { LastCard, LastCardView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { ColorSign, LAST_CARD_COLORS, LastCardBack, LastCardFace } from './LastCardFace.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

export function LastCardGame({ view }: { view: LastCardView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, nameOf, send, busy } = useTable();
  const [wild, setWild] = useState<LastCard | null>(null);
  const index = view.seats.findIndex((s) => s.id === you);
  const mine = view.seats[index];
  const others = index < 0 ? view.seats : [...view.seats.slice(index + 1), ...view.seats.slice(0, index)];
  const myTurn = view.turn === you;
  const done = view.phase === 'done';
  const player = memberOf(you)?.role === 'player';
  const enough = members.filter((p) => p.role === 'player' && p.connected).length >= 2;

  // Wer nicht mehr dran ist, kann auch keine Farbe mehr wählen.
  useEffect(() => {
    if (!myTurn) setWild(null);
  }, [myTurn]);

  const play = (card: LastCard) => (card === 'W' || card === 'F' ? setWild(card) : send({ type: 'play', card }));
  const note = done
    ? view.winner
      ? `${view.winner === you ? t('youWin') : t('wins', { name: nameOf(view.winner) })}. ${t('lcPoints', { n: number(view.won) })}`
      : t('needTwo')
    : view.exposed === you && !myTurn
      ? t('lcCallAsk')
      : view.exposed && mine && !myTurn
        ? t('lcCatchAsk', { name: nameOf(view.exposed) })
        : !mine && player
          ? t('nextRoundOnly')
          : null;
  const Direction = view.clockwise ? ArrowClockwise : ArrowCounterClockwise;

  return (
    <>
      <ul className="members compact">
        {others.map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} mark={number(seat.count)}>
            {done && <span className="muted tabular">{number(seat.points)}</span>}
          </Seat>
        ))}
      </ul>

      <section className="felt">
        <div className="piles">
          <button
            type="button"
            aria-label={t('lcDraw')}
            disabled={!view.mayDraw || busy}
            onClick={() => send({ type: 'draw' })}
          >
            <LastCardBack />
          </button>
          <m.span
            key={`${view.round}-${view.played}-${view.top}`}
            initial={{ y: 24, opacity: 0.4 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <LastCardFace card={view.top} chosen={view.color} />
          </m.span>
        </div>
        <p className="small muted direction">
          <Direction size={22} aria-hidden />
          {t('lcCurrent', { color: t(`color.${view.color}`) })}
        </p>
      </section>

      <section className="lastHand" aria-label={t('you')}>
        <div className={view.hand.length > 14 ? 'fan many' : 'fan'}>
          {view.hand.map((card, i) => {
            const usable = view.playable.includes(card);
            return (
              <button
                key={`${card}-${view.hand.slice(0, i).filter((c) => c === card).length}`}
                type="button"
                className={myTurn && !usable ? 'idle' : ''}
                disabled={!usable || busy}
                onClick={() => play(card)}
              >
                <LastCardFace card={card} />
              </button>
            );
          })}
        </div>
        {done && mine && <p className="small muted tabular">{t('lcPoints', { n: number(mine.points) })}</p>}
      </section>

      <Status turn={view.turn} note={note} />

      {!done && mine && (view.mayDraw || view.mayPass || view.exposed) && (
        <div className="actions">
          {view.mayDraw && <Round icon={Cards} label={t('lcDraw')} busy={busy} onClick={() => send({ type: 'draw' })} />}
          {view.mayPass && <Round icon={SkipForward} label={t('skip')} busy={busy} onClick={() => send({ type: 'pass' })} />}
          {view.exposed === you && (
            <Round icon={Megaphone} label={t('lcCall')} main busy={busy} onClick={() => send({ type: 'call' })} />
          )}
          {view.exposed && view.exposed !== you && (
            <Round icon={HandPointing} label={t('lcCatch')} main busy={busy} onClick={() => send({ type: 'catch' })} />
          )}
        </div>
      )}
      {done && player && enough && (
        <div className="actions">
          <Button main busy={busy} onClick={() => send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}

      {wild && (
        <Sheet title={t('lcColor')} onClose={() => setWild(null)}>
          <div className="promotions">
            {LAST_CARD_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  send({ type: 'play', card: wild, color });
                  setWild(null);
                }}
              >
                <ColorSign color={color} />
                <span className="small">{t(`color.${color}`)}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
