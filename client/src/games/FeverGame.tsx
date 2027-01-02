import { ArrowsClockwise, ArrowsDownUp, Check, Coins, Flag, ListNumbers, Scroll, Trash, Wrench } from '@phosphor-icons/react';
import { useState, type ReactNode } from 'react';
import {
  FEVER_CHARMS, FEVER_CRAFT, FEVER_CRAFT_MAX, FEVER_KINDS, FEVER_SCROLL, FEVER_SLOTS, FEVER_STEPS, feverBase, feverGoal, feverHand, feverRank, feverRefund,
  type FeverCard, type FeverOwned, type FeverView,
} from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Confirm, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { CharmArt } from './CharmArt.tsx';
import { CardHand, FrenchCard } from './DeckCard.tsx';
import { Fly } from './Fly.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { clock } from './useDraft.ts';
import { Status, useRemaining, useTable } from './useTable.tsx';
import './cardgames.css';
import './fever.css';

type Mine = NonNullable<FeverView['mine']>;
const SUITS = 'shcd';

/** Eine Karte, vergoldet oder mit Jade auch mit ihrer Marke. */
const Face = ({ card }: { card: FeverCard }) => (
  <span className={card.mark ? `feverCard ${card.mark}` : 'feverCard'}>
    <FrenchCard card={card.face} />
  </span>
);

export function FeverGame({ view }: { view: FeverView }) {
  const { t, number } = useI18n();
  const { you, memberOf } = useTable();
  const { mine } = view;
  const left = useRemaining(view.until);
  const all = view.stages * FEVER_STEPS;
  const seat = view.seats.find((s) => s.id === you);
  const ended = useRoundNote(view, view.winners);
  const active = mine && view.phase === 'run' && mine.stage !== 'out' && mine.stage !== 'won';
  const note =
    view.phase === 'done'
      ? view.winners.length > 0
        ? ended
        : t('fvNobody')
      : mine?.stage === 'won'
        ? t('fvWon')
        : mine?.stage === 'out'
          ? t('fvOut', { n: seat!.hurdle + 1 })
          : memberOf(you)?.role === 'player'
            ? t('nextRoundOnly')
            : t('fvWait');
  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).map((s) => (
          <Seat key={s.id} id={s.id} active={view.winners.includes(s.id)} faded={s.stage === 'out'} mark={`${number(s.hurdle)}/${number(all)}`} />
        ))}
      </ul>
      {active ? <Desk key={`${view.round}`} view={view} mine={mine} hurdle={seat!.hurdle} left={left} /> : (
        <>
          <section className="feverRest">
            {left !== null && <p className="muted tabular">{clock(left)}</p>}
            {mine?.stage === 'out' && mine.last && view.phase === 'run' && <LastHand mine={mine} />}
            <Ranks view={view} all={all} />
          </section>
          <Status turn={null} note={note} />
          <RoundNext done={view.phase === 'done'} />
        </>
      )}
    </>
  );
}

