import { Check, X } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { SongspyView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Player, SongForm } from './SongParts.tsx';
import { TurnSeats } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';

const RESULTS = { found: 'imFound', guessed: 'imGuessed', escaped: 'imEscaped', left: 'imLeft' } as const;

/** Wie Impostor, nur sind die Hinweise Songs: Alle reichen gleichzeitig ein, dann hört man sie der Reihe nach. */
export function SongspyGame({ view }: { view: SongspyView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const { phase, playing } = view;
  const mine = view.seats.find((s) => s.id === you);
  const done = phase === 'done';
  const leads = view.leader === you;
  const submits = phase === 'submit' && mine !== undefined && !view.mine;
  const voting = phase === 'vote' && mine !== undefined && !mine.voted;
  const guessing = phase === 'guess' && view.impostor === you;
  const player = memberOf(you)?.role === 'player';
  const heard = view.seats.some((s) => s.songs.length > 0);

  const note = view.result
    ? t(RESULTS[view.result], view.result === 'left' ? {} : { name: view.impostor ? nameOf(view.impostor) : '' })
    : guessing
      ? t('imCaught')
      : phase === 'guess'
        ? t('imGuessing', { name: nameOf(view.impostor!) })
        : voting
          ? t('imVoteNow')
          : phase === 'vote'
            ? t('imVoted', { n: view.seats.filter((s) => s.voted).length, of: view.seats.length })
            : submits
              ? t(view.youAre === 'impostor' ? 'syBluff' : 'syFind')
              : player && !mine
                ? t('nextRoundOnly')
                : phase === 'submit'
                  ? t('syWait', { n: view.seats.filter((s) => s.ready).length, of: view.seats.length })
                  : !leads && view.leader
                    ? t('songLeads', { name: nameOf(view.leader) })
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
      {phase === 'submit' && (
        <>
          <section className="songList">
            {view.perPerson > 1 && <p className="small muted">{t('ctRound', { n: view.lap, of: view.perPerson })}</p>}
            {view.mine && (
              <div className="song">
                <span className="title">{view.mine.title}</span>
                <Press kind="icon" className="removeSong" aria-label={`${t('songRemove')}: ${view.mine.title}`} disabled={busy} onClick={() => void send({ type: 'remove' })}>
                  <X size={22} aria-hidden />
                </Press>
              </div>
            )}
            {submits && (
              <SongForm
                key={view.lap}
                known={(video) => (view.seats.some((s) => s.songs.some((x) => x.video === video)) ? 'syPlayed' : null)}
                onAdd={(song) => send({ type: 'add', ...song })}
              />
            )}
            {submits && !heard && <p className="small muted">{t('songPrivacy')}</p>}
          </section>
          {!heard && (
            <TurnSeats
              seats={view.seats}
              turn={null}
              winners={view.seats.filter((s) => !s.ready).map((s) => s.id)}
              mark={(seat) => (seat.ready ? <Check size={13} weight="bold" aria-label={t('shReady')} /> : null)}
            />
          )}
        </>
      )}
      {playing && (
        <section className="songList">
          <p className="muted tabular">{t('syNth', { n: playing.number, of: playing.of })}</p>
          <h2>{t('syFrom', { name: nameOf(playing.by) })}</h2>
          <Player key={playing.song.video} song={playing.song} autoplay />
          <p>{playing.song.title}</p>
        </section>
      )}
      {guessing && view.choices ? <Guess choices={view.choices} language={view.language} /> : heard && !playing && <Suspects view={view} voting={voting} number={number} />}
      <Status turn={submits || voting || guessing ? you : null} note={note} hints={submits ? { illegal: t('syTitle') } : {}} />
      {phase === 'play' && leads && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t(playing && playing.number < playing.of ? 'syNext' : 'songNext')}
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

/** Alle mit ihren Songs. Beim Abstimmen tippt man eine Zeile an. */
function Suspects({ view, voting, number }: { view: SongspyView; voting: boolean; number: (n: number) => string }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [view.phase, view.round]);
  const counted = view.phase === 'done' || view.phase === 'guess';
  return (
    <>
      <ul className="hintTable">
        {view.seats.map((seat) => {
          const inner = (
            <>
              <span className="seat">
                <Avatar seed={memberOf(seat.id)?.avatar ?? 'leer'} size={32} />
              </span>
              <span className="name">
                {nameOf(seat.id)}
                <span className="small muted tabular">
                  {counted ? t('imVotes', { n: number(view.seats.filter((s) => s.vote === seat.id).length) }) : seat.ready ? t('shReady') : t('lcPoints', { n: seat.points })}
                </span>
              </span>
              <span className="slips">
                {seat.songs.map((song) => (
                  <span key={song.video} className="slip" title={song.title}>
                    {song.title}
                  </span>
                ))}
              </span>
            </>
          );
          const look = `hintRow${memberOf(seat.id)?.connected ? '' : ' away'}${view.impostor === seat.id ? ' exposed' : ''}`;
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
      {voting && (
        <div className="actions lateActions">
          <Button main busy={busy || picked === null} onClick={() => void send({ type: 'vote', id: picked })}>
            {t('imVote')}
          </Button>
        </div>
      )}
    </>
  );
}

function Guess({ choices, language }: { choices: string[]; language: string }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <>
      <section className="wordChoices" lang={language}>
        <div>
          {choices.map((word, i) => (
            <Press kind="play" key={word} className="slip" aria-pressed={picked === i} onClick={() => setPicked(i)}>
              {word}
            </Press>
          ))}
        </div>
      </section>
      <div className="actions lateActions">
        <Button main busy={busy || picked === null} onClick={() => void send({ type: 'guess', choice: picked })}>
          {t('wwChoose')}
        </Button>
      </div>
    </>
  );
}
