import { useEffect, useState } from 'react';
import { CODE_COLORS, CODE_TRIES, type CodeView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Sheet } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';
import { Press } from '../ui/Press.tsx';

const NAMES: MessageKey[] = ['color.r', 'color.b', 'color.y', 'color.g', 'white', 'black'];
type CodeSeat = CodeView['seats'][number];

export function CodeGame({ view }: { view: CodeView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const empty = Array<number | null>(view.length).fill(null);
  const [draft, setDraft] = useState(empty);
  const [looking, setLooking] = useState<string | null>(null);
  const mine = view.seats.find((s) => s.id === you);
  const others = view.seats.filter((s) => s.id !== you);
  const done = view.phase === 'done';
  const player = memberOf(you)?.role === 'player';
  const tried = mine?.marks.length ?? 0;
  useEffect(() => setDraft(empty), [view.round, tried]);

  const playing = mine && !done && !mine.finished;
  const put = (color: number) => {
    const at = draft.indexOf(null);
    if (at >= 0) setDraft(draft.map((c, i) => (i === at ? color : c)));
  };
  const note = done
    ? view.winners.length === 0
      ? t('cdNobody')
      : view.winners.length === 1 && view.winners[0] === you
        ? t('youWin')
        : t('winners', { names: view.winners.map(nameOf).join(', ') })
    : playing
      ? t('cdLeft', { n: CODE_TRIES - tried })
      : mine
        ? t('cdWait')
        : player
          ? t('nextRoundOnly')
          : '';
  const watched = view.seats.find((s) => s.id === looking);

  return (
    <>
      <ul className="members compact">
        {others.map((seat) => (
          <Seat
            key={seat.id}
            id={seat.id}
            active={view.winners.includes(seat.id)}
            mark={number(seat.marks.length)}
            {...(done ? { onOpen: () => setLooking(seat.id) } : {})}
          >
            <Marks mark={seat.marks.at(-1) ?? [0, 0]} length={view.length} />
          </Seat>
        ))}
      </ul>
      <section className="own codeBoard" aria-label={t('game.code')}>
        <Bubble id={you} />
        {view.secret && (
          <div className="secret" role="group" aria-label={t('cdSecret')}>
            {view.secret.map((color, i) => (
              <Peg key={i} color={color} />
            ))}
          </div>
        )}
        {mine && <Tries seat={mine} length={view.length} draft={playing ? draft : null} onClear={(at) => setDraft(draft.map((c, i) => (i === at ? null : c)))} />}
      </section>
      <Status turn={null} note={note} />
      {mine && !done && (
        <div className="actions codeActions">
          <div className="palette">
            {Array.from({ length: CODE_COLORS }, (_, color) => (
              <Press kind="chip" key={color} aria-label={t(NAMES[color]!)} disabled={!playing || busy} onClick={() => put(color)}>
                <Peg color={color} />
              </Press>
            ))}
          </div>
          <Button main busy={busy || !playing || draft.includes(null)} onClick={() => void send({ type: 'guess', colors: draft })}>
            {t('cdCheck')}
          </Button>
        </div>
      )}
      {done && player && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}
      {watched && (
        <Sheet title={nameOf(watched.id)} onClose={() => setLooking(null)}>
          <Tries seat={watched} length={view.length} draft={null} />
        </Sheet>
      )}
    </>
  );
}

interface TriesProps {
  seat: CodeSeat;
  length: number;
  /** Die angefangene Zeile, nur bei einem selbst. */
  draft: (number | null)[] | null;
  onClear?: (at: number) => void;
}

function Tries({ seat, length, draft, onClear }: TriesProps) {
  const { t, number } = useI18n();
  const color = (c: number | null) => (c === null ? '' : t(NAMES[c]!));
  return (
    <ol className="tries">
      {Array.from({ length: CODE_TRIES }, (_, row) => {
        const guess = seat.tries?.[row];
        const mark = seat.marks[row];
        const open = draft !== null && row === seat.marks.length;
        const cells = guess ?? (open ? draft : Array<null>(length).fill(null));
        return (
          <li key={row} className={open ? 'open' : ''}>
            <span className="small muted tabular">{number(row + 1)}</span>
            {cells.map((c, i) =>
              open ? (
                <Press kind="chip" key={i} aria-label={`${t('cdSlot', { n: i + 1 })} ${color(c)}`} disabled={c === null} onClick={() => onClear?.(i)}>
                  <Peg color={c} />
                </Press>
              ) : (
                <span key={i} role={c === null ? undefined : 'img'} aria-label={color(c) || undefined}>
                  <Peg color={c} />
                </span>
              ),
            )}
            <Marks mark={mark ?? null} length={length} />
          </li>
        );
      })}
    </ol>
  );
}

/** Ausgefüllt: richtig am Platz. Ring: richtige Farbe am falschen Platz. */
function Marks({ mark, length }: { mark: [number, number] | null; length: number }) {
  const { t } = useI18n();
  const [exact, near] = mark ?? [0, 0];
  return (
    <span className="marks" role="img" aria-label={mark ? t('cdMarks', { a: exact, b: near }) : undefined}>
      {Array.from({ length }, (_, i) => (
        <span key={i} className={i < exact ? 'exact' : i < exact + near ? 'near' : ''} />
      ))}
    </span>
  );
}

function Peg({ color }: { color: number | null }) {
  return (
    <svg className="peg" viewBox="-17 -17 34 34" aria-hidden>
      {color !== null ? (
        <Token seat={color} />
      ) : (
        <circle r="6" fill="var(--muted)" opacity="0.35" />
      )}
    </svg>
  );
}
