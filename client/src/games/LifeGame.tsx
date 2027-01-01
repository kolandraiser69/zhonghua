import {
  Armchair, Baby, BookOpen, Briefcase, Camera, Clover, Coins, DiceFive, FlagBanner, HeartStraight, House, IdentificationCard, Question, Receipt, Signpost, Sword, TrendUp, type Icon,
} from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { COURSE_COST, KID_WORTH, LIFE_HOUSES, LIFE_JOBS, LIFE_SPOTS, LIFE_STOPS, LOAN_BACK, RISKS, SPIN, STUDY_COST, type LifeLog, type LifeSeat, type LifeType, type LifeView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { PointBoard, type Point } from './PointBoard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';
import './settle.css';

const ICONS: Record<LifeType, Icon> = {
  start: FlagBanner, pay: Coins, event: Question, kid: Baby, twins: Baby, raise: TrendUp, tax: Receipt, lucky: Clover, risk: DiceFive, memory: Camera, duel: Sword,
  job: Briefcase, wedding: HeartStraight, house: House, family: Signpost, course: Signpost, job2: BookOpen, end: Armchair,
};
const ROAD = LIFE_SPOTS.map((a) => a.next.map((n) => `M${a.x} ${a.y}L${LIFE_SPOTS[n]!.x} ${LIFE_SPOTS[n]!.y}`).join('')).join('');

/** Was ein Eintrag im Verlauf sagt. */
function useLifeText() {
  const { t } = useI18n();
  const { nameOf, memberOf } = useTable();
  const named = (id: string) => memberOf(id)?.name ?? nameOf(id);
  return (entry: LifeLog): string => {
    const values = { name: named(entry.id), n: entry.amount ?? 0, to: entry.to ? named(entry.to) : '', what: entry.what ?? 0 };
    if (entry.type === 'event') return `${values.name}: ${t(`lfEvent.${entry.what!}` as MessageKey, { n: values.n })}`;
    if (entry.type === 'job') return t('lfLog.job', { ...values, what: t(`lfJob.${entry.what!}` as MessageKey) });
    if (entry.type === 'house') return t('lfLog.house', { ...values, what: t(`lfHouse.${entry.what!}` as MessageKey) });
    if (entry.type === 'retire' && !entry.amount) return t('lfLog.retired', values);
    return t(`lfLog.${entry.type}`, values);
  };
}

export function LifeGame({ view }: { view: LifeView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const say = useLifeText();
  const [open, setOpen] = useState<string | null>(null);
  const [about, setAbout] = useState<LifeType | null>(null);
  useEffect(() => setAbout(null), [view.step]);
  const roundNote = useRoundNote(view, view.winners);
  const me = view.seats.find((s) => s.id === you);
  const mine = view.turn === you;
  const { ask, log } = view;
  // Alles seit der letzten Drehung gehört zusammen.
  const since = log.findLastIndex((x) => x.type === 'spin');
  const turned = log.slice(Math.max(0, since));
  const news = turned.length > 1 ? turned.slice(1).slice(-3) : turned;

  const points: Point[] = LIFE_SPOTS.map((spot, i) => {
    const Symbol = ICONS[spot.type];
    return {
      id: `s${i}`, x: spot.x, y: spot.y, label: t(`lfSpot.${spot.type}`), className: `lifeSpot on-${spot.type}${LIFE_STOPS.includes(spot.type) ? ' stop' : ''}`, selected: false, onClick: () => setAbout(about === spot.type ? null : spot.type),
      children: <Symbol aria-hidden />,
    };
  });
  for (const seat of view.seats) {
    const spot = LIFE_SPOTS[seat.at]!;
    const together = view.seats.filter((s) => s.at === seat.at);
    const k = together.indexOf(seat);
    const turned = together.length > 1 ? (k / together.length) * Math.PI * 2 : 0;
    const off = together.length > 1 ? 0.24 : 0;
    points.push({
      id: `p-${seat.id}`, x: spot.x + Math.sin(turned) * off, y: spot.y - Math.cos(turned) * off, size: together.length > 1 ? 0.56 : 0.72, slides: true, className: `lifePawn${view.turn === seat.id ? ' moving' : ''}`, label: `${nameOf(seat.id)}: ${t(`lfSpot.${spot.type}`)}`,
      children: (
        <svg viewBox="-17 -17 34 34" aria-hidden>
          <Token seat={seat.token} />
        </svg>
      ),
    });
  }
  const spot = me ? LIFE_SPOTS[me.at]!.type : 'start';
  const note = view.result === 'left' ? t('lfLeft') : (roundNote ?? (about ? t(`lfAbout.${about}`) : mine ? t(ask === null ? 'lfSpinNow' : ask === 'way' ? (`lfAsk.${spot}` as MessageKey) : `lfAsk.${ask}`) : null));

  return (
    <>
      <ul className="members compact">
        {[...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you).filter((s) => s.id !== you)].map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn ? view.turn === seat.id : view.winners.includes(seat.id)} mark={number(seat.final?.total ?? seat.cash)} onOpen={() => setOpen(seat.id)}>
            <svg className="seatToken" viewBox="-17 -17 34 34" aria-hidden>
              <Token seat={seat.token} />
            </svg>
          </Seat>
        ))}
      </ul>
      {view.result === 'finished' ? (
        <Finale seats={view.seats} />
      ) : (
        <div className="lifeStage">
          <PointBoard className="lifeBoard" label={t('lfBoard')} box={[-0.5, -0.5, 9, 10]} size={0.84} points={points}>
            <path className="lifeRoad" d={ROAD} />
          </PointBoard>
        </div>
      )}
      {view.phase !== 'done' && <div className="lifeNews">
        <Wheel key={view.round} value={view.spin} spins={view.spins} />
        <ol aria-label={t('stLogTitle')}>
          {news.length === 0 && <li className="muted">{t('lfBegin')}</li>}
          {news.map((entry) => (
            <li key={entry.n}>{say(entry)}</li>
          ))}
        </ol>
      </div>}
      <Status turn={view.turn} note={note} />
      {me && view.phase !== 'done' && (
        <div className={`actions lifeAsk${ask && mine ? ` ask-${ask}` : ''}`}>
          {mine && ask === null && (
            <Button main busy={busy} onClick={() => void send({ type: 'spin' })}>
              {t('lfSpin')}
            </Button>
          )}
          {mine && ask && <Ask view={view} me={me} />}
          {(!mine || ask === null) && <Round icon={IdentificationCard} label={t('lfMine')} onClick={() => setOpen(you)} />}
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
      {open && <LifeSheet seat={view.seats.find((s) => s.id === open) ?? null} onClose={() => setOpen(null)} />}
    </>
  );
}

