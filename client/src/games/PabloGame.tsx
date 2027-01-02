import { ArrowsLeftRight, Cards, Check, Coins, HandCoins, Hammer, HouseLine, Megaphone, Printer, Tag } from '@phosphor-icons/react';
import { useState } from 'react';
import { houseCost, houseColor, PABLO_PRESS, PABLO_ROLES, razeCost, type PabloHouse, type PabloRole, type PabloSeatView, type PabloView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';
import { Fly } from './Fly.tsx';
import { HatSign, House, RoleFace } from './PabloArt.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import './pablo.css';

/** Was gerade angetippt ist: ein Haus bei jemandem, eine Karte der Hand oder eine Rolle. */
type Focus = { at: string; house: PabloHouse; slot?: number } | { role: PabloRole } | null;
const HAND = 'hand';

export function PabloGame({ view }: { view: PabloView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [focus, setFocus] = useState<Focus>(null);
  /** Gaukler, Schatten und Langfinger wählen in einem eigenen Blatt. */
  const [asking, setAsking] = useState(false);
  const mine = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const acting = view.phase === 'play' && myTurn;
  const ended = useRoundNote(view, view.winners);
  const naming = acting && view.power && !view.drawn && (view.role === 'shadow' || view.role === 'thief');
  const nameable = naming ? PABLO_ROLES.filter((r) => r !== 'shadow' && (view.role === 'shadow' || (r !== 'thief' && r !== view.silenced))) : [];
  const house = focus && 'house' in focus ? focus : null;
  const inHand = house?.at === HAND && view.hand.includes(house.house) ? house.house : null;
  const canBuild = acting && inHand !== null && view.builds > 0 && !mine!.row.includes(inHand) && mine!.coins >= houseCost(inHand);
  const razing = acting && view.role === 'wrecker' && view.power && house && house.at !== HAND && house.at !== you ? house : null;
  const razeFor = razing && view.seats.some((s) => s.id === razing.at && s.row.includes(razing.house)) ? razeCost(razing.house) : null;
  const act = (move: unknown) => void send(move).then((problem) => problem || setFocus(null));
  const look = (at: string) => (next: PabloHouse, slot = 0) => setFocus(house?.at === at && house.house === next && (house.slot ?? 0) === slot ? null : { at, house: next, slot });

  const picked = focus && 'role' in focus && (view.pool ?? nameable).includes(focus.role) ? focus.role : null;

  const note =
    view.result === 'left'
      ? t('pbLeft')
      : ended ??
        (view.phase === 'draft'
          ? t(myTurn ? (view.drop ? 'pbDrop' : 'pbPick') : 'pbPicks', { name: nameOf(view.turn!) })
          : view.role && !myTurn
            ? t('pbTurnOf', { name: nameOf(view.turn!), role: t(`pbRole.${view.role}`) })
            : view.drawn
              ? t('pbKeep')
              : naming
                ? t(view.role === 'shadow' ? 'pbNameSilence' : 'pbNameRob')
                : t(view.took ? (view.builds > 0 ? 'pbTurnBuild' : 'pbTurnEnd') : 'pbTurnTake'));

  return (
    <>
      <ul className="pabloSeats">
        {fromYou(view.seats, you).map((seat) => (
          <Street key={seat.id} seat={seat} view={view} focus={house?.at === seat.id ? house.house : null} onLook={look(seat.id)} />
        ))}
      </ul>
      <section className="pabloMiddle">
        <p className="pabloHead small muted tabular">
          <span>{t('pbRound', { n: view.round })}</span>
          {view.first && view.phase !== 'done' && <strong>{t('pbLast')}</strong>}
          <span>{t('pbDeck', { n: view.deck })}</span>
        </p>
        {view.pool ? (
          <Pool roles={view.pool} picked={picked} onPick={(role) => setFocus({ role })} />
        ) : (
          view.phase === 'play' && <Calls view={view} chosen={focus && 'role' in focus ? focus.role : null} onLook={(role) => setFocus({ role })} />
        )}
        {view.phase === 'done' ? <Sums view={view} /> : <p className="pabloInfo small">{info()}</p>}
      </section>
      {mine && (
        <section className="pabloOwn" aria-label={t('you')}>
          <Bubble id={you} />
          <p className="pabloMine small tabular">
            <Avatar seed={memberOf(you)?.avatar ?? 'leer'} size={28} />
            {view.hat === you && <HatSign />}
            <strong>{nameOf(you)}</strong>
            {view.mine.map((role) => (
              <span key={role} className="pabloMe">
                <RoleFace role={role} />
                {t(`pbRole.${role}`)}
              </span>
            ))}
            <Purse seat={mine} />
          </p>
          <Row houses={mine.row} goal={view.goal} chosen={house?.at === you ? house.house : null} onLook={look(you)} />
          {view.phase !== 'done' && <div className="pabloHand" data-at={you}>
            {(view.drawn ?? view.hand).map((h, i) => (
              <Press
                kind="play"
                key={`${view.drawn ? 'neu' : 'hand'}${h}${i}`}
                className={`${!view.drawn && inHand === h && house?.slot === i ? 'chosen' : ''}${view.drawn ? ' fresh' : ''}`}
                disabled={busy && !!view.drawn}
                aria-pressed={view.drawn ? undefined : inHand === h && house?.slot === i}
                onClick={() => (view.drawn ? act({ type: 'keep', house: h }) : look(HAND)(h, i))}
              >
                <Fly from="pile" gap={0.06}>
                  <House house={h} />
                </Fly>
                <span className="pabloName">{t(`pbHouse.${h}`)}</span>
              </Press>
            ))}
          </div>}
        </section>
      )}
      <Status turn={view.turn} note={note} />
      {view.pool && (
        <div className="actions">
          <Button main busy={busy || picked === null} onClick={() => act({ type: 'pick', role: picked })}>
            {t(view.drop ? 'pbDropRole' : 'pbTakeRole')}
          </Button>
        </div>
      )}
      {acting && !view.drawn && (
        <div className="actions">
          {!view.took && <Round icon={Coins} label={t('pbTakeCoins')} main busy={busy} onClick={() => act({ type: 'coins' })} />}
          {!view.took && <Round icon={Cards} label={t('pbTakeCards')} main busy={busy} onClick={() => act({ type: 'cards' })} />}
          {view.took && view.builds > 0 && <Round icon={HouseLine} label={t('pbBuild')} main busy={busy} off={!canBuild} onClick={() => act({ type: 'build', house: inHand })} />}
          {naming && <Round icon={Megaphone} label={t('pbNameRole')} main busy={busy} onClick={() => setAsking(true)} />}
          {view.income > 0 && <Round icon={HandCoins} label={t('pbIncome', { n: view.income })} busy={busy} onClick={() => act({ type: 'income' })} />}
          {view.role === 'juggler' && view.power && <Round icon={ArrowsLeftRight} label={t('pbSwap')} busy={busy} onClick={() => setAsking(true)} />}
          {view.role === 'wrecker' && view.power && <Round icon={Hammer} label={t('pbRaze')} busy={busy} off={razeFor === null || mine!.coins < razeFor} onClick={() => act({ type: 'raze', id: razing!.at, house: razing!.house })} />}
          {view.press && <Round icon={Printer} label={t('pbPress')} busy={busy} off={mine!.coins < PABLO_PRESS.cost} onClick={() => act({ type: 'press' })} />}
          {view.flea && <Round icon={Tag} label={t('pbFlea')} busy={busy} off={inHand === null} onClick={() => act({ type: 'flea', house: inHand })} />}
          {view.took && <Round icon={Check} label={t('pbEnd')} main={view.builds === 0} busy={busy} onClick={() => act({ type: 'end' })} />}
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
      {asking && acting && view.power && view.role === 'juggler' && <Juggle view={view} onClose={() => setAsking(false)} />}
      {asking && naming && (
        <Sheet title={t(`pbRole.${view.role!}`)} onClose={() => setAsking(false)}>
          <p>{t(view.role === 'shadow' ? 'pbNameSilence' : 'pbNameRob')}</p>
          <Pool roles={nameable} picked={picked} onPick={(role) => setFocus({ role })} />
          <p className="pabloInfo small">{picked && info()}</p>
          <Button
            main
            busy={busy || picked === null}
            onClick={() => {
              act({ type: 'name', role: picked });
              setAsking(false);
            }}
          >
            {t('pbNameRole')}
          </Button>
        </Sheet>
      )}
    </>
  );

  function info(): string {
    if (focus && 'role' in focus) return `${t(`pbRole.${focus.role}`)}: ${t(`pbRoleText.${focus.role}`)}`;
    if (!house) return t('pbInfo');
    const color = houseColor(house.house);
    const text = color === 's' ? t(`pbText.${house.house}` as MessageKey) : t(`pbColor.${color}`);
    const cost = razing && razeFor !== null ? t('pbRazeFor', { n: razeFor }) : t('pbCost', { n: houseCost(house.house) });
    return `${t(`pbHouse.${house.house}`)}, ${cost}. ${text}`;
  }

  /** Straße einer anderen Person in einer Zeile. */
  function Street({ seat, view, focus, onLook }: { seat: PabloSeatView; view: PabloView; focus: PabloHouse | null; onLook: (house: PabloHouse) => void }) {
    const member = memberOf(seat.id);
    const active = view.turn === seat.id || view.winners.includes(seat.id);
    return (
      <li className={`pabloStreet member${active ? ' active' : ''}${member?.connected ? '' : ' away'}`}>
        <span className="seat" data-at={seat.id}>
          <Avatar seed={member?.avatar ?? 'leer'} frame={member?.frame} size={36} />
          {view.hat === seat.id && <HatSign />}
          <Bubble id={seat.id} />
        </span>
        <span className="pabloWho">
          <span className="name">
            <PersonName admin={member?.admin} friend={member?.friend}>{nameOf(seat.id)}</PersonName>
          </span>
          <Purse seat={seat} />
        </span>
        <Row houses={seat.row} goal={view.goal} chosen={focus} onLook={onLook} />
      </li>
    );
  }

  function Purse({ seat }: { seat: PabloSeatView }) {
    return (
      <span className="pabloPurse small muted tabular" role="img" aria-label={t('pbHolds', { coins: seat.coins, cards: seat.cards })}>
        <Coins size={16} aria-hidden />
        {number(seat.coins)}
        <Cards size={16} aria-hidden />
        {number(seat.cards)}
      </span>
    );
  }

  function Row({ houses, goal, chosen, onLook }: { houses: PabloHouse[]; goal: number; chosen: PabloHouse | null; onLook: (house: PabloHouse) => void }) {
    return (
      <div className="pabloRow">
        {houses.map((h) => (
          <Press kind="play" key={h} className={chosen === h ? 'chosen' : ''} aria-pressed={chosen === h} onClick={() => onLook(h)}>
            <House house={h} />
          </Press>
        ))}
        {Array.from({ length: Math.max(0, goal - houses.length) }, (_, i) => (
          <span key={i} className="pabloPlot" />
        ))}
      </div>
    );
  }
}

/** Rollen zur Wahl. Antippen zeigt, was die Rolle kann, ein Knopf bestätigt. */
function Pool({ roles, picked, onPick }: { roles: PabloRole[]; picked: PabloRole | null; onPick: (role: PabloRole) => void }) {
  const { t } = useI18n();
  return (
    <div className="pabloPool">
      {roles.map((role) => (
        <Press kind="play" key={role} className={role === picked ? 'slip chosen' : 'slip'} aria-pressed={role === picked} onClick={() => onPick(role)}>
          <RoleFace role={role} />
          <span className="small">{t(`pbRole.${role}`)}</span>
        </Press>
      ))}
    </div>
  );
}

/** Die acht Rollen in ihrer Reihenfolge. Wer sich gemeldet hat, steht darunter. */
function Calls({ view, chosen, onLook }: { view: PabloView; chosen: PabloRole | null; onLook: (role: PabloRole) => void }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  return (
    <ol className="pabloCalls">
      {PABLO_ROLES.map((role) => {
        const call = view.called.find((c) => c.role === role);
        const out = view.open.includes(role) || view.silenced === role;
        const marks = [view.silenced === role && t('pbSilenced'), view.robbed === role && t('pbRobbed'), view.open.includes(role) && t('pbOpen')].filter(Boolean);
        return (
          <li key={role} className={`${view.role === role ? 'now ' : ''}${out || call?.id === null ? 'out ' : ''}${chosen === role ? 'chosen' : ''}`}>
            <Press kind="play" aria-label={[t(`pbRole.${role}`), call?.id && nameOf(call.id), ...marks].filter(Boolean).join(', ')} onClick={() => onLook(role)}>
              <RoleFace role={role} />
              {view.robbed === role && <Coins className="robbed" size={16} weight="fill" aria-hidden />}
            </Press>
            <span className="pabloCaller">{call?.id ? nameOf(call.id) : out ? '–' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Juggle({ view, onClose }: { view: PabloView; onClose: () => void }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const [picked, setPicked] = useState<number[]>([]);
  const act = (move: unknown) => void send(move).then(onClose);
  return (
    <Sheet title={t('pbRole.juggler')} onClose={onClose}>
      <p>{t('pbSwapWith')}</p>
      <div className="pabloSwap">
        {view.seats
          .filter((s) => s.id !== you)
          .map((s) => (
            <Button key={s.id} busy={busy} onClick={() => act({ type: 'swap', id: s.id })}>
              {nameOf(s.id)}, {t('pbCards', { n: s.cards })}
            </Button>
          ))}
      </div>
      {view.hand.length > 0 && (
        <>
          <p>{t('pbRedraw')}</p>
          <div className="pabloHand">
            {view.hand.map((h, i) => (
              <Press kind="play" key={`${h}${i}`} className={picked.includes(i) ? 'chosen' : ''} aria-pressed={picked.includes(i)} onClick={() => setPicked(picked.includes(i) ? picked.filter((p) => p !== i) : [...picked, i])}>
                <House house={h} />
                <span className="pabloName">{t(`pbHouse.${h}`)}</span>
              </Press>
            ))}
          </div>
          <Button main busy={busy || picked.length === 0} onClick={() => act({ type: 'redraw', houses: picked.map((i) => view.hand[i]!) })}>
            {t('pbRedrawDo', { n: picked.length })}
          </Button>
        </>
      )}
    </Sheet>
  );
}

function Sums({ view }: { view: PabloView }) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  const parts = ['houses', 'colors', 'full', 'extra', 'total'] as const;
  return (
    <table className="pabloSums tabular">
      <thead>
        <tr className="small">
          <td />
          {parts.map((p) => (
            <th key={p} scope="col">
              {t(`pbSum.${p}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[...view.seats]
          .sort((a, b) => (b.points?.total ?? 0) - (a.points?.total ?? 0))
          .map((s) => (
            <tr key={s.id} className={s.id === you ? 'total' : ''}>
              <th scope="row">{nameOf(s.id)}</th>
              {parts.map((p) => (
                <td key={p}>{p === 'total' ? <strong>{number(s.points?.[p] ?? 0)}</strong> : number(s.points?.[p] ?? 0)}</td>
              ))}
            </tr>
          ))}
      </tbody>
    </table>
  );
}
