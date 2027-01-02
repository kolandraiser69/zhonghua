import { useState, type SubmitEvent } from 'react';
import { HINT_MAX, type SketchView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button } from '../ui/controls.tsx';
import { Paper } from './Paper.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

export function SketchGame({ view }: { view: SketchView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy, memberOf } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const { phase, drawer } = view;
  const left = useRemaining(phase === 'done' ? null : view.until);
  const mine = view.seats.find((s) => s.id === you);
  const drawing = drawer === you;
  const guessing = phase === 'draw' && !drawing && mine && !mine.solved;
  const name = drawer ? nameOf(drawer) : '';
  const note =
    roundNote ??
    (phase === 'pick'
      ? drawing
        ? t('skPick')
        : t('skPicking', { name })
      : phase === 'reveal'
        ? t('skWas', { word: view.word ?? '' })
        : drawing
          ? t('skDrawNow')
          : mine?.solved
            ? t('skSolved')
            : view.close
              ? t('skClose')
              : t('skDraws', { name }));
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={phase === 'done' ? view.winners : drawer ? [drawer] : []}
        mark={(seat) => (phase === 'reveal' && seat.gained > 0 ? `+${number(seat.gained)}` : number(seat.points))}
      />
      <div className="sketchHead">
        <span className="muted tabular">{t('ctRound', { n: view.round, of: view.rounds })}</span>
        <strong className={`word${view.known ? '' : ' masked'}`} lang={view.language} aria-label={view.known ? (view.word ?? '') : t('skLetters', { n: [...(view.word ?? '')].length })}>
          {view.word ?? ''}
        </strong>
        <span className="time tabular" role="timer">
          {left === null ? '' : number(Math.ceil(left / 1000))}
        </span>
      </div>
      <Paper key={`${view.round}:${drawer}`} ink={view.ink} active={drawing && phase === 'draw'} shared>
        {view.choices && (
          <div className="sketchPick" lang={view.language}>
            {view.choices.map((word, i) => (
              <Button key={word} busy={busy} onClick={() => void send({ type: 'pick', choice: i })}>
                {word}
              </Button>
            ))}
          </div>
        )}
      </Paper>
      {phase !== 'done' && !drawing && (
        <ol className="sketchChat" aria-label={t('skTips')}>
          {view.chat.slice(-6).map((line) => (
            <li key={line.n} className={line.text === null ? 'right' : ''}>
              <span className="muted">{nameOf(line.id)}</span> {line.text ?? t('skRight')}
            </li>
          ))}
        </ol>
      )}
      <Status turn={guessing || (drawing && phase !== 'reveal') ? you : null} note={note} />
      {guessing && memberOf(you) && <GuessForm />}
      <RoundNext done={phase === 'done'} />
    </>
  );
}

function GuessForm() {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [text, setText] = useState('');
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (busy || !text.trim()) return;
    void send({ type: 'guess', text });
    setText('');
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input aria-label={t('skGuess')} placeholder={t('skGuess')} autoComplete="off" enterKeyHint="send" maxLength={HINT_MAX} value={text} onChange={(event) => setText(event.target.value)} />
      {/* Nie sperren, sonst schließt sich die Tastatur nach jedem Tipp. */}
      <Button submit main>
        {t('skSend')}
      </Button>
    </form>
  );
}