function Ask({ view, me }: { view: LifeView; me: LifeSeat }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const { ask, offers } = view;
  const button = (key: string, label: string, move: unknown, small?: string, off = false) => (
    <Press key={key} kind="main" className="lifeCard" disabled={busy || off} onClick={() => void send(move)}>
      <strong>{label}</strong>
      {small && <span className="small">{small}</span>}
    </Press>
  );
  switch (ask) {
    case 'way': {
      const { type } = LIFE_SPOTS[me.at]!;
      const costs = type === 'start' ? [0, STUDY_COST] : type === 'course' ? [COURSE_COST, 0] : [0, 0];
      return <>{[0, 1].map((way) => button(String(way), t(`lfWay.${type}.${way}` as MessageKey), { type: 'way', way }, costs[way] ? t('lfCosts', { n: costs[way]! }) : t(`lfWayText.${type}.${way}` as MessageKey)))}</>;
    }
    case 'job':
      return (
        <>
          {offers.map((n) => button(String(n), t(`lfJob.${n}` as MessageKey), { type: 'pick', n }, t('lfSalary', { n: LIFE_JOBS[n]!.pay + me.salary - (me.job === null ? 0 : LIFE_JOBS[me.job]!.pay) })))}
          {me.job !== null && button('stay', t('lfStay'), { type: 'pick', n: null }, t(`lfJob.${me.job}` as MessageKey))}
        </>
      );
    case 'house':
      return (
        <>
          {offers.map((n) => button(String(n), t(`lfHouse.${n}` as MessageKey), { type: 'pick', n }, t('lfPrice', { n: LIFE_HOUSES[n]!.price, low: LIFE_HOUSES[n]!.low, high: LIFE_HOUSES[n]!.high })))}
          {button('rent', t('lfRent'), { type: 'pick', n: null }, t('lfRentText'))}
        </>
      );
    case 'wedding':
      return (
        <>
          {button('yes', t('lfWed'), { type: 'wed', yes: true }, t('lfWedText'))}
          {button('no', t('lfSingle'), { type: 'wed', yes: false }, t('lfSingleText'))}
        </>
      );
    case 'lucky':
      return (
        <div className="lifeNumbers">
          {Array.from({ length: SPIN }, (_, i) => i + 1).map((n) => (
            <Press key={n} kind="round" disabled={busy || !offers.includes(n)} aria-pressed={me.lucky === n} onClick={() => void send({ type: 'pick', n })}>
              {number(n)}
            </Press>
          ))}
        </div>
      );
    case 'risk':
      return <>{RISKS.map((n) => button(String(n), n === 0 ? t('lfRiskNone') : number(n), { type: 'pick', n }, n === 0 ? undefined : t('lfStake'), n > me.cash))}</>;
    case 'duel':
      return <>{view.seats.filter((s) => s.id !== you).map((s) => button(s.id, nameOf(s.id), { type: 'duel', id: s.id }))}</>;
    default:
      return null;
  }
}

