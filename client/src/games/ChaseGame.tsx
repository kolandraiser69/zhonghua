import { Eye, EyeSlash, FastForward, Subway, Taxi, Tram, type Icon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { CITY_BOX, CITY_LINES, CITY_STOPS, TICKETS, type ChaseView, type PhantomRide } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Round } from '../ui/controls.tsx';
import { PointBoard, type Point } from './PointBoard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';
import './agents.css';

const ICONS: Record<PhantomRide, Icon> = { taxi: Taxi, tram: Tram, metro: Subway, hidden: EyeSlash };
const has = (ride: 'tram' | 'metro', at: number) => CITY_LINES[ride].some((line) => line.includes(at));
/** Gebogen, damit Tram und Metro nicht auf den Straßen liegen. */
function bow([a, b]: readonly [number, number], by: number): string {
  const [[x1, y1], [x2, y2]] = [CITY_STOPS[a]!, CITY_STOPS[b]!];
  const long = Math.hypot(x2 - x1, y2 - y1);
  return `M${x1} ${y1}Q${(x1 + x2) / 2 + ((y1 - y2) / long) * by} ${(y1 + y2) / 2 + ((x2 - x1) / long) * by} ${x2} ${y2}`;
}
const FERRY = ['M18 211Q36 178 90 181T162 216', 'M162 216C178 196 200 218 222 226S246 244 253 256', 'M253 256Q282 264 298 290'];
const CITY = (
  <>
    <path className="cityWater" d="M-4 180C60 170 90 190 160 184S290 176 362 182" strokeWidth="17" />
    <path className="cityWater" d="M165 186C172 210 205 216 226 228S270 262 320 320" strokeWidth="13" />
    <circle className="cityLake" cx="328" cy="328" r="34" />
    <path className="cityStreet" d={CITY_LINES.taxi.map(([a, b]) => `M${CITY_STOPS[a]!.join(' ')}L${CITY_STOPS[b]!.join(' ')}`).join('')} />
    <path className="cityFerry" d={FERRY.join('')} />
    <path className="cityTram" d={CITY_LINES.tram.map((line) => bow(line, 11)).join('')} />
    <path className="cityMetro" d={CITY_LINES.metro.map((line) => bow(line, -16)).join('')} />
  </>
);
const STOPS = CITY_STOPS.map((_, at) => ({ tram: has('tram', at), metro: has('metro', at) }));

/** Hut und Augen, mehr sieht niemand. */
function Phantom() {
  return (
    <>
      <circle r="13" fill="var(--ink)" stroke="var(--piece)" strokeWidth="1.5" />
      <path d="M-9-2H9M-5-3C-5-10 5-10 5-3Z" fill="var(--piece)" stroke="var(--piece)" strokeWidth="2" strokeLinecap="round" />
      <path d="M-4 4h.1M4 4h.1" stroke="var(--piece)" strokeWidth="4" strokeLinecap="round" />
    </>
  );
}
const Piece = ({ index }: { index: number | null }) => (
  <svg className="cityPiece" viewBox="-17 -17 34 34" aria-hidden>
    {index === null ? <Phantom /> : <Token seat={index} />}
  </svg>
);

