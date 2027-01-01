import { Cards, FastForward, SkipForward, Sword } from '@phosphor-icons/react';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { CONTINENT_IDS, CONTINENTS, LANDS, neighbours, reachable, SEA_ROUTES, type ContinentId, type LandId, type Mission, type WorldView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Die } from './Die.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';
import { SHAPES } from './worldShapes.ts';
import { Sign, Token } from './WorldToken.tsx';
import { WorldTable } from './WorldTable.tsx';
import { useWide } from '../ui/wide.ts';

export function WorldGame({ view }: { view: WorldView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, nameOf, send, busy } = useTable();
  const [from, setFrom] = useState<LandId | null>(null);
  const [to, setTo] = useState<LandId | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const { phase, lands, battle, occupy } = view;
  const seat = view.seats.findIndex((s) => s.id === you);
  const myTurn = view.turn === you;
  const isMine = (id: LandId) => lands[id].seat === seat;

  useEffect(() => {
    setFrom(null);
    setTo(null);
  }, [phase, view.turn]);
  useEffect(() => setCount(null), [phase, from, to]);

  // Nach jedem Kampf kann eine Auswahl ungültig sein.
  const canLeave = (id: LandId) => isMine(id) && lands[id].troops > 1;
  const source = from && (!myTurn || (phase === 'place' ? isMine(from) : canLeave(from))) ? from : null;
  const targets: readonly LandId[] =
    !myTurn || !source ? [] : phase === 'attack' ? neighbours(source).filter((id) => !isMine(id)) : phase === 'move' ? reachable(source, isMine) : [];
  const target = to && targets.includes(to) ? to : null;

  const usable = (id: LandId): boolean => {
    if (phase === 'place') return isMine(id) && !view.mustTrade;
    if (phase === 'attack') return canLeave(id) && neighbours(id).some((n) => !isMine(n));
    return phase === 'move' && canLeave(id) && neighbours(id).some(isMine);
  };
  const tap = (id: LandId) => {
    if (targets.includes(id)) return setTo(id);
    setTo(null);
    setFrom((!myTurn || usable(id)) && id !== from ? id : null);
  };
  /** Was man als Nächstes antippen kann, ist heller. */
  const open = !myTurn ? [] : source && phase !== 'place' ? targets : LANDS.filter(usable);

  const land = (id: LandId) => t(`land.${id}`);
  const max = phase === 'occupy' ? occupy!.max : source ? lands[source].troops - 1 : 1;
  const min = phase === 'occupy' ? occupy!.min : 1;
  const amount = Math.min(max, Math.max(min, count ?? max));

  // Beim Einrücken zeigt die Karte schon die gewählte Aufteilung.
  const entering = occupy ? (myTurn ? amount : occupy.min) : 0;
  const troopsOn = (id: LandId) => lands[id].troops + (id === occupy?.to ? entering : id === occupy?.from ? -entering : 0);

  const ownNote = () => {
    if (phase === 'place') {
      if (view.mustTrade) return t('wmMustTrade');
      const text = t('wmPlace', { n: number(view.toPlace) });
      return source ? `${land(source)}: ${text}` : text;
    }
    if (phase === 'occupy') return t('wmOccupy', { land: land(occupy!.to) });
    if (source && target) {
      return phase === 'attack'
        ? t('wmAgainst', { a: land(source), n: lands[source].troops, b: land(target), m: lands[target].troops })
        : `${land(source)} → ${land(target)}`;
    }
    if (source) return t(phase === 'attack' ? 'wmPickTo' : 'wmMoveTo', { land: land(source) });
    return t(phase === 'attack' ? 'wmPickFrom' : 'wmMoveFrom');
  };
  const note = view.result
    ? resultText()
    : myTurn
      ? ownNote()
      : source
        ? land(source)
        : battle && view.turn
          ? t('wmFight', { name: nameOf(view.turn), a: land(battle.from), b: land(battle.to) })
          : null;

  function missionText(mission: Mission): string {
    if (mission.type === 'world') return t('wmWorld');
    if (mission.type === 'lands') return t(mission.troops > 1 ? 'wmStrong' : 'wmMany', { n: number(mission.lands) });
    const [a, b] = mission.continents;
    return t('wmContinents', { a: t(`continent.${a}`), b: t(`continent.${b}`) });
  }
  function resultText(): string {
    const { winner, mission } = view.result!;
    const head = !winner ? t('draw') : winner === you ? t('youWin') : t('wins', { name: nameOf(winner) });
    return `${head}. ${mission ? missionText(mission) : t('wmLast')}`;
  }

  const wide = useWide();
  const players = members.filter((m) => m.role === 'player' && m.connected).length;
  const canRestart = view.result && memberOf(you)?.role === 'player' && players >= 3 && players <= 6;

  const duty = (
    <>
      {myTurn && (phase === 'occupy' || (phase === 'move' && target)) && max > min && (
        <label className="field howMany">
          <span className="tabular">{t('wmTroops', { n: number(amount) })}</span>
          <input type="range" min={min} max={max} value={amount} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
      )}
      <Status turn={view.turn} note={note} />

      {canRestart && (
        <div className="actions">
          <Button main busy={busy} onClick={() => send({ type: 'rematch' })}>
            {t('again')}
          </Button>
        </div>
      )}
      {myTurn && (
        <div className="actions">
          {phase === 'place' && (
            <>
              {view.tradeFor !== null && (
                <Round
                  icon={Cards}
                  label={t('wmTrade', { n: number(view.tradeFor) })}
                  main={view.mustTrade}
                  busy={busy}
                  onClick={() => send({ type: 'trade' })}
                />
              )}
              {!view.mustTrade && (
                <>
                  <Button busy={busy || !source} onClick={() => send({ type: 'place', land: source, count: 1 })}>
                    +1
                  </Button>
                  <Button main busy={busy || !source} onClick={() => send({ type: 'place', land: source, count: view.toPlace })}>
                    {t('wmPlaceAll')}
                  </Button>
                </>
              )}
            </>
          )}
          {phase === 'attack' && (
            <>
              <Round icon={SkipForward} label={t('wmEndAttack')} busy={busy} onClick={() => send({ type: 'endAttack' })} />
              {target && (
                <>
                  <Round icon={Sword} label={t('wmOnce')} busy={busy} onClick={() => send({ type: 'attack', from: source, to: target, all: false })} />
                  <Round icon={FastForward} label={t('wmAll')} main busy={busy} onClick={() => send({ type: 'attack', from: source, to: target, all: true })} />
                </>
              )}
            </>
          )}
          {phase === 'occupy' && (
            <Button main busy={busy} onClick={() => send({ type: 'occupy', count: amount })}>
              {t('wmMoveIn')}
            </Button>
          )}
          {phase === 'move' && (
            <>
              {target && (
                <Button main busy={busy} onClick={() => send({ type: 'move', from: source, to: target, count: amount })}>
                  {t('wmMove')}
                </Button>
              )}
              <Button main={!target} busy={busy} onClick={() => send({ type: 'endTurn' })}>
                {t('wmEndTurn')}
              </Button>
            </>
          )}
        </div>
      )}
    </>
  );
  if (wide) {
    return (
      <WorldTable
        view={view}
        source={source}
        target={target}
        open={open}
        troopsOn={troopsOn}
        onTap={tap}
        mission={view.mission && !view.result ? missionText(view.mission) : null}
      >
        {duty}
      </WorldTable>
    );
  }
  return (
    <>
      <ul className="members compact">
        {view.seats.map((s, i) => (
          <Seat key={s.id} id={s.id} active={view.turn === s.id} faded={s.out}>
            <span className="holds tabular">
              <svg viewBox="-16 -16 32 32" aria-hidden>
                <Token seat={i} />
              </svg>
              {number(s.lands)}
            </span>
          </Seat>
        ))}
      </ul>
      <div className="arena top">
        {view.mission && !view.result && (
          <p className="small muted worldInfo">
            {missionText(view.mission)}
            {view.cards.length > 0 && (
              <span role="img" aria-label={`${t('wmCards')}: ${view.cards.map((c) => t(`sign.${c}`)).join(', ')}`}>
                {view.cards.map((sign, i) => (
                  <Sign key={i} sign={sign} />
                ))}
              </span>
            )}
          </p>
        )}
        <WorldMap view={view} source={source} target={target} open={open} troopsOn={troopsOn} onTap={tap} />
      </div>

      {duty}
    </>
  );
}

