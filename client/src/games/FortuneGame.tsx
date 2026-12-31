import { PencilSimple, Trash } from '@phosphor-icons/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { FORTUNE_MS, type FortuneView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { serverNow } from '../lobby.ts';
import { play } from '../sound.ts';
import { calm } from '../theme.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { EntryLines, entriesFit, linesOf } from './PartyOptions.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

const COLORS = ['red', 'blue', 'yellow', 'green'];
/** Nachbarn haben nie dieselbe Farbe, auch nicht am Übergang vom letzten zum ersten Feld. */
const colorOf = (i: number, n: number): string => COLORS[i === n - 1 && i % 4 === 0 ? 2 : i % 4]!;
const LONGEST = 15;
const short = (text: string) => ([...text].length > LONGEST ? `${[...text].slice(0, LONGEST - 1).join('')}…` : text);

const at = (degrees: number, r: number) => {
  const rad = ((degrees - 90) * Math.PI) / 180;
  return `${(r * Math.cos(rad)).toFixed(2)} ${(r * Math.sin(rad)).toFixed(2)}`;
};
const mod = (n: number) => ((n % 360) + 360) % 360;

export function FortuneGame({ view }: { view: FortuneView }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [editing, setEditing] = useState(false);
  const left = useRemaining(view.until || null) ?? 0;
  const turning = view.result !== null && left > 0;
  const leads = view.leader === you;
  const result = turning ? null : view.result;
  return (
    <>
      <p className="fortuneResult" role="status">
        {result ? view.entries[result.index] : ''}
      </p>
      <div className="arena">
        <Wheel view={view} turning={turning} />
      </div>
      <Status turn={null} note={view.result ? t(turning ? 'foTurning' : 'foSpunBy', { name: nameOf(view.result.by) }) : t('foReady')} />
      <div className="actions">
        {memberOf(you)?.role === 'player' && (
          <Button main busy={busy || turning} onClick={() => void send({ type: 'spin' })}>
            {t('foSpin')}
          </Button>
        )}
        {leads && (
          <>
            <Round icon={Trash} label={t('foDrop')} off={!result || view.entries.length <= 2} busy={busy} onClick={() => void send({ type: 'drop' })} />
            <Round icon={PencilSimple} label={t('foEdit')} off={turning} onClick={() => setEditing(true)} />
          </>
        )}
      </div>
      {editing && <Edit entries={view.entries} onClose={() => setEditing(false)} />}
    </>
  );
}

function Edit({ entries, onClose }: { entries: string[]; onClose: () => void }) {
  const { t } = useI18n();
  const { send } = useTable();
  const [text, setText] = useState(entries.join('\n'));
  const next = linesOf(text);
  return (
    <Sheet title={t('foEdit')} onClose={onClose}>
      <EntryLines value={text} onChange={setText} />
      <Button main busy={!entriesFit(next)} onClick={() => void send({ type: 'entries', entries: next }).then((problem) => problem || onClose())}>
        {t('foSave')}
      </Button>
    </Sheet>
  );
}

function Wheel({ view, turning }: { view: FortuneView; turning: boolean }) {
  const { t } = useI18n();
  const { lively } = useTable();
  const { entries, result, before } = view;
  const disc = useRef<SVGGElement>(null);
  const step = 360 / entries.length;
  const angle = (stop: { index: number; shift: number } | null) => (stop ? -(stop.index + stop.shift) * step : 0);
  // Ohne Bewegung bleibt das Rad stehen, bis das Ergebnis da ist.
  const target = turning && calm() ? angle(before) : angle(result);

  useLayoutEffect(() => {
    if (!result || !turning || calm() || !lively()) return;
    const way = 1800 + mod(angle(before) - angle(result));
    const length = Math.min(FORTUNE_MS - 200, view.until - serverNow() - 100);
    const run = disc.current!.animate(
      Array.from({ length: 121 }, (_, i) => {
        const p = i / 120;
        const done = p < 0.08 ? p ** 2 / 0.08 : 1 - ((1 - p) ** 3 / 0.92 ** 3) * 0.92;
        return { transform: `rotate(${angle(result) + way * (1 - done)}deg)` };
      }),
      Math.max(300, length),
    );
    run.onfinish = () => play('call');
    return () => run.cancel();
    // Nur ein neuer Dreh zählt.
  }, [view.spins]);

  return (
    <svg className="fortuneWheel" viewBox="-150 -150 300 300" role="img" aria-label={entries.join(', ')}>
      <circle r="148" fill="var(--surface)" />
      <g ref={disc} style={{ transform: `rotate(${target}deg)` }}>
        {entries.map((entry, i) => {
          const color = colorOf(i, entries.length);
          const size = Math.min(17, Math.max(8.5, 200 / entries.length + 1), 150 / Math.max(6, [...short(entry)].reduce((n, c) => n + (c > '\u2E80' ? 1.05 : 0.6), 0)));
          return (
            <g key={i}>
              <path d={`M0 0L${at(i * step, 140)}A140 140 0 ${step > 180 ? 1 : 0} 1 ${at((i + 1) * step, 140)}Z`} fill={`var(--${color})`} stroke="var(--piece)" strokeWidth="1.500" />
              <text transform={`rotate(${(i + 0.5) * step - 90}) translate(132)`} textAnchor="end" dominantBaseline="central" fontSize={size} fontWeight="600" fill={color === 'yellow' ? 'var(--ink)' : 'var(--piece)'}>
                {short(entry)}
              </text>
            </g>
          );
        })}
      </g>
      <circle r="17" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.500" />
      <path d="M-11 -149H11L0 -126Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.500" strokeLinejoin="round">
        <title>{t('foPointer')}</title>
      </path>
    </svg>
  );
}
