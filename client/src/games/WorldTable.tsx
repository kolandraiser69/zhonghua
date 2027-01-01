import { Cards, MapTrifold, Target, UsersThree } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { CONTINENT_IDS, CONTINENTS, LANDS, SEA_ROUTES, type ContinentId, type LandId, type WorldView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { calm } from '../theme.ts';
import { Die } from './Die.tsx';
import { Seat } from './Seat.tsx';
import { useTable } from './useTable.tsx';
import { COASTS, MAP_H, MAP_W } from './worldCoast.ts';
import type { MapProps } from './WorldGame.tsx';
import { Sign, Token } from './WorldToken.tsx';

/** Name und Extratruppen jedes Kontinents, im Meer daneben. */
const LABELS: Record<ContinentId, [number, number]> = {
  northamerica: [92, 18],
  southamerica: [118, 404],
  europe: [226, 166],
  africa: [306, 366],
  asia: [628, 24],
  oceania: [566, 396],
};

interface WorldTableProps extends MapProps {
  mission: string | null;
  /** Hinweis, Regler und Aktionen. */
  children: ReactNode;
}

/** Weltkarte am großen Bildschirm: links Personen, Auftrag und Aktionen, daneben die Karte über die ganze Breite. */
export function WorldTable({ view, mission, children, ...map }: WorldTableProps) {
  const { t, number } = useI18n();
  const { you } = useTable();
  return (
    <div className="worldTable">
      <div className="worldSide">
        <ul className="worldPeople">
          {view.seats.map((s, i) => (
            <Seat key={s.id} id={s.id} active={view.turn === s.id} faded={s.out}>
              <span className="forces tabular">
                <svg className="ownToken" viewBox="-16 -16 32 32" aria-hidden>
                  <Token seat={i} />
                </svg>
                <MapTrifold size={18} aria-hidden /> {number(s.lands)}
                <UsersThree size={18} aria-hidden /> {number(s.troops)}
                <Cards size={18} aria-hidden /> {number(s.cards)}
              </span>
            </Seat>
          ))}
        </ul>
        {mission && (
          <div className="missionCard" style={{ '--own': `var(--seat${view.seats.findIndex((s) => s.id === you)})` } as CSSProperties}>
            <p>
              <Target size={22} aria-hidden />
              {mission}
            </p>
            <Progress view={view} />
            {view.cards.length > 0 && (
              <span className="signs" role="img" aria-label={`${t('wmCards')}: ${view.cards.map((c) => t(`sign.${c}`)).join(', ')}`}>
                {view.cards.map((sign, i) => (
                  <Sign key={i} sign={sign} />
                ))}
              </span>
            )}
          </div>
        )}
        <div className="worldDuty">{children}</div>
      </div>
      <BigMap view={view} {...map} />
    </div>
  );
}

/** Wie weit der eigene Auftrag ist. */
function Progress({ view }: { view: WorldView }) {
  const { t, number } = useI18n();
  const { you } = useTable();
  const mission = view.mission!;
  const seat = view.seats.findIndex((s) => s.id === you);
  const held = (ids: readonly LandId[], troops = 1) => ids.filter((id) => view.lands[id].seat === seat && view.lands[id].troops >= troops).length;
  const rows =
    mission.type === 'world'
      ? [{ label: t('wmWholeWorld'), have: held(LANDS), need: LANDS.length }]
      : mission.type === 'lands'
        ? [{ label: '', have: Math.min(mission.lands, held(LANDS, mission.troops)), need: mission.lands }]
        : mission.continents.map((c) => ({ label: t(`continent.${c}`), have: held(CONTINENTS[c].lands), need: CONTINENTS[c].lands.length }));
  return (
    <ul className="goals">
      {rows.map(({ label, have, need }) => (
        <li key={label}>
          {label && <span>{label}</span>}
          <span className="goalBar" aria-hidden>
            <i style={{ scale: `${have / need} 1` }} />
          </span>
          <strong className="tabular">
            {number(have)}/{number(need)}
          </strong>
        </li>
      ))}
    </ul>
  );
}

interface March {
  key: number;
  seat: number | null;
  from: LandId | null;
  to: LandId;
  troops: number;
  /** Angriff: Der Stein stößt vor und kehrt zurück. */
  strike: boolean;
}

/** Vergleicht zwei Stände: Wer ist wohin gezogen, wo kam Verstärkung, wer greift an? */
function marchesOf(old: WorldView, next: WorldView): Omit<March, 'key'>[] {
  const { battle } = next;
  if (battle && JSON.stringify(battle) !== JSON.stringify(old.battle)) {
    return [{ seat: old.lands[battle.from].seat, from: battle.from, to: battle.to, troops: battle.attack.length, strike: true }];
  }
  const change = (id: LandId) => next.lands[id].troops - (old.lands[id].seat === next.lands[id].seat ? old.lands[id].troops : 0);
  const gained = LANDS.filter((id) => change(id) > 0);
  // Ein neues Spiel verteilt alles neu, da wandert nichts.
  if (gained.length > 2) return [];
  return gained.map((to) => {
    const seat = next.lands[to].seat;
    const from = LANDS.find((id) => next.lands[id].seat === seat && change(id) === -change(to)) ?? null;
    return { seat, from, to, troops: change(to), strike: false };
  });
}

function useMarches(view: WorldView): { marches: March[]; done: (key: number) => void } {
  const { lively } = useTable();
  const old = useRef(view);
  const count = useRef(0);
  const [marches, setMarches] = useState<March[]>([]);
  useEffect(() => {
    const before = old.current;
    old.current = view;
    if (before === view || calm() || !lively()) return;
    const fresh = marchesOf(before, view).map((march) => ({ ...march, key: ++count.current }));
    if (fresh.length > 0) setMarches((now) => [...now.slice(-4), ...fresh]);
  }, [view, lively]);
  return { marches, done: (key) => setMarches((now) => now.filter((m) => m.key !== key)) };
}

function BigMap({ view, source, target, open, troopsOn, onTap }: MapProps) {
  const { t } = useI18n();
  const { you } = useTable();
  const { lands, battle } = view;
  const { marches, done } = useMarches(view);
  const fight = source && target ? ([source, target] as const) : battle && ([battle.from, battle.to] as const);
  const wanted: readonly string[] = view.mission?.type === 'continents' ? view.mission.continents : [];
  const name = (id: LandId) => t(`land.${id}`);
  const dice = battle ? battle.attack.length + battle.defend.length : 0;
  const left = 384 - (dice * 30 + 14) / 2;
  const choosing = view.turn === you && open.length > 0;
  return (
    <svg className="bigMap" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="group" aria-label={t('game.world')}>
      <rect className="sea" width={MAP_W} height={MAP_H} rx="16" />
      <g className="grid">
        {[70, 141, 212, 283, 354].map((y) => (
          <path key={y} d={`M0 ${y}H${MAP_W}`} />
        ))}
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <path key={k} d={`M${MAP_W / 2 + k * 78} 0Q${MAP_W / 2 + k * 124} ${MAP_H / 2} ${MAP_W / 2 + k * 78} ${MAP_H}`} />
        ))}
      </g>
      {/* Flaches Wasser rund um die Küsten */}
      <g className="shore" aria-hidden>
        {LANDS.map((id) => (
          <path key={id} d={COASTS[id].path} />
        ))}
      </g>
      {SEA_ROUTES.map(([a, b]) => (
        <path key={a + b} className="seaLane" d={route(a, b)} />
      ))}
      {CONTINENT_IDS.map((c) => (
        <g key={c} className={wanted.includes(c) ? 'part wanted' : 'part'}>
          {CONTINENTS[c].lands.map((id) => {
            const chosen = id === source || id === target;
            return (
              <path
                key={id}
                d={COASTS[id].path}
                className={`region${chosen ? ' chosen' : open.includes(id) ? ' open' : choosing ? ' shut' : ''}`}
                style={{ '--own': lands[id].seat === null ? 'var(--back)' : `var(--seat${lands[id].seat})` } as CSSProperties}
                role="button"
                tabIndex={0}
                aria-label={`${name(id)}, ${troopsOn(id)}`}
                aria-pressed={chosen}
                onClick={() => onTap(id)}
                onKeyDown={(e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && onTap(id)}
              />
            );
          })}
        </g>
      ))}
      <g className="partNames" aria-hidden>
        {CONTINENT_IDS.map((c) => (
          <text key={c} x={LABELS[c][0]} y={LABELS[c][1]} textAnchor="middle" className={wanted.includes(c) ? 'wanted' : ''}>
            {t(`continent.${c}`)} +{CONTINENTS[c].bonus}
          </text>
        ))}
      </g>
      {fight && <path className="fight" d={route(...fight)} />}
      <g pointerEvents="none">
        {LANDS.map((id) => (
          <g key={id} transform={`translate(${COASTS[id].x} ${COASTS[id].y})`}>
            <text className="regionName" y="21" textAnchor="middle">
              {name(id)}
            </text>
            <Token seat={lands[id].seat} troops={troopsOn(id)} />
          </g>
        ))}
        {marches.map((march) => {
          const to = COASTS[march.to];
          const from = march.from ? COASTS[march.from] : { x: to.x, y: to.y - 46 };
          // Hinter dem Kartenrand geht es auf der anderen Seite weiter.
          const over = Math.abs(from.x - to.x) > MAP_W / 2 ? (from.x < to.x ? -MAP_W : MAP_W) : 0;
          return (
            <g
              key={march.key}
              className={march.strike ? 'march strike' : 'march'}
              style={{ '--x0': `${from.x}px`, '--y0': `${from.y}px`, '--x1': `${to.x + over}px`, '--y1': `${to.y}px` } as CSSProperties}
              onAnimationEnd={() => done(march.key)}
            >
              <Token seat={march.seat} troops={march.troops} />
            </g>
          );
        })}
      </g>
      {battle && (
        <g role="img" aria-label={`${battle.attack.join(', ')} : ${battle.defend.join(', ')}`}>
          {battle.attack.map((value, i) => (
            <Die key={`a${i}`} value={value} x={left + i * 30} y={384} />
          ))}
          {battle.defend.map((value, i) => (
            <Die key={`d${i}`} value={value} x={left + 14 + (battle.attack.length + i) * 30} y={384} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** Alaska und Ostsibirien treffen sich hinter dem Kartenrand. */
function route(a: LandId, b: LandId): string {
  const [p, q] = [COASTS[a], COASTS[b]];
  if (Math.abs(p.x - q.x) < MAP_W / 2) return `M${p.x} ${p.y}L${q.x} ${q.y}`;
  const edge = (x: number) => (x < MAP_W / 2 ? 0 : MAP_W);
  return `M${p.x} ${p.y}H${edge(p.x)}M${q.x} ${q.y}H${edge(q.x)}`;
}
