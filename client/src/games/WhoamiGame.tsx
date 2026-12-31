import { useState, type SubmitEvent } from 'react';
import { WHOAMI_QUESTION, WHOAMI_TEXT, type WhoamiView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { RoundNext, useRoundNote } from './TurnGame.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';

export function WhoamiGame({ view }: { view: WhoamiView }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const roundNote = useRoundNote(view, []);
  const { question, turn, phase } = view;
  const asking = turn === you && !question;
  const writing = phase === 'write' && view.target !== null;
  const named = (id: string) => memberOf(id)?.name ?? nameOf(id);
  const note =
    phase === 'done'
      ? t('waDone')
      : (roundNote ??
        (writing
          ? view.written
            ? t('waWaiting')
            : t('waWrite', { name: nameOf(view.target!) })
          : question
            ? view.mayAnswer
              ? t('waAnswer')
              : t('waAnswers', { n: Object.keys(question.answers).length })
            : asking
              ? t('waAsk')
              : null));
  return (
    <>
      <ul className="hintTable whoami">
        {view.seats.map((seat) => (
          <li key={seat.id} className={`hintRow${turn === seat.id ? ' active' : ''}${memberOf(seat.id)?.connected ? '' : ' away'}`}>
            <span className="seat">
              <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} size={32} />
              <Bubble id={seat.id} />
            </span>
            <span className="name">
              {nameOf(seat.id)}
              <span className="small muted tabular">
                {seat.place ? t('waPlace', { n: seat.place }) : phase === 'write' ? '' : t('waAsked', { n: seat.asked })}
              </span>
            </span>
            <span className="slips">
              {phase === 'write' ? (
                <span className="muted">{seat.ready ? t('bkReady') : t('waThinking')}</span>
              ) : (
                <span className={`slip${seat.name ? '' : ' unknown'}`}>{seat.name ?? t('waUnknown')}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {phase === 'play' && (
        <section className="whoamiAsk">
          {question ? (
            <p className="slip big">
              <span className="small">{t(question.kind === 'ask' ? 'waAsks' : 'waGuesses', { name: named(turn ?? '') })}</span>
              {question.text || t('waAloud')}
            </p>
          ) : (
            view.last && (
              <p className="slip big">
                <span className="small">{t(view.last.kind === 'ask' ? 'waAsks' : 'waGuesses', { name: named(view.last.id) })}</span>
                {view.last.text || t('waAloud')} <strong>{t(view.last.yes ? 'yes' : 'no')}</strong>
              </p>
            )
          )}
          {view.notes.some((n) => n.text) && (
            <details>
              <summary>{t('waNotes')}</summary>
              <ul>
                {view.notes.filter((n) => n.text).map((n, i) => (
                  <li key={i}>
                    <strong>{t(n.yes ? 'yes' : 'no')}</strong> {n.text}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <Status turn={turn} note={note} />
      {writing && <WriteForm key={view.round} written={view.written} />}
      {asking && <AskForm key={view.notes.length} />}
      {question && turn !== you && view.seats.some((s) => s.id === you) && (
        <div className="actions yesNo">
          {[true, false].map((yes) => (
            <Button key={String(yes)} main={question.answers[you] === undefined ? yes : question.answers[you] === yes} busy={busy} onClick={() => void send({ type: 'answer', yes })}>
              {t(yes ? 'yes' : 'no')}
            </Button>
          ))}
        </div>
      )}
      <RoundNext done={phase === 'done'} />
    </>
  );
}

function WriteForm({ written }: { written: string | null }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [text, setText] = useState(written ?? '');
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type: 'write', text });
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input aria-label={t('waName')} placeholder={t('waName')} autoComplete="off" maxLength={WHOAMI_TEXT} value={text} onChange={(event) => setText(event.target.value)} />
      <Button submit main={!written} busy={busy || !text.trim() || text === written}>
        {t(written ? 'waChange' : 'imGive')}
      </Button>
    </form>
  );
}

function AskForm() {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [text, setText] = useState('');
  const [guessing, setGuessing] = useState(false);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type: guessing ? 'guess' : 'ask', text });
  };
  return (
    <form className="actions hintForm whoamiForm" onSubmit={submit}>
      <input
        aria-label={t(guessing ? 'waGuessField' : 'waAskField')}
        placeholder={t(guessing ? 'waGuessField' : 'waAskField')}
        autoComplete="off"
        maxLength={guessing ? WHOAMI_TEXT : WHOAMI_QUESTION}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button onClick={() => setGuessing(!guessing)}>{t(guessing ? 'waBack' : 'waGuess')}</Button>
      <Button submit main busy={busy || (guessing && !text.trim())}>
        {t(guessing ? 'waSolve' : text.trim() ? 'waSend' : 'waSendAloud')}
      </Button>
    </form>
  );
}
