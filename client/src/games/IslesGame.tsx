import { Anchor, Cards, Handshake, Hammer, Path, Scroll as ScrollIcon, ShieldChevron } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import {
  BUILDS, canBuild, canChase, canCity, canRoad, canShip, canTrain, canWall, COSTS, covers, emptyHand, geoOf, GOODS, looseShips, marches, openSpot, pipsOf, PROGRESS, RAID_STEPS, rateOf, RAW, shipGoals, sumOf, TRACK_TOP, TRACK_WARE, TRACKS, victimsAt, WARES,
  type Build, type Good, type IslesLog, type IslesOffer, type IslesSeat, type IslesView, type Progress, type Scroll, type Some, type Track,
} from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Choice, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Die } from './Die.tsx';
import { GoodIcon, GoodSign, GuardPiece, House, RobberPiece, SEAT_FILL } from './IslesArt.tsx';
import { PointBoard, type Point } from './PointBoard.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';
import './settle.css';

/** Was die Person gerade auf dem Brett sucht. */
type Tool = { type: 'build'; what: Build } | { type: 'sail'; from: number | null } | { type: 'march'; from: number } | { type: 'card'; card: Progress };
type Open = 'build' | 'trade' | 'cards' | 'guards' | 'owed' | { seat: string } | null;

const goodsOf = (view: IslesView): readonly Good[] => (view.mode === 'guards' ? GOODS : RAW);

/** Schiffe, die jetzt umziehen dürfen und auch ein Ziel haben. */
const sailable = (view: IslesView, me: IslesSeat): number[] => looseShips(view, me).filter((e) => !view.freshShips.includes(e) && shipGoals(view, me, e).length > 0);

/** Wo eine Ausbaukarte wirken kann. */
function cardGoals(view: IslesView, me: IslesSeat, card: Progress): { on: 'spot' | 'edge' | 'tile'; list: number[] } {
  const geo = geoOf(view.mode);
  const own = (i: number) => geo.tiles[i]!.spots.some((x) => me.towns.includes(x) || me.cities.includes(x));
  if (card === 'mason') return { on: 'spot', list: me.cities.filter((i) => canWall(view, me, i)) };
  if (card === 'healer') return { on: 'spot', list: covers(view.hand!, { rice: 1, ore: 2 }) ? me.towns.filter((i) => canCity(view, me, i)) : [] };
  if (card === 'bribe') return { on: 'spot', list: view.seats.filter((s) => s !== me).flatMap((s) => s.guards.filter((g) => g.level < 3).map((g) => g.at)) };
  const land = view.tiles.flatMap((x, i) => (x.kind === 'sea' ? [] : [i]));
  return { on: 'tile', list: land.filter((i) => (card === 'dealer' ? own(i) && (RAW as readonly string[]).includes(view.tiles[i]!.kind) : i !== view.robber)) };
}

function useIslesText() {
  const { t } = useI18n();
  const { nameOf, memberOf } = useTable();
  const named = (id: string) => memberOf(id)?.name ?? nameOf(id);
  return (entry: IslesLog): string => {
    const values = { name: named(entry.id), to: entry.to ? named(entry.to) : '', n: entry.amount ?? 0, what: '' };
    switch (entry.type) {
      case 'build':
        return t('isLog.build', { ...values, what: t(`isBuilt.${entry.what as Build}`) });
      case 'bank': {
        const [give, want] = entry.what!.split(':') as [Good, Good];
        return t('isLog.bank', { ...values, what: t(`isGood.${give}`), to: t(`isGood.${want}`) });
      }
      case 'play':
        return t('isLog.play', { ...values, what: t(`isCard.${entry.what as Exclude<Scroll, 'point'>}`) }) + (entry.amount === undefined ? '' : ` (+${entry.amount})`);
      case 'improve':
      case 'palace':
      case 'draw':
        return t(`isLog.${entry.type}`, { ...values, what: t(`isTrack.${entry.what as Track}`) });
      case 'robbed':
        return entry.secret ? t('isLog.robbedWhat', { ...values, what: t(`isGood.${entry.secret}`) }) : t('isLog.robbed', values);
      case 'march':
        return entry.to ? t('isLog.marchOut', values) : t('isLog.march', values);
      default:
        return t(`isLog.${entry.type}`, values);
    }
  };
}

