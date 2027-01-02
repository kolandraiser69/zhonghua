import { Check } from '@phosphor-icons/react';
import { useState } from 'react';
import { yearsOf, type QuizView } from 'shared';
import { FLAG_NAMES } from '../i18n/flagNames.ts';
import { useI18n, wordsOf } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

/** Flaggenquiz und Runeterra-Quiz: eine Frage, vier Antworten, alle gleichzeitig. */
export function QuizGame({ view }: { view: QuizView }) {
  const { t, number, language } = useI18n();
  const { you, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const left = useRemaining(view.phase === 'ask' ? view.until : null);
  const { phase, truth, image } = view;
  const mine = view.seats.find((s) => s.id === you);
  const asks = phase === 'ask' && mine !== undefined && view.pick === null;
  const words = wordsOf(language);
  const names = FLAG_NAMES[words === 'gsw' ? 'de' : words];
  const years = image !== null && truth !== null ? yearsOf(view.choices[truth]!) : null;
  const note =
    phase === 'done'
      ? roundNote
      : asks
        ? t(image === null ? 'qzAsk' : 'qzFlag')
        : phase === 'ask'
          ? t('blWait')
          : mine && (view.pick === null ? t('qzLate') : view.pick === truth ? t('qzRight', { n: mine.gained }) : t('qzWrong'));
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={phase === 'ask' ? view.seats.filter((s) => !s.ready).map((s) => s.id) : view.winners}
        mark={(seat) => (seat.ready ? <Check size={13} weight="bold" aria-label={t('shReady')} /> : number(seat.points))}
      />
      <section className="talkStage">
        {phase === 'done' ? (
          <Ranks view={view} />
        ) : (
          <>
            <p className="talkHead muted tabular">
              <span>{t('qzNth', { n: view.round, of: view.rounds })}</span>
              <span role="timer">{left === null ? '' : number(Math.ceil(left / 1000))}</span>
            </p>
            {image === null ? (
              <p className="questionCard" lang="de">
                {view.question}
              </p>
            ) : (
              <figure className="quizFlag">
                <Flag key={image} id={image} label={truth === null ? t('qzFlag') : (names[view.choices[truth]!] ?? '')} />
                <figcaption className="small muted tabular">{years && (years[0] === null ? t('qzUntil', { year: String(years[1]) }) : years[0] === years[1] ? years[1] : `${years[0]}–${years[1]}`)}</figcaption>
              </figure>
            )}
            <ul className="lieChoices">
              {view.choices.map((choice, i) => (
                <li key={`${view.round}:${i}`}>
                  <Answer view={view} at={i} text={image === null ? choice : (names[choice] ?? choice)} lang={image === null ? 'de' : undefined} can={asks && !busy} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <Status turn={asks ? you : null} note={note} />
      {view.leader === you && phase === 'done' && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t('again')}
          </Button>
        </div>
      )}
    </>
  );
}

function Flag({ id, label }: { id: string; label: string }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  return failed ? <p className="flagGap small muted">{t('qzNoFlag')}</p> : <img src={`/api/flag/${id}`} alt={label} width="640" height="480" draggable={false} onError={() => setFailed(true)} />;
}

/** Wer was gewählt hat, steht erst nach der Auflösung als kleine Köpfe daneben. Die Zeile behält dabei ihre Höhe. */
function Answer({ view, at, text, lang, can }: { view: QuizView; at: number; text: string; lang: string | undefined; can: boolean }) {
  const { nameOf, memberOf, send } = useTable();
  if (view.truth === null) {
    return (
      <Press kind="play" className="slip lieChoice quizChoice" aria-pressed={view.pick === at} disabled={!can} onClick={() => void send({ type: 'pick', choice: at })}>
        <span lang={lang}>{text}</span>
      </Press>
    );
  }
  const picked = view.seats.filter((s) => s.pick === at);
  return (
    <div className={`slip lieChoice quizChoice ${view.truth === at ? 'truth' : 'lie'}`}>
      <span lang={lang}>{text}</span>
      {picked.length > 0 && (
        <span className="pickers" role="img" aria-label={picked.map((s) => nameOf(s.id)).join(', ')} title={picked.map((s) => nameOf(s.id)).join(', ')}>
          {picked.map((s) => (
            <Avatar key={s.id} seed={memberOf(s.id)?.avatar ?? 'leer'} size={28} />
          ))}
        </span>
      )}
    </div>
  );
}

function Ranks({ view }: { view: QuizView }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  return (
    <ol className="memeRanks quizRanks">
      {[...view.seats]
        .sort((a, b) => b.points - a.points)
        .map((seat) => (
          <li key={seat.id}>
            <span className="name">{nameOf(seat.id)}</span>
            <span className="muted tabular">{t('qzHits', { n: seat.right })}</span>
            <strong className="tabular">{t('mePoints', { n: seat.points })}</strong>
          </li>
        ))}
    </ol>
  );
}
