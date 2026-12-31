import { Briefcase, Handshake, LockKey, Question, Lightning, Drop, Train, Receipt, Tree, Siren, FlagCheckered } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import {
  BAIL, cityRent, groupOf, HOTEL, housePrice, LOTS, pledgeOf, priceOf, redeemOf, stationRent, type StreetsDeal, type StreetsView,
} from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Choice, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Die } from './Die.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';

const GROUP_COLORS = ['var(--green)', 'var(--yellow)', 'var(--red)', 'var(--blue)', 'var(--muted)', 'var(--ink)'];
const ICONS = { start: FlagCheckered, jail: LockKey, park: Tree, toJail: Siren, event: Question, tax: Receipt } as const;

/** Lage auf dem Ring, 9 × 9. Start unten rechts, dann im Uhrzeigersinn. */
function place(at: number): { column: number; row: number } {
  if (at <= 8) return { column: 9 - at, row: 9 };
  if (at <= 16) return { column: 1, row: 17 - at };
  if (at <= 24) return { column: at - 15, row: 1 };
  return { column: 9, row: at - 23 };
}

export function useLotName() {
  const { t } = useI18n();
  return (at: number): string => {
    const lot = LOTS[at]!;
    return t((lot.type === 'city' || lot.type === 'station' || lot.type === 'works' ? `st.${at}` : `st.${lot.type}`) as MessageKey);
  };
}

