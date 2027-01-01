import { Cards, HandPalm, Megaphone, Prohibit } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { nullWorth, SKAT_GAMES, SKAT_RANKS, SKAT_SUITS, skatTrumps, skatWorth, type SkatCall, type SkatGame as Game, type SkatView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Option, Press } from '../ui/Press.tsx';
import { CardHand, FrenchCard, FrenchSign, Trick } from './DeckCard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { NextDeal } from './WattenGame.tsx';
import './cardgames.css';

/** Trümpfe zuerst, dann die Farben. Beim Null zählen die Buben zu ihrer Farbe. */
function sorted(hand: readonly string[], game: Game | null): string[] {
  const order = game === 'null' ? 'AKQJT987' : SKAT_RANKS.join('');
  const trumps = game === 'null' ? [] : skatTrumps(game ?? 'grand');
  const place = (c: string) => (trumps.includes(c) ? trumps.indexOf(c) : 100 + SKAT_SUITS.indexOf(c[1] as 'c') * 20 + order.indexOf(c[0]!));
  return [...hand].sort((a, b) => place(a) - place(b));
}

export function SkatGame({ view }: { view: SkatView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const [game, setGame] = useState<Game | null>(null);
  const [extra, setExtra] = useState({ schneider: false, schwarz: false, ouvert: false });
  const [push, setPush] = useState<string[]>([]);
  const [byHand, setByHand] = useState(false);
  const deal = `${view.round}-${view.deal}`;
  useEffect(() => {
    setGame(null);
    setExtra({ schneider: false, schwarz: false, ouvert: false });
    setPush([]);
    setByHand(false);
  }, [deal, view.phase === 'push']);

  const mine = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const calling = myTurn && (view.phase === 'push' || (view.phase === 'skat' && byHand));
  const ended = useRoundNote(view, view.winners);
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));
  const callOf = (g: Game): SkatCall => ({
    game: g,
    hand: view.phase === 'skat',
    ouvert: extra.ouvert,
    schwarz: g !== 'null' && (extra.schwarz || extra.ouvert),
    schneider: g !== 'null' && (extra.schneider || extra.schwarz || extra.ouvert),
  });
  const name = (call: SkatCall) =>
    [t(`skGame.${call.game}`), call.hand && t('skHand'), call.ouvert ? t('skOuvert') : call.schwarz ? t('skSchwarz') : call.schneider && t('skSchneider')].filter(Boolean).join(' ');

  const { result, call, declarer } = view;
  const note =
    (view.phase === 'done' ? ended : null) ??
    (view.phase === 'over'
      ? result && call && declarer
        ? t(result.over ? 'skOver' : result.won ? 'skWon' : 'skLost', { name: nameOf(declarer), game: name(call), n: signed(result.change) })
        : t('skAllPassed')
      : calling
        ? view.phase === 'push' && push.length < 2
          ? t('skPushAsk')
          : t('skCallAsk')
        : view.phase === 'bid' && myTurn
          ? view.asked
            ? t('skHoldAsk', { n: view.bid })
            : t('skBidAsk')
          : view.phase === 'skat' && myTurn
            ? t('skSkatAsk')
            : mine?.out
              ? t('skSitOut')
              : ended);

  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} faded={seat.out} mark={number(seat.score)}>
            <span className="small muted">{roleOf(seat)}</span>
          </Seat>
        ))}
      </ul>
      <section className="felt cardTable">
        <p className="called">
          {call && declarer ? (
            <span>
              {call.game.length === 1 && <FrenchSign suit={call.game} />} <strong>{name(call)}</strong>, {nameOf(declarer)}
            </span>
          ) : view.bid > 0 ? (
            t('skBid', { n: view.bid })
          ) : (
            t('skNoBid')
          )}
          <span className="small muted">{t('skDeal', { n: view.deal, of: view.deals })}</span>
        </p>
        {calling ? (
          <>
            <div className="picks skatGames" role="group" aria-label={t('skCall')}>
              {SKAT_GAMES.map((g) => {
                const now = callOf(g);
                // Der Skat kann den Wert noch ändern, darum „mindestens“ nur als Zahl.
                const worth = g === 'null' ? nullWorth(now) : skatWorth(view.hand, now);
                return (
                  <Press
                    kind="play"
                    key={g}
                    aria-pressed={game === g}
                    disabled={busy || (g === 'null' && worth < view.bid)}
                    className={worth < view.bid ? 'low' : ''}
                    onClick={() => setGame(g)}
                  >
                    {g.length === 1 && <FrenchSign suit={g} />}
                    <span>{t(`skGame.${g}`)}</span>
                    <span className="small muted tabular">{number(worth)}</span>
                  </Press>
                );
              })}
            </div>
            <div className="options extras">
              {(['schneider', 'schwarz', 'ouvert'] as const)
                .filter((key) => (view.phase === 'skat' ? key === 'ouvert' || game !== 'null' : key === 'ouvert' && game === 'null'))
                .map((key) => (
                  <Option key={key} on={extra[key]} onClick={() => setExtra({ ...extra, [key]: !extra[key] })}>
                    {t(({ schneider: 'skSchneider', schwarz: 'skSchwarz', ouvert: 'skOuvert' } as const)[key])}
                  </Option>
                ))}
            </div>
          </>
        ) : view.phase === 'over' && result ? (
          <div className="skatEnd">
            <p className="tabular">{t('skEyes', { n: result.eyes, tricks: result.tricks })}</p>
            <div className="trick">
              {result.skat.map((card) => (
                <figure key={card}>
                  <FrenchCard card={card} />
                  <figcaption className="small">Skat</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ) : (
          <>
            {view.shown && declarer !== you && (
              <div className="openHand" aria-label={t('skOuvert')}>
                {sorted(view.shown, call?.game ?? null).map((card) => (
                  <FrenchCard key={card} card={card} />
                ))}
              </div>
            )}
            <Trick trick={view.trick} last={view.last} deal={deal} face={(card) => <FrenchCard card={card} />} />
          </>
        )}
      </section>
      <CardHand
        deal={deal}
        size={46}
        cards={sorted(view.hand, call?.game ?? game).map((card) => {
          const ok = view.legal.includes(card);
          const pushing = myTurn && view.phase === 'push';
          return {
            slot: card,
            face: <FrenchCard card={card} />,
            off: view.phase === 'play' && myTurn && !ok,
            picked: pushing && push.includes(card),
            onClick: ok
              ? () => void send({ type: 'play', card })
              : pushing
                ? () => setPush(push.includes(card) ? push.filter((c) => c !== card) : [...push, card].slice(-2))
                : undefined,
          };
        })}
      />
      <p className="small muted ownLine">{mine ? `${t('you')}: ${number(mine.score)}${roleOf(mine) ? `, ${roleOf(mine)}` : ''}` : ''}</p>
      <Status turn={view.turn} note={note} hints={{ illegal: t('skNotAllowed') }} />
      {mine && view.phase === 'over' ? (
        <NextDeal />
      ) : view.phase === 'bid' && mine && !mine.out ? (
        <div className="actions">
          <Round
            icon={Megaphone}
            label={view.asked && myTurn ? t('skHold', { n: view.bid }) : t('skSay', { n: view.next ?? view.bid })}
            main={myTurn}
            busy={busy}
            off={!myTurn || (!view.asked && view.next === null)}
            onClick={() => void send({ type: 'bid' })}
          />
          <Round icon={Prohibit} label={t('skPass')} busy={busy} off={!myTurn} onClick={() => void send({ type: 'pass' })} />
        </div>
      ) : calling ? (
        <div className="actions">
          <Button
            main
            busy={busy || !game || (view.phase === 'push' && push.length !== 2)}
            onClick={() => void send({ type: 'call', push: view.phase === 'push' ? push : [], ...(({ hand: _, ...rest }) => rest)(callOf(game!)) })}
          >
            {t('skCall')}
          </Button>
          {view.phase === 'skat' && <Round icon={Cards} label={t('skTake')} busy={busy} onClick={() => void send({ type: 'take' })} />}
        </div>
      ) : view.phase === 'skat' && myTurn ? (
        <div className="actions">
          <Round icon={Cards} label={t('skTake')} main busy={busy} onClick={() => void send({ type: 'take' })} />
          <Round icon={HandPalm} label={t('skFromHand')} busy={busy} onClick={() => setByHand(true)} />
        </div>
      ) : null}
      <RoundNext done={view.phase === 'done'} />
    </>
  );

  function roleOf(seat: SkatView['seats'][number]): string {
    if (seat.out) return t('skOut');
    if (seat.id === declarer) return t('skAlone');
    if (view.phase === 'bid' && seat.passed) return t('skPassed');
    return seat.id === view.dealer ? t('dealer') : '';
  }
}
