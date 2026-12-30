import { ArrowsSplit, Coins, HandPalm, Pause, Plus, type Icon } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import { useState } from 'react';
import type { BlackjackAction, BlackjackMove, BlackjackView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

const ICONS: Record<BlackjackAction, Icon> = { hit: Plus, stand: HandPalm, double: Coins, split: ArrowsSplit };
const CHIPS = [10, 50, 100, 500];

export function Blackjack({ view }: { view: BlackjackView }) {
  const { t, number } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  const chips = memberOf(you)?.chips ?? 0;
  const mine = view.seats.find((s) => s.id === you);
  const others = view.seats.filter((s) => s.id !== you);
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));
  const act = (move: BlackjackMove) => send(move);

  const note =
    view.phase === 'bet'
      ? view.mayBet
        ? null
        : mine && chips < view.step
          ? t('noChips')
          : t('waitingBets')
      : view.phase === 'play' && !mine && memberOf(you)?.role === 'player'
        ? t(chips < view.step ? 'noChips' : 'nextRoundOnly')
        : null;

  return (
    <>
      <ul className="members">
        {others.map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} faded={seat.bet === 0}>
            <span className="muted tabular">
              {seat.bet === 0 ? t('satOut') : number(seat.bet ?? memberOf(seat.id)?.chips ?? 0)}
            </span>
            {seat.hands.map((hand, h) => (
              <span key={h} className="mini">
                {hand.cards.map((card, i) => (
                  <PlayingCard key={i} card={card} order={i} />
                ))}
                <span className="small tabular">
                  {hand.outcome ? signed(hand.change) : hand.total}
                </span>
              </span>
            ))}
          </Seat>
        ))}
      </ul>

      <section className="felt" aria-label={t('dealer')}>
        {view.dealer.length > 0 && (
          <>
            <div className="cards">
              <AnimatePresence initial={false}>
                {view.dealer.map((card, i) => (
                  <PlayingCard key={`${view.round}-${i}`} card={card} order={Math.max(0, i - 1)} />
                ))}
              </AnimatePresence>
            </div>
            <p className="muted tabular">
              {t('dealer')} {view.dealerTotal}
            </p>
          </>
        )}
      </section>

      {view.mayBet ? (
        <Bet key={view.round} view={view} chips={chips} />
      ) : (
        <>
          <section className="hands" aria-label={t('you')}>
            {mine?.hands.map((hand, h) => (
              <div key={h} className={mine.hands.length > 1 && !hand.active && view.phase === 'play' ? 'hand idle' : 'hand'}>
                <div className="cards">
                  <AnimatePresence initial={false}>
                    {hand.cards.map((card, i) => (
                      <PlayingCard key={`${view.round}-${i}`} card={card} order={i < 2 ? i : 0} />
                    ))}
                  </AnimatePresence>
                </div>
                <p className="tabular">
                  <strong>{hand.total}</strong>{' '}
                  <span className="muted">
                    {hand.outcome ? `${t(`outcome.${hand.outcome}`)} ${signed(hand.change)}` : number(hand.bet)}
                  </span>
                </p>
              </div>
            ))}
          </section>
          <Status turn={view.turn} note={note} />
          {view.actions.length > 0 && (
            <div className="actions">
              {view.actions.map((type) => (
                <Round
                  key={type}
                  icon={ICONS[type]}
                  label={t(type)}
                  main={type === 'hit'}
                  busy={busy}
                  onClick={() => act({ type })}
                />
              ))}
            </div>
          )}
          {view.phase === 'done' && memberOf(you)?.role === 'player' && (
            <div className="actions">
              <Button main busy={busy} onClick={() => act({ type: 'next' })}>
                {t('nextRound')}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Bet({ view, chips }: { view: BlackjackView; chips: number }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const [amount, setAmount] = useState(view.lastBet);
  return (
    <>
      <section className="bet">
        <p className="small muted">{t('betAmount')}</p>
        <p className="amount tabular">{number(amount)}</p>
        <div className="chips">
          {CHIPS.map((value) => (
            <button
              key={value}
              type="button"
              className="chip tabular"
              disabled={amount + value > chips}
              aria-label={`+${number(value)}`}
              onClick={() => setAmount(amount + value)}
            >
              {value}
            </button>
          ))}
        </div>
        <button type="button" className="quiet" onClick={() => setAmount(0)}>
          {t('clear')}
        </button>
      </section>
      <Status turn={null} />
      <div className="actions">
        <Round icon={Pause} label={t('sitOut')} busy={busy} onClick={() => send({ type: 'bet', amount: 0 })} />
        <Button main busy={busy || amount === 0} onClick={() => send({ type: 'bet', amount })}>
          {t('bet')}
        </Button>
      </div>
    </>
  );
}
