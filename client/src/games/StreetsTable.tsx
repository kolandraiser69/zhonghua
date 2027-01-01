import { LockKey } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cityRent, groupOf, HOTEL, LOTS, priceOf, stationRent, worksRent, type StreetsView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { calm } from '../theme.ts';
import { Tick } from './Fly.tsx';
import { Seat } from './Seat.tsx';
import { Dice, GROUP_COLORS, iconOf, place, useLotName } from './StreetsParts.tsx';
import { fromYou } from './TurnGame.tsx';
import { useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';

interface StreetsTableProps {
  view: StreetsView;
  /** Feld der Person am Zug. */
  at: number;
  say: (entry: StreetsView['log'][number]) => string;
  onOpen: (at: number) => void;
  /** Hinweis und Aktionen. */
  children: ReactNode;
}

/** Mietshaie am großen Bildschirm: Das Brett füllt die Seite, in seiner Mitte liegt alles andere. */
export function StreetsTable({ view, at, say, onOpen, children }: StreetsTableProps) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  const lotName = useLotName();
  const last = view.log.at(-1);
  const done = view.phase === 'done';
  return (
    <div className="streetTable">
      {LOTS.map((lot, i) => {
        const deed = view.deeds.find((d) => d.at === i);
        const owner = deed && view.seats.find((s) => s.id === deed.owner);
        const here = view.seats.filter((s) => !s.out && s.at === i);
        const Symbol = iconOf(i);
        const { column, row } = place(i);
        const rent = deed && !deed.pledged ? rentOf(view, i) : null;
        return (
          <Press
            kind="field"
            key={i}
            className={`plot side${Math.floor(i / 8)}${i % 8 === 0 ? ' corner' : ''}${deed?.pledged ? ' pledged' : ''}${!done && i === at ? ' here' : ''}`}
            style={{ gridColumn: column, gridRow: row }}
            aria-label={`${lotName(i)}${owner ? `, ${nameOf(owner.id)}` : ''}${here.length ? `, ${here.map((s) => nameOf(s.id)).join(', ')}` : ''}`}
            onClick={() => onOpen(i)}
          >
            {lot.type === 'city' && (
              <span className="roof" style={{ background: GROUP_COLORS[lot.group] }}>
                {deed && deed.houses > 0 && <Houses count={deed.houses} />}
              </span>
            )}
            {Symbol && <Symbol size={i % 8 === 0 ? 34 : 26} aria-hidden />}
            <span className="plotName">{lotName(i)}</span>
            {'price' in lot && <span className="plotPrice tabular">{rent === null ? number(lot.price) : `${t('stRent')} ${rent}`}</span>}
            {owner && (
              <svg className="plotOwner" viewBox="-17 -17 34 34" aria-hidden>
                <Token seat={owner.token} />
              </svg>
            )}
          </Press>
        );
      })}

      <div className="streetHall">
        <ul className="streetPeople">
          {[...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you)].map((seat) => (
            <Seat key={seat.id} id={seat.id} active={view.turn ? view.turn === seat.id : view.winners.includes(seat.id)} faded={seat.out}>
              <span className="purseLine tabular">
                <svg viewBox="-17 -17 34 34" aria-hidden>
                  <Token seat={seat.token} />
                </svg>
                <strong>{seat.out ? t('stOut') : <Tick>{number(done ? seat.worth : seat.cash)}</Tick>}</strong>
                {seat.jail > 0 && <LockKey size={18} aria-hidden />}
              </span>
              <Deeds view={view} id={seat.id} />
            </Seat>
          ))}
        </ul>
        <div className="streetMiddle">
          <p className="small muted tabular">{view.limit > 0 ? t('ctRound', { n: view.round, of: view.limit }) : t('stRound', { n: view.round })}</p>
          {view.dice && <Dice key={view.rolls} dice={view.dice} />}
          <ol className="streetLog" aria-label={t('stLogTitle')}>
            {view.log.slice(-4).map((entry) => (
              <li key={entry.n} className={entry === last ? '' : 'muted'}>
                {say(entry)}
              </li>
            ))}
          </ol>
        </div>
        <div className="streetDuty">
          {!done && <Plot at={at} view={view} />}
          {children}
        </div>
      </div>
      <Walkers view={view} />
    </div>
  );
}

function rentOf(view: StreetsView, at: number): number | string {
  const lot = LOTS[at]!;
  const deed = view.deeds.find((d) => d.at === at)!;
  const owned = groupOf(at).filter((i) => view.deeds.find((d) => d.at === i)?.owner === deed.owner).length;
  if (lot.type === 'city') return cityRent(at, deed.houses, owned === groupOf(at).length);
  return lot.type === 'station' ? stationRent(owned) : `× ${worksRent(owned, 1)}`;
}

const HOUSE = 'M1 8 8 2l7 6v7H1Z';
function Houses({ count }: { count: number }) {
  const hotel = count === HOTEL;
  return (
    <svg className="houses" viewBox={`0 0 ${hotel ? 30 : count * 17} 16`} aria-hidden>
      {hotel ? (
        <path d="M2 4 15 1l13 3v11H2Z" fill="var(--piece)" stroke="var(--ink)" />
      ) : (
        Array.from({ length: count }, (_, i) => <path key={i} transform={`translate(${i * 17} 0)`} d={HOUSE} fill="var(--piece)" stroke="var(--ink)" />)
      )}
    </svg>
  );
}