export function IslesGame({ view }: { view: IslesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const say = useIslesText();
  const roundNote = useRoundNote(view, view.winners);
  const [tool, setTool] = useState<Tool | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const { phase, turn } = view;
  useEffect(() => {
    setTool(null);
    setAt(null);
    setFrom(null);
  }, [phase, turn]);
  const geo = geoOf(view.mode);
  const me = view.seats.find((s) => s.id === you && !s.out);
  const mine = turn === you && !!me;
  const hand = view.hand ?? emptyHand();
  const owed = view.owed[you] ?? 0;

  // Welche Stellen gerade gewählt werden können.
  const spots = geo.spots.map((_, i) => i);
  const edges = geo.edges.map((_, i) => i);
  const tiles = geo.tiles.map((_, i) => i);
  let goals: { on: 'spot' | 'edge' | 'tile'; list: number[] } = { on: 'spot', list: [] };
  const routes = phase === 'place' || view.free > 0;
  if (mine && me) {
    if (phase === 'robber') goals = { on: 'tile', list: tiles.filter((i) => i !== view.robber && i !== view.pirate) };
    else if (phase === 'place' && view.setup!.part === 'town') goals = { on: 'spot', list: spots.filter((i) => openSpot(view, i) && geo.spots[i]!.isle === 0) };
    else if (phase === 'place') goals = { on: 'edge', list: geo.spots[view.setup!.at!]!.edges.filter((e) => canRoad(view, me, e) || canShip(view, me, e)) };
    else if (view.free > 0) goals = { on: 'edge', list: edges.filter((e) => canRoad(view, me, e) || canShip(view, me, e)) };
    else if (tool?.type === 'build') goals = { on: tool.what === 'road' || tool.what === 'ship' ? 'edge' : 'spot', list: (tool.what === 'road' || tool.what === 'ship' ? edges : spots).filter((i) => canBuild(view, me, tool.what, i)) };
    else if (tool?.type === 'sail') goals = { on: 'edge', list: tool.from === null ? sailable(view, me) : shipGoals(view, me, tool.from) };
    else if (tool?.type === 'march') goals = { on: 'spot', list: marches(view, me, tool.from) };
    else if (tool?.type === 'card') {
      goals = cardGoals(view, me, tool.card);
    }
  }
  const spot = at !== null && goals.list.includes(at) ? at : null;
  const victims = phase === 'robber' && spot !== null ? victimsAt(view, you, spot, (id) => view.seats.find((s) => s.id === id)!.cards) : [];
  const choose = (i: number) => {
    setFrom(null);
    if (tool?.type === 'sail' && tool.from === null) {
      setTool({ type: 'sail', from: i });
      return setAt(null);
    }
    setAt(i === at ? null : i);
  };
  const act = (move: unknown) =>
    void send(move).then((problem) => {
      if (problem) return;
      setTool(null);
      setAt(null);
    });

  const points: Point[] = [];
  const target = (key: string, x: number, y: number, size: number, label: string, i: number): void => {
    points.push({ id: key, x, y, size, label, className: `isleGoal reach on-${goals.on}`, selected: spot === i, onClick: () => choose(i) });
  };
  for (const s of view.seats) {
    for (const i of [...s.towns, ...s.cities]) {
      const city = s.cities.includes(i);
      const { x, y } = geo.spots[i]!;
      points.push({ id: `h${i}`, x, y, size: city ? 0.84 : 0.62, className: 'islePiece', label: `${nameOf(s.id)}: ${t(city ? 'isBuilt.city' : 'isBuilt.town')}`, children: <House token={s.token} city={city} wall={s.walls.includes(i)} palace={s.palaces.some((p) => p.at === i)} /> });
    }
    for (const g of s.guards) {
      const { x, y } = geo.spots[g.at]!;
      points.push({ id: `g${s.id}${g.at}`, x, y, size: 0.66, className: 'islePiece', label: `${nameOf(s.id)}: ${t('isGuardLevel', { n: g.level })}`, children: <GuardPiece token={s.token} level={g.level} active={g.active} /> });
    }
  }
  const robberTile = geo.tiles[view.robber]!;
  points.push({ id: 'robber', x: robberTile.x + 0.36, y: robberTile.y - 0.3, size: 0.66, slides: true, className: 'islePiece', label: t('isRobber'), children: <RobberPiece /> });
  if (view.pirate !== null) {
    const { x, y } = geo.tiles[view.pirate]!;
    points.push({ id: 'pirate', x, y, size: 0.72, slides: true, className: 'islePiece', label: t('isPirate'), children: <RobberPiece sea /> });
  }
  if (view.dealer) {
    const { x, y } = geo.tiles[view.dealer.at]!;
    const owner = view.seats.find((s) => s.id === view.dealer!.id)!;
    points.push({ id: 'dealer', x: x - 0.44, y: y - 0.28, size: 0.5, slides: true, className: 'islePiece', label: `${t('isCard.dealer')}: ${nameOf(owner.id)}`, children: <DealerPiece token={owner.token} /> });
  }
  for (const i of goals.list) {
    if (goals.on === 'spot') target(`s${i}`, geo.spots[i]!.x, geo.spots[i]!.y, 0.86, `${t('isSpot', { n: i + 1 })}: ${geo.spots[i]!.tiles.map((x) => `${t(`isTile.${view.tiles[x]!.kind}`)} ${view.tiles[x]!.number ?? ''}`).join(', ')}`, i);
    else if (goals.on === 'edge') target(`e${i}`, geo.edges[i]!.x, geo.edges[i]!.y, 0.8, t('isEdge', { n: i + 1 }), i);
    else target(`t${i}`, geo.tiles[i]!.x, geo.tiles[i]!.y, 1.3, `${t(`isTile.${view.tiles[i]!.kind}`)} ${view.tiles[i]!.number ?? ''}`, i);
  }

  const since = view.log.findLastIndex((x) => x.type === 'roll');
  const turned = view.log.slice(Math.max(0, since));
  const news = turned.length > 1 ? turned.slice(1).slice(view.mode === 'guards' ? -1 : -2) : since < 0 ? [] : turned;
  const routeNote = phase === 'place' ? t(view.setup!.part === 'town' ? (view.mode === 'guards' && view.setup!.second ? 'isPlaceCity' : 'isPlaceTown') : 'isPlaceRoad') : t('isFree', { n: view.free });
  const note = view.result === 'left'
    ? t('lfLeft')
    : (roundNote ??
      (owed > 0
        ? t(phase === 'discard' ? 'isDiscard' : 'isGold', { n: owed })
        : !mine
          ? phase === 'discard' || phase === 'gold' ? t('isOthersChoose') : null
          : phase === 'robber'
            ? victims.length > 1 && !from ? t('isVictim') : t('isRobberGo')
            : routes ? routeNote
              : tool?.type === 'sail' ? t(tool.from === null ? 'isSailFrom' : 'isSailTo')
                : tool ? t('isPick')
                  : phase === 'roll' ? t('isRollNow') : phase === 'pair' ? t('isPair') : t('isMain')));
  const cards = view.scrolls.length + view.progress.length;
  const tradeOpen = phase === 'main' && view.free === 0;
  const offers = view.offers.filter((o) => o.from === you || o.to === you || (o.to === null && me));
  const [left, top, right, bottom] = [Math.min(...geo.tiles.map((x) => x.x)) - 1.1, Math.min(...geo.tiles.map((x) => x.y)) - 1.34, Math.max(...geo.tiles.map((x) => x.x)) + 1.1, Math.max(...geo.tiles.map((x) => x.y)) + 1.34];
  const box = [left, top, right - left, bottom - top] as const;

  return (
    <>
      <ul className="members compact">
        {[...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you).filter((s) => s.id !== you)].map((s) => (
          <Seat key={s.id} id={s.id} faded={s.out} active={phase === 'done' ? view.winners.includes(s.id) : turn === s.id} mark={number(view.totals[s.id] ?? s.points)} onOpen={() => setOpen({ seat: s.id })}>
            <span className="isleSeat small tabular">
              <svg className="seatToken" viewBox="-17 -17 34 34" aria-hidden>
                <Token seat={s.token} />
              </svg>
              <span aria-label={t('isCards', { n: s.cards })}>
                <Cards size={16} aria-hidden /> {number(s.cards)}
              </span>
            </span>
          </Seat>
        ))}
      </ul>
      {/* Ein Angebot nimmt den Platz der Neuigkeiten ein, damit das Brett nicht springt. */}
      {offers.length > 0 && phase !== 'done' ? (
        <ul className="offers">
          {offers.map((offer) => (
            <OfferLine key={offer.id} offer={offer} able={covers(hand, offer.want)} />
          ))}
        </ul>
      ) : (
        <div className={`isleNews mode-${view.mode}`}>
          {view.dice && <Dice key={view.rolls} dice={view.dice} event={view.event} />}
          <ol aria-label={t('stLogTitle')}>
            {news.map((entry) => (
              <li key={entry.n}>{say(entry)}</li>
            ))}
            {news.length === 0 && <li className="muted">{t('isGoal', { n: view.goal })}</li>}
          </ol>
          {view.raid && <Raid view={view} />}
        </div>
      )}
      <div className="isleStage">
        <PointBoard className={`isleBoard mode-${view.mode}`} label={t('isBoard')} box={box} size={0.8} points={points}>
          <Ground view={view} />
        </PointBoard>
      </div>
      <Status turn={owed > 0 ? you : turn} note={note} hints={{ illegal: t('stBad') }} />
      {me && phase !== 'done' && (
        <ul className="goodsRow tabular" aria-label={t('isHand')}>
          {goodsOf(view).map((good) => (
            <li key={good} className={hand[good] === 0 ? 'none' : ''} aria-label={`${t(`isGood.${good}`)}: ${hand[good]}`}>
              <GoodIcon kind={good} />
              <strong>{number(hand[good])}</strong>
            </li>
          ))}
        </ul>
      )}
      {me && phase !== 'done' && (
        <div className={`actions isleActions${view.mode === 'guards' ? ' many' : ''}`}>
          {owed > 0 ? (
            <Button main busy={busy} onClick={() => setOpen('owed')}>
              {t(phase === 'discard' ? 'isDiscardGo' : 'isGoldGo')}
            </Button>
          ) : mine && phase === 'robber' ? (
            victims.length > 1 ? (
              victims.map((id) => (
                <Button key={id} busy={busy} onClick={() => act({ type: 'robber', at: spot, from: id })}>
                  {nameOf(id)}
                </Button>
              ))
            ) : (
              <Button main busy={busy || spot === null} onClick={() => act({ type: 'robber', at: spot, from: victims[0] ?? null })}>
                {victims[0] ? t('isRobHere', { name: nameOf(victims[0]) }) : t('isHere')}
              </Button>
            )
          ) : mine && routes ? (
            <>
              {goals.on === 'spot' ? (
                <Button main busy={busy || spot === null} onClick={() => act({ type: 'build', what: 'town', at: spot })}>
                  {t('isBuildHere')}
                </Button>
              ) : (
                (['road', 'ship'] as const)
                  .filter((what) => what === 'road' || view.mode === 'sea')
                  .map((what) => (
                    <Button key={what} main={what === 'road'} busy={busy || spot === null || !(what === 'road' ? canRoad : canShip)(view, me, spot)} onClick={() => act({ type: 'build', what, at: spot })}>
                      {t(`isBuilt.${what}`)}
                    </Button>
                  ))
              )}
              {view.free > 0 && phase !== 'place' && (
                <Button busy={busy} onClick={() => act({ type: 'end' })}>
                  {t('stFinish')}
                </Button>
              )}
            </>
          ) : mine && tool ? (
            <>
              <Button
                main
                busy={busy || spot === null}
                onClick={() => act(tool.type === 'build' ? { type: 'build', what: tool.what, at: spot } : tool.type === 'card' ? { type: 'play', card: tool.card, with: { at: spot } } : { type: tool.type, from: tool.from, to: spot })}
              >
                {t(tool.type === 'build' ? 'isBuildHere' : 'isHere')}
              </Button>
              <Button onClick={() => setTool(null)}>{t('back')}</Button>
            </>
          ) : (
            <>
              {mine && phase === 'roll' && (
                <Button main busy={busy} onClick={() => act({ type: 'roll' })}>
                  {t('roll')}
                </Button>
              )}
              {mine && (phase === 'main' || phase === 'pair') && (
                <Button main busy={busy} onClick={() => act({ type: 'end' })}>
                  {t('isEnd')}
                </Button>
              )}
              <Round icon={Hammer} label={t('isBuild')} onClick={() => setOpen('build')} />
              <Round icon={Handshake} label={t('stTrade')} off={!tradeOpen && !(mine && phase === 'pair')} onClick={() => setOpen('trade')} />
              <Round icon={ScrollIcon} label={`${t('isScrolls')} ${number(cards)}`} onClick={() => setOpen('cards')} />
              {view.mode === 'guards' && <Round icon={ShieldChevron} label={t('isGuards')} onClick={() => setOpen('guards')} />}
            </>
          )}
        </div>
      )}
      <RoundNext done={phase === 'done'} />
      {open === 'build' && me && (
        <BuildSheet
          view={view}
          me={me}
          ready={mine && (phase === 'main' || phase === 'pair')}
          onTool={(next) => {
            setTool(next);
            setAt(null);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'trade' && me && <TradeSheet view={view} me={me} onClose={() => setOpen(null)} />}
      {open === 'cards' && me && (
        <CardSheet
          view={view}
          me={me}
          onTool={(card) => {
            setTool({ type: 'card', card });
            setAt(null);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'guards' && me && (
        <GuardSheet
          view={view}
          me={me}
          ready={mine && phase === 'main'}
          onMarch={(g) => {
            setTool({ type: 'march', from: g });
            setAt(null);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'owed' && owed > 0 && <OwedSheet key={phase} view={view} count={owed} onClose={() => setOpen(null)} />}
      {open !== null && typeof open === 'object' && <SeatSheet view={view} id={open.seat} onClose={() => setOpen(null)} />}
    </>
  );
}

function DealerPiece({ token }: { token: number }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden>
      <circle r="18" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.500" />
      <g transform="scale(.720)">
        <Token seat={token} />
      </g>
    </svg>
  );
}

/** Felder, Häfen, Wege und Schiffe. */
function Ground({ view }: { view: IslesView }) {
  const geo = geoOf(view.mode);
  const hex = (x: number, y: number, r: number) => `M${[0, 1, 2, 3, 4, 5].map((k) => `${(x + Math.cos((Math.PI / 3) * k - Math.PI / 2) * r).toFixed(3)} ${(y + Math.sin((Math.PI / 3) * k - Math.PI / 2) * r).toFixed(3)}`).join('L')}Z`;
  return (
    <>
      {view.tiles.map(({ kind, number }, i) => {
        const { x, y } = geo.tiles[i]!;
        const hot = number === 6 || number === 8;
        return (
          <g key={i} className={`isleTile kind-${kind}`}>
            <path d={hex(x, y, 0.95)} />
            <g transform={`translate(${x} ${y + (number === null ? 0 : -0.38)})`} opacity={kind === 'sea' ? 0.5 : 1}>
              <GoodSign kind={kind} size={number === null ? 0.8 : 0.62} />
            </g>
            {number !== null && (
              <>
                <text x={x} y={y + 0.44} textAnchor="middle" fontSize="0.5" fontWeight="600" fill={hot ? 'var(--red)' : 'var(--ink)'}>
                  {number}
                </text>
                {Array.from({ length: pipsOf(number) }, (_, k) => (
                  <circle key={k} cx={x + (k - (pipsOf(number) - 1) / 2) * 0.12} cy={y + 0.6} r="0.04" fill={hot ? 'var(--red)' : 'var(--ink)'} />
                ))}
              </>
            )}
          </g>
        );
      })}
      {view.ports.map(({ edge, kind }) => {
        const e = geo.edges[edge]!;
        const land = geo.tiles[e.tiles.find((i) => geo.tiles[i]!.isle !== null)!]!;
        // Nach außen, weg vom Land.
        const [dx, dy] = [e.x - land.x, e.y - land.y];
        const far = Math.hypot(dx, dy);
        const [px, py] = [e.x + (dx / far) * 0.34, e.y + (dy / far) * 0.34];
        const [a, b] = [geo.spots[e.a]!, geo.spots[e.b]!];
        return (
          <g key={edge} className="islePort">
            <path d={`M${a.x} ${a.y}L${px} ${py}L${b.x} ${b.y}`} />
            <circle cx={px} cy={py} r="0.27" />
            {kind === 'any' ? (
              <text x={px} y={py + 0.12} textAnchor="middle" fontSize="0.34" fontWeight="600">
                3:1
              </text>
            ) : (
              <g transform={`translate(${px} ${py})`}>
                <GoodSign kind={kind} size={0.4} />
              </g>
            )}
          </g>
        );
      })}
      {view.seats.flatMap((s) =>
        (['roads', 'ships'] as const).flatMap((own) =>
          s[own].map((i) => {
            const e = geo.edges[i]!;
            const [a, b] = [geo.spots[e.a]!, geo.spots[e.b]!];
            const at = (k: number) => `${a.x + (b.x - a.x) * k} ${a.y + (b.y - a.y) * k}`;
            const line = `M${at(0.16)}L${at(0.84)}`;
            const casing = s.token === 5 ? 'var(--piece)' : 'var(--ink)';
            return (
              <g key={`${own}${i}`} className={own === 'ships' ? 'isleShip' : 'isleRoad'}>
                <path d={line} stroke={casing} strokeWidth={own === 'ships' ? 0.13 : 0.26} />
                <path d={line} stroke={SEAT_FILL[s.token]} strokeWidth={own === 'ships' ? 0.07 : 0.17} />
                {own === 'ships' && <path transform={`translate(${e.x} ${e.y})`} d="M-.3 .06H.3L.2 .24H-.2ZM-.03-.3V.02H-.22ZM.04-.24 .24 .02H.04Z" fill={SEAT_FILL[s.token]} stroke={casing} strokeWidth="0.05" strokeLinejoin="round" />}
              </g>
            );
          }),
        ),
      )}
    </>
  );
}

function Dice({ dice, event }: { dice: [number, number]; event: IslesView['event'] }) {
  const { t } = useI18n();
  const { lively } = useTable();
  const [fresh] = useState(lively);
  return (
    <span className="streetDice" role="img" aria-label={`${dice.join(' + ')}${event ? `, ${t(event === 'raid' ? 'isRaider' : `isTrack.${event}`)}` : ''}`}>
      {dice.map((value, i) => (
        <svg key={i} className={fresh ? 'rolled' : ''} viewBox="0 0 26 26">
          <Die value={value} x={0} y={0} />
        </svg>
      ))}
      {event && (
        <svg className={fresh ? 'rolled' : ''} viewBox="0 0 26 26">
          <rect width="26" height="26" rx="6" fill={event === 'raid' ? 'var(--ink)' : 'var(--piece)'} stroke="var(--muted)" />
          <g transform="translate(13 13)">{event === 'raid' ? <path d="M-9 4H9L6 9H-6ZM-1-9V3H-8ZM2-6 8 3H2Z" fill="var(--piece)" /> : <GoodSign kind={TRACK_WARE[event]} size={19} />}</g>
        </svg>
      )}
    </span>
  );
}

function Raid({ view }: { view: IslesView }) {
  const { t, number } = useI18n();
  const attack = view.seats.reduce((n, s) => n + s.cities.length, 0);
  const defence = view.seats.reduce((n, s) => n + s.guards.reduce((m, g) => m + (g.active ? g.level : 0), 0), 0);
  return (
    <p className={`isleRaid small tabular${attack > defence ? ' weak' : ''}`} aria-label={t('isRaidLabel', { n: view.raid!.at, of: RAID_STEPS, attack, defence })}>
      <span className="raidWay" aria-hidden>
        {Array.from({ length: RAID_STEPS }, (_, i) => (
          <i key={i} data-on={i < view.raid!.at || undefined} />
        ))}
      </span>
      <span aria-hidden>
        <Anchor size={16} /> {number(attack)} <ShieldChevron size={16} /> {number(defence)}
      </span>
    </p>
  );
}

function Goods({ goods }: { goods: Some }) {
  const { t, number } = useI18n();
  const list = GOODS.filter((g) => goods[g]);
  if (list.length === 0) return <>{t('bnNothing')}</>;
  return (
    <span className="goodsText">
      {list.map((g) => (
        <span key={g} role="img" aria-label={`${goods[g]} ${t(`isGood.${g}`)}`}>
          {number(goods[g]!)}
          <GoodIcon kind={g} />
        </span>
      ))}
    </span>
  );
}

function OfferLine({ offer, able }: { offer: IslesOffer; able: boolean }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const own = offer.from === you;
  return (
    <li>
      <span className="dealText">
        <strong>{nameOf(offer.from)}</strong> <Goods goods={offer.give} /> <span className="muted">{t('bnFor')}</span> <strong>{offer.to === null ? t('isAll') : nameOf(offer.to)}</strong> <Goods goods={offer.want} />
      </span>
      <span className="offerButtons">
        {!own && (
          <Button main busy={busy || !able} onClick={() => void send({ type: 'accept', offer: offer.id })}>
            {t('bnAccept')}
          </Button>
        )}
        {(own || offer.to === you) && (
          <Button busy={busy} onClick={() => void send({ type: 'decline', offer: offer.id })}>
            {t(own ? 'bnWithdraw' : 'stDecline')}
          </Button>
        )}
      </span>
    </li>
  );
}

/** Karten zusammenstellen: eine Zeile pro Ware mit Minus und Plus. */
function Basket({ goods, have, value, max = Infinity, onChange }: { goods: readonly Good[]; have?: Some; value: Some; max?: number; onChange: (next: Some) => void }) {
  const { t, number } = useI18n();
  const all = sumOf(value);
  return (
    <ul className="basket tabular">
      {goods.map((g) => {
        const n = value[g] ?? 0;
        const top = have ? (have[g] ?? 0) : 9;
        return (
          <li key={g}>
            <GoodIcon kind={g} />
            <span>{t(`isGood.${g}`)}{have && <span className="muted"> {number(top)}</span>}</span>
            <Press kind="round" className="step" aria-label={`${t(`isGood.${g}`)} −`} disabled={n === 0} onClick={() => onChange({ ...value, [g]: n - 1 })}>−</Press>
            <strong>{number(n)}</strong>
            <Press kind="round" className="step" aria-label={`${t(`isGood.${g}`)} +`} disabled={n >= top || all >= max} onClick={() => onChange({ ...value, [g]: n + 1 })}>+</Press>
          </li>
        );
      })}
    </ul>
  );
}

function OwedSheet({ view, count, onClose }: { view: IslesView; count: number; onClose: () => void }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [value, setValue] = useState<Some>({});
  const drop = view.phase === 'discard';
  return (
    <Sheet title={t(drop ? 'isDiscard' : 'isGold', { n: count })} onClose={onClose}>
      <Basket goods={drop ? goodsOf(view) : RAW} have={drop ? view.hand! : view.bank} value={value} max={count} onChange={setValue} />
      <Button main busy={busy || sumOf(value) !== count} onClick={() => void send({ type: view.phase, goods: value }).then((problem) => problem || onClose())}>
        {t(drop ? 'isDiscardDo' : 'isTake')}
      </Button>
    </Sheet>
  );
}

function BuildSheet({ view, me, ready, onTool, onClose }: { view: IslesView; me: IslesSeat; ready: boolean; onTool: (tool: Tool) => void; onClose: () => void }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const hand = view.hand!;
  const geo = geoOf(view.mode);
  const kinds = BUILDS.filter((what) => (what === 'ship' ? view.mode === 'sea' : what === 'wall' || what === 'guard' ? view.mode === 'guards' : true));
  const row = (key: string, label: string, text: string, cost: Some | null, off: boolean, onClick: () => void) => (
    <Press kind="side" key={key} disabled={!ready || busy || off} onClick={onClick}>
      <span>
        <strong>{label}</strong>
        <span className="small muted">{text}</span>
      </span>
      {cost && <Goods goods={cost} />}
    </Press>
  );
  const loose = sailable(view, me);
  return (
    <Sheet title={t('isBuild')} onClose={onClose}>
      <div className="lotList isleList">
        {kinds.map((what) => {
          const places = what === 'road' || what === 'ship' ? geo.edges : geo.spots;
          const open = places.some((_, i) => canBuild(view, me, what, i));
          return row(what, t(`isBuilt.${what}`), open ? t(`isBuildText.${what}`) : t('isNoPlace'), COSTS[what], !open || !covers(hand, COSTS[what]), () => onTool({ type: 'build', what }));
        })}
        {view.mode !== 'guards' && row('scroll', t('isScroll'), t('isScrollText', { n: number(view.deck) }), COSTS.scroll, view.deck === 0 || !covers(hand, COSTS.scroll), () => void send({ type: 'scroll' }).then((problem) => problem || onClose()))}
        {view.mode === 'sea' && row('sail', t('isSail'), t(view.sailed ? 'isSailed' : 'isSailText'), null, view.phase !== 'main' || view.sailed || loose.length === 0, () => onTool({ type: 'sail', from: null }))}
      </div>
      {view.mode === 'guards' && <p className="small muted">{t('isTracksHint')}</p>}
    </Sheet>
  );
}

function TradeSheet({ view, me, onClose }: { view: IslesView; me: IslesSeat; onClose: () => void }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy, problem } = useTable();
  const myTurn = view.turn === you;
  const goods = goodsOf(view);
  const hand = view.hand!;
  const partners = view.seats.filter((s) => s.id !== you && !s.out && (myTurn || s.id === view.turn));
  const [way, setWay] = useState<'bank' | 'people'>(myTurn ? 'bank' : 'people');
  const [to, setTo] = useState(myTurn ? '' : (view.turn ?? ''));
  const [give, setGive] = useState<Some>({});
  const [want, setWant] = useState<Some>({});
  const [[from, into], setBank] = useState<[Good | null, Good | null]>([null, null]);
  const people = view.phase === 'main';
  const rate = (g: Good) => rateOf(view, me, g, view.fleet);
  const both = goods.some((g) => give[g] && want[g]);
  return (
    <Sheet title={t('stTrade')} onClose={onClose}>
      {myTurn && people && <Choice label={t('stWith')} value={way} onChange={setWay} options={[{ value: 'bank', label: t('stBank') }, { value: 'people', label: t('isPeople') }]} />}
      {way === 'bank' ? (
        <>
          <fieldset className="dealHalf">
            <legend>{t('bnYouGive')}</legend>
            <div className="goodsPick">
              {goods.map((g) => (
                <Press kind="round" key={g} aria-pressed={from === g} disabled={hand[g] < rate(g)} aria-label={`${rate(g)} ${t(`isGood.${g}`)}`} onClick={() => setBank([g, into === g ? null : into])}>
                  <GoodIcon kind={g} />
                  <span className="tabular">{number(rate(g))}</span>
                </Press>
              ))}
            </div>
          </fieldset>
          <fieldset className="dealHalf">
            <legend>{t('isYouGet')}</legend>
            <div className="goodsPick">
              {goods.map((g) => (
                <Press kind="round" key={g} aria-pressed={into === g} disabled={from === g || view.bank[g] === 0} aria-label={t(`isGood.${g}`)} onClick={() => setBank([from, g])}>
                  <GoodIcon kind={g} />
                  <span>1</span>
                </Press>
              ))}
            </div>
          </fieldset>
          <p className="small muted">{t('isBankText')}</p>
          <Button main busy={busy || !from || !into} onClick={() => void send({ type: 'bank', give: from, want: into }).then((result) => result || setBank([null, null]))}>
            {t('isSwap')}
          </Button>
        </>
      ) : (
        <>
          {myTurn && partners.length > 1 && <Choice label={t('stWith')} value={to} onChange={setTo} options={[{ value: '', label: t('isAll') }, ...partners.map((p) => ({ value: p.id, label: nameOf(p.id) }))]} />}
          <fieldset className="dealHalf">
            <legend>{t('bnYouGive')}</legend>
            <Basket goods={goods} have={hand} value={give} onChange={setGive} />
          </fieldset>
          <fieldset className="dealHalf">
            <legend>{t('isYouGet')}</legend>
            <Basket goods={goods} value={want} onChange={setWant} />
          </fieldset>
          {both && <p role="alert">{t('isSameGood')}</p>}
          <Button main busy={busy || both || sumOf(give) === 0 || sumOf(want) === 0} onClick={() => void send({ type: 'offer', to: to || null, give, want }).then((result) => result || onClose())}>
            {t('bnSend')}
          </Button>
        </>
      )}
      {problem && <p role="alert">{t('stBad')}</p>}
    </Sheet>
  );
}

function CardSheet({ view, me, onTool, onClose }: { view: IslesView; me: IslesSeat; onTool: (card: Progress) => void; onClose: () => void }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy, problem } = useTable();
  const [card, setCard] = useState<Scroll | Progress | null>(null);
  const [goods, setGoods] = useState<Some>({});
  const [dice, setDice] = useState<[number, number]>([1, 1]);
  const now = view.turn === you && view.free === 0;
  const play = (kind: Scroll | Progress, extra: unknown = {}) => void send({ type: 'play', card: kind, with: extra }).then((result) => result || onClose());
  const scrolls = [...new Map(view.scrolls.map((s) => [s.kind + s.fresh, s])).values()];
  const row = (kind: Scroll | Progress, count: number, off: boolean, why: MessageKey | null) => (
    <Press
      kind="side"
      key={kind + why}
      aria-pressed={card === kind}
      disabled={off || busy}
      onClick={() => {
        const need = kind in PROGRESS ? PROGRESS[kind as Progress].need : kind === 'monopoly' ? 'raw' : kind === 'plenty' ? 'raw' : 'none';
        if (need === 'none') play(kind);
        else if (need === 'spot' || need === 'tile' || need === 'guard') onTool(kind as Progress);
        else setCard(kind);
      }}
    >
      <span>
        <strong>
          {t(`isCard.${kind}`)}
          {count > 1 && ` ×${count}`}
        </strong>
        <span className="small muted">{why ? t(why) : t(`isCardText.${kind}`)}</span>
      </span>
    </Press>
  );
  const options = (list: readonly string[], label: (x: string) => string, field: string) => (
    <div className="isleChoices">
      {list.map((x) => (
        <Button key={x} busy={busy} onClick={() => play(card!, { [field]: x })}>
          {label(x)}
        </Button>
      ))}
    </div>
  );
  const need = card === null ? null : card === 'plenty' ? 'plenty' : card === 'monopoly' ? 'raw' : PROGRESS[card as Progress].need;
  return (
    <Sheet title={card ? t(`isCard.${card}`) : t('isScrolls')} onClose={onClose}>
      {card === null && (
        <>
          {view.scrolls.length + view.progress.length === 0 && <p className="muted">{t(view.mode === 'guards' ? 'isNoProgress' : 'isNoScrolls')}</p>}
          <div className="lotList isleList">
            {scrolls.map(({ kind, fresh }) =>
              row(kind, view.scrolls.filter((s) => s.kind === kind && s.fresh === fresh).length, kind === 'point' || fresh || !now || view.playedScroll || !(view.phase === 'main' || (view.phase === 'roll' && kind === 'watch')), kind !== 'point' && fresh ? 'isFresh' : null),
            )}
            {[...new Set(view.progress)].map((kind) => {
              const nowhere = ['spot', 'tile', 'guard'].includes(PROGRESS[kind].need) && cardGoals(view, me, kind).list.length === 0;
              return row(kind, view.progress.filter((x) => x === kind).length, !now || nowhere || view.phase !== (kind === 'stars' ? 'roll' : 'main'), nowhere ? 'isNoPlace' : null);
            })}
          </div>
        </>
      )}
      {card && <p>{t(`isCardText.${card}`)}</p>}
      {need === 'plenty' && (
        <>
          <Basket goods={RAW} have={view.bank} value={goods} max={2} onChange={setGoods} />
          <Button main busy={busy || sumOf(goods) !== 2} onClick={() => play('plenty', { goods })}>
            {t('isTake')}
          </Button>
        </>
      )}
      {(need === 'raw' || need === 'ware' || need === 'good') && options(need === 'raw' ? RAW : need === 'ware' ? WARES : GOODS, (g) => t(`isGood.${g as Good}`), 'good')}
      {need === 'track' && options(TRACKS.filter((x) => me.tracks[x] < TRACK_TOP), (x) => t(`isTrack.${x as Track}`), 'track')}
      {need === 'person' && options(view.seats.filter((s) => s.id !== you && !s.out).map((s) => s.id), nameOf, 'to')}
      {need === 'dice' && (
        <>
          {([0, 1] as const).map((i) => (
            <Choice key={i} label={t('isDie', { n: i + 1 })} value={dice[i]} onChange={(n) => setDice(i === 0 ? [n, dice[1]] : [dice[0], n])} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} />
          ))}
          <Button main busy={busy} onClick={() => play('stars', { dice })}>
            {t('isPlay')}
          </Button>
        </>
      )}
      {problem && <p role="alert">{t('stBad')}</p>}
    </Sheet>
  );
}

function GuardSheet({ view, me, ready, onMarch, onClose }: { view: IslesView; me: IslesSeat; ready: boolean; onMarch: (at: number) => void; onClose: () => void }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const hand = view.hand!;
  const can = ready && !busy && view.free === 0;
  return (
    <Sheet title={t('isGuards')} onClose={onClose}>
      <h3>{t('isImprove')}</h3>
      <div className="lotList isleList">
        {TRACKS.map((track) => {
          const level = me.tracks[track];
          const cost = { [TRACK_WARE[track]]: level + 1 };
          const site = level < 3 || me.cities.some((at) => !me.palaces.some((p) => p.at === at));
          return (
            <Press kind="side" key={track} disabled={!can || level >= TRACK_TOP || me.cities.length === 0 || !site || !covers(hand, cost)} onClick={() => void send({ type: 'improve', track })}>
              <span>
                <strong>{t(`isTrack.${track}`)}</strong>
                <span className="trackBar" role="img" aria-label={t('isLevel', { n: number(level) })}>
                  {Array.from({ length: TRACK_TOP }, (_, i) => (
                    <i key={i} data-on={i < level || undefined} />
                  ))}
                </span>
                <span className="small muted">{t(`isTrackText.${track}`)}</span>
              </span>
              {level < TRACK_TOP && <Goods goods={cost} />}
            </Press>
          );
        })}
      </div>
      <h3>{t('isGuards')}</h3>
      {me.guards.length === 0 && <p className="muted">{t('isNoGuards')}</p>}
      {me.guards.map((g) => (
        <section key={g.at} className="guardRow">
          <span className="guardIcon">
            <GuardPiece token={me.token} level={g.level} active={g.active} />
          </span>
          <span>
            {t('isGuardLevel', { n: g.level })}
            <span className="small muted">{t(!g.active ? 'isAsleep' : g.fresh ? 'isJustWoken' : 'isAwake')}</span>
          </span>
          <div className="isleChoices">
            {!g.active && (
              <Button busy={!can || !covers(hand, COSTS.wake)} onClick={() => void send({ type: 'wake', at: g.at })}>
                {t('isWake')} <Goods goods={COSTS.wake} />
              </Button>
            )}
            {canTrain(me, g) && (
              <Button busy={!can || !covers(hand, COSTS.train)} onClick={() => void send({ type: 'train', at: g.at })}>
                {t('isTrain')} <Goods goods={COSTS.train} />
              </Button>
            )}
            {g.active && !g.fresh && marches(view, me, g.at).length > 0 && (
              <Button busy={!can} onClick={() => onMarch(g.at)}>
                {t('isMarch')}
              </Button>
            )}
            {g.active && !g.fresh && canChase(view, g) && view.raid!.done > 0 && (
              <Button busy={!can} onClick={() => void send({ type: 'chase', at: g.at }).then((problem) => problem || onClose())}>
                {t('isChase')}
              </Button>
            )}
          </div>
        </section>
      ))}
      <p className="small muted">{t('isRaidText')}</p>
    </Sheet>
  );
}

function SeatSheet({ view, id, onClose }: { view: IslesView; id: string; onClose: () => void }) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  const s = view.seats.find((x) => x.id === id);
  if (!s) return null;
  const guards = view.mode === 'guards';
  const rows: [string, string][] = [
    [t('isRow.points'), `${number(view.totals[id] ?? s.points)} / ${view.goal}`],
    [t('isRow.cards'), number(s.cards)],
    [t('isRow.route'), `${number(s.route)}${view.route === id ? ` (+2)` : ''}`],
    ...(guards
      ? ([[t('isRow.progress'), number(s.progress)], [t('isRow.defended'), number(s.defended)], ...TRACKS.map((x): [string, string] => [t(`isTrack.${x}`), `${s.tracks[x]} / ${TRACK_TOP}`])] as [string, string][])
      : ([[t('isRow.scrolls'), number(s.scrolls)], [t('isRow.watches'), `${number(s.watches)}${view.army === id ? ' (+2)' : ''}`]] as [string, string][])),
    ...(view.mode === 'sea' ? ([[t('isRow.isles'), number(s.isles)]] as [string, string][]) : []),
  ];
  return (
    <Sheet title={nameOf(id)} onClose={onClose}>
      <table className="beanPrices tabular">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">
        {view.route === id && <Path size={16} aria-hidden />} {view.army === id && <ShieldChevron size={16} aria-hidden />} {t(id === you ? 'isSheetYou' : 'isSheetOther', { n: view.goal })}
      </p>
    </Sheet>
  );
}