/** Extratruppen neben jedem Kontinent, damit man weiß, was sich lohnt. */
const BONUS_AT: Record<ContinentId, [number, number]> = {
  northamerica: [18, 130],
  southamerica: [46, 300],
  europe: [134, 142],
  africa: [152, 296],
  asia: [356, 186],
  oceania: [368, 312],
};

export interface MapProps {
  view: WorldView;
  source: LandId | null;
  target: LandId | null;
  open: readonly LandId[];
  troopsOn: (id: LandId) => number;
  onTap: (id: LandId) => void;
}

function WorldMap({ view, source, target, open, troopsOn, onTap }: MapProps) {
  const { t } = useI18n();
  const { lands, battle } = view;
  const shownFight = source && target ? ([source, target] as const) : battle && ([battle.from, battle.to] as const);
  const name = (id: LandId) => t(`land.${id}`);
  const dice = battle ? battle.attack.length + battle.defend.length : 0;
  const left = 205 - (dice * 30 + 14) / 2;
  return (
    <svg className="worldMap" viewBox="0 0 380 424" role="group" aria-label={t('game.world')}>
      {SEA_ROUTES.map(([a, b]) => (
        <path key={a + b} className="route" d={line(a, b)} />
      ))}
      {CONTINENT_IDS.map((c) => (
        <g key={c} className={`continent ${c}`}>
          {CONTINENTS[c].lands.map((id) => (
            <path
              key={id}
              d={SHAPES[id].path}
              className={`land${id === source || id === target ? ' chosen' : open.includes(id) ? ' open' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={`${name(id)}, ${troopsOn(id)}`}
              aria-pressed={id === source || id === target}
              onClick={() => onTap(id)}
              onKeyDown={(e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && onTap(id)}
            />
          ))}
          <text x={BONUS_AT[c][0]} y={BONUS_AT[c][1]} textAnchor="middle" fontSize="12">
            +{CONTINENTS[c].bonus}
          </text>
        </g>
      ))}
      {shownFight && <path className="fight" d={line(...shownFight)} />}
      <g pointerEvents="none">
        {LANDS.map((id) => (
          <g key={id} transform={`translate(${SHAPES[id].x} ${SHAPES[id].y}) scale(0.92)`}>
            <Token seat={lands[id].seat} troops={troopsOn(id)} />
          </g>
        ))}
      </g>
      {battle && (
        <g role="img" aria-label={`${battle.attack.join(', ')} : ${battle.defend.join(', ')}`}>
          {battle.attack.map((value, i) => (
            <Die key={`a${i}`} value={value} x={left + i * 30} y={376} />
          ))}
          {battle.defend.map((value, i) => (
            <Die key={`d${i}`} value={value} x={left + 14 + (battle.attack.length + i) * 30} y={376} />
          ))}
        </g>
      )}
    </svg>
  );
}

/** Alaska und Ostsibirien treffen sich hinter dem Kartenrand. */
function line(a: LandId, b: LandId): string {
  const [p, q] = [SHAPES[a], SHAPES[b]];
  if (Math.abs(p.x - q.x) < 200) return `M${p.x} ${p.y}L${q.x} ${q.y}`;
  const edge = (x: number) => (x < 190 ? 0 : 380);
  return `M${p.x} ${p.y}H${edge(p.x)}M${q.x} ${q.y}H${edge(q.x)}`;
}