export function ChaseGame({ view }: { view: ChaseView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const [to, setTo] = useState<number | null>(null);
  const [twice, setTwice] = useState(false);
  useEffect(() => {
    setTo(null);
    setTwice(false);
  }, [view.round, view.step]);

  const myTurn = view.turn === you;
  const phantom = view.phantom === you;
  const mover = view.piece === null ? null : view.pieces[view.piece]!;
  const target = view.legal.find((o) => o.to === to);
  const lastSeen = view.log.reduce<number | null>((spot, x, i) => (view.shows.includes(i + 1) ? x.at : spot), null);
  const waiting = useRoundNote({ phase: 'play', seats: view.seats }, []);

  const points: Point[] = CITY_STOPS.map(([x, y], at) => {
    const can = myTurn && view.legal.some((o) => o.to === at);
    const here = view.pieces.flatMap((p, i) => (p.at === at ? [`${nameOf(p.owner)} (${i + 1})`] : []));
    const { tram, metro } = STOPS[at]!;
    const rides = [tram && t('phRide.tram'), metro && t('phRide.metro')].filter(Boolean);
    return {
      id: `s${at}`,
      x,
      y,
      className: `cityStop${can ? ' can' : ''}${lastSeen === at && view.at === null ? ' lastSeen' : ''}`,
      selected: to === at,
      label: [t('phStop', { n: at + 1 }), ...rides, ...here, ...(lastSeen === at ? [t('phSeenHere')] : [])].join(', '),
      onClick: can ? () => setTo(to === at ? null : at) : undefined,
      children: (
        <svg viewBox="-17 -17 34 34" aria-hidden>
          {metro && <circle className="ringMetro" r="14.500" />}
          {tram && <circle className="ringTram" r="12" />}
          <circle className="stopFace" r="10.500" />
          <text y="4.500" textAnchor="middle" fontSize="13" fontWeight="600">
            {at + 1}
          </text>
        </svg>
      ),
    };
  });
  view.pieces.forEach((p, i) => {
    const [x, y] = CITY_STOPS[p.at]!;
    points.push({ id: `p${i}`, x, y, slides: true, className: `cityMan${view.piece === i ? ' moving' : ''}`, label: `${nameOf(p.owner)}, ${t('phStop', { n: p.at + 1 })}`, children: <Piece index={i} /> });
  });
  if (view.at !== null) {
    const [x, y] = CITY_STOPS[view.at]!;
    points.push({ id: 'phantom', x, y, slides: true, className: `cityMan${view.piece === null && view.phase === 'play' ? ' moving' : ''}`, label: `${t('phPhantom')}, ${t('phStop', { n: view.at + 1 })}`, children: <Piece index={null} /> });
  }

  const note = view.result
    ? t(`phEnd.${view.result}`, { name: nameOf(view.phantom) })
    : waiting ?? (myTurn ? (to === null ? t(view.again ? 'phAgain' : phantom ? 'phFlee' : 'phGo') : t('phHow', { n: to + 1 })) : null);
  const go = (by: PhantomRide) => to !== null && void send({ type: 'go', to, by, twice });

  return (
    <>
      <ul className="members compact">
        {[...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you).filter((s) => s.id !== you)].map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.phase === 'done' ? view.winners.includes(seat.id) : view.turn === seat.id}>
            <span className="cityTeam">
              {seat.phantom ? <Piece index={null} /> : view.pieces.map((p, i) => p.owner === seat.id && <Piece key={i} index={i} />)}
            </span>
          </Seat>
        ))}
      </ul>
      <ol className="cityLog tabular" aria-label={t('phLog')}>
        {Array.from({ length: view.nights }, (_, i) => {
          const entry = view.log[i];
          const show = view.shows.includes(i + 1);
          const Symbol = entry ? ICONS[entry.ride] : show ? Eye : null;
          const stop = show && entry?.at !== null && entry ? number(entry.at + 1) : '';
          return (
            <li key={i} data-ride={entry?.ride} data-state={show ? 'show' : undefined} aria-label={`${i + 1}: ${entry ? t(`phRide.${entry.ride}`) : ''} ${show ? t('phShows') : ''} ${stop}`}>
              <span>{Symbol ? <Symbol size={16} aria-hidden /> : number(i + 1)}</span>
              <small>{stop}</small>
            </li>
          );
        })}
      </ol>
      <div className="cityStage">
        <PointBoard className="cityMap" label={t('phMap')} box={CITY_BOX} size={34} points={points}>
          {CITY}
          {view.path.length > 1 && <path className="cityPath" d={`M${view.path.map((at) => CITY_STOPS[at]!.join(' ')).join('L')}`} />}
        </PointBoard>
      </div>
      <Status turn={view.turn} note={note} />
      {view.phase === 'play' && view.seats.some((s) => s.id === you) && (
        <div className="actions cityRides">
          {TICKETS.map((by) => {
            const count = phantom ? null : (mover && myTurn ? mover : view.pieces.find((p) => p.owner === you))?.tickets[by];
            return <Round key={by} icon={ICONS[by]} label={`${t(`phRide.${by}`)}${count == null ? '' : ` ${number(count)}`}`} busy={busy} off={!myTurn || !target?.by.includes(by)} onClick={() => go(by)} />;
          })}
          {phantom && (
            <>
              <Round icon={EyeSlash} label={`${t('phRide.hidden')} ${number(view.hidden)}`} busy={busy} off={!myTurn || !target?.by.includes('hidden')} onClick={() => go('hidden')} />
              <Round
                icon={FastForward}
                label={`${t('phTwice')} ${number(view.twice)}`}
                pressed={twice}
                busy={busy}
                off={!myTurn || view.again || view.twice === 0 || view.log.length + 2 > view.nights}
                onClick={() => setTwice(!twice)}
              />
            </>
          )}
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}
