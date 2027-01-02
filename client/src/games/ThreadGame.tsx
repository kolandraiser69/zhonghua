import { ArrowClockwise, Cards, Check, HourglassMedium, ShieldCheck, Sneaker } from '@phosphor-icons/react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BUILDING_GOOD, BUILDING_ROW, BUILDINGS, CITY, CITY_WATER, eraCard, filledCells, GOODS_T, inventionCard, isBuilding, mapRings, PATH_GOOD, PATHS, payFor, peopleCard, pieceCells, pieceFits, stepPrice, THREAD_STEPS, threadMap, wonderAt,
  type Piece, type Purse, type ThreadCard, type ThreadEra, type ThreadFx, type ThreadGood, type ThreadInvention, type ThreadPath, type ThreadPeople, type ThreadSeatView, type ThreadView, type ThreadWonder,
} from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Option, Press } from '../ui/Press.tsx';
import { useWide } from '../ui/wide.ts';
import { Seat } from './Seat.tsx';
import { BUILDING_COLOR, BUILDING_ICON, ERA_ICON, FxIcon, GOOD_ICON, InventionSign, PATH_COLOR, PATH_ICON, PEOPLE_ICON, WonderSign } from './ThreadArt.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { SEAT_FILL } from './IslesArt.tsx';
import { Token } from './WorldToken.tsx';
import './thread.css';

const TABS = ['paths', 'map', 'city'] as const;
type Tab = (typeof TABS)[number];

