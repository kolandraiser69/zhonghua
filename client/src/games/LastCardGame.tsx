import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowFatLinesDown,
  ArrowFatLineUp,
  Cards,
  HandPointing,
  Megaphone,
  SkipForward,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LastCard, LastCardColor, LastCardView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { giverOf } from './feedback.ts';
import { Fly, rememberTap, useCloseUp } from './Fly.tsx';
import { ColorSign, LAST_CARD_COLORS, LastCardBack, LastCardFace } from './LastCardFace.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

/** Was vor dem Ausspielen noch gefragt wird: Farbe, mit wem man tauscht. */
interface Draft {
  /** In der Reihenfolge, in der sie auf den Stapel kommen. */
  cards: LastCard[];
  /** Platz der ersten Karte. Sie wackelt, wenn sie nicht passt. */
  slot: string;
  color?: LastCardColor;
  target?: string;
}
const isWild = (card: LastCard) => card === 'W' || card === 'F';

export function LastCardGame({ view }: { view: LastCardView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, nameOf, send, busy } = useTable();
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Zum gemeinsamen Legen ausgewählte Plätze der Hand. */
  const [picked, setPicked] = useState<string[]>([]);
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
  useEffect(() => {
    setDraft(null);
    setPicked([]);
  }, [view.step, view.round]);

  const slots = view.hand.map((card, i) => `${card}-${view.hand.slice(0, i).filter((c) => c === card).length}`);
  const cardAt = (slot: string) => view.hand[slots.indexOf(slot)]!;
  const sameValue = (a: LastCard, b: LastCard) => !isWild(a) && !isWild(b) && a[1] === b[1];

  /** Im eigenen Zug muss man selbst schauen, was passt. Sonst geht nur Zwischenwerfen. */
  const usable = (card: LastCard) => myTurn || (rules.jump && sameValue(card, view.top));

  /** Gibt es weitere Karten mit demselben Wert, wählt Antippen aus. Sonst wird sofort gelegt. */
  const tap = (card: LastCard, slot: string) => {
    const first = picked[0];
    if (picked.includes(slot)) return setPicked(picked.filter((s) => s !== slot));
    if (first && sameValue(cardAt(first), card)) return setPicked([...picked, slot]);
    const several = myTurn && rules.double && view.hand.filter((c) => sameValue(c, card)).length > 1;
    if (several) return setPicked([slot]);
    setPicked([]);
    advance({ cards: [card], slot });
  };

  /** Fragt der Reihe nach, was fehlt, und spielt dann. Ob die Karte passt, prüft allein der Server. */
  const advance = (next: Draft) => {
    const { cards, color, target } = next;
    const card = cards[0]!;
    // Bei Karten, die sicher nicht passen, keine Fragen stellen.
    const fits = isWild(card) || card[0] === view.color || card[1] === view.top[1];
    if (fits) {
      const swaps = rules.sevenZero && card[1] === '7' && view.hand.length > cards.length;
      if (swaps && !target && others.length === 1) return advance({ ...next, target: others[0]!.id });
      if ((isWild(card) && !color) || (swaps && !target)) return setDraft(next);
    }
    setDraft(null);
    void send({
      type: 'play',
      card,
      ...(cards.length > 1 ? { more: cards.slice(1) } : {}),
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
          : picked.length > 0
            ? t('lcPickMore')
            : !mine && player
            ? t('nextRoundOnly')
            : null;
  const Direction = view.clockwise ? ArrowClockwise : ArrowCounterClockwise;

  const played = view.events.find((e) => e.type === 'play' || e.type === 'jump' || e.type === 'many');
  const swapped = view.events.find((e) => e.type === 'swap');
  const rotated = view.events.some((e) => e.type === 'rotate');
  const handFrom =
    swapped?.id === you
      ? swapped.with
      : swapped?.with === you
        ? swapped.id
        : rotated && mine
          ? giverOf(view, you)
          : 'pile';
  /** Eine getauschte Hand kommt ganz neu, auch wenn gleiche Karten darin sind. */
  const deal = useRef(0);
  if (handFrom !== 'pile') deal.current = view.step;
  const fan = useRef<HTMLDivElement>(null);
  useCloseUp(fan);
  const lower = played?.type === 'many' ? played.cards.slice(0, -1) : [];
  const playedFrom = played ? (played.id === you ? 'tap' : played.id) : 'pile';
  const canCatch = view.exposed !== null && view.exposed !== you;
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
          <Press
            kind="play"
            data-at="pile"
            aria-label={drawLabel}
            disabled={!view.mayDraw || busy}
            onClick={() => void send({ type: 'draw' })}
          >
            <LastCardBack />
          </Press>
          <span className="stacked">
            {view.below && <LastCardFace card={view.below} />}
            {lower.map((card, i) => (
              <Fly key={`${view.round}-${view.played}-${i}`} from={playedFrom} delay={i * 0.12}>
                <LastCardFace card={card} />
              </Fly>
            ))}
            <Fly
              key={`${view.round}-${view.played}`}
              from={playedFrom}
              delay={lower.length * 0.12}
              thrown={played?.type === 'jump'}
            >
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
        <div ref={fan} className={view.hand.length > 14 ? 'fan many' : 'fan'}>
          {view.hand.map((card, i) => (
            <Press
              kind="play"
              key={`${deal.current}-${slots[i]}`}
              data-slot={slots[i]}
              className={`${wrong === slots[i] ? 'wrong' : picked.includes(slots[i]!) ? 'picked' : ''}${done || usable(card) ? '' : ' off'}`}
              aria-pressed={picked.length > 0 ? picked.includes(slots[i]!) : undefined}
              disabled={done || busy || !usable(card)}
              onClick={(event) => {
                rememberTap(event.currentTarget);
                tap(card, slots[i]!);
              }}
            >
              <Fly from={handFrom} gap={0.09} back={<LastCardBack />}>
                <LastCardFace card={card} />
              </Fly>
              {picked.length > 1 && picked.includes(slots[i]!) && (
                <span className="order tabular">{picked.indexOf(slots[i]!) + 1}</span>
              )}
            </Press>
          ))}
        </div>
        {done && mine && <p className="small muted tabular">{t('lcPoints', { n: number(mine.points) })}</p>}
      </section>

      <Status turn={view.turn} note={note} hints={{ illegal: t('lcNoFit'), stale: t('lcTooLate') }} />

      {/* Jeder Knopf hat seinen festen Platz. Was gerade nicht geht, ist nur gesperrt. */}
      {mine && !done && (
        <div className="actions fixedActions">
          <Round
            icon={view.pending > 0 ? ArrowFatLinesDown : Cards}
            label={drawLabel}
            busy={busy}
            off={!view.mayDraw}
            onClick={() => void send({ type: 'draw' })}
          />
          {rules.double && (
            <Round
              icon={ArrowFatLineUp}
              label={t('lcPlay')}
              main={picked.length > 0}
              busy={busy}
              off={picked.length === 0}
              onClick={() => {
                const cards = [...(fan.current?.children ?? [])] as HTMLElement[];
                rememberTap(...picked.map((slot) => cards.find((card) => card.dataset.slot === slot)!));
                advance({ cards: picked.map(cardAt), slot: picked[0]! });
              }}
            />
          )}
          <Round
            icon={SkipForward}
            label={t('skip')}
            busy={busy}
            off={!view.mayPass}
            onClick={() => void send({ type: 'pass' })}
          />
          <Round
            icon={Megaphone}
            label={t('lcCall')}
            main={view.exposed === you}
            busy={busy}
            off={view.exposed !== you}
            onClick={() => void send({ type: 'call' })}
          />
          <Round
            icon={HandPointing}
            label={t('lcCatch')}
            main={canCatch}
            busy={busy}
            off={!canCatch}
            onClick={() => void send({ type: 'catch' })}
          />
        </div>
      )}
      {done && player && enough && (
        <div className="actions fixedActions">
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
    if (isWild(draft.cards[0]!)) {
      return (
        <Question title={t('lcColor')} onClose={onClose}>
          {LAST_CARD_COLORS.map((color) => (
            <Press kind="play" key={color} onClick={() => advance({ ...draft, color })}>
              <ColorSign color={color} />
              <span className="small">{t(`color.${color}`)}</span>
            </Press>
          ))}
        </Question>
      );
    }
    return (
      <Question title={t('lcSwapAsk')} onClose={onClose}>
        {others.map((seat) => (
          <Press kind="play" key={seat.id} onClick={() => advance({ ...draft, target: seat.id })}>
            <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} frame={memberOf(seat.id)?.frame} size={48} />
            <span className="small">{nameOf(seat.id)}</span>
            <span className="small muted tabular">{t('lcCount', { n: seat.count })}</span>
          </Press>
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
