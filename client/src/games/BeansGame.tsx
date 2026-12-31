import { Coins, Handshake, Plus } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { BEANS, coinsFor, mayHarvest, type BeansView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { RoundNext, useRoundNote } from './TurnGame.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';

const nameKey = (kind: number) => `bean.${kind}` as MessageKey;
/** Farbe und Muster je Sorte. Das Muster hilft allen, die Farben schlecht unterscheiden. */
const LOOKS: [fill: string, mark: 'plain' | 'dots' | 'stripes' | 'ring' | 'eye'][] = [
  ['blue', 'plain'], ['yellow', 'dots'], ['green', 'stripes'], ['red', 'plain'], ['ink', 'dots'],
  ['muted', 'ring'], ['blue', 'eye'], ['yellow', 'ring'], ['red', 'stripes'], ['green', 'eye'],
];

export function Bean({ kind }: { kind: number }) {
  const [fill, mark] = LOOKS[kind]!;
  const light = fill === 'yellow' ? 'var(--ink)' : 'var(--piece)';
  return (
    <svg className="bean" viewBox="0 0 48 34" aria-hidden>
      <path d="M12 3C3 3 1 12 3 19c3 10 12 13 23 12 12-1 20-7 20-16C46 7 39 2 32 5c-5 2-7 5-10 3C19 6 17 3 12 3Z" fill={`var(--${fill})`} stroke="var(--edge)" />
      {mark === 'dots' && [[12, 13], [20, 23], [31, 16], [38, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill={light} />)}
      {mark === 'stripes' && <path d="M12 7v17M21 13v15M30 9v19M39 8v15" stroke={light} strokeWidth="2.6" strokeLinecap="round" />}
      {mark === 'ring' && <ellipse cx="24" cy="19" rx="11" ry="6" fill="none" stroke={light} strokeWidth="2.6" />}
      {mark === 'eye' && <circle cx="24" cy="19" r="5.500" fill={light} />}
    </svg>
  );
}

/** Mehrere Bohnen als Liste, gleiche zusammengefasst. */
function Beans({ kinds }: { kinds: readonly number[] }) {
  const { t, number } = useI18n();
  if (kinds.length === 0) return <span className="muted">{t('bnNothing')}</span>;
  return (
    <span className="beanSet">
      {[...new Set(kinds)].map((kind) => {
        const n = kinds.filter((k) => k === kind).length;
        return (
          <span key={kind} role="img" aria-label={`${number(n)} ${t(nameKey(kind))}`}>
            {n > 1 && <b className="tabular">{number(n)}</b>}
            <Bean kind={kind} />
          </span>
        );
      })}
    </span>
  );
}

export function BeansGame({ view }: { view: BeansView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const { phase, turn } = view;
  const mine = view.seats.find((s) => s.id === you);
  const myTurn = turn === you;
  const [give, setGive] = useState<number[]>([]);
  const [wanting, setWanting] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setGive([]);
    setWanting(false);
  }, [phase, turn]);

  const trading = phase === 'trade' && mine !== undefined;
  const planting = myTurn && phase === 'plant' && view.planted < 2 ? view.hand[0] : undefined;
  // Getauschte Bohnen zuerst, sie müssen auf jeden Fall aufs Feld.
  const card = view.pending[0] ?? planting;
  const mayFinish = myTurn && phase === 'plant' && (view.planted > 0 || view.hand.length === 0);
  const others = view.seats.filter((s) => s.id !== you);
  const own = view.offers.find((o) => o.from === you);
  const hold = [...(myTurn ? view.open : []), ...view.hand];
  const picked = give.filter((id) => hold.some((c) => c.id === id));
  const toggle = (id: number) => setGive(picked.includes(id) ? picked.filter((g) => g !== id) : [...picked, id].slice(-6));
  const waiting = view.seats.filter((s) => s.pending.length > 0);

  const note =
    roundNote ??
    (card
      ? t(view.pending[0] ? 'bnLay' : view.planted === 0 ? 'bnPlant' : 'bnPlantMore', { bean: t(nameKey(card.kind)) })
      : trading
        ? t(myTurn ? 'bnTrade' : 'bnTradeWith', { name: turn ? nameOf(turn) : '' })
        : phase === 'lay'
          ? t('bnWaitLay', { names: waiting.map((s) => nameOf(s.id)).join(', ') })
          : null);

  const harvestable = (at: number) => mine && mayHarvest(mine.fields, at) && phase !== 'done' && (!view.duel || myTurn || view.pending.length > 0);

  return (
    <>
      <ul className="farmers">
        {others.map((seat) => (
          <li key={seat.id} className={`farmer${turn === seat.id ? ' active' : ''}${memberOf(seat.id)?.connected ? '' : ' away'}`}>
            <span className="seat">
              <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} size={32} />
              <Bubble id={seat.id} />
            </span>
            <span className="name">
              {nameOf(seat.id)}
              <span className="small muted tabular">{t('bnSeat', { coins: seat.coins, cards: seat.cards })}</span>
            </span>
            <span className="crops">
              {seat.fields.map((field, i) => (
                <span key={i} className={field ? '' : 'empty'} role="img" aria-label={field ? `${number(field.count)} ${t(nameKey(field.kind))}` : t('bnEmpty')}>
                  {field && (
                    <>
                      <Bean kind={field.kind} />
                      <b className="tabular">{number(field.count)}</b>
                    </>
                  )}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>

      <section className="market">
        {phase !== 'done' && (
          <p className="small muted tabular">
            {t('bnDeck', { n: view.deck })} {t(view.left > 1 ? 'bnLeft' : 'bnLastDeck', { n: view.left - 1 })}
          </p>
        )}
        {view.open.length > 0 && (
          <div className="openBeans" role="group" aria-label={t('bnOpen')}>
            {view.open.map((c) => (
              <BeanCardView key={c.id} kind={c.kind} on={picked.includes(c.id)} onClick={trading && myTurn && !busy ? () => toggle(c.id) : undefined} />
            ))}
          </div>
        )}
        <ul className="offers">
          {view.offers.map((offer) => (
            <li key={offer.id}>
              <span className="name">{nameOf(offer.from)}</span>
              <Beans kinds={offer.give} />
              {offer.want.length > 0 ? (
                <>
                  <span className="muted">{t('bnFor')}</span>
                  <Beans kinds={offer.want} />
                </>
              ) : (
                <span className="muted">{t('bnGift')}</span>
              )}
              {offer.from === you ? (
                <Button busy={busy} onClick={() => void send({ type: 'withdraw' })}>
                  {t('bnWithdraw')}
                </Button>
              ) : (
                offer.forYou && (
                  <Button main busy={busy || !offer.possible} onClick={() => void send({ type: 'accept', offer: offer.id })}>
                    {t('bnAccept')}
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      </section>

      {mine && (
        <>
          <section className="ownFields" aria-label={t('bnFields')} data-at={you}>
            {mine.fields.map((field, i) => {
              const fits = card !== undefined && (!field || field.kind === card.kind);
              const coins = field ? coinsFor(field.kind, field.count) : 0;
              const next = field ? BEANS[field.kind]!.steps.find((n) => n > field.count && coinsFor(field.kind, n) > coins) : undefined;
              return (
                <div key={i} className="ownField">
                  <Press
                    kind="play"
                    className={`soil${fits ? ' fits' : ''}`}
                    disabled={!fits || busy}
                    aria-label={field ? `${number(field.count)} ${t(nameKey(field.kind))}` : t('bnEmpty')}
                    onClick={() => card && void send({ type: 'plant', card: card.id, field: i })}
                  >
                    {field ? (
                      <>
                        <Bean kind={field.kind} />
                        <strong className="tabular">{number(field.count)}</strong>
                        <span className="small">{t(nameKey(field.kind))}</span>
                        <span className="small tabular">{next ? t('bnNext', { n: next, coins: coinsFor(field.kind, next) }) : t('bnFull')}</span>
                      </>
                    ) : (
                      <span className="small">{t('bnEmpty')}</span>
                    )}
                  </Press>
                  {field && (
                    <Press kind="side" className="harvest" disabled={!harvestable(i) || busy} onClick={() => void send({ type: 'harvest', field: i })}>
                      {t('bnHarvest', { n: coins })}
                    </Press>
                  )}
                </div>
              );
            })}
            {mine.fields.length < 3 && phase !== 'done' && (
              <div className="ownField">
                <Press kind="play" className="soil buy" disabled={mine.coins < view.price || busy} onClick={() => void send({ type: 'buy' })}>
                  <Plus size={22} aria-hidden />
                  <span className="small">{t('bnBuy', { n: view.price })}</span>
                </Press>
              </div>
            )}
          </section>
          <section className="beanHand" aria-label={t('bnHand')}>
            {view.pending.map((c) => (
              <BeanCardView key={c.id} kind={c.kind} mark={t('bnPending')} />
            ))}
            {view.hand.map((c, i) => (
              <BeanCardView key={c.id} kind={c.kind} mark={i === 0 ? t('bnFirst') : undefined} on={picked.includes(c.id)} onClick={trading && !busy ? () => toggle(c.id) : undefined} />
            ))}
          </section>
        </>
      )}
      <Status turn={card || myTurn ? you : turn} note={note} hints={{ illegal: t('bnBad') }} />
      {mine && phase !== 'done' && (
        <div className="actions">
          <span className="purse tabular">
            <Coins size={22} aria-hidden />
            {t('bnCoins', { n: mine.coins })}
          </span>
          {trading && <Round icon={Handshake} label={t(own ? 'bnReplace' : 'bnOffer')} busy={busy} onClick={() => setWanting(true)} />}
          {mayFinish && !view.pending.length && (
            <Button main busy={busy} onClick={() => void send({ type: 'flip' })}>
              {t('bnFlip')}
            </Button>
          )}
          {trading && myTurn && (
            <Button main busy={busy} onClick={() => void send({ type: 'finish' })}>
              {t('bnEndTrade')}
            </Button>
          )}
          {!trading && !mayFinish && <Round icon={Coins} label={t('bnPrices')} onClick={() => setHelp(true)} />}
        </div>
      )}
      <RoundNext done={phase === 'done'} />
      {wanting && <WantSheet view={view} give={picked} hold={hold} onClose={() => setWanting(false)} />}
      {help && <Prices kinds={view.kinds} onClose={() => setHelp(false)} />}
    </>
  );
}

function BeanCardView({ kind, on, mark, onClick }: { kind: number; on?: boolean; mark?: string | undefined; onClick?: (() => void) | undefined }) {
  const { t } = useI18n();
  const inner = (
    <>
      <Bean kind={kind} />
      <span className="beanName">{t(nameKey(kind))}</span>
      {mark && <span className="beanMark">{mark}</span>}
    </>
  );
  return onClick ? (
    <Press kind="play" className="beanCard" aria-pressed={on} onClick={onClick}>
      {inner}
    </Press>
  ) : (
    <span className="beanCard">{inner}</span>
  );
}

function WantSheet({ view, give, hold, onClose }: { view: BeansView; give: number[]; hold: BeansView['hand']; onClose: () => void }) {
  const { t } = useI18n();
  const { send } = useTable();
  const [want, setWant] = useState<number[]>([]);
  const given = give.map((id) => hold.find((c) => c.id === id)!.kind);
  return (
    <Sheet title={t('bnOffer')} onClose={onClose}>
      <p>
        {t('bnYouGive')} <Beans kinds={given} />
      </p>
      {given.length === 0 && <p className="small muted">{t('bnPickFirst')}</p>}
      <p>
        {t('bnYouWant')} {want.length > 0 ? <Beans kinds={want} /> : <span className="muted">{t('bnGift')}</span>}
      </p>
      <div className="wantGrid">
        {Array.from({ length: view.kinds }, (_, kind) => (
          <Press kind="play" key={kind} className="beanCard" onClick={() => setWant([...want, kind].slice(-6))}>
            <Bean kind={kind} />
            <span className="beanName">{t(nameKey(kind))}</span>
          </Press>
        ))}
      </div>
      {want.length > 0 && <Button onClick={() => setWant([])}>{t('bnClear')}</Button>}
      <Button main busy={give.length + want.length === 0} onClick={() => void send({ type: 'offer', give, want }).then(onClose)}>
        {t('bnSend')}
      </Button>
    </Sheet>
  );
}

function Prices({ kinds, onClose }: { kinds: number; onClose: () => void }) {
  const { t, number } = useI18n();
  return (
    <Sheet title={t('bnPrices')} onClose={onClose}>
      <p className="small muted">{t('bnPricesText')}</p>
      <table className="beanPrices tabular">
        <thead>
          <tr>
            <th />
            {[1, 2, 3, 4].map((n) => (
              <th key={n}>{number(n)}</th>
            ))}
            <th>{t('bnCards')}</th>
          </tr>
        </thead>
        <tbody>
          {BEANS.slice(0, kinds).map(({ cards, steps }, kind) => (
            <tr key={kind}>
              <th>
                <Bean kind={kind} /> {t(nameKey(kind))}
              </th>
              {steps.map((n, i) => (
                <td key={i}>{steps[i + 1] === n ? '–' : number(n)}</td>
              ))}
              <td className="muted">{number(cards)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}
