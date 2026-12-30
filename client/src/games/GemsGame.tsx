import { ListNumbers } from '@phosphor-icons/react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { SLOT_BONUS, SLOT_PAYS, SLOT_SIZES, slotFrames, tumble, type GemsMine, type SoloView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { play } from '../sound.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { SoloSeats, StakeBar, useSolo } from './Solo.tsx';
import { Status } from './useTable.tsx';

/** Das Feld, bevor jemand gedreht hat. */
const IDLE = '0123450' + '1234501' + '2345012' + '345S123' + '4501234' + '5012345' + '0123450';

export function GemsGame({ view }: { view: SoloView<GemsMine> }) {
  const { t, number } = useI18n();
  const solo = useSolo(view);
  const [paytable, setPaytable] = useState(false);
  const { mine } = solo;
  const spinning = mine?.busy ?? false;
  const { frame, before, id } = usePlayback(mine);

  const note = solo.broke
    ? t('noChips')
    : !frame
      ? t('gmHint')
      : frame.sum > 0
        ? t('gmWin', { n: number(frame.sum) })
        : spinning
          ? ''
          : t('gmNone');

  return (
    <>
      <SoloSeats view={view} />
      <div className="soloStage">
        <div className="gemInfo">
          <span>{frame && frame.spin > 0 ? t('gmFree', { n: frame.spin, max: frame.free }) : ''}</span>
          <strong className="tabular">{frame && frame.wins.length > 0 ? `× ${frame.factor}` : ''}</strong>
        </div>
        <GemBoard grid={frame?.grid ?? IDLE} id={id} fell={before} gone={frame?.wins.flatMap((w) => w.cells) ?? []} moving={spinning} />
      </div>
      <StakeBar solo={solo} />
      <Status turn={null} note={note} />
      {mine && (
        <div className="actions gemActions">
          <Round icon={ListNumbers} label={t('gmPays')} onClick={() => setPaytable(true)} />
          {spinning ? (
            <Button busy={solo.busy} onClick={() => solo.play('skip')}>
              {t('soSkip')}
            </Button>
          ) : (
            <Button main busy={!solo.canBet} onClick={() => solo.play('spin')}>
              {t('soSpin')}
            </Button>
          )}
        </div>
      )}
      {paytable && <Paytable stake={solo.stake} onClose={() => setPaytable(false)} />}
    </>
  );
}

/** Spielt die Bilder einer Drehung ab. Nach der Auszahlung steht immer das letzte. */
function usePlayback(mine: SoloView<GemsMine>['mine']) {
  const n = mine?.n ?? 0;
  const busy = mine?.busy ?? false;
  const round = mine?.round ?? null;
  // Jede neue Sicht bringt ein neues Objekt mit gleichem Inhalt.
  const frames = useMemo(() => (round ? slotFrames(round) : []), [n]);
  const [shown, setShown] = useState({ n: -1, i: 0 });
  const i = !busy ? frames.length - 1 : shown.n === n ? shown.i : 0;

  useEffect(() => {
    if (!busy) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let start = 0;
    frames.forEach((frame, k) => {
      timers.push(setTimeout(() => setShown({ n, i: k }), start));
      const landed = start + (frame.first ? 600 : 450);
      timers.push(setTimeout(() => play(frame.wins.length > 0 ? 'chip' : 'place'), landed));
      start += frame.ms;
    });
    return () => timers.forEach(clearTimeout);
  }, [n, busy, frames]);

  const frame = frames[i] ?? null;
  const fell = useMemo(() => {
    const last = frames[i - 1];
    if (!frame || frame.first || !last) return null;
    return tumble(last.grid, new Set(last.wins.flatMap((w) => w.cells)), () => '0').fell;
  }, [frames, i]);
  return { frame, before: fell, id: `${n}-${i}` };
}

interface GemBoardProps {
  grid: string;
  id: string;
  /** Fallhöhe pro Feld. `null`: alles fällt neu herein. */
  fell: number[] | null;
  gone: number[];
  moving: boolean;
}

function GemBoard({ grid, id, fell, gone, moving }: GemBoardProps) {
  const { t } = useI18n();
  const leaving = new Set(gone);
  return (
    <div className={`gemBoard${moving ? ' moving' : ''}`} role="img" aria-label={t('game.gems')}>
      {[...grid].map((sign, cell) => {
        const height = fell ? fell[cell]! : 7;
        return (
          <span
            key={height > 0 && moving ? `${id}-${cell}` : cell}
            className={`${height > 0 ? 'falls' : ''}${leaving.has(cell) ? ' leaves' : ''}`}
            style={{ '--fell': height, '--col': cell % 7 } as CSSProperties}
          >
            <Gem sign={sign} />
          </span>
        );
      })}
    </div>
  );
}

