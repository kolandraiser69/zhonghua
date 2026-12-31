import { Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { CITY_ANSWER, type CityView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby } from '../lobby.ts';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

export function CityGame({ view }: { view: CityView }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const left = useRemaining(view.until);
  const leads = view.leader === you;
  const mine = view.seats.find((s) => s.id === you);
  const writing = view.phase === 'write' && mine && !mine.ready;
  const note =
    roundNote ??
    (view.phase === 'check'
      ? t('ctDoubtHint')
      : mine?.ready
        ? t('ctWait')
        : t('ctWrite'));
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={view.phase === 'write' ? view.seats.filter((s) => !s.ready).map((s) => s.id) : view.winners}
        mark={(seat) => (view.phase === 'write' && seat.ready ? <Check size={13} weight="bold" aria-label={t('bkReady')} /> : number(seat.points))}
      />
      <section className="cityStage">
        {view.phase !== 'done' && (
          <div className="cityHead">
            <span className="muted tabular">{t('ctRound', { n: view.round, of: view.rounds })}</span>
            <strong className="slip letter" aria-label={t('ctLetter', { letter: view.letter })}>
              {view.letter}
            </strong>
            <span className="time tabular" role="timer">
              {left === null ? '' : number(Math.ceil(left / 1000))}
            </span>
          </div>
        )}
        {writing && view.mine ? <Answers key={view.round} view={view} left={left} /> : view.phase === 'check' ? <Compare view={view} /> : null}
      </section>
      <Status turn={writing ? you : null} note={note} />
      {leads && view.phase !== 'write' && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t(view.phase === 'done' ? 'again' : view.round >= view.rounds ? 'ctResult' : 'nextRound')}
          </Button>
        </div>
      )}
    </>
  );
}

const DRAFT_MS = 700;

/** Was getippt ist, geht laufend zum Server. So zählt beim Ablaufen der Zeit alles, was dasteht. */
function Answers({ view, left }: { view: CityView; left: number | null }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [answers, setAnswers] = useState(view.mine!);
  const sent = useRef(JSON.stringify(view.mine));
  const key = `${view.round}:write`;
  const over = left === 0;
  useEffect(() => {
    const text = JSON.stringify(answers);
    if (text === sent.current) return;
    const timer = setTimeout(
      () => {
        sent.current = text;
        void lobby.move(key, { type: 'draft', answers });
      },
      over ? 0 : DRAFT_MS,
    );
    return () => clearTimeout(timer);
  }, [answers, over]);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  return (
    <form
      className="cityForm"
      onSubmit={(event) => {
        event.preventDefault();
        void send({ type: 'finish', answers });
      }}
    >
      {view.categories.map((category, i) => (
        <label key={category} className="cityRow">
          <span>{category}</span>
          <input
            ref={(node) => void (inputs.current[i] = node)}
            autoComplete="off"
            maxLength={CITY_ANSWER}
            enterKeyHint={i < view.categories.length - 1 ? 'next' : 'done'}
            value={answers[i]}
            onKeyDown={(event) => {
              // Enter springt ins nächste Feld, „Fertig“ soll niemand aus Versehen drücken.
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              inputs.current[i + 1]?.focus();
            }}
            onChange={(event) => setAnswers(answers.map((a, k) => (k === i ? event.target.value : a)))}
          />
        </label>
      ))}
      <Button submit main busy={busy || !answers.every((a) => a.trim())}>
        {t('ctStop')}
      </Button>
    </form>
  );
}

function Compare({ view }: { view: CityView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const plays = view.seats.some((s) => s.id === you);
  return (
    <div className="cityCompare">
      {view.categories.map((category, i) => (
        <section key={category}>
          <h3>{category}</h3>
          <ul>
            {view.sheets.map((sheet) => {
              const answer = sheet.answers[i]!;
              const can = plays && sheet.id !== you && answer.text !== '';
              const inner = (
                <>
                  <span>{answer.text || '–'}</span>
                  {answer.doubts > 0 && <span className="doubts small">{t('ctDoubts', { n: answer.doubts })}</span>}
                </>
              );
              return (
                <li key={sheet.id}>
                  <span className="name">{nameOf(sheet.id)}</span>
                  {can ? (
                    <Press kind="play" className={`slip${answer.points ? '' : ' struck'}`} aria-pressed={answer.mine} disabled={busy} onClick={() => void send({ type: 'doubt', id: sheet.id, category: i })}>
                      {inner}
                    </Press>
                  ) : (
                    <span className={`slip${answer.points ? '' : ' struck'}`}>{inner}</span>
                  )}
                  <span className="tabular points">{number(answer.points)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
