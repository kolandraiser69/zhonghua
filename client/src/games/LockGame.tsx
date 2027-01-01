import { Backspace } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { LOCK_LETTERS, LOCK_TRIES, type LockLanguage, type LockMark, type LockView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { serverNow } from '../lobby.ts';
import { Button, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Seat } from './Seat.tsx';
import { useSeconds } from './useDraft.ts';
import { Bubble, Status, useRemaining, useTable } from './useTable.tsx';

type LockSeat = LockView['seats'][number];
const KEYS: Record<LockLanguage, string[]> = {
  de: ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm'],
  en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
};
const MARKS: MessageKey[] = ['lkAbsent', 'lkNear', 'lkExact'];

export function LockGame({ view }: { view: LockView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy, problem, lively } = useTable();
  const [draft, setDraft] = useState('');
  const [twice, setTwice] = useState(false);
  const [looking, setLooking] = useState<string | null>(null);
  const daily = view.mode === 'daily';
  const mine = view.seats.find((s) => s.id === you);
  const others = view.seats.filter((s) => s.id !== you);
  const done = view.phase === 'done';
  const player = memberOf(you)?.role === 'player';
  const tried = mine?.tries?.length ?? 0;
  const playing = !!mine && !done && !mine.finished;
  const left = useRemaining(view.until);
  useEffect(() => setDraft(''), [view.round, tried]);
  useEffect(() => setTwice(false), [draft]);
  useSeconds(daily && !!mine?.finished);

  // Nur die Zeile, die gerade dazukam, dreht sich um.
  const before = useRef(tried);
  const fresh = useRef(-1);
  if (before.current !== tried) {
    fresh.current = tried > before.current && lively() ? tried - 1 : -1;
    before.current = tried;
  }

  const type = (letter: string) => playing && setDraft((d) => (d.length < LOCK_LETTERS ? d + letter : d));
  const back = () => setDraft((d) => d.slice(0, -1));
  const check = () => {
    if (!playing || busy || draft.length < LOCK_LETTERS) return;
    if (mine.tries?.includes(draft)) return setTwice(true);
    void send({ type: 'guess', word: draft });
  };
  useEffect(() => {
    if (!playing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
      const letter = event.key.toLowerCase();
      if (event.key === 'Backspace') back();
      else if (event.key === 'Enter') {
        // Sonst drückt die Eingabetaste auch den zuletzt angetippten Knopf.
        event.preventDefault();
        check();
      } else if (KEYS[view.language].some((row) => row.includes(letter)) && letter.length === 1) type(letter);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const best = new Map<string, LockMark>();
  mine?.tries?.forEach((word, row) =>
    [...word].forEach((c, i) => best.set(c, Math.max(best.get(c) ?? 0, mine.marks[row]![i]!) as LockMark)),
  );
  const wait = view.nextAt === null ? 0 : Math.max(0, view.nextAt - serverNow());
  const own = mine?.solved ? t('lkSolvedIn', { n: tried }) : t('lkLost');
  const note = twice
    ? t('lkTwice')
    : playing
      ? t('cdLeft', { n: LOCK_TRIES - tried })
      : mine && (done || daily)
        ? daily
          ? own
          : view.winners.length === 0
            ? t('lkNobody')
            : view.winners[0] === you
              ? t('youWin')
              : t('wins', { name: nameOf(view.winners[0]!) })
        : mine
          ? t('lkWait')
          : player
            ? t('nextRoundOnly')
            : done && view.winners[0]
              ? t('wins', { name: nameOf(view.winners[0]) })
              : '';
  const watched = view.seats.find((s) => s.id === looking);
  const mayNext = player && (daily ? wait === 0 : done);

  return (
    <>
      <ul className="members compact">
        {others.map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.winners.includes(seat.id)} mark={number(seat.marks.length)} {...(seat.tries ? { onOpen: () => setLooking(seat.id) } : {})}>
            <Pattern marks={seat.marks} />
          </Seat>
        ))}
      </ul>
      <section className="own lockStage" aria-label={t('game.lock')}>
        <Bubble id={you} />
        <p className="small muted tabular">
          {daily ? `${t('lkDaily')}, ${view.day!.split('-').reverse().join('.')}` : left !== null ? t('lkRest', { n: Math.ceil(left / 1000) }) : t('lkRound', { n: view.round })}
        </p>
        {mine && <Board seat={mine} draft={playing ? draft : ''} open={playing} fresh={fresh.current} shake={problem === 'illegal' || twice} />}
        {!playing && view.word && !mine?.solved && (
          <p>
            {t('lkWord')} <strong>{view.word.toUpperCase()}</strong>
          </p>
        )}
        {daily && mine?.finished && <p className="muted tabular">{wait > 0 ? t('lkNextIn', { h: Math.floor(wait / 3_600_000), m: Math.floor(wait / 60_000) % 60 }) : t('lkNew')}</p>}
      </section>
      <Status turn={null} note={note} hints={{ illegal: t('lkUnknown') }} />
      {playing && (
        <div className="lockKeys" role="group" aria-label={t('lkKeys')}>
          {KEYS[view.language].map((row, i) => (
            <div key={row} className="keyRow">
              {[...row].map((c) => {
                const mark = best.get(c);
                return (
                  <Press key={c} kind="chip" className="lockKey" data-mark={mark} aria-label={mark === undefined ? c.toUpperCase() : `${c.toUpperCase()}, ${t(MARKS[mark]!)}`} onClick={() => type(c)}>
                    {c.toUpperCase()}
                  </Press>
                );
              })}
              {i === 2 && (
                <>
                  <Press kind="chip" className="lockKey wide" aria-label={t('lkBack')} disabled={!draft} onClick={back}>
                    <Backspace size={22} aria-hidden />
                  </Press>
                  <Press kind="chip" className="lockKey wide enter" disabled={busy || draft.length < LOCK_LETTERS} onClick={check}>
                    {t('cdCheck')}
                  </Press>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {mayNext && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t(daily ? 'lkNextWord' : 'nextRound')}
          </Button>
        </div>
      )}
      {watched && (
        <Sheet title={nameOf(watched.id)} onClose={() => setLooking(null)}>
          <Board seat={watched} draft="" open={false} fresh={-1} shake={false} />
        </Sheet>
      )}
    </>
  );
}

interface BoardProps {
  seat: LockSeat;
  draft: string;
  /** Die nächste Zeile nimmt Buchstaben an. */
  open: boolean;
  /** Diese Zeile dreht sich gerade um. */
  fresh: number;
  shake: boolean;
}
function Board({ seat, draft, open, fresh, shake }: BoardProps) {
  const { t } = useI18n();
  return (
    <ol className="lockBoard">
      {Array.from({ length: LOCK_TRIES }, (_, row) => {
        const word = seat.tries?.[row];
        const now = open && row === seat.marks.length;
        const letters = word ?? (now ? draft : '');
        return (
          <li key={row} className={`${now ? 'now' : ''}${row === fresh ? ' turned' : ''}${now && shake ? ' shaking' : ''}`}>
            {Array.from({ length: LOCK_LETTERS }, (_, i) => {
              const mark = word ? seat.marks[row]?.[i] : undefined;
              const letter = (letters[i] ?? '').toUpperCase();
              return (
                <span key={i} className="lockTile" data-mark={mark} style={row === fresh ? { animationDelay: `${i * 80}ms` } : undefined} role={letter ? 'img' : undefined} aria-label={letter ? `${letter}${mark === undefined ? '' : `, ${t(MARKS[mark]!)}`}` : undefined}>
                  {letter}
                </span>
              );
            })}
          </li>
        );
      })}
    </ol>
  );
}

/** Wie nah jemand ist, ohne die Buchstaben zu verraten. */
function Pattern({ marks }: { marks: LockMark[][] }) {
  return (
    <span className="lockPattern" aria-hidden>
      {Array.from({ length: LOCK_TRIES * LOCK_LETTERS }, (_, i) => (
        <span key={i} data-mark={marks[Math.floor(i / LOCK_LETTERS)]?.[i % LOCK_LETTERS]} />
      ))}
    </span>
  );
}
