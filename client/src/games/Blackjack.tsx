import { ArrowsSplit, Coins, HandPalm, Pause, Plus, type Icon } from '@phosphor-icons/react';
import { useState } from 'react';
import type { BlackjackAction, BlackjackMove, BlackjackView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { blackjackScene, fromYou } from '../three/scene.ts';
import { Table3D } from '../three/Table3D.tsx';
import { useThree } from '../three/three.ts';
import { ChipFace, ChipStack } from './Chip.tsx';

const ICONS: Record<BlackjackAction, Icon> = { hit: Plus, stand: HandPalm, double: Coins, split: ArrowsSplit };
const CHIPS = [10, 50, 100, 500];

export function Blackjack({ view }: { view: BlackjackView }) {
  const { t, number } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  const chips = memberOf(you)?.chips ?? 0;
  const mine = view.seats.find((s) => s.id === you);
  const { Stage, level } = useThree();
  // In 3D zählt die Reihenfolge am Tisch.
  const others = Stage ? fromYou(view.seats, you).filter((s) => s.id !== you) : view.seats.filter((s) => s.id !== you);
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
      {Stage ? (
        <Table3D
          key={you}
          Stage={Stage}
          level={level}
          scene={blackjackScene(view, you, (id) => memberOf(id)?.chips ?? 0)}
          spoken={`${t('dealer')}: ${view.dealer.map((c) => c ?? '?').join(' ') || t('threeNone')}. ${t('you')}: ${mine?.hands.map((h) => h.cards.join(' ')).join(', ') || t('threeNone')}`}
          seats={others.map((seat) => (
            <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} faded={seat.bet === 0}>
              <span className="muted tabular">{seat.bet === 0 ? t('satOut') : number(seat.bet ?? memberOf(seat.id)?.chips ?? 0)}</span>
              {seat.hands.length > 0 && (
                <span className="small tabular">{seat.hands.map((hand) => (hand.outcome ? signed(hand.change) : hand.total)).join(', ')}</span>
              )}
            </Seat>
          ))}
          middle={view.dealer.length > 0 && `${t('dealer')} ${view.dealerTotal}`}
        />
      ) : (
        <>
          <ul className="members">
            {others.map((seat) => (
              <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} faded={seat.bet === 0}>
                <span className="muted tabular">
                  {seat.bet ? <ChipStack amount={seat.bet} /> : null}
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
                    {view.dealer.map((card, i) => (
                      <PlayingCard key={`${view.round}-${i}`} card={card} order={Math.max(0, i - 1)} />
                    ))}
                </div>
                <p className="muted tabular">
                  {t('dealer')} {view.dealerTotal}
                </p>
              </>
            )}
          </section>
        </>
      )}

      {view.mayBet ? (
        <Bet key={view.round} view={view} chips={chips} />
      ) : (
        <>
          <section className="hands" aria-label={t('you')}>
        <Bubble id={you} />
            {mine?.hands.map((hand, h) => (
              <div key={h} className={mine.hands.length > 1 && !hand.active && view.phase === 'play' ? 'hand idle' : 'hand'}>
                {!Stage && (
                  <div className="cards">
                    {hand.cards.map((card, i) => (
                      <PlayingCard key={`${view.round}-${i}`} card={card} order={i < 2 ? i : 0} />
                    ))}
                  </div>
                )}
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
        <p className="amount tabular">
          <ChipStack amount={amount} />
          {number(amount)}
        </p>
        <div className="chips">
          {CHIPS.map((value) => (
            <Press
              kind="chip"
              key={value}
              className="chip tabular"
              disabled={amount + value > chips}
              aria-label={`+${number(value)}`}
              onClick={() => setAmount(amount + value)}
            >
              <ChipFace value={value} />
            </Press>
          ))}
        </div>
        <Press kind="side" className="quiet" onClick={() => setAmount(0)}>
          {t('clear')}
        </Press>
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
