import { ArrowFatLineUp, Check, Flag } from '@phosphor-icons/react';
import { WATTEN_RANKS, WATTEN_SUITS, type WattenView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { CardHand, GermanCard, GermanSign, Trick } from './DeckCard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import './cardgames.css';

/** Wie eine Seite heißt: die eigene „Ihr“ oder „Du“, sonst die Namen. */
export function useTeamName(seats: readonly { id: string; team: number }[]) {
  const { t } = useI18n();
  const { you, nameOf } = useTable();
  return (team: number) => {
    const ids = seats.filter((s) => s.team === team).map((s) => s.id);
    return ids.includes(you) ? t(ids.length > 1 ? 'cgWe' : 'you') : ids.map(nameOf).join(' + ');
  };
}

export function WattenGame({ view }: { view: WattenView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const teamName = useTeamName(view.seats);
  const mine = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const deal = `${view.round}-${view.deal}`;
  const { result } = view;
  const sides = mine?.team === 1 ? [1, 0] : [0, 1];
  // Zu dritt zählt jede Person für sich, und jedes Mal spielt jemand anderes allein.
  const three = view.seats.length === 3;
  const alone = three ? view.seats.find((s) => s.team === 0)!.id : null;
  const tally = three
    ? [...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you)].map((s) => ({ key: s.id, name: nameOf(s.id), team: s.team, points: s.points, tight: s.points >= view.goal - 2 }))
    : sides.map((team) => ({ key: String(team), name: teamName(team), team, points: view.points[team]!, tight: view.tight[team]! }));
  const ended = useRoundNote(view, view.winners);
  const rank = (r: string) => (r === 'X' ? '10' : r);

  const note =
    ended ??
    (result
      ? t(result.reason === 'fold' ? 'wtFolded' : 'wtWon', { name: teamName(result.team), n: result.worth })
      : view.phase === 'rank' && view.turn
        ? t(myTurn ? (three ? 'wtRankAlone' : 'wtRankAsk') : 'wtRankWait', { name: nameOf(view.turn) })
        : view.phase === 'suit' && view.turn
          ? t(myTurn ? 'wtSuitAsk' : 'wtSuitWait', { name: nameOf(view.turn) })
          : view.phase === 'raise' && myTurn
            ? t('wtRaiseAsk', { n: view.worth + 1 })
            : myTurn && view.legal.length < view.hand.length
              ? t('wtBound')
              : null);

  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} mark={number(seat.count)}>
            {seat.id === alone ? <span className="small">{t('wtAlone')}</span> : view.dealer === seat.id && <span className="small muted">{t('dealer')}</span>}
          </Seat>
        ))}
      </ul>
      <section className="felt cardTable">
        <dl className="cardFacts tabular">
          {tally.map(({ key, name, team, points, tight }) => (
            <div key={key} className={tight && view.phase !== 'done' ? 'tight' : ''}>
              <dt>{name}</dt>
              <dd>
                <strong>{number(points)}</strong>
                <span className="small muted">{t('wtTricks', { n: view.tricks[team]! })}</span>
              </dd>
            </div>
          ))}
          <div>
            <dt>{t('wtWorth')}</dt>
            <dd>
              <strong>{number(view.worth)}</strong>
              <span className="small muted">{t('wtGoal', { n: view.goal })}</span>
            </dd>
          </div>
        </dl>
        {view.phase === 'rank' && myTurn ? (
          <div className="picks ranks" role="group" aria-label={t('wtRank')}>
            {WATTEN_RANKS.map((r) => (
              <Press kind="play" key={r} disabled={busy} onClick={() => void send({ type: 'rank', rank: r })}>
                {rank(r)}
              </Press>
            ))}
          </div>
        ) : view.phase === 'suit' && myTurn ? (
          <div className="picks" role="group" aria-label={t('wtTrump')}>
            {WATTEN_SUITS.map((s) => (
              <Press kind="play" key={s} disabled={busy} onClick={() => void send({ type: 'suit', suit: s })}>
                <GermanSign suit={s} />
                <span className="small">{t(`wtSuit.${s}`)}</span>
              </Press>
            ))}
          </div>
        ) : (
          <>
            {view.rank && (
              <p className="called">
                <span>
                  {t('wtRank')} <strong>{rank(view.rank)}</strong>
                </span>
                {view.suit && (
                  <span>
                    {t('wtTrump')} <GermanSign suit={view.suit} /> <strong>{t(`wtSuit.${view.suit}`)}</strong>
                  </span>
                )}
              </p>
            )}
            <Trick trick={view.trick} last={view.last} deal={deal} face={(card) => <GermanCard card={card} />} />
          </>
        )}
      </section>
      <CardHand
        deal={deal}
        size={60}
        cards={view.hand.map((card) => {
          const ok = view.legal.includes(card);
          return { slot: card, face: <GermanCard card={card} />, off: view.phase === 'play' && myTurn && !ok, onClick: ok ? () => void send({ type: 'play', card }) : undefined };
        })}
      />
      <Status turn={view.turn} note={note} hints={{ illegal: t('wtBound') }} />
      {mine && view.phase === 'over' ? (
        <NextDeal />
      ) : mine && view.phase === 'raise' && myTurn ? (
        <div className="actions">
          <Round icon={Check} label={t('wtAccept')} main busy={busy} onClick={() => void send({ type: 'accept' })} />
          <Round icon={Flag} label={t('wtFold')} busy={busy} onClick={() => void send({ type: 'fold' })} />
        </div>
      ) : mine && view.phase !== 'done' ? (
        <div className="actions">
          <Round icon={ArrowFatLineUp} label={t('wtRaise', { n: view.worth + 1 })} busy={busy} off={!view.mayRaise} onClick={() => void send({ type: 'raise' })} />
          {view.mayFold && <Round icon={Flag} label={t('wtFold')} busy={busy} onClick={() => void send({ type: 'fold' })} />}
        </div>
      ) : null}
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}

export function NextDeal() {
  const { t } = useI18n();
  const { send, busy } = useTable();
  return (
    <div className="actions">
      <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
        {t('cgNext')}
      </Button>
    </div>
  );
}