function Desk({ view, mine, hurdle, left }: { view: FeverView; mine: Mine; hurdle: number; left: number | null }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const [chosen, setChosen] = useState<number[]>([]);
  const [bySuit, setBySuit] = useState(false);
  const [open, setOpen] = useState<'hands' | 'stop' | FeverOwned | null>(null);
  const pool = mine.stage === 'craft' ? mine.shown : mine.hand;
  const picked = pool.filter((c) => chosen.includes(c.id));
  const ids = picked.map((c) => c.id);
  const goal = feverGoal(hurdle);
  const trial = hurdle % FEVER_STEPS === FEVER_STEPS - 1 ? view.trials[Math.floor(hurdle / FEVER_STEPS)]! : null;
  const coming = view.trials[Math.floor(hurdle / FEVER_STEPS)]!;
  const max = mine.stage === 'craft' ? FEVER_CRAFT_MAX[mine.crafting!] : 5;
  const order = (a: FeverCard, b: FeverCard) => (bySuit ? SUITS.indexOf(a.face[1]!) - SUITS.indexOf(b.face[1]!) : 0) || feverRank(b) - feverRank(a) || SUITS.indexOf(a.face[1]!) - SUITS.indexOf(b.face[1]!);
  const act = (move: unknown) => void send(move).then((problem) => problem || setChosen([]));
  const tap = (id: number) =>
    setChosen((old) => {
      const now = old.filter((c) => pool.some((card) => card.id === c));
      return now.includes(id) ? now.filter((c) => c !== id) : max === 1 ? [id] : now.length < max ? [...now, id] : now;
    });
  const kind = mine.stage === 'play' && picked.length > 0 ? feverHand(picked).kind : null;
  const base = kind && feverBase(kind, mine.levels[kind]);
  const barred = kind !== null && ((trial === 'five' && picked.length !== 5) || (trial === 'fresh' && mine.kinds.includes(kind)));

  return (
    <>
      <section className="feverGoal tabular">
        <p>
          <strong>{t('fvHurdle', { n: hurdle + 1, of: view.stages * FEVER_STEPS })}</strong>
          <span className="feverCoins" role="img" aria-label={t('fvCoins', { n: mine.coins })}>
            {left !== null && <span className="muted">{clock(left)}</span>}
            <Coins size={18} aria-hidden /> {number(mine.coins)}
          </span>
        </p>
        <div className="feverBar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(goal, mine.score)} aria-label={t('fvGoal', { n: goal })}>
          <i style={{ scale: `${mine.stage === 'play' ? Math.min(1, mine.score / goal) : 0} 1` }} />
        </div>
        <p className="small">
          <span>{mine.stage === 'play' ? t('fvScore', { n: number(mine.score), goal: number(goal) }) : t('fvGoal', { n: number(goal) })}</span>
          <span className={trial ? 'feverTrial' : 'muted'}>{trial ? t(`fvTrial.${trial}`) : t('fvSoon', { text: t(`fvTrial.${coming}`) })}</span>
        </p>
      </section>
      <Charms charms={mine.charms} worked={mine.stage === 'play' ? (mine.last?.worked ?? []) : []} onOpen={setOpen} />
      {mine.stage === 'shop' ? (
        <Shop mine={mine} act={act} />
      ) : mine.stage === 'craft' ? (
        <section className="feverStage">
          <h3>{t(`fvCraft.${mine.crafting!}`)}</h3>
          <p className="small muted">{t(`fvCraftText.${mine.crafting!}`)}</p>
        </section>
      ) : (
        <section className="feverStage">{mine.last ? <LastHand mine={mine} /> : <p className="muted small">{t('fvStart')}</p>}</section>
      )}
      {mine.stage !== 'shop' && (
        <CardHand
          deal={`${view.round}-${hurdle}-${mine.stage}`}
          size={pool.length > 8 ? 35 : 40}
          cards={[...pool].sort(order).map((card) => ({ slot: String(card.id), face: <Face card={card} />, picked: ids.includes(card.id), onClick: () => tap(card.id) }))}
        />
      )}
      <Status
        turn={null}
        note={
          mine.stage === 'play'
            ? kind && base
              ? barred && trial
                ? t(`fvTrial.${trial}`)
                : `${t(`fvKind.${kind}`)}: ${number(base.points)} × ${number(base.factor)}`
              : t('fvChoose')
            : mine.stage === 'shop' && mine.gain
              ? t('fvGain', { n: mine.gain.pay + mine.gain.rest + mine.gain.interest + mine.gain.coin, pay: mine.gain.pay, rest: mine.gain.rest, interest: mine.gain.interest })
              : ''
        }
      />
      {mine.stage === 'play' && (
        <div className="actions">
          <Round icon={Check} label={t('fvPlay', { n: mine.plays })} main busy={busy} off={picked.length === 0 || barred} onClick={() => act({ type: 'play', cards: ids })} />
          <Round icon={Trash} label={t('fvToss', { n: mine.tosses })} busy={busy} off={picked.length === 0 || mine.tosses === 0} onClick={() => act({ type: 'toss', cards: ids })} />
          <Round icon={ArrowsDownUp} label={t('fvSort')} onClick={() => setBySuit(!bySuit)} />
          <Round icon={ListNumbers} label={t('fvHands')} onClick={() => setOpen('hands')} />
        </div>
      )}
      {mine.stage === 'shop' && (
        <div className="actions">
          <Round icon={Check} label={t('fvGo')} main busy={busy} onClick={() => act({ type: 'go' })} />
          <Round icon={ArrowsClockwise} label={t('fvReroll', { n: mine.shop!.reroll })} busy={busy} off={mine.coins < mine.shop!.reroll} onClick={() => act({ type: 'reroll' })} />
          <Round icon={ListNumbers} label={t('fvHands')} onClick={() => setOpen('hands')} />
        </div>
      )}
      {mine.stage === 'craft' && (
        <div className="actions">
          <Button main busy={busy} onClick={() => act({ type: 'craft', cards: ids })}>
            {t(picked.length > 0 ? 'fvTake' : 'fvSkip')}
          </Button>
        </div>
      )}
      {open === 'hands' && (
        <Sheet title={t('fvHands')} onClose={() => setOpen(null)}>
          <table className="feverHands tabular">
            <tbody>
              {[...FEVER_KINDS].reverse().map((k) => {
                const { points, factor } = feverBase(k, mine.levels[k]);
                return (
                  <tr key={k}>
                    <th scope="row">{t(`fvKind.${k}`)}</th>
                    <td className="muted small">{mine.levels[k] > 1 ? t('fvLevel', { n: mine.levels[k] }) : ''}</td>
                    <td>{number(points)} × {number(factor)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Button onClick={() => setOpen('stop')}>
            <Flag size={20} aria-hidden /> {t('fvStop')}
          </Button>
        </Sheet>
      )}
      {open === 'stop' && <Confirm title={t('fvStop')} text={t('fvStopText')} action={t('fvStop')} onConfirm={() => act({ type: 'stop' })} onClose={() => setOpen(null)} />}
      {open !== null && typeof open === 'object' && (
        <Sheet title={t(`fvCharm.${open.id}`)} onClose={() => setOpen(null)}>
          <div className="feverBig slip">
            <CharmArt charm={open.id} />
          </div>
          <p>{t(`fvCharmText.${open.id}`)}{open.id === 'bamboo' ? ` (+${number(open.n)})` : ''}</p>
          <Button
            busy={busy || mine.stage === 'craft'}
            onClick={() => {
              act({ type: 'sell', charm: open.id });
              setOpen(null);
            }}
          >
            {t('fvSell', { n: feverRefund(open.id) })}
          </Button>
        </Sheet>
      )}
    </>
  );
}

function Charms({ charms, worked, onOpen }: { charms: FeverOwned[]; worked: readonly string[]; onOpen: (charm: FeverOwned) => void }) {
  const { t } = useI18n();
  return (
    <div className="feverCharms" role="group" aria-label={t('fvCharms')}>
      {charms.map((charm) => (
        <Press kind="play" key={charm.id} className={worked.includes(charm.id) ? 'slip worked' : 'slip'} onClick={() => onOpen(charm)}>
          <CharmArt charm={charm.id} />
          <span className="feverName">{t(`fvCharm.${charm.id}`)}</span>
        </Press>
      ))}
      {Array.from({ length: FEVER_SLOTS - charms.length }, (_, i) => (
        <span key={i} className="feverSlot" />
      ))}
    </div>
  );
}

/** Die zuletzt gespielte Hand. Was gezählt hat, steht höher. */
function LastHand({ mine }: { mine: Mine }) {
  const { t, number } = useI18n();
  const last = mine.last!;
  return (
    <div className="feverLast" aria-live="polite">
      <div key={last.n} className="feverPlayed">
        {[...last.cards].sort((a, b) => feverRank(b) - feverRank(a)).map((card) => (
          <span key={card.id} className={last.scoring.includes(card.id) ? 'counts' : ''}>
            <Fly from="tap">
              <Face card={card} />
            </Fly>
          </span>
        ))}
      </div>
      <p className="tabular">
        <span className="muted small">{t(`fvKind.${last.kind}`)}</span> {number(last.points)} × {number(last.factor)} = <strong>{number(last.total)}</strong>
      </p>
    </div>
  );
}

function Shop({ mine, act }: { mine: Mine; act: (move: unknown) => void }) {
  const { t, number } = useI18n();
  const { busy } = useTable();
  const shop = mine.shop!;
  const full = mine.charms.length >= FEVER_SLOTS;
  const ware = (key: string, art: ReactNode, title: string, text: string, cost: number, move: unknown, off = false) => (
    <li key={key} className="slip">
      {art}
      <span className="feverWare">
        <strong>{title}</strong>
        <span className="small">{text}</span>
      </span>
      <Press kind="side" className="feverBuy tabular" aria-label={t('fvBuy', { n: cost })} disabled={busy || off || mine.coins < cost} onClick={() => act(move)}>
        <Coins size={18} aria-hidden /> {number(cost)}
      </Press>
    </li>
  );
  const sold = (key: string) => (
    <li key={key} className="feverSold small muted">
      {t('fvSold')}
    </li>
  );
  return (
    <section className="feverShop">
      <ul>
        {shop.charms.map((charm, i) =>
          charm ? ware(charm, <CharmArt charm={charm} />, t(`fvCharm.${charm}`), full ? t('fvFull') : t(`fvCharmText.${charm}`), FEVER_CHARMS[charm], { type: 'buy', charm }, full) : sold(`weg${i}`),
        )}
        {shop.scroll ? ware('scroll', <Scroll className="charmArt" aria-hidden />, t('fvScroll'), t('fvScrollText', { kind: t(`fvKind.${shop.scroll}`) }), FEVER_SCROLL, { type: 'scroll' }) : sold('scroll')}
        {shop.craft ? ware('craft', <Wrench className="charmArt" aria-hidden />, t(`fvCraft.${shop.craft}`), t(`fvCraftText.${shop.craft}`), FEVER_CRAFT, { type: 'workshop' }) : sold('craft')}
      </ul>
    </section>
  );
}

function Ranks({ view, all }: { view: FeverView; all: number }) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  return (
    <ol className="feverRanks tabular">
      {[...view.seats]
        .sort((a, b) => b.hurdle - a.hurdle || b.score - a.score)
        .map((s) => (
          <li key={s.id} className={s.id === you ? 'own' : ''}>
            <span className="name">{nameOf(s.id)}</span>
            <span>{t('fvDone', { n: s.hurdle, of: all })}</span>
            <span className="small muted">{t('fvBest', { n: number(s.best) })}</span>
            {s.charms.length > 0 && (
              <span className="feverWorn" role="img" aria-label={s.charms.map((c) => t(`fvCharm.${c}`)).join(', ')}>
                {s.charms.map((c) => (
                  <CharmArt key={c} charm={c} />
                ))}
              </span>
            )}
          </li>
        ))}
    </ol>
  );
}
