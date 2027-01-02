import { useEffect, useState } from 'react';
import { IMPOSTOR_LAPS, type ImpostorView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { WordForm } from './WordForm.tsx';

const RESULTS = { found: 'imFound', guessed: 'imGuessed', escaped: 'imEscaped', left: 'imLeft' } as const;
const MY_RESULTS = { found: 'imFoundYou', guessed: 'imGuessedYou', escaped: 'imEscapedYou', left: 'imLeft' } as const;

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
  const calling = view.phase === 'call' && mine !== undefined && !mine.voted;
  const counted = done || view.phase === 'guess';
  const player = memberOf(you)?.role === 'player';

  const note = view.result
    ? t((view.impostor === you ? MY_RESULTS : RESULTS)[view.result], { name: view.impostor ? nameOf(view.impostor) : '' })
    : guessing
      ? t('imCaught')
      : view.phase === 'guess'
        ? t('imGuessing', { name: nameOf(view.impostor!) })
        : calling
          ? t('imCallAsk')
        : view.phase === 'call'
          ? t('imCalled', { n: view.seats.filter((s) => s.voted).length, of: view.seats.length })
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
        <p className="small muted tabular">
          {t(`cat.${view.category}`)}
          {view.guess !== null && ` · ${t('imGuessWas', { word: view.guess })}`}
          {view.phase === 'hints' && ` · ${t('imLap', { n: view.lap, of: IMPOSTOR_LAPS })}`}
        </p>
        {view.word ? (
          <p className="slip" lang={view.language} aria-label={`${t('imWord')}: ${view.word}`}>
            {view.word}
          </p>
        ) : view.youAre === 'impostor' ? (
          <p className="slip fake">{t('imYou')}</p>
        ) : null}
      </section>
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
                {view.phase === 'hints' && seat.hints.length < view.lap && <span className="slip blank" />}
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
      <Status turn={view.turn ?? (voting || calling ? you : null)} note={note} hints={hinting ? { illegal: t('imBadHint') } : {}} />
      {hinting && <WordForm key={mine?.hints.length} type="hint" label={t('imHint')} action={t('imGive')} />}
      {guessing && <WordForm type="guess" label={t('imGuess')} action={t('imGuessGo')} />}
      {calling && (
        <div className="actions evenActions">
          <Button busy={busy} onClick={() => void send({ type: 'call', vote: false })}>
            {t('imCallMore')}
          </Button>
          <Button main busy={busy} onClick={() => void send({ type: 'call', vote: true })}>
            {t('imCallNow')}
          </Button>
        </div>
      )}
      {voting && (
        <div className="actions">
          <Button
            main
            busy={busy || picked === null}
            onClick={() => void send({ type: 'vote', id: picked })}
          >
            {t('imVote')}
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
