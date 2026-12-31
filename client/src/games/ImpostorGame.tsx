import { useEffect, useState, type SubmitEvent } from 'react';
import { HINT_MAX, type ImpostorView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

const RESULTS = { found: 'imFound', guessed: 'imGuessed', escaped: 'imEscaped', left: 'imLeft' } as const;

export function ImpostorGame({ view }: { view: ImpostorView }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [view.phase, view.round]);
  const mine = view.seats.find((s) => s.id === you);
  const done = view.phase === 'done';
  const voting = view.phase === 'vote' && mine !== undefined && !mine.voted;
  const hinting = view.phase === 'hints' && view.turn === you;
  const guessing = view.phase === 'guess' && view.turn === you;
  const counted = done || view.phase === 'guess';
  const player = memberOf(you)?.role === 'player';

  const note = view.result
    ? t(RESULTS[view.result], view.result === 'left' ? {} : { name: view.impostor ? nameOf(view.impostor) : '' })
    : guessing
      ? t('imCaught')
      : view.phase === 'guess'
        ? t('imGuessing', { name: nameOf(view.impostor!) })
        : voting
          ? t('imVoteNow')
          : view.phase === 'vote'
            ? t('imVoted', { n: view.seats.filter((s) => s.voted).length, of: view.seats.length })
            : hinting
              ? t(view.youAre === 'impostor' ? 'imBluff' : 'imHintNow')
              : player && !mine
                ? t('nextRoundOnly')
                : null;

  return (
    <>
      <section className="secretWordCard">
        <p className="small muted">{t(`cat.${view.category}`)}</p>
        {view.word ? (
          <p className="slip" lang={view.language} aria-label={`${t('imWord')}: ${view.word}`}>
            {view.word}
          </p>
        ) : view.youAre === 'impostor' ? (
          <p className="slip fake">{t('imYou')}</p>
        ) : null}
      </section>
      {guessing && view.choices ? (
        <section className="wordChoices" lang={view.language}>
          <p className="muted">{view.seats.filter((s) => s.id !== you).flatMap((s) => s.hints).join(', ')}</p>
          <div>
            {view.choices.map((word, i) => (
              <Press kind="play" key={word} className="slip" aria-pressed={picked === String(i)} onClick={() => setPicked(String(i))}>
                {word}
              </Press>
            ))}
          </div>
        </section>
      ) : (
        <ul className="hintTable">
          {view.seats.map((seat) => {
            const votes = view.seats.filter((s) => s.vote === seat.id).length;
            const inner = (
              <>
                <span className="seat">
                  <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} size={32} />
                </span>
                <span className="name">
                  {nameOf(seat.id)}
                  <span className="small muted tabular">{counted ? t('imVotes', { n: votes }) : t('lcPoints', { n: seat.points })}</span>
                </span>
                <span className="slips" lang={view.language}>
                  {seat.hints.map((hint, i) => (
                    <span key={i} className="slip">
                      {hint}
                    </span>
                  ))}
                </span>
              </>
            );
            const look = `hintRow${view.turn === seat.id ? ' active' : ''}${memberOf(seat.id)?.connected ? '' : ' away'}${view.impostor === seat.id ? ' exposed' : ''}`;
            return (
              <li key={seat.id}>
                {voting && seat.id !== you ? (
                  <Press kind="play" className={look} aria-pressed={picked === seat.id} onClick={() => setPicked(seat.id)}>
                    {inner}
                  </Press>
                ) : (
                  <div className={look}>{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Status turn={view.turn} note={note} hints={hinting ? { illegal: t('imBadHint') } : {}} />
      {hinting && <HintForm key={mine?.hints.length} />}
      {(voting || guessing) && (
        <div className="actions">
          <Button
            main
            busy={busy || picked === null}
            onClick={() => void send(guessing ? { type: 'guess', choice: Number(picked) } : { type: 'vote', id: picked })}
          >
            {t(guessing ? 'wwChoose' : 'imVote')}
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
    </>
  );
}

function HintForm() {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [word, setWord] = useState('');
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type: 'hint', word });
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input
        aria-label={t('imHint')}
        placeholder={t('imHint')}
        autoComplete="off"
        maxLength={HINT_MAX}
        value={word}
        onChange={(event) => setWord(event.target.value)}
      />
      <Button submit main busy={busy || !word.trim()}>
        {t('imGive')}
      </Button>
    </form>
  );
}
