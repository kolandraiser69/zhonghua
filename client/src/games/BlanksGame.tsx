import { Check, Crown, X } from '@phosphor-icons/react';
import { Fragment, useEffect, useState, type SubmitEvent } from 'react';
import { BLANK_ANSWER_MAX, BLANK_OWN, BLANK_QUESTION_MAX, gapsIn, type BlanksCard, type BlanksView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Choice } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

export function BlanksGame({ view }: { view: BlanksView }) {
  return view.phase === 'write' ? <Write view={view} /> : <Play view={view} />;
}

/** Die Karten sind vorerst nur auf Deutsch, darum steht die Sprache fest. */
function Question({ text, fill }: { text: string; fill: string[] }) {
  const parts = text.split('_');
  return (
    <p className="questionCard" lang="de">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (fill[i] ? <em>{fill[i]}</em> : <span className="gap" role="img" aria-label="…" />)}
        </Fragment>
      ))}
    </p>
  );
}

function Write({ view }: { view: BlanksView }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [kind, setKind] = useState<BlanksCard['kind']>('answer');
  const [text, setText] = useState('');
  const player = memberOf(you)?.role === 'player';
  const leads = view.leader === you;
  const full = view.written.length >= BLANK_OWN;
  const add = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type: 'write', kind, text });
    setText('');
  };
  return (
    <>
      <ul className="members compact">
        {view.seats
          .filter((s) => s.id !== you)
          .map((seat) => (
            <Seat key={seat.id} id={seat.id} active={false}>
              <span className="muted tabular">
                {seat.written} / {BLANK_OWN}
              </span>
            </Seat>
          ))}
      </ul>
      <section className="songList">
        <h2>{t('bkOwn')}</h2>
        {view.written.map((card, at) => (
          <div key={card.text} className="song">
            <span className="title">
              {card.text.replaceAll('_', '____')}
              <span className="small muted">{t(card.kind === 'answer' ? 'bkAnswer' : 'bkQuestion')}</span>
            </span>
            <Press
              kind="icon"
              className="removeSong"
              aria-label={`${t('bkErase')}: ${card.text}`}
              disabled={busy}
              onClick={() => void send({ type: 'erase', at })}
            >
              <X size={22} aria-hidden />
            </Press>
          </div>
        ))}
        {player && !full && (
          <form className="stack" onSubmit={add}>
            <Choice
              label={t('bkKind')}
              value={kind}
              onChange={setKind}
              options={[
                { value: 'answer', label: t('bkAnswer') },
                { value: 'question', label: t('bkQuestion') },
              ]}
            />
            <label className="field">
              <span>{t(kind === 'answer' ? 'bkAnswerHelp' : 'bkQuestionHelp')}</span>
              <input
                autoComplete="off"
                maxLength={kind === 'answer' ? BLANK_ANSWER_MAX : BLANK_QUESTION_MAX}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            <Button submit busy={busy || !text.trim()}>
              {t('bkAdd')}
            </Button>
          </form>
        )}
        <p className="small muted">{t('bkSecret')}</p>
      </section>
      <Status
        turn={null}
        note={leads || !view.leader ? (view.mayBegin ? '' : t('needPlayers', { n: 3 })) : t('clWaitHost', { name: nameOf(view.leader) })}
        hints={{ illegal: t('bkBad') }}
      />
      {leads && (
        <div className="actions">
          <Button main busy={busy || !view.mayBegin} onClick={() => void send({ type: 'begin' })}>
            {t('startGame')}
          </Button>
        </div>
      )}
    </>
  );
}