/** Glücksrad mit zehn Feldern. Dreht sich nur nach einer neuen Drehung. */
function Wheel({ value, spins }: { value: number | null; spins: number }) {
  const { t, number } = useI18n();
  const angle = (n: number) => -((n - 1) * 360) / SPIN;
  const turn = value === null ? 0 : angle(value) - spins * 360;
  return (
    <svg className="lifeWheel" viewBox="-50 -56 100 106" role="img" aria-label={value === null ? t('lfWheel') : t('lfSpun', { n: number(value) })}>
      <g style={{ rotate: `${turn}deg` }}>
        <circle r="47" fill="var(--piece)" stroke="var(--edge)" />
        {Array.from({ length: SPIN }, (_, i) => (
          <g key={i} transform={`rotate(${i * 36})`}>
            {i % 2 === 0 && <path d="M0 0-14.500-44.700A47 47 0 0 1 14.500-44.700Z" fill="var(--back)" opacity=".45" />}
            <text y="-29" textAnchor="middle" fontSize="19" fontWeight="600" fill="var(--ink)">
              {i + 1}
            </text>
          </g>
        ))}
        <circle r="7" fill="var(--ink)" />
      </g>
      <path d="M0-40-7-55H7Z" fill="var(--red)" stroke="var(--piece)" strokeWidth="1.500" />
    </svg>
  );
}

function LifeSheet({ seat, onClose }: { seat: LifeSeat | null; onClose: () => void }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  if (!seat) return null;
  const rows: [MessageKey, string][] = [
    ['lfRow.cash', number(seat.cash)],
    ['lfRow.job', seat.job === null ? t('lfNoJob') : `${t(`lfJob.${seat.job}` as MessageKey)}, ${number(seat.salary)}`],
    ['lfRow.home', seat.house === null ? t('lfRented') : t(`lfHouse.${seat.house}` as MessageKey)],
    ['lfRow.partner', t(seat.partner ? 'lfYes' : 'lfNo')],
    ['lfRow.kids', number(seat.kids)],
    ['lfRow.memories', number(seat.memories)],
    ['lfRow.lucky', seat.lucky === null ? t('lfNo') : number(seat.lucky)],
    ['lfRow.loans', seat.loans === 0 ? t('lfNo') : number(seat.loans * LOAN_BACK)],
  ];
  return (
    <Sheet title={nameOf(seat.id)} onClose={onClose}>
      <table className="beanPrices tabular">
        <tbody>
          {rows.map(([key, value]) => (
            <tr key={key}>
              <th>{t(key)}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">{t('lfSheetText', { kid: KID_WORTH })}</p>
    </Sheet>
  );
}

function Finale({ seats }: { seats: readonly LifeSeat[] }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  const sorted = seats.toSorted((a, b) => b.final!.total - a.final!.total);
  const parts = ['cash', 'home', 'kids', 'memories', 'loans'] as const;
  const value = (s: LifeSeat, part: (typeof parts)[number]) => (part === 'cash' ? s.cash : part === 'home' ? s.final!.house : part === 'loans' ? -s.final!.loans : s.final![part]);
  return (
    <div className="lifeFinale">
      {sorted.map((s) => (
        <section key={s.id}>
          <h2>
            <svg className="seatToken" viewBox="-17 -17 34 34" aria-hidden>
              <Token seat={s.token} />
            </svg>
            <span>{nameOf(s.id)}</span>
            <strong className="tabular">{number(s.final!.total)}</strong>
          </h2>
          <p className="small muted tabular">{parts.filter((p) => value(s, p) !== 0).map((p) => `${t(`lfRow.${p}`)} ${number(value(s, p))}`).join(', ')}</p>
        </section>
      ))}
    </div>
  );
}