export function StreetsGame({ view }: { view: StreetsView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const lotName = useLotName();
  const roundNote = useRoundNote(view, view.winners);
  const [open, setOpen] = useState<number | 'deal' | 'mine' | 'broke' | null>(null);
  const { phase, turn } = view;
  const mine = view.seats.find((s) => s.id === you && !s.out);
  const myTurn = turn === you;
  const current = view.seats.find((s) => s.id === turn);
  const at = current?.at ?? 0;
  const last = view.log.at(-1);
  const offers = view.offers.filter((o) => o.to === you || o.from === you);

  const say = (entry: StreetsView['log'][number]): string => {
    // Im Verlauf stehen echte Namen, „Du“ passt nicht in jeden Satz.
    const named = (id: string) => memberOf(id)?.name ?? nameOf(id);
    const name = named(entry.id);
    const values = { name, n: entry.amount ?? 0, to: entry.to ? named(entry.to) : '', place: entry.at === undefined ? '' : lotName(entry.at) };
    return entry.type === 'event' ? `${name}: ${t(`stEvent.${entry.event!}` as MessageKey, { n: entry.amount ?? 0 })}` : t(`stLog.${entry.type}`, values);
  };
  const note =
    roundNote ??
    (phase === 'auction'
      ? view.yourBid === null && mine
        ? t('stBidNow', { place: lotName(at) })
        : t('stBidWait')
      : !myTurn
        ? null
        : phase === 'buy'
          ? t('stBuyAsk', { place: lotName(at), n: priceOf(at) })
          : phase === 'debt'
            ? t('stDebt', { n: view.debt!.amount, to: view.debt!.to ? nameOf(view.debt!.to) : t('stBank') })
            : phase === 'end'
              ? t('stEnd')
              : view.again
                ? t('stAgain')
                : current!.jail > 0
                  ? t('stInJail', { n: current!.jail })
                  : null);

  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={turn}
        winners={view.winners}
        mark={(seat) => (seat.out ? t('stOut') : number(phase === 'done' ? seat.worth : seat.cash))}
        token={(seat) => seat.token}
      />
      <div className="arena">
        <div className="streetBoard">
          {LOTS.map((lot, i) => {
            const deed = view.deeds.find((d) => d.at === i);
            const owner = deed && view.seats.find((s) => s.id === deed.owner);
            const here = view.seats.filter((s) => !s.out && s.at === i);
            const Symbol = lot.type === 'station' ? Train : lot.type === 'works' ? (lot.code === 'W' ? Drop : Lightning) : lot.type === 'city' ? null : ICONS[lot.type];
            const { column, row } = place(i);
            return (
              <Press
                kind="field"
                key={i}
                className={`lot side${Math.floor(i / 8)}${i % 8 === 0 ? ' corner' : ''}${deed?.pledged ? ' pledged' : ''}${phase !== 'done' && i === at ? ' here' : ''}`}
                style={{ gridColumn: column, gridRow: row }}
                aria-label={`${lotName(i)}${owner ? `, ${nameOf(owner.id)}` : ''}${here.length ? `, ${here.map((s) => nameOf(s.id)).join(', ')}` : ''}`}
                onClick={() => setOpen(i)}
              >
                {lot.type === 'city' && <span className="strip" style={{ background: GROUP_COLORS[lot.group] }} />}
                {Symbol ? <Symbol size={18} aria-hidden /> : lot.type === 'city' && <span className="code">{lot.code}</span>}
                {owner && (
                  <svg className="ownerMark" viewBox="-17 -17 34 34" aria-hidden>
                    <Token seat={owner.token} />
                    {deed.houses > 0 && (
                      <text y="6.5" textAnchor="middle" fontSize="19" fontWeight="600" fill={owner.token === 2 || owner.token === 4 ? 'var(--ink)' : 'var(--piece)'}>
                        {deed.houses === HOTEL ? 'H' : deed.houses}
                      </text>
                    )}
                  </svg>
                )}
              </Press>
            );
          })}
          <Pawns view={view} />
          <div className="streetCentre">
            {view.dice && (
              <Dice key={view.rolls} dice={view.dice} />
            )}
            <p className="small muted tabular">{view.limit > 0 ? t('ctRound', { n: view.round, of: view.limit }) : t('stRound', { n: view.round })}</p>
            <ol className="streetLog" aria-label={t('stLogTitle')}>
              {view.log.slice(-3).map((entry) => (
                <li key={entry.n} className={entry === last ? '' : 'muted'}>
                  {say(entry)}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      {offers.length > 0 && (
        <ul className="offers">
          {offers.map((offer) => (
            <li key={offer.id}>
              <DealText offer={offer} />
              <span className="offerButtons">
                {offer.to === you && (
                  <Button main busy={busy} onClick={() => void send({ type: 'accept', offer: offer.id })}>
                    {t('bnAccept')}
                  </Button>
                )}
                <Button busy={busy} onClick={() => void send({ type: 'decline', offer: offer.id })}>
                  {t(offer.to === you ? 'stDecline' : 'bnWithdraw')}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Status turn={phase === 'auction' && mine && view.yourBid === null ? you : turn} note={note} hints={{ illegal: t('stBad') }} />
      {phase === 'auction' && mine && view.yourBid === null && <Bid key={at} cash={mine.cash} price={priceOf(at)} />}
      {mine && phase !== 'auction' && phase !== 'done' && (
        <div className="actions">
          {myTurn && phase === 'roll' && (
            <Button main busy={busy} onClick={() => void send({ type: 'roll' })}>
              {t('roll')}
            </Button>
          )}
          {myTurn && phase === 'roll' && mine.jail > 0 && <Round icon={LockKey} label={t('stBail', { n: BAIL })} busy={busy} off={mine.cash < BAIL} onClick={() => void send({ type: 'bail' })} />}
          {myTurn && phase === 'buy' && (
            <>
              <Button main busy={busy || mine.cash < priceOf(at)} onClick={() => void send({ type: 'buy' })}>
                {t('stBuy')}
              </Button>
              <Button busy={busy} onClick={() => void send({ type: 'pass' })}>
                {t('stAuction')}
              </Button>
            </>
          )}
          {myTurn && phase === 'end' && (
            <Button main busy={busy} onClick={() => void send({ type: 'finish' })}>
              {t('stFinish')}
            </Button>
          )}
          {myTurn && phase === 'debt' && <Button onClick={() => setOpen('broke')}>{t('stGiveUp')}</Button>}
          <Round icon={Briefcase} label={t('stMine')} onClick={() => setOpen('mine')} />
          <Round icon={Handshake} label={t('stTrade')} onClick={() => setOpen('deal')} />
        </div>
      )}
      <RoundNext done={phase === 'done'} />
      {typeof open === 'number' && <LotSheet at={open} view={view} onClose={() => setOpen(null)} />}
      {open === 'mine' && <Mine view={view} onPick={setOpen} onClose={() => setOpen(null)} />}
      {open === 'deal' && <DealSheet view={view} onClose={() => setOpen(null)} />}
      {open === 'broke' && (
        <Sheet title={t('stGiveUp')} onClose={() => setOpen(null)}>
          <p>{t('stGiveUpText')}</p>
          <Button onClick={() => void send({ type: 'bankrupt' }).then(() => setOpen(null))}>{t('stGiveUp')}</Button>
        </Sheet>
      )}
    </>
  );
}

function Dice({ dice }: { dice: [number, number] }) {
  const { lively } = useTable();
  const [fresh] = useState(lively);
  return (
    <span className="streetDice" role="img" aria-label={dice.join(' + ')}>
      {dice.map((value, i) => (
        <svg key={i} className={fresh ? 'rolled' : ''} viewBox="0 0 26 26">
          <Die value={value} x={0} y={0} />
        </svg>
      ))}
    </span>
  );
}

/** Figuren laufen von Feld zu Feld. Wer zusammensteht, rückt etwas auseinander. */
function Pawns({ view }: { view: StreetsView }) {
  const seats = view.seats.filter((s) => !s.out);
  return (
    <div className="pawns" aria-hidden>
      {seats.map((seat) => {
        const { column, row } = place(seat.at);
        const together = seats.filter((s) => s.at === seat.at);
        const k = together.indexOf(seat);
        const dx = together.length > 1 ? ((k % 3) - 1) * 0.26 : 0;
        const dy = together.length > 3 ? (k < 3 ? -0.18 : 0.18) : 0;
        return (
          <svg key={seat.id} className="pawn" viewBox="-17 -17 34 34" style={{ translate: `${(column - 1 + dx) * 100}% ${(row - 1 + dy) * 100}%` }}>
            <g transform="scale(.62)">
              <circle r="19" fill="var(--table)" stroke="var(--text)" strokeWidth="2" />
              <Token seat={seat.token} />
            </g>
          </svg>
        );
      })}
    </div>
  );
}

function Bid({ cash, price }: { cash: number; price: number }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const [amount, setAmount] = useState(() => Math.min(cash, Math.round(price / 20) * 10));
  return (
    <div className="actions bidBar">
      <label className="field">
        <span className="tabular">{t('stBid', { n: number(amount) })}</span>
        <input type="range" min={0} max={cash} step={5} value={amount} onChange={(event) => setAmount(Number(event.target.value))} />
      </label>
      <Button main busy={busy} onClick={() => void send({ type: 'bid', amount })}>
        {t(amount > 0 ? 'stBidSend' : 'stBidNone')}
      </Button>
    </div>
  );
}

function LotSheet({ at, view, onClose }: { at: number; view: StreetsView; onClose: () => void }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy, problem } = useTable();
  const lotName = useLotName();
  const lot = LOTS[at]!;
  const deed = view.deeds.find((d) => d.at === at);
  const manage = deed?.owner === you && view.turn === you && ['roll', 'buy', 'end', 'debt'].includes(view.phase);
  const debt = view.phase === 'debt';
  const cash = view.seats.find((s) => s.id === you)?.cash ?? 0;
  const group = groupOf(at).map((i) => view.deeds.find((d) => d.at === i));
  const whole = group.every((d) => d?.owner === deed?.owner);
  const built = group.some((d) => (d?.houses ?? 0) > 0);
  const act = (type: 'build' | 'sell' | 'pledge' | 'redeem') => void send({ type, at });
  return (
    <Sheet title={lotName(at)} onClose={onClose}>
      {'price' in lot ? (
        <>
          <p>
            {lot.type === 'city' && `${t(`stLand.${lot.group}` as MessageKey)}. `}
            {deed ? t('stOwner', { name: nameOf(deed.owner) }) : t('stFree', { n: lot.price })}
            {deed?.pledged && ` ${t('stPledged')}`}
          </p>
          <table className="beanPrices tabular">
            <tbody>
              {lot.type === 'city' &&
                [0, 1, 2, 3, 4, 5].map((houses) => (
                  <tr key={houses} className={deed && !deed.pledged && deed.houses === houses ? 'now' : ''}>
                    <th>{houses === 0 ? t('stRent') : houses === HOTEL ? t('stHotel') : t('stHouses', { n: houses })}</th>
                    <td>{number(cityRent(at, houses, houses === 0 && !!deed && whole))}</td>
                  </tr>
                ))}
              {lot.type === 'station' &&
                [1, 2, 3, 4].map((n) => (
                  <tr key={n}>
                    <th>{t('stStations', { n })}</th>
                    <td>{number(stationRent(n))}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="small muted">{t(lot.type === 'city' ? 'stCityText' : lot.type === 'works' ? 'stWorksText' : 'stStationText', { n: housePrice(at) })}</p>
          {manage && (
            <>
              {lot.type === 'city' && !debt && (
                <Button main busy={busy || !whole || deed.houses >= HOTEL || cash < housePrice(at) || group.some((d) => d?.pledged)} onClick={() => act('build')}>
                  {t(deed.houses === 4 ? 'stBuildHotel' : 'stBuild', { n: housePrice(at) })}
                </Button>
              )}
              {deed.houses > 0 && (
                <Button busy={busy} onClick={() => act('sell')}>
                  {t('stSell', { n: housePrice(at) / 2 })}
                </Button>
              )}
              {!deed.pledged && !built && (
                <Button busy={busy} onClick={() => act('pledge')}>
                  {t('stPledge', { n: pledgeOf(at) })}
                </Button>
              )}
              {deed.pledged && !debt && (
                <Button busy={busy || cash < redeemOf(at)} onClick={() => act('redeem')}>
                  {t('stRedeem', { n: redeemOf(at) })}
                </Button>
              )}
              {problem && <p role="alert">{problem === 'illegal' ? t('stBad') : t(`error.${problem}`)}</p>}
            </>
          )}
        </>
      ) : (
        <p>{t(`stText.${lot.type}` as MessageKey)}</p>
      )}
    </Sheet>
  );
}

function Mine({ view, onPick, onClose }: { view: StreetsView; onPick: (at: number) => void; onClose: () => void }) {
  const { t, number } = useI18n();
  const { you } = useTable();
  const lotName = useLotName();
  const deeds = view.deeds.filter((d) => d.owner === you).sort((a, b) => a.at - b.at);
  const seat = view.seats.find((s) => s.id === you)!;
  return (
    <Sheet title={t('stMine')} onClose={onClose}>
      <p className="tabular">{t('stWorth', { cash: number(seat.cash), worth: number(seat.worth) })}</p>
      {deeds.length === 0 && <p className="muted">{t('stNothing')}</p>}
      <div className="lotList">
        {deeds.map((deed) => (
          <Press kind="side" key={deed.at} onClick={() => onPick(deed.at)}>
            <LotLabel at={deed.at} name={lotName(deed.at)} />
            <span className="small muted">
              {deed.pledged ? t('stPledged') : deed.houses === HOTEL ? t('stHotel') : deed.houses > 0 ? t('stHouses', { n: deed.houses }) : ''}
            </span>
          </Press>
        ))}
      </div>
    </Sheet>
  );
}

function LotLabel({ at, name }: { at: number; name: string }) {
  const lot = LOTS[at]!;
  return (
    <span className="lotLabel">
      <span className="swatch" style={{ background: lot.type === 'city' ? GROUP_COLORS[lot.group] : 'var(--piece)' }} />
      {name}
    </span>
  );
}

function DealText({ offer }: { offer: StreetsView['offers'][number] }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  const lotName = useLotName();
  const text = (deal: StreetsDeal) => [...(deal.cash > 0 ? [t('stCash', { n: number(deal.cash) })] : []), ...deal.lots.map(lotName)].join(', ') || t('bnNothing');
  return (
    <span className="dealText">
      <strong>{nameOf(offer.from)}</strong> {text(offer.give)} <span className="muted">{t('bnFor')}</span> <strong>{nameOf(offer.to)}</strong> {text(offer.want)}
    </span>
  );
}

function DealSheet({ view, onClose }: { view: StreetsView; onClose: () => void }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy, problem } = useTable();
  const lotName = useLotName();
  // Wer nicht dran ist, handelt mit der Person am Zug.
  const partners = view.seats.filter((s) => s.id !== you && !s.out && (view.turn === you || s.id === view.turn));
  const [to, setTo] = useState(partners[0]?.id ?? '');
  const [give, setGive] = useState<StreetsDeal>({ cash: 0, lots: [] });
  const [want, setWant] = useState<StreetsDeal>({ cash: 0, lots: [] });
  useEffect(() => setWant({ cash: 0, lots: [] }), [to]);
  const lotsOf = (id: string) => view.deeds.filter((d) => d.owner === id && groupOf(d.at).every((at) => !view.deeds.find((x) => x.at === at)?.houses)).map((d) => d.at);
  const cashOf = (id: string) => view.seats.find((s) => s.id === id)?.cash ?? 0;
  const half = (title: string, id: string, deal: StreetsDeal, set: (deal: StreetsDeal) => void) => (
    <fieldset className="dealHalf">
      <legend>{title}</legend>
      <label className="field">
        <span className="tabular">{t('stCash', { n: number(deal.cash) })}</span>
        <input type="range" min={0} max={cashOf(id)} step={10} value={deal.cash} onChange={(event) => set({ ...deal, cash: Number(event.target.value) })} />
      </label>
      <div className="lotList">
        {lotsOf(id).map((at) => {
          const on = deal.lots.includes(at);
          return (
            <Press kind="side" key={at} aria-pressed={on} onClick={() => set({ ...deal, lots: on ? deal.lots.filter((x) => x !== at) : [...deal.lots, at] })}>
              <LotLabel at={at} name={lotName(at)} />
            </Press>
          );
        })}
      </div>
    </fieldset>
  );
  if (partners.length === 0) return null;
  return (
    <Sheet title={t('stTrade')} onClose={onClose}>
      {partners.length > 1 && <Choice label={t('stWith')} value={to} onChange={setTo} options={partners.map((p) => ({ value: p.id, label: nameOf(p.id) }))} />}
      {half(t('bnYouGive'), you, give, setGive)}
      {half(t('stTheyGive', { name: nameOf(to) }), to, want, setWant)}
      {problem && <p role="alert">{t('stBad')}</p>}
      <Button main busy={busy || give.cash + give.lots.length + want.cash + want.lots.length === 0} onClick={() => void send({ type: 'offer', to, give, want }).then((result) => result || onClose())}>
        {t('bnSend')}
      </Button>
    </Sheet>
  );
}
