import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowFatLinesDown,
  Cards,
  HandPointing,
  Megaphone,
  SkipForward,
} from '@phosphor-icons/react';
import { useEffect, useState, type ReactNode } from 'react';
import type { LastCard, LastCardColor, LastCardView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Fly, rememberTap } from './Fly.tsx';
import { ColorSign, LAST_CARD_COLORS, LastCardBack, LastCardFace } from './LastCardFace.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';

/** Was vor dem Ausspielen noch gefragt wird: beide gleichen Karten, Farbe, mit wem man tauscht. */
interface Draft {
  card: LastCard;
  slot: string;
  both?: boolean;
  color?: LastCardColor;
  target?: string;
}
const isWild = (card: LastCard) => card === 'W' || card === 'F';

export function LastCardGame({ view }: { view: LastCardView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, nameOf, send, busy } = useTable();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const { rules } = view;
  const index = view.seats.findIndex((s) => s.id === you);
  const mine = view.seats[index];
  const others = index < 0 ? view.seats : [...view.seats.slice(index + 1), ...view.seats.slice(0, index)];
  const myTurn = view.turn === you;
  const done = view.phase === 'done';
  const player = memberOf(you)?.role === 'player';
  const enough = members.filter((p) => p.role === 'player' && p.connected).length >= 2;

  // Eine angefangene Auswahl gilt nur für diesen Stand.
  useEffect(() => setDraft(null), [view.step, view.round]);

  const slots = view.hand.map((card, i) => `${card}-${view.hand.slice(0, i).filter((c) => c === card).length}`);
  const countOf = (card: LastCard) => view.hand.filter((c) => c === card).length;

  /** Fragt der Reihe nach, was fehlt, und spielt dann. Ob die Karte passt, prüft allein der Server. */
  const advance = (next: Draft) => {
    const { card, both, color, target } = next;
    // Bei Karten, die sicher nicht passen, keine Fragen stellen.
    const fits = isWild(card) || card[0] === view.color || card[1] === view.top[1];
    if (fits) {
      const asksBoth = rules.double && !isWild(card) && countOf(card) > 1 && both === undefined;
      const swaps = rules.sevenZero && card[1] === '7' && view.hand.length > (both ? 2 : 1);
      if (swaps && !target && others.length === 1 && !asksBoth) return advance({ ...next, target: others[0]!.id });
      if (asksBoth || (isWild(card) && !color) || (swaps && !target)) return setDraft(next);
    }
    setDraft(null);
    void send({
      type: 'play',
      card,
      ...(both ? { both: true } : {}),
      ...(color ? { color } : {}),
      ...(target ? { target } : {}),
    }).then((problem) => {
      if (problem !== 'illegal') return;
      setWrong(next.slot);
      setTimeout(() => setWrong(null), 300);
    });
  };

  const note = done
    ? view.winner
      ? `${view.winner === you ? t('youWin') : t('wins', { name: nameOf(view.winner) })}. ${t('lcPoints', { n: number(view.won) })}`
      : t('needTwo')
    : view.exposed === you && !myTurn
      ? t('lcCallAsk')
      : view.exposed && view.exposed !== you && mine
        ? t('lcCatchAsk', { name: nameOf(view.exposed) })
        : view.pending > 0 && myTurn
          ? t('lcPendingAsk', { n: view.pending })
          : !mine && player
            ? t('nextRoundOnly')
            : null;
  const Direction = view.clockwise ? ArrowClockwise : ArrowCounterClockwise;

  const played = view.events.find((e) => e.type === 'play' || e.type === 'jump' || e.type === 'both');
  const swapped = view.events.find((e) => e.type === 'swap');
  const handFrom = swapped && [swapped.id, swapped.with].includes(you)
    ? swapped.id === you
      ? swapped.with
      : swapped.id
    : 'pile';
  const drawLabel = view.pending > 0 ? t('lcTake', { n: view.pending }) : t('lcDraw');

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
            data-at="pile"
            aria-label={drawLabel}
            disabled={!view.mayDraw || busy}
            onClick={() => void send({ type: 'draw' })}
          >
            <LastCardBack />
          </button>
          <span className="stacked">
            {view.below && <LastCardFace card={view.below} />}
            <Fly key={`${view.round}-${view.played}`} from={played ? (played.id === you ? 'tap' : played.id) : 'pile'}>
              <LastCardFace card={view.top} chosen={view.color} />
            </Fly>
          </span>
        </div>
        <p className="small muted direction">
          <Direction size={22} aria-hidden />
          {t('lcCurrent', { color: t(`color.${view.color}`) })}
        </p>
      </section>

      <section className="lastHand" aria-label={t('you')}>
        <Bubble id={you} />
        <div className={view.hand.length > 14 ? 'fan many' : 'fan'}>
          {view.hand.map((card, i) => (
            <button
              key={slots[i]}
              type="button"
              className={wrong === slots[i] ? 'wrong' : ''}
              disabled={done || busy || (!myTurn && !rules.jump)}
              onClick={(event) => {
                rememberTap(event.currentTarget);
                advance({ card, slot: slots[i]! });
              }}
            >
              <Fly from={handFrom} gap={0.09}>
                <LastCardFace card={card} />
              </Fly>
            </button>
          ))}
        </div>
        {done && mine && <p className="small muted tabular">{t('lcPoints', { n: number(mine.points) })}</p>}
      </section>

      <Status turn={view.turn} note={note} illegal={t('lcNoFit')} />

      {!done && mine && (view.mayDraw || view.mayPass || view.exposed) && (
        <div className="actions">
          {view.mayDraw && (
            <Round
              icon={view.pending > 0 ? ArrowFatLinesDown : Cards}
              label={drawLabel}
              busy={busy}
              onClick={() => void send({ type: 'draw' })}
            />
          )}
          {view.mayPass && (
            <Round icon={SkipForward} label={t('skip')} busy={busy} onClick={() => void send({ type: 'pass' })} />
          )}
          {view.exposed === you && (
            <Round icon={Megaphone} label={t('lcCall')} main busy={busy} onClick={() => void send({ type: 'call' })} />
          )}
          {view.exposed && view.exposed !== you && (
            <Round icon={HandPointing} label={t('lcCatch')} main busy={busy} onClick={() => void send({ type: 'catch' })} />
          )}
        </div>
      )}
      {done && player && enough && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}

      {draft && ask(draft)}
    </>
  );

  function ask(draft: Draft) {
    const onClose = () => setDraft(null);
    if (rules.double && countOf(draft.card) > 1 && !isWild(draft.card) && draft.both === undefined) {
      return (
        <Question title={t('lcBothAsk')} onClose={onClose}>
          {[true, false].map((both) => (
            <button key={String(both)} type="button" onClick={() => advance({ ...draft, both })}>
              <LastCardFace card={draft.card} />
              <span className="small">{t(both ? 'lcBoth' : 'lcOne')}</span>
            </button>
          ))}
        </Question>
      );
    }
    if (isWild(draft.card)) {
      return (
        <Question title={t('lcColor')} onClose={onClose}>
          {LAST_CARD_COLORS.map((color) => (
            <button key={color} type="button" onClick={() => advance({ ...draft, color })}>
              <ColorSign color={color} />
              <span className="small">{t(`color.${color}`)}</span>
            </button>
          ))}
        </Question>
      );
    }
    return (
      <Question title={t('lcSwapAsk')} onClose={onClose}>
        {others.map((seat) => (
          <button key={seat.id} type="button" onClick={() => advance({ ...draft, target: seat.id })}>
            <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} size={48} />
            <span className="small">{nameOf(seat.id)}</span>
            <span className="small muted tabular">{t('lcCount', { n: seat.count })}</span>
          </button>
        ))}
      </Question>
    );
  }
}

function Question({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="promotions">{children}</div>
    </Sheet>
  );
}
