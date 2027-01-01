import { BookOpenText, CaretLeft, FloppyDisk, CaretRight, Check, Scroll, DiceFive, Ghost, Heart, HeartBreak, MapTrifold, Sparkle, Trash, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import {
  CHECKS, cleanText, lifeOf, MIST_FOE_IDS, MIST_FOES, MIST_NAME, MIST_PLACE_IDS, MIST_ROLE_IDS, MIST_ROLES, MIST_SIZE, MIST_TALE_IDS, mistDanger, mistZone, STAT_MAX, STAT_POINTS, STATS, statsFit,
  type MistCheck, type MistFoeId, type MistRoleId, type MistSceneView, type MistTaleId, type MistUnit, type MistView, type Stat, type StatValues,
} from 'shared';
import { LANGUAGES, useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { forgets } from '../install.ts';
import type { Problem } from '../lobby.ts';
import { Button, Choice, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Die } from './Die.tsx';
import { Glide } from './Fly.tsx';
import { addMistSave, dropMistSave, mistSaves, SAVES_MAX, type SavedMist } from './mistSaves.ts';
import { FoeFigure, TileFigure } from './MistFigures.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

type Ask = { stat: Stat; need: number };
type Open = 'map' | 'check' | 'foes' | 'scene' | 'saves' | { hero: string } | { ask: Ask } | null;

export function MistGame({ view }: { view: MistView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [open, setOpen] = useState<Open>(null);
  /** Gegner, den die Leitung gerade verteilt. */
  const [placing, setPlacing] = useState<MistFoeId | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** Verdeckter Teil, den die Leitung angetippt hat. */
  const [zone, setZone] = useState<number | null>(null);
  const [skilled, setSkilled] = useState(false);
  useEffect(() => setSkilled(false), [view.turn, view.acted]);
  useEffect(() => {
    setPlacing(null);
    setSelected(null);
    setZone(null);
  }, [view.phase, view.place, view.scene?.at, view.scene?.tale]);

  const leads = view.lead === you;
  const fight = view.phase === 'fight';
  const mine = view.units.find((u) => u.id === you);
  const makes = !leads && !mine && view.seats.some((s) => s.id === you);
  const unitName = (u: { hero?: MistUnit['hero']; name?: string | null; foe: MistFoeId | null }) => u.hero?.name ?? u.name ?? t(`mistFoe.${u.foe!}`);
  const turn = view.units.find((u) => u.id === view.turn);
  const acts = view.who === you && !view.check;
  const picked = view.units.find((u) => u.id === selected);
  const heroes = view.units.filter((u) => u.hero);
  const foes = view.units.filter((u) => u.foe && view.open.includes(mistZone(view.place, u.at)));
  const danger = leads && !fight ? dangerOf(heroes, foes) : null;
  const waiting = view.seats.filter((s) => !s.ready);
  /** Zu Beginn liegt das Laden gleich in der Leiste. */
  const canLoad = leads && heroes.length === 0 && view.waiting.length === 0 && mistSaves().length > 0;

  const tap = (at: number) => {
    const unit = view.units.find((u) => u.at === at);
    if (leads && placing) return unit ? void setSelected(unit.id) : void send({ type: 'foe', foe: placing, at });
    if (acts && unit) {
      if (skilled && view.skill.includes(unit.id)) return void send({ type: 'skill', id: unit.id });
      if (skilled) return setSkilled(false);
      if (view.targets.includes(unit.id)) return void send({ type: 'attack', id: unit.id });
      if (view.help.includes(unit.id)) return void send({ type: 'help', id: unit.id });
    }
    if (leads) {
      if (unit) {
        setZone(null);
        return setSelected(unit.id === selected ? null : unit.id);
      }
      if (picked && !fight) {
        void send({ type: 'put', id: picked.id, at });
        return setSelected(null);
      }
      const part = mistZone(view.place, at);
      if (!view.open.includes(part)) {
        setSelected(null);
        return setZone(part === zone ? null : part);
      }
      setZone(null);
      setSelected(null);
    }
    if (view.reach.includes(at)) void send({ type: 'walk', at });
  };

  const note = view.check
    ? t(view.check.rolls.some((r) => r.id === you && !r.dice) ? 'mistRollNow' : leads ? 'mistCheckLead' : 'mistCheckWait')
    : makes
      ? null
      : placing
        ? t('mistPlacing', { name: t(`mistFoe.${placing}`) })
        : picked
          ? t('mistPicked', { name: unitName(picked), n: picked.life, of: picked.max })
          : zone
            ? t('mistZone')
            : fight && turn
              ? acts
                ? skilled
                  ? t('mistSkillAim')
                  : t('mistYourTurn', { name: unitName(turn), n: view.steps })
                : t('mistTurn', { name: unitName(turn) })
              : view.over && !danger
                ? t(`mistOver.${view.over}`)
                : leads
                  ? waiting.length > 0
                    ? t('mistWaiting', { names: waiting.length > 2 ? number(waiting.length) : waiting.map((s) => nameOf(s.id)).join(', ') })
                    : danger
                      ? t(`mistDanger.${danger}`)
                      : view.scene
                        ? t('mistSceneNow', { n: view.scene.at + 1, of: view.scene.of, title: view.scene.title })
                        : t('mistLead')
                  : mine
                    ? t('mistWalk')
                    : null;

  const shownHero = open && typeof open === 'object' && 'hero' in open ? view.units.find((u) => u.id === open.hero) : undefined;
  return (
    <>
      <ul className="members compact">
        {[view.lead, ...view.seats.map((s) => s.id)].map((id) => {
          const unit = view.units.find((u) => u.id === id);
          return (
            <Seat
              key={id}
              id={id}
              active={fight ? view.who === id : id === view.lead ? false : !unit}
              faded={unit?.life === 0}
              mark={id === view.lead ? <BookOpenText size={13} weight="bold" aria-label={t('mistLeads')} /> : unit ? number(unit.life) : null}
              {...(unit ? { onOpen: () => setOpen({ hero: id }) } : {})}
            />
          );
        })}
      </ul>
      {makes ? (
        <HeroForm waiting={view.waiting} />
      ) : view.check ? (
        <CheckCard check={view.check} heroes={heroes} />
      ) : (
        <section className="mistStage">
          <Board view={view} selected={selected} zone={zone} skilled={skilled} leads={leads} unitName={unitName} onTap={tap} />
          <LastLine view={view} unitName={unitName} />
        </section>
      )}
      <Status turn={(acts && fight) || view.check?.rolls.some((r) => r.id === you && !r.dice) ? you : null} note={note} />
      {view.check ? (
        (leads || view.check.rolls.some((r) => r.id === you && !r.dice)) && <div className="actions">
          {view.check.rolls.some((r) => r.id === you && !r.dice) ? (
            <Button main busy={busy} onClick={() => void send({ type: 'roll' })}>
              {t('mistRoll')}
            </Button>
          ) : (
            leads && (
              <Button main={view.check.rolls.every((r) => r.dice)} busy={busy} onClick={() => void send({ type: 'close' })}>
                {t('mistGoOn')}
              </Button>
            )
          )}
        </div>
      ) : leads ? (
        <div className="actions mistActions">
          {placing ? (
            <Button main onClick={() => setPlacing(null)}>
              {t('mistDone')}
            </Button>
          ) : picked ? (
            <>
              <Round icon={HeartBreak} label={t('mistLess')} busy={busy} off={picked.life <= 1} onClick={() => void send({ type: 'life', id: picked.id, by: -1 })} />
              <Round icon={Heart} label={t('mistMore')} busy={busy} off={picked.life >= picked.max} onClick={() => void send({ type: 'life', id: picked.id, by: 1 })} />
              {picked.foe && (
                <Round
                  icon={Trash}
                  label={t('mistRemove')}
                  busy={busy}
                  onClick={() => {
                    void send({ type: 'remove', id: picked.id });
                    setSelected(null);
                  }}
                />
              )}
              <Round icon={Check} label={t('mistDone')} onClick={() => setSelected(null)} />
            </>
          ) : zone ? (
            <>
              <Round icon={X} label={t('mistNotYet')} onClick={() => setZone(null)} />
              <Button
                main
                busy={busy}
                onClick={() => {
                  void send({ type: 'open', zone });
                  setZone(null);
                }}
              >
                {t('mistReveal')}
              </Button>
            </>
          ) : (
            <>
              {view.scene && <Round icon={Scroll} label={t('mistScene')} onClick={() => setOpen('scene')} />}
              <Round icon={MapTrifold} label={t('mistMap')} onClick={() => setOpen('map')} />
              {!fight && !view.scene && <Round icon={DiceFive} label={t('mistCheck')} off={heroes.length === 0} onClick={() => setOpen('check')} />}
              <Round icon={Ghost} label={t('mistFoes')} onClick={() => setOpen('foes')} />
              {fight
                ? (acts || (view.who && !memberOf(view.who)?.connected)) && (
                    <Button main busy={busy} onClick={() => void send({ type: 'end' })}>
                      {t(acts ? 'mistEnd' : 'mistSkip')}
                    </Button>
                  )
                : danger
                  ? (
                    <Button main busy={busy} onClick={() => void send({ type: 'fight' })}>
                      {t('mistFight')}
                    </Button>
                  )
                  : canLoad && (
                    <Button main onClick={() => setOpen('saves')}>
                      {t('mistLoadGame')}
                    </Button>
                  )}
            </>
          )}
        </div>
      ) : (
        acts &&
        mine?.hero && (
          <div className="actions mistActions">
            <Round
              icon={Sparkle}
              label={t('mistSkillLeft', { name: t(`mistSkill.${mine.hero.role}`), n: mine.hero.uses })}
              pressed={skilled}
              busy={busy}
              off={view.skill.length === 0}
              onClick={() => (mine.hero!.role === 'shield' ? void send({ type: 'skill', id: you }) : setSkilled(!skilled))}
            />
            <Button main busy={busy} onClick={() => void send({ type: 'end' })}>
              {t('mistEnd')}
            </Button>
          </div>
        )
      )}
      {open === 'map' && <MapSheet view={view} onSaves={() => setOpen('saves')} onClose={() => setOpen(null)} />}
      {open === 'saves' && <SaveSheet view={view} onClose={() => setOpen(null)} />}
      {open === 'check' && <CheckSheet heroes={heroes} onClose={() => setOpen(null)} />}
      {open && typeof open === 'object' && 'ask' in open && <CheckSheet key="ask" ask={open.ask} heroes={heroes} onClose={() => setOpen(null)} />}
      {open === 'scene' && view.scene && (
        <SceneSheet key={view.scene.at} scene={view.scene} fight={fight} ready={heroes.length > 0} onAsk={(ask) => setOpen(ask ? { ask } : 'check')} onClose={() => setOpen(null)} />
      )}
      {open === 'foes' && (
        <Sheet title={t('mistFoes')} onClose={() => setOpen(null)}>
          <p className="muted">{t('mistFoesText')}</p>
          <div className="foeList">
            {MIST_FOE_IDS.map((foe) => (
              <Press
                kind="side"
                key={foe}
                className="choice"
                onClick={() => {
                  setPlacing(foe);
                  setSelected(null);
                  setZone(null);
                  setOpen(null);
                }}
              >
                <FoeFigure foe={foe} />
                <span>
                  <strong>{t(`mistFoe.${foe}`)}</strong>
                  <span className="small muted tabular">{t('mistValues', { life: MIST_FOES[foe].life, guard: MIST_FOES[foe].guard, damage: MIST_FOES[foe].damage, range: MIST_FOES[foe].range })}</span>
                </span>
              </Press>
            ))}
          </div>
        </Sheet>
      )}
      {shownHero?.hero && (
        <Sheet title={shownHero.hero.name} onClose={() => setOpen(null)}>
          <p className="muted">{`${nameOf(shownHero.id)}, ${t(`mistRole.${shownHero.hero.role}`)}`}</p>
          <dl className="heroStats tabular">
            {STATS.map((s) => (
              <div key={s}>
                <dt>{t(`mistStat.${s}`)}</dt>
                <dd>{number(shownHero.hero!.stats[s])}</dd>
              </div>
            ))}
          </dl>
          <RoleText role={shownHero.hero.role} life={`${number(shownHero.life)} / ${number(shownHero.max)}`} />
        </Sheet>
      )}
    </>
  );
}

function dangerOf(heroes: readonly MistUnit[], foes: readonly MistUnit[]) {
  return mistDanger(
    heroes.map((u) => ({ life: u.life, guard: u.guard, damage: MIST_ROLES[u.hero!.role].damage, attack: u.hero!.stats[MIST_ROLES[u.hero!.role].stat] })),
    foes.map((u) => ({ ...MIST_FOES[u.foe!], life: u.life })),
  );
}

interface BoardProps {
  view: MistView;
  selected: string | null;
  zone: number | null;
  skilled: boolean;
  leads: boolean;
  unitName: (u: MistUnit) => string;
  onTap: (at: number) => void;
}
function Board({ view, selected, zone, skilled, leads, unitName, onTap }: BoardProps) {
  const { t, number } = useI18n();
  const { you, memberOf, busy } = useTable();
  const fight = view.phase === 'fight';
  /** Wo jede Figur zuletzt stand, damit sie von dort herübergleitet. */
  const before = useRef<Record<string, number>>({});
  const from = before.current;
  useEffect(() => {
    before.current = Object.fromEntries(view.units.map((u) => [u.id, u.at]));
  });
  // Treffer nur zeigen, wenn sie gerade passieren, nicht beim Laden der Seite.
  const [first] = useState(view.last?.n ?? 0);
  const { last } = view;
  const marks = last && last.n !== first ? last : null;
  return (
      <div className="chessBoard mistBoard" role="group" aria-label={t(`mistPlace.${view.place}`)}>
        {view.tiles.map((tile, at) => {
          const unit = view.units.find((u) => u.at === at);
          const part = mistZone(view.place, at);
          const closed = !view.open.includes(part);
          const aim = unit && (skilled ? view.skill.includes(unit.id) : view.targets.includes(unit.id) || view.help.includes(unit.id));
          const strikes = marks?.strikes.filter((s) => s.at === at) ?? [];
          const healed = marks?.healed && unit?.id === marks.healed.id ? marks.healed.amount : 0;
          const name = `${'abcdefgh'[at % MIST_SIZE]}${MIST_SIZE - Math.floor(at / MIST_SIZE)}`;
          const classes = [
            tile === null ? 'fog' : `ground${tile === '#' ? ' wall' : tile === 'W' ? ' lake' : (at + Math.floor(at / MIST_SIZE)) % 2 ? ' odd' : ''}`,
            closed && tile !== null && 'closed',
            closed && part === zone && 'chosen',
            fight && !skilled && view.reach.includes(at) && 'target',
            aim && 'capture',
            unit && (unit.id === selected || unit.id === view.turn) && 'selected',
          ];
          return (
            <Press
              kind="field"
              key={at}
              data-at={`mist${at}`}
              className={classes.filter(Boolean).join(' ')}
              disabled={busy || (tile === null && !leads)}
              aria-label={unit ? `${name}, ${unitName(unit)}, ${t('mistLife')} ${number(unit.life)}` : `${name}, ${t(tile === null ? 'mistFog' : tile === '.' ? 'mistFloor' : 'mistBlocked')}`}
              onClick={() => onTap(at)}
            >
              {tile && <TileFigure tile={tile} />}
              {unit && (
                <Glide key={unit.id} from={from[unit.id] !== undefined && from[unit.id] !== at ? `mist${from[unit.id]}` : null}>
                  <span className={`mistUnit${unit.life === 0 ? ' down' : ''}${unit.warded ? ' warded' : ''}${unit.id === you ? ' own' : ''}`}>
                    {unit.foe ? <FoeFigure foe={unit.foe} /> : <Avatar seed={memberOf(unit.id)?.avatar ?? 'leer'} size={48} />}
                    <span className={`lifeBar${unit.burns ? ' burns' : ''}`}>
                      <span style={{ width: `${(100 * unit.life) / unit.max}%` }} />
                    </span>
                  </span>
                </Glide>
              )}
              {(strikes.length > 0 || healed > 0) && (
                <span key={`n${marks!.n}`} className={`hitMark tabular${healed ? ' good' : ''}`} aria-hidden>
                  {healed ? `+${number(healed)}` : strikes.map((s) => (s.damage ? `−${number(s.damage)}` : t('mistMiss'))).join(' ')}
                </span>
              )}
            </Press>
          );
        })}
      </div>
  );
}

function Dice({ dice }: { dice: readonly [number, number] }) {
  return (
    <svg className="mistDice" viewBox="0 0 58 28" role="img" aria-label={`${dice[0]} + ${dice[1]}`}>
      <Die value={dice[0]} x={1} y={1} />
      <Die value={dice[1]} x={31} y={1} />
    </svg>
  );
}

/** Was zuletzt im Kampf geschah. Die Zeile behält ihre Höhe, damit nichts springt. */
function LastLine({ view, unitName }: { view: MistView; unitName: (u: { name: string | null; foe: MistFoeId | null }) => string }) {
  const { t } = useI18n();
  const { last } = view;
  if (!last) return <p className="mistLast" />;
  const target = view.units.find((u) => u.id === last.healed?.id);
  const [one] = last.strikes;
  const outcome = (s: (typeof last.strikes)[number]) =>
    `${unitName(s)}: ${s.damage ? t('mistDamage', { n: s.damage }) : t('mistMiss')}${s.fell ? `, ${t(s.foe ? 'mistBeaten' : 'mistFell')}` : ''}`;
  const role = view.units.find((u) => u.id === last.by)?.hero?.role;
  return (
    <p className="mistLast small">
      {last.strikes.length === 1 && one ? (
        <>
          <Dice key={last.n} dice={one.dice} />
          <span className="tabular">{t('mistSum', { plus: one.plus, sum: one.dice[0] + one.dice[1] + one.plus, need: one.need })}</span>
        </>
      ) : null}
      <span>
        {last.strikes.length === 1
          ? outcome(one!)
          : `${unitName(last)}: ${[
              last.kind === 'skill' && role ? t(`mistSkill.${role}`) : last.kind === 'help' ? t('mistHelped') : '',
              ...last.strikes.map(outcome),
              last.healed && target?.hero ? `${target.hero.name} +${last.healed.amount}` : '',
            ]
              .filter(Boolean)
              .join(', ')}`}
      </span>
    </p>
  );
}

function CheckCard({ check, heroes }: { check: MistCheck; heroes: readonly MistUnit[] }) {
  const { t, number } = useI18n();
  const { memberOf } = useTable();
  return (
    <section className="mistCheck">
      <h2>{t('mistCheckOn', { stat: t(`mistStat.${check.stat}`) })}</h2>
      <p className="muted">{t('mistCheckNeed', { n: check.need })}</p>
      <ul>
        {check.rolls.map((r) => (
          <li key={r.id}>
            <Avatar seed={memberOf(r.id)?.avatar ?? 'leer'} size={36} />
            <span className="name">{heroes.find((u) => u.id === r.id)?.hero?.name}</span>
            {r.dice ? (
              <>
                <Dice dice={r.dice} />
                <span className="tabular">{`+ ${number(r.plus)} = ${number(r.dice[0] + r.dice[1] + r.plus)}`}</span>
                <strong className={r.good ? 'good' : 'muted'}>{t(r.good ? 'mistGood' : 'mistBad')}</strong>
              </>
            ) : (
              <span className="muted">{t('mistRolling')}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RoleText({ role, life }: { role: MistRoleId; life: string }) {
  const { t } = useI18n();
  const { guard, damage, range, stat } = MIST_ROLES[role];
  return (
    <div className="roleText">
      <p className="tabular">{t('mistValues', { life, guard, damage, range })}</p>
      <p className="muted">{t('mistAttackWith', { stat: t(`mistStat.${stat}`) })}</p>
      <p>
        <strong>{t(`mistSkill.${role}`)}</strong>
        {`: ${t(`mistSkillText.${role}`)}`}
      </p>
    </div>
  );
}

/** Wartende Helden zuerst, ein neuer geht immer. */
function HeroForm({ waiting }: { waiting: MistView['waiting'] }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [fresh, setFresh] = useState(false);
  if (waiting.length === 0 || fresh) return <NewHero {...(waiting.length > 0 ? { onBack: () => setFresh(false) } : {})} />;
  return (
    <section className="heroForm">
      <h2>{t('mistTake')}</h2>
      <p className="muted">{t('mistTakeText')}</p>
      <div className="heroPick">
        {waiting.map((h) => (
          <Press key={h.id} kind="side" className="choice" disabled={busy} onClick={() => void send({ type: 'take', id: h.id })}>
            <span>
              <strong>{h.name}</strong>
              <span className="small muted tabular">{t('mistTakeLine', { role: t(`mistRole.${h.role}`), n: h.life, of: h.max })}</span>
            </span>
            <CaretRight size={18} aria-hidden />
          </Press>
        ))}
      </div>
      <Button onClick={() => setFresh(true)}>{t('mistNew')}</Button>
    </section>
  );
}

/** Der eigene Held. Die Punkte sind schon sinnvoll verteilt, man kann also gleich anfangen. */
function NewHero({ onBack }: { onBack?: () => void }) {
  const { t, number } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  const [name, setName] = useState(() => memberOf(you)?.name ?? '');
  const [role, setRole] = useState<MistRoleId>('shield');
  const [stats, setStats] = useState<StatValues>(MIST_ROLES.shield.start);
  const left = STAT_POINTS - STATS.reduce((n, s) => n + stats[s], 0);
  const change = (stat: Stat, by: number) => setStats({ ...stats, [stat]: stats[stat] + by });
  return (
    <section className="heroForm">
      <h2>{t('mistMake')}</h2>
      <label className="field">
        <span>{t('mistHeroName')}</span>
        <input maxLength={MIST_NAME} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <Choice
        label={t('mistHeroRole')}
        value={role}
        onChange={(next) => {
          setRole(next);
          setStats(MIST_ROLES[next].start);
        }}
        options={MIST_ROLE_IDS.map((id) => ({ value: id, label: t(`mistRole.${id}`) }))}
      />
      <RoleText role={role} life={number(lifeOf(role, stats))} />
      <div className="statRows" role="group" aria-label={t('mistPoints', { n: left })}>
        <p className="small muted">{t('mistPoints', { n: left })}</p>
        {STATS.map((stat) => (
          <div key={stat} className="statRow">
            <span>
              {t(`mistStat.${stat}`)}
              <span className="small muted">{t(`mistStatText.${stat}`)}</span>
            </span>
            <Press kind="icon" className="stepper" aria-label={`${t(`mistStat.${stat}`)} −1`} disabled={stats[stat] === 0} onClick={() => change(stat, -1)}>
              −
            </Press>
            <span className="tabular">{number(stats[stat])}</span>
            <Press kind="icon" className="stepper" aria-label={`${t(`mistStat.${stat}`)} +1`} disabled={stats[stat] === STAT_MAX || left === 0} onClick={() => change(stat, 1)}>
              +
            </Press>
          </div>
        ))}
      </div>
      <Button main busy={busy || !statsFit(stats) || !cleanText(name, MIST_NAME)} onClick={() => void send({ type: 'hero', name, role, stats })}>
        {t('mistReady')}
      </Button>
      {onBack && <Button onClick={onBack}>{t('mistBack')}</Button>}
    </section>
  );
}

function MapSheet({ view, onSaves, onClose }: { view: MistView; onSaves: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const fight = view.phase === 'fight';
  const act = (move: unknown) => void send(move).then((problem) => problem || onClose());
  return (
    <Sheet title={t('mistMap')} onClose={onClose}>
      <p className="muted">{t('mistMapText')}</p>
      {fight ? (
        <>
        <Button busy={busy} onClick={() => act({ type: 'stop' })}>
          {t('mistStop')}
        </Button>
          <p className="small muted">{t('mistSaveFight')}</p>
        </>
      ) : (
        <>
          <Choice label={t('mistPlaces')} value={view.place} onChange={(place) => act({ type: 'place', place })} options={MIST_PLACE_IDS.map((id) => ({ value: id, label: t(`mistPlace.${id}`) }))} />
          <Choice
            label={t('mistTale')}
            value={view.scene?.tale ?? ''}
            onChange={(tale: MistTaleId | '') => act({ type: 'tale', tale: tale || null })}
            options={[{ value: '' as const, label: t('mistTale.none') }, ...MIST_TALE_IDS.map((id) => ({ value: id, label: t(`mistTale.${id}`) }))]}
          />
          <Button busy={busy} onClick={() => act({ type: 'rest' })}>
            {t('mistRest')}
          </Button>
          <Button onClick={onSaves}>
            <FloppyDisk size={22} aria-hidden /> {t('mistSaves')}
          </Button>
        </>
      )}
    </Sheet>
  );
}

/** Sichern und Laden. Alles liegt auf dem Gerät der Leitung, der Server prüft beim Laden nach. */
function SaveSheet({ view, onClose }: { view: MistView; onClose: () => void }) {
  const { t, language } = useI18n();
  const { send, busy } = useTable();
  const [list, setList] = useState(mistSaves);
  const [picked, setPicked] = useState<SavedMist | null>(null);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState<'mistSaved' | 'mistSaveFailed' | 'mistLoadFailed' | `error.${Problem}` | null>(null);
  const date = new Intl.DateTimeFormat(LANGUAGES[language].numbers, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const nameOf = ({ save }: SavedMist) => (save.tale ? `${t(`mistTale.${save.tale.id}`)}, ${t('mistScene')} ${save.tale.at + 1}` : t(`mistPlace.${save.place}`));
  const inPlay = view.units.some((u) => u.hero);
  const empty = !inPlay && view.waiting.length === 0;
  const pick = (next: SavedMist | null) => {
    setPicked(next);
    setSure(false);
    setNote(null);
  };
  const failed = note && note !== 'mistSaved' && <p role="alert">{t(note)}</p>;

  if (picked)
    return (
      <Sheet title={nameOf(picked)} onClose={onClose}>
        <p className="small muted tabular">{date.format(picked.at)}</p>
        <p>{picked.save.heroes.map((h) => h.name).join(', ')}</p>
        <p className="muted">{t('mistLoadText')}</p>
        {!empty && <p>{t('mistLoadOver')}</p>}
        {failed}
        <Button main busy={busy} onClick={() => void send({ type: 'load', save: picked.save }).then((problem) => (problem ? setNote(problem === 'illegal' ? 'mistLoadFailed' : `error.${problem}`) : onClose()))}>
          {t('mistLoad')}
        </Button>
        <Button
          onClick={() => {
            if (!sure) return setSure(true);
            const gone = dropMistSave(picked.at);
            setList(mistSaves());
            pick(null);
            if (!gone) setNote('mistSaveFailed');
          }}
        >
          {t(sure ? 'mistDeleteSure' : 'mistDelete')}
        </Button>
        <Button onClick={() => pick(null)}>{t('mistBack')}</Button>
      </Sheet>
    );
  const full = list.length >= SAVES_MAX;
  return (
    <Sheet title={t('mistSaves')} onClose={onClose}>
      <p className="muted">{t('mistSaveText')}</p>
      {forgets() && <p>{t('mistSaveInstall')}</p>}
      <Button
        main={!empty}
        busy={empty || full || note === 'mistSaved'}
        onClick={() => {
          setNote(addMistSave(view) ? 'mistSaved' : 'mistSaveFailed');
          setList(mistSaves());
        }}
      >
        {t(note === 'mistSaved' ? 'mistSaved' : 'mistSave')}
      </Button>
      {failed}
      {(empty || full) && note !== 'mistSaved' && <p className="small muted">{t(empty ? 'mistSaveEmpty' : 'mistSaveFull', { n: SAVES_MAX })}</p>}
      {list.length > 0 && (
        <div className="heroPick">
          {list.map((s) => (
            <Press key={s.at} kind="side" className="choice" onClick={() => pick(s)}>
              <span>
                <strong>{nameOf(s)}</strong>
                <span className="small muted tabular">{`${date.format(s.at)}, ${s.save.heroes.map((h) => h.name).join(', ')}`}</span>
              </span>
              <CaretRight size={18} aria-hidden />
            </Press>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** Die Szene des Abenteuers. Der Server schickt sie nur der Leitung. */
function SceneSheet({ scene, fight, ready, onAsk, onClose }: { scene: MistSceneView; fight: boolean; ready: boolean; onAsk: (ask: Ask | null) => void; onClose: () => void }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const go = (at: number) => void send({ type: 'scene', scene: at }).then((problem) => problem || onClose());
  return (
    <Sheet title={scene.title} onClose={onClose}>
      <p className="small muted tabular">{t('mistSceneOf', { n: scene.at + 1, of: scene.of })}</p>
      <h3 className="sceneHead">{t('mistRead')}</h3>
      <p className="sceneRead" lang="de">
        {scene.read}
      </p>
      <h3 className="sceneHead">{t('mistNotes')}</h3>
      <ul className="sceneNotes" lang="de">
        {scene.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <h3 className="sceneHead">{t('mistChecks')}</h3>
      {scene.checks.map((check) => (
        <div key={check.what} className="sceneCheck">
          <div lang="de">
            <p>
              <strong>{check.what}</strong>
            </p>
            <p className="small muted">{`${t(`mistStat.${check.stat}`)}, ${t(`mistNeed.${check.need as 6}`)}`}</p>
            <p>{`${t('mistGood')}: ${check.good}`}</p>
            <p>{`${t('mistBad')}: ${check.bad}`}</p>
          </div>
          <Button busy={busy || fight || !ready} onClick={() => onAsk({ stat: check.stat, need: check.need })}>
            {t('mistAsk')}
          </Button>
        </div>
      ))}
      <Button busy={busy || fight || !ready} onClick={() => onAsk(null)}>
        {t('mistOwnCheck')}
      </Button>
      <p className="small muted">{t(fight ? 'mistSceneFight' : 'mistSceneText')}</p>
      <div className="sceneTurn">
        {scene.at > 0 && (
          <Button busy={busy || fight} onClick={() => go(scene.at - 1)}>
            <CaretLeft size={18} aria-hidden /> {t('mistScenePrev')}
          </Button>
        )}
        {scene.at + 1 < scene.of && (
          <Button main busy={busy || fight} onClick={() => go(scene.at + 1)}>
            {t('mistSceneNext')} <CaretRight size={18} aria-hidden />
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function CheckSheet({ heroes, ask, onClose }: { heroes: readonly MistUnit[]; ask?: Ask; onClose: () => void }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [stat, setStat] = useState<Stat>(ask?.stat ?? 'might');
  const [need, setNeed] = useState<number>(ask?.need ?? 8);
  const [who, setWho] = useState('');
  return (
    <Sheet title={t('mistCheck')} onClose={onClose}>
      <Choice label={t('mistCheckStat')} value={stat} onChange={setStat} options={STATS.map((s) => ({ value: s, label: t(`mistStat.${s}`) }))} />
      <Choice label={t('mistCheckHard')} value={need} onChange={setNeed} options={CHECKS.map((n) => ({ value: n, label: t(`mistNeed.${n}`) }))} />
      <Choice label={t('mistCheckWho')} value={who} onChange={setWho} options={[{ value: '', label: t('mistAll') }, ...heroes.map((u) => ({ value: u.id, label: u.hero!.name }))]} />
      <Button main busy={busy} onClick={() => void send({ type: 'check', stat, need, who: who || null }).then((problem) => problem || onClose())}>
        {t('mistAsk')}
      </Button>
    </Sheet>
  );
}