/** Sechs geschliffene Steine, jeder mit eigener Farbe und Form, und der Bonus-Ziegel. */
export function Gem({ sign }: { sign: string }) {
  if (sign === SLOT_BONUS) {
    return (
      <svg viewBox="0 0 40 40" aria-hidden>
        <rect x="6" y="3" width="28" height="35" rx="5" fill="var(--back)" />
        <rect x="6" y="2" width="28" height="33" rx="5" fill="var(--piece)" stroke="var(--edge)" />
        <path d="M20 7V30M12 13H28V22H12Z" fill="none" stroke="var(--red)" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    );
  }
  const { fill, line, outline, facet, cuts } = GEMS[Number(sign)]!;
  return (
    <svg viewBox="0 0 40 40" aria-hidden>
      <path d={outline} fill={fill} stroke={line} strokeWidth="1" strokeLinejoin="round" />
      <path d={cuts} stroke={line} strokeWidth="1" opacity="0.4" />
      <path d={facet} fill={line} opacity="0.28" />
    </svg>
  );
}
const GEMS = [
  // Rot: runder Brillant
  { fill: 'var(--red)', line: 'var(--piece)', outline: 'M14 4H26L36 14V26L26 36H14L4 26V14Z', facet: 'M15 12H25L29 16V24L25 28H15L11 24V16Z', cuts: 'M14 4 15 12M26 4 25 12M36 14 29 16M36 26 29 24M26 36 25 28M14 36 15 28M4 26 11 24M4 14 11 16' },
  // Gelb: Raute
  { fill: 'var(--yellow)', line: 'var(--ink)', outline: 'M20 2 37 20 20 38 3 20Z', facet: 'M20 11 28.500 20 20 29 11.500 20Z', cuts: 'M20 2V11M37 20H28.500M20 38V29M3 20H11.500' },
  // Blau: Tropfen
  { fill: 'var(--blue)', line: 'var(--piece)', outline: 'M20 2 32 18 34 27 28 36H12L6 27 8 18Z', facet: 'M20 13 27 24 24 30H16L13 24Z', cuts: 'M20 2V13M34 27 27 24M28 36 24 30M12 36 16 30M6 27 13 24' },
  // Grün: Smaragdschliff
  { fill: 'var(--green)', line: 'var(--piece)', outline: 'M12 3H28L34 9V31L28 37H12L6 31V9Z', facet: 'M15 11H25V29H15Z', cuts: 'M12 3 15 11M28 3 25 11M34 9 25 11M34 31 25 29M28 37 25 29M12 37 15 29M6 31 15 29M6 9 15 11' },
  // Hell: Dreieck
  { fill: 'var(--piece)', line: 'var(--ink)', outline: 'M20 4 38 34H2Z', facet: 'M20 16 28 29H12Z', cuts: 'M20 4V16M38 34 28 29M2 34 12 29' },
  // Dunkel: Trapez
  { fill: 'var(--ink)', line: 'var(--piece)', outline: 'M10 7H30L38 17 20 36 2 17Z', facet: 'M13 17H27L20 28Z', cuts: 'M10 7 13 17M30 7 27 17M38 17H27M2 17H13M20 36V28M13 17 20 7 27 17' },
];

function Paytable({ stake, onClose }: { stake: number; onClose: () => void }) {
  const { t, number } = useI18n();
  return (
    <Sheet title={t('gmPays')} onClose={onClose}>
      <p className="small muted">{t('gmPaysText', { n: number(stake) })}</p>
      <table className="paytable tabular">
        <thead>
          <tr>
            <td />
            {SLOT_SIZES.map((size, i) => (
              <th key={size} scope="col">
                {i < 4 ? size : i === SLOT_SIZES.length - 1 ? `${size}+` : `${size}–${SLOT_SIZES[i + 1]! - 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SLOT_PAYS.map((row, sign) => (
            <tr key={sign}>
              <th scope="row">
                <Gem sign={String(sign)} />
              </th>
              {row.map((tenths, i) => (
                <td key={i}>{number((tenths * stake) / 10)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}
