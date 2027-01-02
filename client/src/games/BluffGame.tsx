import { Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { QUIZ_LIE, type BluffView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

export function BluffGame({ view }: { view: BluffView }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const left = useRemaining(view.until);
  const mine = view.seats.find((s) => s.id === you);
  const writes = view.phase === 'write' && mine && view.lie === null;
  const picks = view.phase === 'pick' && mine && view.pick === null;
  const note =
    roundNote ??
    (writes
      ? t(view.knew ? 'blKnew' : 'blWrite')
      : picks
        ? t('blPick')
        : view.phase === 'reveal'
          ? mine && t('blPoints', { n: mine.gained })
          : t('blWait'));
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={view.phase === 'write' || view.phase === 'pick' ? view.seats.filter((s) => !s.ready).map((s) => s.id) : view.winners}
        mark={(seat) => (seat.ready ? <Check size={13} weight="bold" aria-label={t('shReady')} /> : number(seat.points))}
      />
      <section className="talkStage">
        <Clock round={view.round} rounds={view.rounds} left={left} />
        <p className="questionCard" lang="de">
          {view.question}
        </p>
        {view.phase === 'write' && view.lie !== null && (
          <p className="ownLie">
            <span className="small muted">{t('blOwn')}</span>
            <span className="slip" lang="de">
              {view.lie}
            </span>
          </p>
        )}
        {view.phase !== 'write' && <Choices view={view} can={!!picks} />}
      </section>
      <Status turn={writes || picks ? you : null} note={note} />
      {writes && <Lie key={view.round} over={left === 0} />}
      {view.leader === you && (view.phase === 'reveal' || view.phase === 'done') && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t(view.phase === 'done' ? 'again' : view.round >= view.rounds ? 'ctResult' : 'nextRound')}
          </Button>
        </div>
      )}
    </>
  );
}

export function Clock({ round, rounds, left }: { round: number; rounds: number; left: number | null }) {
  const { t, number } = useI18n();
  return (
    <p className="talkHead muted tabular">
      <span>{t('ctRound', { n: round, of: rounds })}</span>
      <span role="timer">{left === null ? '' : number(Math.ceil(left / 1000))}</span>
    </p>
  );
}

/** Ein Feld mit Knopf. Läuft die Zeit ab, geht raus, was dasteht. */
export function OneLine({ max, label, action, over, lang, onSend, onType }: { max: number; label: string; action: string; over: boolean; lang?: string; onSend: (text: string) => void; onType?: (text: string) => void }) {
  const { busy } = useTable();
  const [text, setText] = useState('');
  const sent = useRef(false);
  useEffect(() => {
    if (!over || sent.current || !text.trim()) return;
    sent.current = true;
    onSend(text);
  }, [over]);
  return (
    <form
      className="actions hintForm"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSend(text);
      }}
    >
      <input aria-label={label} placeholder={label} autoComplete="off" enterKeyHint="send" lang={lang} maxLength={max} value={text} onChange={(event) => (setText(event.target.value), onType?.(event.target.value))} />
      <Button submit main busy={busy || !text.trim()}>
        {action}
      </Button>
    </form>
  );
}

function Lie({ over }: { over: boolean }) {
  const { t } = useI18n();
  const { send } = useTable();
  return <OneLine max={QUIZ_LIE} label={t('blOwn')} action={t('blSend')} over={over} lang="de" onSend={(text) => void send({ type: 'lie', text })} />;
}

function Choices({ view, can }: { view: BluffView; can: boolean }) {
  const { t } = useI18n();
  const { nameOf, memberOf, send, busy } = useTable();
  const open = view.phase !== 'pick';
  const names = (ids: string[]) => ids.map((id) => memberOf(id)?.name ?? nameOf(id)).join(', ');
  return (
    <ul className="lieChoices">
      {view.choices.map((choice, i) => {
        const className = `slip lieChoice${choice.truth ? ' truth' : open ? ' lie' : ''}`;
        if (!open) {
          return (
            <li key={i}>
              <Press kind="play" className={className} aria-pressed={view.pick === i} disabled={!can || choice.own || busy} onClick={() => void send({ type: 'pick', choice: i })}>
                <span lang="de">{choice.text}</span>
                {choice.own && <span className="small">{t('blOwn')}</span>}
              </Press>
            </li>
          );
        }
        return (
          <li key={i} className={className}>
            <span lang="de">{choice.text}</span>
            <span className="small">{choice.truth ? t('blTruth') : choice.by.length ? t('blBy', { names: names(choice.by) }) : t('blHouse')}</span>
            {choice.picked.length > 0 && <span className="small pickedBy">{t('blPicked', { names: names(choice.picked) })}</span>}
          </li>
        );
      })}
    </ul>
  );
}
