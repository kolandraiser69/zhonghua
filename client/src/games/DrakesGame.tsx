import { DRAKE_SUITS, type DrakesView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { CardHand, Trick } from './DeckCard.tsx';
import { DrakeCard, DrakeSign, sortDrakes } from './DrakeCard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { NextDeal } from './WattenGame.tsx';
import './cardgames.css';

export function DrakesGame({ view }: { view: DrakesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const mine = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const deal = `${view.round}-${view.deal}`;
  const ended = useRoundNote(view, view.winners);
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n).replace('-', '−'));
  const open = view.phase === 'over' || view.phase === 'done';
  const said = view.seats.reduce((sum, s) => sum + (s.bid ?? 0), 0);
  const note =
    ended ??
    (view.phase === 'over'
      ? mine && t(mine.bid === mine.tricks ? 'drHit' : 'drMiss', { n: signed(mine.change ?? 0) })
      : view.phase === 'trump' && view.turn
        ? t(myTurn ? 'drTrumpAsk' : 'drTrumpWait', { name: nameOf(view.turn) })
        : view.phase === 'bid' && view.turn
          ? t(myTurn ? 'drBidAsk' : 'drBidWait', { name: nameOf(view.turn) })
          : null);

  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id || (view.phase === 'done' && view.winners.includes(seat.id))} mark={number(seat.score).replace('-', '−')}>
            <span className="small muted tabular">{open ? signed(seat.change ?? 0) : tally(seat)}</span>
          </Seat>
        ))}
      </ul>
      <section className="felt cardTable">
        <p className="called">
          <span>
            {view.trump ? (
              <>
                {t('wtTrump')} <DrakeSign suit={view.trump} /> <strong>{t(`drSuit.${view.trump}`)}</strong>
              </>
            ) : (
              view.phase !== 'trump' && <strong>{t('drNoTrump')}</strong>
            )}
          </span>
          <span className="small muted tabular">
            {t('drRound', { n: view.deal, of: view.deals })}, {view.phase === 'bid' || view.phase === 'trump' ? t('drCards', { n: view.cards }) : t('drSaid', { n: said, of: view.cards })}
          </span>
        </p>
        {view.phase === 'trump' && myTurn ? (
          <div className="picks" role="group" aria-label={t('wtTrump')}>
            {DRAKE_SUITS.map((suit) => (
              <Press kind="play" key={suit} disabled={busy} onClick={() => void send({ type: 'trump', suit })}>
                <DrakeSign suit={suit} />
                <span className="small">{t(`drSuit.${suit}`)}</span>
              </Press>
            ))}
          </div>
        ) : view.phase === 'bid' && myTurn ? (
          <div className="picks numbers tabular" role="group" aria-label={t('drBidAsk')}>
            {Array.from({ length: view.cards + 1 }, (_, n) => (
              <Press kind="play" key={n} disabled={busy} onClick={() => void send({ type: 'bid', n })}>
                {number(n)}
              </Press>
            ))}
          </div>
        ) : open ? (
          <table className="canastaScore tabular">
            <thead>
              <tr className="small">
                <td />
                <th scope="col">{t('drBid')}</th>
                <th scope="col">{t('drTricks')}</th>
                <th scope="col">{t('drPoints')}</th>
                <th scope="col">{t('drTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {[...view.seats]
                .sort((a, b) => b.score - a.score)
                .map((s) => (
                  <tr key={s.id} className={s.id === you ? 'total' : ''}>
                    <th scope="row">{nameOf(s.id)}</th>
                    <td>{s.bid === null ? '' : number(s.bid)}</td>
                    <td>{number(s.tricks)}</td>
                    <td>{s.change === null ? '' : signed(s.change)}</td>
                    <td>
                      <strong>{number(s.score).replace('-', '−')}</strong>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : view.phase === 'play' ? (
          <Trick trick={view.trick} last={view.last} deal={deal} face={(card) => <DrakeCard card={card} />} />
        ) : (
          view.shown && (
            <div className="trick">
              <figure key={deal} className="shownCard">
                <DrakeCard card={view.shown} />
                <figcaption className="small">{t('drShown')}</figcaption>
              </figure>
            </div>
          )
        )}
      </section>
      <CardHand
        deal={deal}
        size={46}
        dense={view.hand.length > 6}
        cards={sortDrakes(view.hand, view.trump).map((card) => {
          const ok = view.legal.includes(card);
          return { slot: card, face: <DrakeCard card={card} />, off: view.phase === 'play' && myTurn && !ok, onClick: ok ? () => void send({ type: 'play', card }) : undefined };
        })}
      />
      <p className="small muted ownLine tabular">{mine && !open ? `${t('drTotal')}: ${number(mine.score).replace('-', '−')}${mine.bid === null ? '' : `, ${t('drOwn', { n: mine.tricks, of: mine.bid })}`}` : ''}</p>
      <Status turn={view.turn} note={note} hints={{ illegal: t('skNotAllowed') }} />
      {mine && view.phase === 'over' ? <NextDeal /> : null}
      <RoundNext done={view.phase === 'done'} />
    </>
  );

  /** Stiche von Ansage. Vor der Ansage steht dort, wer gibt. */
  function tally(seat: DrakesView['seats'][number]): string {
    if (seat.bid === null) return seat.id === view.dealer ? t('dealer') : '…';
    return view.phase === 'play' ? t('drOf', { n: seat.tricks, of: seat.bid }) : t('drSays', { n: seat.bid });
  }
}