export function ThreadGame({ view }: { view: ThreadView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const wide = useWide();
  const words = useThreadWords();
  const [tab, setTab] = useState<Tab>('paths');
  const [who, setWho] = useState<string | null>(null);
  const [cell, setCell] = useState<{ path: ThreadPath; at: number } | null>(null);
  const [mix, setMix] = useState<Purse | null>(null);
  const [land, setLand] = useState<number | null>(null);
  const [spot, setSpot] = useState<number | null>(null);
  const [turned, setTurned] = useState(0);
  const [choice, setChoice] = useState<ThreadInvention | ThreadPeople | null>(null);
  const [sheet, setSheet] = useState<'era' | 'cards' | null>(null);

  const mine = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const task = view.task;
  const own = myTurn ? task : null;
  const ended = useRoundNote(view, view.winners);

  // Wartet eine Aufgabe, zeigt das Handy von selbst das richtige Brett.
  const need: Tab | null = own?.kind === 'find' || own?.kind === 'conquer' ? 'map' : own?.kind === 'place' ? 'city' : myTurn && !own ? 'paths' : null;
  useEffect(() => {
    if (need) setTab(need);
    if (need) setWho(null);
    setLand(null);
    setSpot(null);
    setTurned(0);
    setChoice(null);
    setMix(null);
  }, [view.step, view.game, need]);

  const act = (move: unknown) => void send(move).then((problem) => problem || setSheet(null));
  const shown = view.seats.find((s) => s.id === (who ?? you)) ?? view.seats[0]!;

  const path = cell?.path ?? null;
  const at = path && mine ? mine.paths[path] : 12;
  const cards = mine ? [...(mine.people ? [peopleCard(mine.people)] : []), ...(mine.eras.at(-1) ? [eraCard(mine.eras.at(-1)!)] : [])] : [];
  const cheaper = cards.filter((c) => c.cheap === path).length;
  const walking = myTurn && !task && path !== null && at < 12;
  const pay = walking ? (mix ?? payFor(mine!.goods, path, at, cheaper)) : null;

  /** Eine beliebige Ware des Preises stattdessen hiermit bezahlen. */
  function payWith(good: ThreadGood) {
    if (!pay || !path || pay[good] >= mine!.goods[good]) return;
    const least = (g: ThreadGood) => (g === PATH_GOOD[path] ? stepPrice(at).own : 0);
    const from = GOODS_T.filter((g) => g !== good && pay[g] > least(g)).sort((a, b) => pay[b] - pay[a])[0];
    if (from) setMix({ ...pay, [good]: pay[good] + 1, [from]: pay[from] - 1 });
  }

  const note =
    view.result === 'left'
      ? t('zfLeft')
      : ended ??
        (view.phase === 'people'
          ? t(view.offer ? 'zfPickPeople' : 'zfWaitPeople')
          : mine?.done && !myTurn
            ? t('zfDone', { name: nameOf(view.turn!) })
            : own
              ? t(own.kind === 'place' ? (isBuilding(own.piece) ? 'zfTask.build' : 'zfTask.wonder') : `zfTask.${own.kind}`)
              : walking && !pay
                ? t('zfPoor')
                : myTurn
                  ? t('zfYourTurn')
                  : null);

  const seats = (
    <ul className="members compact threadSeats">
      {[...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you)].map((s) => (
        <Seat key={s.id} id={s.id} active={view.phase === 'people' ? !s.people : view.turn === s.id || view.winners.includes(s.id)} mark={number(s.points)} onOpen={() => { setWho(s.id === you ? null : s.id); setTab('city'); }}>
          <span className="threadAge small muted">
            <svg viewBox="-17 -17 34 34" aria-hidden><Token seat={s.token} /></svg>
            {s.done ? <Check size={14} aria-label={t('zfFinished')} /> : <span aria-label={t('zfAge', { n: s.age, of: view.length })}>{ROMAN[s.age]}</span>}
          </span>
        </Seat>
      ))}
    </ul>
  );

  if (view.phase === 'people')
    return (
      <>
        {seats}
        <section className="threadChoice">
          {(view.offer ?? (mine?.people ? [mine.people] : [])).map((id) => (
            <CardTile key={id} icon={icon(PEOPLE_ICON[id])} name={t(`zfPeople.${id}`)} lines={words.card(peopleCard(id))} on={choice === id || !view.offer} onClick={view.offer ? () => setChoice(id) : undefined} />
          ))}
        </section>
        <Status turn={view.offer ? you : null} note={note} />
        {view.offer && (
          <div className="actions">
            <Button main busy={busy || choice === null} onClick={() => act({ type: 'people', people: choice })}>{t('zfTakePeople')}</Button>
          </div>
        )}
      </>
    );

  const info = cell ? words.step(cell.path, cell.at) : t('zfInfo');
  const boards: Record<Tab, ReactNode> = {
    paths: (
      <div className="threadPaths">
        {PATHS.map((p) => (
          <PathRow key={p} path={p} view={view} you={you} chosen={cell?.path === p ? cell.at : null} live={myTurn && !task} onPick={(n) => { setMix(null); setCell({ path: p, at: n }); }} />
        ))}
        <p className="threadInfo small">{info}</p>
      </div>
    ),
    map: <LandMap view={view} chosen={land} onPick={myTurn ? setLand : undefined} />,
    city: <CityBoard seat={shown} placing={own?.kind === 'place' && shown.id === you ? own.piece : null} spot={spot} turned={turned} onSpot={setSpot} />,
  };
  const inventing = own?.kind === 'invent';
  const fits = own?.kind === 'place' && spot !== null && pieceFits(own.piece, spot, turned, filledCells(mine!.city));

  return (
    <>
      {seats}
      {!wide && !inventing && view.phase !== 'done' && (
        <div className="options threadTabs" role="group" aria-label={t('zfBoards')}>
          {TABS.map((id) => (
            <Option key={id} on={tab === id} onClick={() => { setTab(id); if (id === 'city') setWho(null); }}>{t(`zfTab.${id}`)}</Option>
          ))}
        </div>
      )}
      <section className={`threadBoard${inventing ? ' inventing' : ''}`}>
        {view.phase === 'done' ? (
          <Sums view={view} />
        ) : inventing ? (
          <ul className="threadMarket">
            {view.market.map((id) => (
              <li key={id}>
                <CardTile icon={<InventionSign id={id} />} name={t(`zfInvention.${id}`)} lines={words.card(inventionCard(id))} on={choice === id} onClick={() => setChoice(id)} />
              </li>
            ))}
          </ul>
        ) : wide ? null : (
          boards[tab]
        )}
      </section>
      {wide && !inventing && view.phase !== 'done' && <section className="threadLeft">{boards.paths}</section>}
      {wide && <section className="threadMid">{boards.map}</section>}
      {wide && <section className="threadRight">{boards.city}</section>}
      {mine && view.phase !== 'done' && (
        <section className="threadOwn">
          {GOODS_T.map((g) => {
            const Sign = GOOD_ICON[g];
            const asked = own?.kind === 'any';
            return (
              <Press key={g} kind="play" className={`slip${asked ? ' asked' : ''}`} disabled={busy || (!asked && !pay)} aria-label={`${t(`zfFx.${g}`)}: ${number(mine.goods[g])}${pay?.[g] ? `, −${pay[g]}` : ''}`} onClick={() => (asked ? act({ type: 'good', good: g }) : payWith(g))}>
                <Sign size={22} weight="fill" aria-hidden style={{ color: PATH_COLOR[PATHS.find((p) => PATH_GOOD[p] === g)!] }} />
                <strong className="tabular">{number(mine.goods[g])}</strong>
                {pay && pay[g] > 0 && <span className="threadPay tabular">−{pay[g]}</span>}
              </Press>
            );
          })}
        </section>
      )}
      <Status turn={view.turn} note={note} />
      {mine && view.phase === 'play' && (
        <div className="actions">
          {myTurn && !task && <Round icon={Sneaker} label={t('zfStep')} main busy={busy} off={!pay} onClick={() => act({ type: 'step', path, pay })} />}
          {myTurn && !task && <Round icon={HourglassMedium} label={t(mine.age >= view.length ? 'zfFinish' : 'zfAgeShort')} busy={busy} onClick={() => setSheet('era')} />}
          {(own?.kind === 'find' || own?.kind === 'conquer') && <Round icon={Check} label={t(own.kind === 'find' ? 'zfFind' : 'zfConquer')} main busy={busy} off={land === null} onClick={() => act({ type: 'land', at: land })} />}
          {own?.kind === 'place' && !isBuilding(own.piece) && <Round icon={ArrowClockwise} label={t('zfTurn')} onClick={() => setTurned((turned + 1) % 4)} />}
          {own?.kind === 'place' && <Round icon={Check} label={t('zfPlace')} main busy={busy} off={!fits} onClick={() => act({ type: 'place', at: spot, turn: turned })} />}
          {inventing && <Round icon={Check} label={t('zfInvent')} main busy={busy} off={choice === null} onClick={() => act({ type: 'invent', invention: choice })} />}
          <Round icon={Cards} label={t('zfCards', { n: view.hand.length })} onClick={() => setSheet('cards')} />
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
      {sheet && mine && <CardSheet view={view} mine={mine} ask={sheet === 'era' && myTurn && !task} onPlay={(card) => act({ type: 'era', card })} onClose={() => setSheet(null)} />}
    </>
  );
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const icon = (Sign: (typeof ERA_ICON)[ThreadEra]) => <Sign size={30} aria-hidden />;

/** Wirkungen in Worten. */
export function useThreadWords() {
  const { t } = useI18n();
  const one = (fx: ThreadFx): string => {
    const [what, arg] = fx;
    if (what === 'build') return t(`zfFx.${arg}`);
    if (what === 'roll') return t(arg ? 'zfFx.roll1' : 'zfFx.roll0');
    if (what === 'per') return t(`zfPer.${arg}`, { n: fx[2] });
    if (what === 'pts') return t('zfFx.pts', { n: arg });
    return arg > 1 ? `${t(`zfFx.${what}`)} ×${arg}` : t(`zfFx.${what}`);
  };
  const all = (list: readonly ThreadFx[]) => list.map(one).join(', ');
  return {
    all,
    card: (c: ThreadCard): { when: string; fx: readonly ThreadFx[] }[] => [
      ...(c.now ? [{ when: t('zfNow'), fx: c.now }] : []),
      ...(c.on && c.fx ? [{ when: t(`zfWhen.${c.on}`), fx: c.fx }] : []),
      ...(c.cheap ? [{ when: t('zfCheap', { path: t(`zfPath.${c.cheap}`) }), fx: [] }] : []),
    ],
    step: (path: ThreadPath, at: number): string => {
      const { own, any } = stepPrice(at);
      const price = [own > 0 && `${own} ${t(`zfFx.${PATH_GOOD[path]}`)}`, `${any} ${t('zfAnyShort')}`].filter(Boolean).join(' + ');
      const wonder = wonderAt(path, at);
      return `${t(`zfSteps.${path}`).split('|')[at]}: ${all(THREAD_STEPS[path][at]!)}. ${wonder ? `${t('zfWonderHere', { name: t(`zfWonder.${wonder}`) })} ` : ''}${t('zfPrice', { price })}`;
    },
  };
}

/** Helle Karte: Zeichen, Name und was sie bewirkt. */
function CardTile({ icon: sign, name, lines, on = false, onClick }: { icon: ReactNode; name: string; lines: { when: string; fx: readonly ThreadFx[] }[]; on?: boolean; onClick?: (() => void) | undefined }) {
  const words = useThreadWords();
  const body = (
    <>
      <span className="threadSign">{sign}</span>
      <span className="threadText">
        <strong>{name}</strong>
        {lines.map(({ when, fx }) => (
          <span key={when} className="small">
            {when}
            {fx.length > 0 && `: ${words.all(fx)}`}
          </span>
        ))}
      </span>
    </>
  );
  return onClick ? (
    <Press kind="play" className={`threadCard${on ? ' chosen' : ''}`} aria-pressed={on} onClick={onClick}>{body}</Press>
  ) : (
    <div className="threadCard">{body}</div>
  );
}

function PathRow({ path, view, you, chosen, live, onPick }: { path: ThreadPath; view: ThreadView; you: string; chosen: number | null; live: boolean; onPick: (at: number) => void }) {
  const { t } = useI18n();
  const words = useThreadWords();
  const Sign = PATH_ICON[path];
  const mine = view.seats.find((s) => s.id === you);
  return (
    <section className="threadPath" aria-label={t(`zfPath.${path}`)} style={{ ['--path' as string]: PATH_COLOR[path] }}>
      <h3 className="small">
        <span className="threadBadge"><Sign size={14} weight="bold" aria-hidden /></span>
        {t(`zfPath.${path}`)}
      </h3>
      <ol>
        {THREAD_STEPS[path].map((fx, i) => {
          const wonder = wonderAt(path, i);
          const here = view.seats.filter((s) => s.paths[path] === i + 1);
          const passed = (mine?.paths[path] ?? 0) > i;
          return (
            <li key={i}>
              <Press kind="play" className={`${passed ? 'passed ' : ''}${chosen === i ? 'chosen ' : ''}${live && mine?.paths[path] === i ? 'next' : ''}`} aria-pressed={chosen === i} aria-label={words.step(path, i)} onClick={() => onPick(i)}>
                {fx.map((f, k) => <FxIcon key={k} fx={f} />)}
                {wonder && <span className={`threadWonder${view.wonders[wonder] ? ' gone' : ''}`}><WonderSign id={wonder} /></span>}
              </Press>
              <span className="threadMarks">
                {here.map((s) => <svg key={s.id} viewBox="-17 -17 34 34" aria-hidden><Token seat={s.token} /></svg>)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Die gemeinsame Karte. Ein Sechseck ist 2 hoch und √3 breit. */
function LandMap({ view, chosen, onPick }: { view: ThreadView; chosen: number | null; onPick?: ((at: number) => void) | undefined }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  const rings = view.lands.length > 19 ? 3 : 2;
  const { cells } = threadMap(rings === mapRings(2) ? 2 : 5);
  const [w, h] = [Math.sqrt(3) * (2 * rings + 1), 3 * rings + 2];
  return (
    <div className="threadFit" style={{ ['--ratio' as string]: w / h }}>
      <div className="threadMap" style={{ ['--hex' as string]: `${100 / (2 * rings + 1)}%`, ['--tall' as string]: `${200 / h}%` }}>
        {view.lands.map((l, i) => {
          const [q, r] = cells[i]!;
          const owner = view.seats.find((s) => s.id === l.owner);
          const open = view.targets.includes(i) && onPick !== undefined;
          const label = [l.find ? t(l.find === 'pts' ? 'zfFx.pts' : `zfFx.${l.find}`, { n: 3 }) : t('zfHidden'), owner && nameOf(owner.id), l.safe && t('zfSafe')].filter(Boolean).join(', ');
          const style = { left: `${((q + r / 2 + rings) / (2 * rings + 1)) * 100}%`, top: `${((1.5 * (r + rings)) / h) * 100}%`, ...(owner ? { ['--land' as string]: `color-mix(in oklab, ${owner.token === 4 ? 'var(--muted)' : SEAT_FILL[owner.token]} 45%, var(--piece))` } : {}) };
          const body = (
            <>
              <span className={`threadHex${l.find ? '' : ' hidden'}`} />
              {l.find && !owner && <span className="threadFind"><FxIcon fx={[l.find, l.find === 'pts' ? 3 : 1] as ThreadFx} size={18} /></span>}
              {owner && <svg viewBox="-17 -17 34 34" aria-hidden><Token seat={owner.token} /></svg>}
              {l.safe && <ShieldCheck className="threadSafe" size={14} weight="fill" aria-hidden />}
            </>
          );
          return open ? (
            <Press key={i} kind="play" className={`threadLand open${chosen === i ? ' chosen' : ''}`} style={style} aria-label={label} aria-pressed={chosen === i} onClick={() => onPick(i)}>{body}</Press>
          ) : (
            <span key={i} className={`threadLand${view.targets.includes(i) ? ' target' : ''}`} style={style} role="img" aria-label={label}>{body}</span>
          );
        })}
      </div>
    </div>
  );
}

const paint = (piece: Piece) => (isBuilding(piece) ? BUILDING_COLOR[piece] : 'var(--ink)');
function CityBoard({ seat, placing, spot, turned, onSpot }: { seat: ThreadSeatView; placing: Piece | null; spot: number | null; turned: number; onSpot: (at: number) => void }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  const words = useThreadWords();
  const filled = filledCells(seat.city);
  const ghost = placing && spot !== null ? pieceCells(placing, spot, turned) : null;
  const fits = placing && spot !== null && pieceFits(placing, spot, turned, filled);
  const owner = new Map(seat.city.flatMap((p, i) => p.cells.map((c) => [c, i] as const)));
  /** Felder desselben Stücks wachsen zusammen. */
  const joins = (c: number) => {
    const same = (d: number, ok: boolean) => ok && owner.get(d) === owner.get(c);
    return `${same(c + 1, c % CITY < CITY - 1) ? ' east' : ''}${same(c + CITY, c + CITY < CITY * CITY) ? ' south' : ''}`;
  };
  return (
    <div className="threadCity">
      <p className="small threadCityHead">
        <strong>{t('zfCityOf', { name: nameOf(seat.id) })}</strong>
        <span className="muted">{seat.people && t(`zfPeople.${seat.people}`)}</span>
        <span className="muted tabular">{`${t('zfSum.lines')}: ${seat.lines}`}</span>
      </p>
      <div className="threadFit" style={{ ['--ratio' as string]: 1 }}>
        <div className="threadGrid">
          {Array.from({ length: CITY * CITY }, (_, c) => {
            const at = owner.get(c);
            const piece = at === undefined ? null : seat.city[at]!;
            const first = piece?.cells[0] === c;
            const water = CITY_WATER.includes(c);
            const Sign = piece && isBuilding(piece.piece) ? BUILDING_ICON[piece.piece] : null;
            const look = `threadCell${water ? ' water' : ''}${piece ? ` full${joins(c)}` : ''}${ghost?.includes(c) ? (fits ? ' ghost' : ' ghost bad') : ''}`;
            const style = piece ? { ['--paint' as string]: paint(piece.piece) } : ghost?.includes(c) && placing ? { ['--paint' as string]: paint(placing) } : undefined;
            if (placing) return <Press key={c} kind="field" className={look} style={style} aria-label={`${(c % CITY) + 1}, ${Math.floor(c / CITY) + 1}`} disabled={water || !!piece} onClick={() => onSpot(c)}>{content()}</Press>;
            return <span key={c} className={look} style={style}>{content()}</span>;
            function content() {
              return (
                <>
                  <i />
                  {piece && first && (Sign ? <Sign weight="bold" aria-hidden /> : <WonderSign id={piece.piece as ThreadWonder} />)}
                </>
              );
            }
          })}
        </div>
      </div>
      {placing ? (
        <p className="threadInfo small">{isBuilding(placing) ? `${t(`zfFx.${placing}`)}. ${t('zfFrom', { fx: words.all([BUILDING_ROW[placing][seat.built[placing]]!]) })}` : t(`zfWonder.${placing}`)}</p>
      ) : (
        <div className="threadIncome" role="img" aria-label={t('zfIncome')}>
          {BUILDINGS.map((b) => {
            const Sign = BUILDING_ICON[b];
            return (
              <p key={b} style={{ ['--paint' as string]: BUILDING_COLOR[b] }}>
                <Sign size={16} weight="bold" className="threadKind" />
                <span className="on"><FxIcon fx={[BUILDING_GOOD[b], 1]} size={14} /></span>
                {BUILDING_ROW[b].map((fx, i) => <span key={i} className={i < seat.built[b] ? 'on' : ''}><FxIcon fx={fx} size={14} /></span>)}
              </p>
            );
          })}
        </div>
      )}
      {!placing && seat.inventions.length > 0 && (
        <p className="threadOwned" role="img" aria-label={seat.inventions.map((id) => t(`zfInvention.${id}`)).join(', ')}>
          {seat.inventions.map((id) => <InventionSign key={id} id={id} />)}
        </p>
      )}
    </div>
  );
}

/** Die eigenen Karten. Beim neuen Zeitalter wählt man hier eine aus. */
function CardSheet({ view, mine, ask, onPlay, onClose }: { view: ThreadView; mine: ThreadSeatView; ask: boolean; onPlay: (card: ThreadEra | null) => void; onClose: () => void }) {
  const { t } = useI18n();
  const { busy } = useTable();
  const words = useThreadWords();
  const [picked, setPicked] = useState<number | null>(null);
  const last = mine.age >= view.length;
  const now = mine.eras.at(-1);
  return (
    <Sheet title={t(ask ? (last ? 'zfFinish' : 'zfNewAge') : 'zfMyCards')} onClose={onClose}>
      {ask && <p>{t(last ? 'zfFinishText' : 'zfEraText')}</p>}
      {!(ask && last) && (
        <div className="threadHand">
          {view.hand.map((id, i) => (
            <CardTile key={`${id}${i}`} icon={icon(ERA_ICON[id])} name={t(`zfEra.${id}`)} lines={words.card(eraCard(id))} on={picked === i} onClick={ask ? () => setPicked(i) : undefined} />
          ))}
        </div>
      )}
      {ask && (
        <Button main busy={busy || (!last && view.hand.length > 0 && picked === null)} onClick={() => onPlay(last || picked === null ? null : view.hand[picked]!)}>
          {t(last ? 'zfFinish' : 'zfBegin')}
        </Button>
      )}
      {!ask && (
        <div className="threadHand">
          <h3 className="small muted">{t('zfInForce')}</h3>
          {mine.people && <CardTile icon={icon(PEOPLE_ICON[mine.people])} name={t(`zfPeople.${mine.people}`)} lines={words.card(peopleCard(mine.people))} />}
          {now && <CardTile icon={icon(ERA_ICON[now])} name={t(`zfEra.${now}`)} lines={words.card(eraCard(now))} />}
          {mine.inventions.map((id) => <CardTile key={id} icon={<InventionSign id={id} />} name={t(`zfInvention.${id}`)} lines={words.card(inventionCard(id))} />)}
        </div>
      )}
    </Sheet>
  );
}

function Sums({ view }: { view: ThreadView }) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  const seats = [...view.seats].sort((a, b) => b.points - a.points);
  const rows = { points: (s) => s.points, lands: (s) => s.lands, lines: (s) => s.lines, inventions: (s) => s.inventions.length, finds: (s) => s.finds } satisfies Record<string, (s: ThreadSeatView) => number>;
  return (
    <table className="threadSums tabular">
      <thead>
        <tr>
          <td />
          {seats.map((s) => <th key={s.id} scope="col" className={s.id === you ? 'mine' : ''}>{nameOf(s.id)}</th>)}
        </tr>
      </thead>
      <tbody>
        {(Object.keys(rows) as (keyof typeof rows)[]).map((k) => (
          <tr key={k} className={k === 'points' ? 'total' : ''}>
            <th scope="row">{t(`zfSum.${k}`)}</th>
            {seats.map((s) => <td key={s.id}>{number(rows[k](s))}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
