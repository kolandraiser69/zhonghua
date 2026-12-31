import { Check, Plus, X } from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { MEME_TEXT, PHOTO_EACH, type MemesView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby } from '../lobby.ts';
import { shrinkPhoto } from '../photos.ts';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Clock, OneLine } from './BluffGame.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

const address = (id: string) => `/api/photo/${id}`;

export function MemesGame({ view }: { view: MemesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const left = useRemaining(view.until);
  const { phase, task, meme, best } = view;
  const mine = view.seats.find((s) => s.id === you);
  const writes = phase === 'write' && mine && task && task.text === null;
  const votes = phase === 'vote' && mine && !meme?.own && view.vote === null;
  const enough = view.total >= view.needed;
  const leads = view.leader === you;
  const note =
    roundNote ??
    (phase === 'collect'
      ? enough
        ? t(leads ? 'meGo' : 'meHost')
        : t('meNeed', { n: view.total, of: view.needed })
      : writes
        ? t('meWrite')
        : phase === 'vote'
          ? t(meme?.own ? 'meOwn' : votes ? 'meVote' : 'blWait')
          : phase === 'show' && meme?.by
            ? t('meScore', { name: nameOf(meme.by), n: meme.score ?? 0 })
            : phase === 'scores'
              ? mine && t('blPoints', { n: mine.gained })
              : t('blWait'));
  const shown = meme ?? (phase === 'write' ? task : best);
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={phase === 'write' ? view.seats.filter((s) => !s.ready).map((s) => s.id) : view.winners}
        mark={(seat) => (seat.ready ? <Check size={13} weight="bold" aria-label={t('shReady')} /> : number(phase === 'collect' ? seat.photos : seat.points))}
      />
      <section className="talkStage">
        {phase !== 'collect' && phase !== 'done' && <Clock round={view.round} rounds={view.rounds} left={phase === 'show' ? null : left} />}
        {phase === 'collect' && <Collect view={view} plays={!!mine} />}
        {phase === 'scores' && <Ranking view={view} />}
        {phase === 'done' && best && <h2 className="bestMeme">{t('meBest', { name: nameOf(best.by), n: best.score })}</h2>}
        {shown && <MemeCard key={shown.photo} photo={shown.photo} text={shown.text} />}
        {(phase === 'vote' || phase === 'show') && <p className="small muted tabular memeCount">{t('meOf', { n: view.at, of: view.of })}</p>}
      </section>
      <Status turn={writes || votes ? you : null} note={note} />
      {writes && <OneLine key={view.round} max={MEME_TEXT} label={t('meCaption')} action={t('blSend')} over={left === 0} onSend={(text) => void send({ type: 'caption', text })} />}
      {phase === 'vote' && mine && !meme?.own && (
        <div className="actions votes">
          {([0, 1, 2] as const).map((value) => (
            <Press key={value} kind="main" className="button" aria-pressed={view.vote === value} disabled={busy || view.vote !== null} onClick={() => void send({ type: 'vote', value })}>
              {t(`meVote.${value}`)}
            </Press>
          ))}
        </div>
      )}
      {leads && (phase === 'collect' || phase === 'scores' || phase === 'done') && (
        <div className="actions">
          <Button main busy={busy || (phase === 'collect' && !enough)} onClick={() => void send({ type: 'next' })}>
            {t(phase === 'collect' ? 'meStart' : phase === 'done' ? 'again' : view.round >= view.rounds ? 'ctResult' : 'nextRound')}
          </Button>
        </div>
      )}
    </>
  );
}

function MemeCard({ photo, text }: { photo: string; text: string | null }) {
  return (
    <figure className="memeCard">
      {text && <figcaption>{text}</figcaption>}
      <img src={address(photo)} alt={text ?? ''} />
    </figure>
  );
}

function Ranking({ view }: { view: MemesView }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  return (
    <ol className="memeRanks">
      {[...view.seats]
        .sort((a, b) => b.points - a.points)
        .map((seat) => (
          <li key={seat.id}>
            <span className="name">{nameOf(seat.id)}</span>
            <span className="muted tabular">+{seat.gained}</span>
            <strong className="tabular">{t('mePoints', { n: seat.points })}</strong>
          </li>
        ))}
    </ol>
  );
}

function Collect({ view, plays }: { view: MemesView; plays: boolean }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const room = PHOTO_EACH - view.photos.length;
  const add = async (files: File[]) => {
    setLoading(true);
    setFailed(false);
    for (const file of files.slice(0, room)) {
      const image = await shrinkPhoto(file);
      if (!image || !(await lobby.addPhoto(image))) setFailed(true);
    }
    setLoading(false);
  };
  if (!plays) return null;
  return (
    <div className="collect">
      <h2>{t('meCollect', { n: PHOTO_EACH })}</h2>
      <ul className="photoGrid">
        {view.photos.map((id) => (
          <li key={id}>
            <img src={address(id)} alt="" />
            <Press kind="icon" className="dropPhoto" aria-label={t('meRemove')} onClick={() => void lobby.dropPhoto(id)}>
              <X size={18} aria-hidden />
            </Press>
          </li>
        ))}
        {room > 0 && (
          <li>
            <Press kind="play" className="addPhoto" disabled={loading} onClick={() => input.current?.click()}>
              <Plus size={24} aria-hidden />
              <span className="small">{t(loading ? 'meLoading' : 'meAdd')}</span>
            </Press>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          void add([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      {failed && <p role="alert">{t('meFailed')}</p>}
      <p className="small muted">{t('mePrivacy')}</p>
    </div>
  );
}
