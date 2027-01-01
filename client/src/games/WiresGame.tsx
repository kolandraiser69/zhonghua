import { Gauge, Lightbulb, Plug, type Icon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { WIRE_TOP, wiresLeft, type WireName, type WireTool, type WiresView, type WireView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import './agents.css';

const TOOLS: Record<WireTool, Icon> = { lamp: Lightbulb, fuse: Plug, meter: Gauge };
/** Blitz für Gelb, Kreuz für Rot: Die Form hilft allen, die Farben schlecht unterscheiden. */
const SIGNS = { yellow: 'M2-9-6 2H-1L-2 9 6-2H1Z', red: 'M-6-6 6 6M6-6-6 6' } as const;
const FILL = { blue: 'var(--blue)', yellow: 'var(--yellow)', red: 'var(--red)' } as const;
const colorOf = (name: WireName) => (typeof name === 'number' ? 'blue' : name);

/** Oben das Schild, darunter das Kabel. Durchgeschnitten hängen die Enden auseinander. */
function Wire({ wire }: { wire: WireView }) {
  const { name, cut, hint } = wire;
  const color = name === null ? 'var(--back)' : FILL[colorOf(name)];
  return (
    <svg className="wire" viewBox="0 0 30 37" aria-hidden>
      {cut ? <path d="M15 24v3l-5 3M15 37v-3l5-3" fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" /> : <path d="M15 20V37" stroke={color} strokeWidth="6" />}
      <rect x="1.500" y="1.500" width="27" height="23" rx="5" fill={name === null ? 'var(--back)' : 'var(--piece)'} stroke={hint && !cut ? 'var(--yellow)' : 'var(--edge)'} strokeWidth={hint && !cut ? 3 : 1} />
      {typeof name === 'number' && (
        <text x="15" y="19" textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">
          {name}
        </text>
      )}
      {typeof name === 'string' && <Sign name={name} x={15} y={13} />}
    </svg>
  );
}
const Sign = ({ name, x, y }: { name: 'yellow' | 'red'; x: number; y: number }) => (
  <path
    d={SIGNS[name]}
    transform={`translate(${x} ${y})`}
    fill={name === 'yellow' ? 'var(--yellow)' : 'none'}
    stroke={name === 'yellow' ? 'var(--ink)' : 'var(--red)'}
    strokeWidth={name === 'yellow' ? 0.8 : 3.4}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

/** Was von jeder Zahl noch steckt, und zwischen den Zahlen, wo Gelb und Rot sein können. */
function Plan({ view }: { view: WiresView }) {
  const { t } = useI18n();
  const x = (n: number) => 15 + (n - 1) * 29;
  const spots = (['yellow', 'red'] as const).filter((c) => view[c].count > 0);
  const label = [
    ...Array.from({ length: WIRE_TOP }, (_, i) => t('wrLeft', { n: i + 1, left: wiresLeft(view, i + 1) })),
    ...spots.map((c) => `${t(`wrColor.${c}`)}: ${view[c].spots.map((n) => `${n}/${n + 1}`).join(', ')}`),
  ].join('. ');
  return (
    <svg className="wirePlan" viewBox="0 0 349 52" role="img" aria-label={label}>
      {Array.from({ length: WIRE_TOP }, (_, i) => i + 1).map((n) => {
        const left = wiresLeft(view, n);
        return (
          <g key={n} opacity={left === 0 ? 0.35 : 1}>
            <text x={x(n)} y="36" textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--text)">
              {n}
            </text>
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={x(n) - 10.500 + i * 5.500} y="42" width="4" height="8" rx="1.500" fill={i < left ? 'var(--blue)' : 'none'} stroke="var(--muted)" strokeWidth=".7" />
            ))}
          </g>
        );
      })}
      {spots.flatMap((c) =>
        view[c].spots.map((n) => {
          const both = view.yellow.spots.includes(n) && view.red.spots.includes(n) && spots.length === 2;
          return (
            <g key={c + n} transform={`translate(${x(n) + 14.500 + (both ? (c === 'red' ? 8 : -8) : 0)} 10)`}>
              <circle r="8.500" fill="var(--piece)" stroke="var(--edge)" />
              <g transform="scale(.72)">
                <Sign name={c} x={0} y={0} />
              </g>
            </g>
          );
        }),
      )}
    </svg>
  );
}