function Play({ view }: { view: BlanksView }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => setPicked([]), [view.phase, view.round]);

  const { phase, question } = view;
  const gaps = question ? gapsIn(question) : 1;
  const mine = view.seats.find((s) => s.id === you);
  const judging = view.judge === you;
  const playing = phase === 'answer' && mine !== undefined && !judging && !view.played;
  const choosing = phase === 'judge' && judging;
  const open = phase === 'result' || phase === 'done';
  const won = view.answers.find((a) => a.won);
  const player = memberOf(you)?.role === 'player';
  const judge = view.judge ? nameOf(view.judge) : '';

  const fill = open
    ? (won?.cards ?? [])
    : playing
      ? picked.map((i) => view.hand[i]!)
      : choosing && picked[0] !== undefined
        ? (view.answers[picked[0]]?.cards ?? [])
        : phase === 'answer'
          ? (view.played ?? [])
          : [];
  const pick = (i: number) =>
    setPicked(picked.includes(i) ? picked.filter((p) => p !== i) : choosing || gaps === 1 ? [i] : [...picked, i].slice(-gaps));

  const note =
    phase === 'done'
      ? view.winner
        ? view.winner === you
          ? t('youWin')
          : t('wins', { name: nameOf(view.winner) })
        : t('imLeft')
      : phase === 'result'
        ? won?.by === you
          ? t('bkYourPoint')
          : t('bkPoint', { name: won?.by ? nameOf(won.by) : '' })
        : choosing
          ? t('bkChooseNow')
          : phase === 'judge'
            ? t('bkChoosing', { name: judge })
            : playing
              ? gaps > 1
                ? t('bkPlayMany', { n: gaps })
                : t('bkPlayNow')
              : player && !mine
                ? t('nextRoundOnly')
                : judging
                  ? t('bkYouJudge')
                  : t('bkWait');

  return (
    <>
      <ul className="members compact">
        {view.seats.map((seat) => (
          <Seat
            key={seat.id}
            id={seat.id}
            active={phase === 'judge' ? seat.id === view.judge : phase === 'answer' ? seat.id !== view.judge && !seat.ready : seat.id === won?.by}
            mark={
              seat.id === view.judge ? (
                <Crown size={13} weight="bold" aria-label={t('bkJudge')} />
              ) : seat.ready ? (
                <Check size={13} weight="bold" aria-label={t('bkReady')} />
              ) : undefined
            }
          >
            <span className="muted tabular">
              {seat.points} / {view.goal}
            </span>
          </Seat>
        ))}
      </ul>
      <section className="blankStage">
        {question && <Question text={question} fill={fill} />}
        {phase === 'answer' ? (
          mine &&
          !judging && (
            <ul className="answerCards" lang="de">
              {view.hand.map((card, i) => {
                const order = picked.indexOf(i);
                return (
                  <li key={`${i}${card}`}>
                    <Press kind="play" className="slip" aria-pressed={order >= 0} disabled={!playing || busy} onClick={() => pick(i)}>
                      {card}
                      {gaps > 1 && order >= 0 && <span className="order">{order + 1}</span>}
                    </Press>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <ul className="answerCards" lang="de">
            {view.answers.map((answer, i) => (
              <li key={i}>
                <Press
                  kind="play"
                  className={`slip${answer.won ? ' best' : ''}`}
                  aria-pressed={choosing ? picked[0] === i : undefined}
                  disabled={!choosing || busy}
                  onClick={() => pick(i)}
                >
                  {answer.cards.map((card, k) => (
                    <span key={k}>{card}</span>
                  ))}
                  {answer.by && <span className="by">{nameOf(answer.by)}</span>}
                </Press>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Status turn={playing || choosing ? you : null} note={note} />
      {playing && (
        <div className="actions">
          <Button main busy={busy || picked.length !== gaps} onClick={() => void send({ type: 'play', cards: picked })}>
            {t('bkPlay')}
          </Button>
        </div>
      )}
      {choosing && (
        <div className="actions">
          <Button main busy={busy || picked.length === 0} onClick={() => void send({ type: 'choose', at: picked[0] })}>
            {t('bkChoose')}
          </Button>
        </div>
      )}
      {open && player && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t(phase === 'done' ? 'again' : 'nextRound')}
          </Button>
        </div>
      )}
    </>
  );
}