/** Besitz auf einen Blick: ein Streifen pro Feld, in der Farbe des Landes. */
function Deeds({ view, id }: { view: StreetsView; id: string }) {
  const own = view.deeds.filter((d) => d.owner === id).sort((a, b) => a.at - b.at);
  return (
    <span className="deedRow" aria-hidden>
      {own.map((deed) => {
        const lot = LOTS[deed.at]!;
        return (
          <i key={deed.at} className={deed.pledged ? 'pledged' : ''} style={{ background: lot.type === 'city' ? GROUP_COLORS[lot.group] : 'var(--piece)' }} />
        );
      })}
    </span>
  );
}

/** Karte des Feldes, auf dem die Person am Zug steht. */
function Plot({ at, view }: { at: number; view: StreetsView }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  const lotName = useLotName();
  const lot = LOTS[at]!;
  const Symbol = iconOf(at);
  const deed = view.deeds.find((d) => d.at === at);
  return (
    <div className="plotCard">
      <span className="plotHead" style={{ background: lot.type === 'city' ? GROUP_COLORS[lot.group] : 'var(--back)' }} />
      <strong>
        {Symbol && <Symbol size={22} aria-hidden />}
        {lotName(at)}
      </strong>
      <span className="small">
        {'price' in lot
          ? deed
            ? `${t('stOwner', { name: nameOf(deed.owner) })}${deed.pledged ? `. ${t('stPledged')}` : `. ${t('stRent')} ${rentOf(view, at)}`}`
            : `${lot.type === 'city' ? `${t(`stLand.${lot.group}` as MessageKey)}. ` : ''}${t('stFree', { n: number(priceOf(at)) })}`
          : t(`stText.${lot.type}` as MessageKey)}
      </span>
    </div>
  );
}

/** Figuren stehen auf der Kante zur Mitte, damit der Name des Feldes lesbar bleibt. Mehrere rücken zusammen. */
function spread(at: number, k: number, count: number): [number, number] {
  const side = Math.floor(at / 8);
  const along = k - (count - 1) / 2;
  if (at % 8 === 0) {
    const [x, y] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][side]!;
    return [x! * 0.34 + along * 0.15, y! * 0.45];
  }
  const gap = Math.min(0.3, 0.9 / count);
  if (side === 0) return [along * gap, -0.46];
  if (side === 1) return [0.44, along * gap * 1.3];
  if (side === 2) return [along * gap, 0.46];
  return [-0.44, along * gap * 1.3];
}

const STEP = 170;
/** So viele Felder zurück gelten noch als Schritte rückwärts. */
const BACK = 3;

function step(now: Record<string, number>, seats: StreetsView['seats']): Record<string, number> {
  const next = { ...now };
  for (const seat of seats) {
    const from = now[seat.id] ?? seat.at;
    const ahead = (seat.at - from + LOTS.length) % LOTS.length;
    if (ahead === 0 || calm() || seat.jail > 0) next[seat.id] = seat.at;
    else next[seat.id] = (from + (ahead >= LOTS.length - BACK ? LOTS.length - 1 : 1)) % LOTS.length;
  }
  return seats.every((s) => next[s.id] === now[s.id]) ? now : next;
}

/** Figuren gehen Feld für Feld um das Brett. Ins Gefängnis führt der kürzeste Weg. */
function Walkers({ view }: { view: StreetsView }) {
  const seats = view.seats.filter((s) => !s.out);
  const [shown, setShown] = useState<Record<string, number>>(() => Object.fromEntries(seats.map((s) => [s.id, s.at])));
  const goals = useRef<StreetsView['seats']>(seats);
  goals.current = seats;
  const key = seats.map((s) => s.at).join();
  useEffect(() => {
    const timer = setInterval(() => setShown((now) => step(now, goals.current)), STEP);
    setShown((now) => step(now, goals.current));
    const end = setTimeout(() => clearInterval(timer), STEP * (LOTS.length + 1));
    return () => {
      clearInterval(timer);
      clearTimeout(end);
    };
  }, [key]);
  return (
    <div className="walkers" aria-hidden>
      {seats.map((seat) => {
        const spot = shown[seat.id] ?? seat.at;
        const { column, row } = place(spot);
        const together = seats.filter((s) => (shown[s.id] ?? s.at) === spot);
        const k = together.indexOf(seat);
        const [dx, dy] = spread(spot, k, together.length);
        return (
          <span
            key={seat.id}
            className={`walker${view.turn === seat.id ? ' moving' : ''}`}
            style={{ translate: `${(column - 1 + dx) * 100}% ${(row - 1 + dy) * 100}%` }}
          >
            <svg key={spot} viewBox="-22 -22 44 44">
              <circle r="20" fill="var(--ink)" stroke="var(--piece)" strokeWidth="2.5" />
              <Token seat={seat.token} />
            </svg>
          </span>
        );
      })}
    </div>
  );
}