export function WiresGame({ view }: { view: WiresView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [aim, setAim] = useState<{ id: string; at: number[] } | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    setAim(null);
    setMine(null);
    setTip(null);
  }, [view.round, view.step]);

  const me = view.seats.find((s) => s.id === you);
  const myTurn = view.turn === you;
  const name = (n: WireName) => (typeof n === 'number' ? number(n) : t(`wrColor.${n}`));
  const chosen = mine === null ? null : (me?.wires[mine]?.name ?? null);
  const held = chosen === null ? 0 : me!.wires.filter((w) => !w.cut && w.name === chosen).length;
  const solo = chosen !== null && held === wiresLeft(view, chosen);
  const meter = view.tools.find((x) => x.tool === 'meter')!;
  const canTwo = !!me?.probe || (meter.ready && !meter.used);
  const roundNote = useRoundNote({ phase: view.phase === 'done' ? 'play' : view.phase, seats: view.seats }, []);

  const point = (id: string, at: number) => {
    setTip(null);
    if (aim?.id !== id) return setAim({ id, at: [at] });
    if (aim.at.includes(at)) return setAim(aim.at.length > 1 ? { id, at: aim.at.filter((x) => x !== at) } : null);
    setAim({ id, at: canTwo && aim.at.length < 2 ? [...aim.at, at].sort((a, b) => a - b) : [at] });
  };
  const useTool = (tool: WireTool) => {
    if (tool === 'fuse') {
      if (view.mistakes === 0) setTip(t('wrTip.fuse'));
      else void send({ type: 'fuse' });
    } else if (tool === 'lamp') {
      if (mine === null || me!.wires[mine]!.hint) setTip(t('wrTip.lamp'));
      else void send({ type: 'lamp', at: mine });
    } else if (aim?.at.length === 2 && aim.at[1] === aim.at[0]! + 1) void send({ type: 'meter', id: aim.id, at: aim.at[0] });
    else setTip(t('wrTip.meter'));
  };
  const hinting = view.phase === 'hint';
  const two = aim?.at.length === 2;
  const main = hinting
    ? { label: t('wrPutHint'), ok: mine !== null, move: { type: 'hint', at: mine } }
    : aim
      ? { label: chosen === null ? t('wrCut') : t(two ? 'wrCutTwo' : 'wrCutOne', { n: name(chosen) }), ok: chosen !== null && (!two || !!me?.probe), move: { type: 'cut', id: aim.id, at: aim.at, mine } }
      : { label: solo ? t('wrCutAll', { n: held }) : t('wrCut'), ok: solo, move: { type: 'solo', mine } };

  const note =
    view.result
      ? t(`wrEnd.${view.result}`)
      : (roundNote ??
        tip ??
        (myTurn ? t(hinting ? 'wrHintAsk' : two && !me?.probe ? 'wrTwoUsed' : aim || mine !== null ? 'wrPick2' : 'wrPick1') : hinting && view.turn ? t('wrHintWait', { name: nameOf(view.turn) }) : null));
  const { last } = view;
  const lives = (
    <>
      <span className="wireLives" aria-hidden>
        {Array.from({ length: view.limit }, (_, i) => (
          <i key={i} data-state={i < view.mistakes ? 'lost' : undefined} />
        ))}
      </span>{' '}
      {t('wrMistakes', { n: view.mistakes, of: view.limit })}.{' '}
    </>
  );
  const row = (seat: WiresView['seats'][number], own: boolean) => (
    <div className="wireRow" data-long={seat.wires.length > 14 ? 9 : seat.wires.length > 11 ? 7 : undefined}>
      {seat.wires.map((wire, at) => {
        const can = myTurn && view.phase !== 'done' && !wire.cut && (own ? wire.name !== 'red' && (!hinting || (typeof wire.name === 'number' && !wire.hint)) : !hinting);
        const picked = own ? mine === at : aim?.id === seat.id && aim.at.includes(at);
        const pair = view.pairs.find((p) => p.id === seat.id && p.at === at);
        const fresh = !!last && (last.kind === 'cut' || last.kind === 'miss') && last.id === seat.id && last.at.includes(at);
        const state = wire.cut ? t('wrIsCut') : '';
        return (
          <Press
            key={at}
            kind="play"
            className={`wireSpot${picked ? ' picked' : ''}${wire.cut ? ' gone' : ''}${fresh ? ' fresh' : ''}`}
            disabled={!can || busy}
            aria-pressed={picked}
            aria-label={`${t('wrWire', { n: at + 1 })}, ${wire.name === null ? t('wrCovered') : name(wire.name)} ${state}`}
            onClick={() => (own ? (setTip(null), setMine(mine === at ? null : at)) : point(seat.id, at))}
          >
            <Wire wire={wire} />
            {pair && <span className="wirePair">{pair.same ? '=' : '≠'}</span>}
          </Press>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="wireBoard">
        <Plan view={view} />
        <div className="wireTools">
          {view.tools.map(({ tool, number: n, ready, used }) => {
            const Symbol = TOOLS[tool];
            return (
              <Press key={tool} kind="side" className="wireTool small" data-state={used ? 'used' : ready ? 'ready' : undefined} disabled={!myTurn || !ready || used || busy || view.phase !== 'play'} onClick={() => useTool(tool)}>
                <Symbol size={18} aria-hidden />
                {t(`wrTool.${tool}`)}
                {!ready && <span className="muted tabular">{t('wrFrom', { n })}</span>}
              </Press>
            );
          })}
        </div>
      </div>
      <ul className="wireSeats">
        {fromYou(view.seats, you)
          .filter((s) => s.id !== you)
          .map((seat) => {
            const member = memberOf(seat.id);
            return (
              <li key={seat.id} className={`member${view.turn === seat.id ? ' active' : ''}${member?.connected ? '' : ' away'}`}>
                <div className="wireWho" data-at={seat.id}>
                  <Avatar seed={member?.avatar ?? 'leer'} size={24} />
                  <span className="name">
                    <PersonName admin={member?.admin} friend={member?.friend}>
                      {nameOf(seat.id)}
                    </PersonName>
                  </span>
                  <Bubble id={seat.id} />
                </div>
                {row(seat, false)}
                {seat.has.length > 0 && <span className="small muted wireHas">{t('wrHas', { list: seat.has.map(name).join(', ') })}</span>}
              </li>
            );
          })}
      </ul>
      <Status turn={view.turn} note={note} />
      {!me && <p className="small muted tabular wireFacts">{lives}</p>}
      {me && (
        <section className="own wireOwn" aria-label={t('wrOwn')}>
          {row(me, true)}
          <p className="small muted tabular">
            {lives}
            {[me.has.length > 0 && t('wrYouHas', { list: me.has.map(name).join(', ') }), view.phase !== 'done' && t(me.probe ? 'wrProbe' : 'wrNoProbe')].filter(Boolean).join('. ')}
          </p>
        </section>
      )}
      {me && view.phase !== 'done' && (
        <div className="actions">
          <Button main busy={busy || !myTurn || !main.ok} onClick={() => void send(main.move)}>
            {main.label}
          </Button>
        </div>
      )}
      <RoundNext done={view.phase === 'done'} />
    </>
  );
}
