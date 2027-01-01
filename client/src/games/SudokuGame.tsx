import { ArrowCounterClockwise, Eraser, Flag, PencilSimple } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { SUDOKU_PEERS, sudokuClashes, type SudokuView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { serverNow } from '../lobby.ts';
import { Button, Confirm, Round } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Seat } from './Seat.tsx';
import { clock, useDraft, useSeconds } from './useDraft.ts';
import { Bubble, Status, useRemaining, useTable } from './useTable.tsx';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SAVE_MS = 400;

export function SudokuGame({ view }: { view: SudokuView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const done = view.phase === 'done';
  const seat = view.seats.find((s) => s.id === you);
  const others = view.seats.filter((s) => s.id !== you);
  const playing = !!seat && !!view.mine && !done && seat.time === null && !seat.quit;
  const left = useRemaining(view.until);
  useSeconds(!done);
  const time = seat?.time ?? (done ? null : serverNow() - view.startedAt);
  const note = done
    ? view.winners.length === 0
      ? t('sdNobody')
      : view.seats.length === 1
        ? t('sdSolved', { time: clock(view.seats[0]!.time!) })
        : view.winners[0] === you
          ? t('youWin')
          : t('wins', { name: nameOf(view.winners[0]!) })
    : left !== null
      ? t(playing ? 'sdHurry' : 'sdRest', { time: clock(left) })
      : playing
        ? t('sdHint')
        : seat
          ? t('sdWait')
          : memberOf(you)?.role === 'player'
            ? t('nextRoundOnly')
            : '';

  return (
    <>
      <ul className="members compact">
        {others.map((s) => (
          <Seat key={s.id} id={s.id} active={view.winners.includes(s.id)} faded={s.quit} mark={s.time !== null ? clock(s.time) : null}>
            <span className="small muted tabular">{s.quit ? t('sdQuit') : `${number(s.filled)}/${number(view.blanks)}`}</span>
          </Seat>
        ))}
      </ul>
      {playing ? (
        <Desk key={`${view.round}:${you}`} view={view} time={time} note={note} />
      ) : (
        <>
          <section className="own sudokuStage">
            <Bubble id={you} />
            <Head view={view} time={time} />
            <Grid puzzle={view.puzzle} cells={view.mine?.cells ?? view.puzzle} solution={view.solution} />
          </section>
          <Status turn={null} note={note} />
          {done && memberOf(you)?.role === 'player' && (
            <div className="actions">
              <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
                {t('sdNext')}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

function Head({ view, time }: { view: SudokuView; time: number | null }) {
  const { t } = useI18n();
  return (
    <p className="sudokuHead small muted">
      <span>{t(`sdLevel.${view.level}`)}</span>
      {time !== null && <span className="tabular">{clock(time)}</span>}
    </p>
  );
}

type Sheet = { cells: string; notes: number[] };

/** Das eigene Blatt. Es liegt hier und geht laufend als Zwischenstand zum Server. */
function Desk({ view, time, note }: { view: SudokuView; time: number | null; note: string }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const [sheet, setSheet] = useState<Sheet>(view.mine!);
  const [past, setPast] = useState<Sheet[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [pencil, setPencil] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const { cells, notes } = sheet;
  const clashes = useMemo(() => sudokuClashes(cells), [cells]);
  const full = !cells.includes('0');
  useDraft({ type: 'save', cells, notes }, full ? 0 : SAVE_MS);

  const free = at !== null && view.puzzle[at] === '0';
  const change = (next: Sheet) => {
    setPast((p) => [...p.slice(-99), sheet]);
    setSheet(next);
  };
  const write = (digit: number) => {
    if (at === null || !free) return;
    const bit = 1 << (digit - 1);
    if (pencil) {
      if (cells[at] === '0') change({ cells, notes: notes.map((n, i) => (i === at ? n ^ bit : n)) });
      return;
    }
    const same = cells[at] === String(digit);
    const next = cells.slice(0, at) + (same ? '0' : digit) + cells.slice(at + 1);
    // Notizen zu dieser Ziffer sind in derselben Zeile, Spalte und im Kasten hinfällig.
    change({ cells: next, notes: notes.map((n, i) => (i === at ? 0 : !same && SUDOKU_PEERS[at]!.includes(i) ? n & ~bit : n)) });
  };
  const erase = () => {
    if (at === null || !free || (cells[at] === '0' && !notes[at])) return;
    change({ cells: `${cells.slice(0, at)}0${cells.slice(at + 1)}`, notes: notes.map((n, i) => (i === at ? 0 : n)) });
  };
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setSheet(last);
    setPast(past.slice(0, -1));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key === 'z') return undo();
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[event.key];
      if (step) {
        event.preventDefault();
        return setAt((now) => (now === null ? 40 : (now + step + 81) % 81));
      }
      if (/^[1-9]$/.test(event.key)) write(Number(event.key));
      else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') erase();
      else if (event.key.toLowerCase() === 'n') setPencil(!pencil);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  return (
    <>
      <section className="own sudokuStage">
        <Bubble id={you} />
        <Head view={view} time={time} />
        <Grid puzzle={view.puzzle} cells={cells} notes={notes} clashes={clashes} at={at} onPick={setAt} />
      </section>
      <Status turn={null} note={full && clashes.size > 0 ? t('sdWrong') : note} />
      <div className="sudokuPad">
        <div className={pencil ? 'digits pencil' : 'digits'} role="group" aria-label={t('sdDigits')}>
          {DIGITS.map((d) => {
            const rest = 9 - [...cells].filter((c) => c === String(d)).length;
            return (
              <Press key={d} kind="chip" className="digit" aria-label={t('sdDigit', { d, n: Math.max(0, rest) })} disabled={!free || (rest <= 0 && !pencil && cells[at!] !== String(d))} onClick={() => write(d)}>
                {number(d)}
              </Press>
            );
          })}
        </div>
        <div className="sudokuTools">
          <Round icon={ArrowCounterClockwise} label={t('sdUndo')} off={past.length === 0} onClick={undo} />
          <Round icon={Eraser} label={t('sdErase')} off={!free || (cells[at!] === '0' && !notes[at!])} onClick={erase} />
          <Round icon={PencilSimple} label={t('sdNotes')} pressed={pencil} onClick={() => setPencil(!pencil)} />
          <Round icon={Flag} label={t('resign')} busy={busy} onClick={() => setQuitting(true)} />
        </div>
      </div>
      {quitting && <Confirm title={t('resignTitle')} text={t('sdQuitText')} action={t('resign')} onConfirm={() => void send({ type: 'quit' })} onClose={() => setQuitting(false)} />}
    </>
  );
}

interface GridProps {
  puzzle: string;
  cells: string;
  notes?: number[];
  clashes?: Set<number>;
  at?: number | null;
  /** Am Ende: füllt, was fehlt oder falsch ist. */
  solution?: string | null;
  onPick?: (at: number) => void;
}
function Grid({ puzzle, cells, notes, clashes, at = null, solution = null, onPick }: GridProps) {
  const { t } = useI18n();
  const digit = at === null ? '0' : cells[at]!;
  return (
    <div className="sudoku9" role="group" aria-label={t('game.sudoku')}>
      {[...cells].map((c, i) => {
        const given = puzzle[i] !== '0';
        const fixed = solution !== null && c !== solution[i];
        const shown = fixed ? solution[i]! : c;
        const look = [
          'cell9',
          given && 'given',
          fixed && 'filled',
          clashes?.has(i) && 'clash',
          at === i ? 'chosen' : digit !== '0' && shown === digit ? 'same' : at !== null && SUDOKU_PEERS[at]!.includes(i) && 'peer',
        ].filter(Boolean).join(' ');
        const note = notes?.[i] ?? 0;
        const small = DIGITS.filter((d) => note & (1 << (d - 1)));
        const label = `${t('sdCell', { r: Math.floor(i / 9) + 1, c: (i % 9) + 1 })} ${shown === '0' ? small.join(' ') : shown}`;
        return (
          <Press key={i} kind="field" className={look} aria-label={label} aria-pressed={onPick ? at === i : undefined} disabled={!onPick} onClick={() => onPick?.(i)}>
            {shown !== '0' ? shown : note ? <span className="notes9">{DIGITS.map((d) => <span key={d}>{small.includes(d) ? d : ''}</span>)}</span> : ''}
          </Press>
        );
      })}
    </div>
  );
}
