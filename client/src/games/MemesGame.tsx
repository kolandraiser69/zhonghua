import { Check, DownloadSimple, Plus, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { MEME_TEXT, PHOTO_EACH, type Meme, type MemesView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby } from '../lobby.ts';
import { memeAddress, saveMemes } from '../memeImage.ts';
import { shrinkPhoto } from '../photos.ts';
import { Button, Quiet, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Clock, OneLine } from './BluffGame.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

export function MemesGame({ view }: { view: MemesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const left = useRemaining(view.until);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState<Meme | null>(null);
  const { phase, task, meme } = view;
  const best = phase === 'done' ? view.made[0] : undefined;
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
  useEffect(() => setDraft(''), [view.round, phase]);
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
        {phase === 'scores' && <Ranking view={view} onOpen={setOpen} />}
        {phase === 'done' && best && <h2 className="bestMeme">{t('meBest', { name: nameOf(best.by), n: best.score })}</h2>}
        {shown && <MemeCard key={shown.photo} photo={shown.photo} text={shown.text ?? draft} {...(writes ? { empty: t('meCaption') } : {})} />}
        {phase === 'done' && (
          <ul className="memeRow">
            {view.made.map((m, i) => (
              <li key={i}>
                <Thumb meme={m} onOpen={setOpen} />
              </li>
            ))}
          </ul>
        )}
        {view.made.length > 0 && <SaveAll memes={view.made} />}
        {(phase === 'vote' || phase === 'show') && <p className="small muted tabular memeCount">{t('meOf', { n: view.at, of: view.of })}</p>}
      </section>
      <Status turn={writes || votes ? you : null} note={note} />
      {writes && <OneLine key={view.round} max={MEME_TEXT} label={t('meCaption')} action={t('blSend')} over={left === 0} onType={setDraft} onSend={(text) => void send({ type: 'caption', text })} />}
      {open && (
        <Sheet title={nameOf(open.by)} onClose={() => setOpen(null)}>
          <MemeCard photo={open.photo} text={open.text} />
          <p className="small muted tabular memeCount">{t('mePoints', { n: open.score })}</p>
          <Save memes={[open]} main />
        </Sheet>
      )}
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

/** `empty` steht blass da, solange noch nichts geschrieben ist. */
function MemeCard({ photo, text, empty }: { photo: string; text: string; empty?: string }) {
  return (
    <figure className="memeCard">
      {(text || empty) && <figcaption data-empty={!text || undefined}>{text || empty}</figcaption>}
      <img src={memeAddress(photo)} alt={text} />
    </figure>
  );
}

function Thumb({ meme, onOpen }: { meme: Meme; onOpen: (meme: Meme) => void }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  return (
    <Press kind="play" className="memeThumb" aria-label={t('meLook', { name: nameOf(meme.by) })} onClick={() => onOpen(meme)}>
      <img src={memeAddress(meme.photo)} alt="" loading="lazy" />
    </Press>
  );
}

const SaveAll = ({ memes }: { memes: Meme[] }) => <Save memes={memes} />;

function Save({ memes, main }: { memes: Meme[]; main?: boolean }) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const save = async () => {
    setState('busy');
    setState((await saveMemes(memes)) ? 'idle' : 'failed');
  };
  return (
    <div className="saveMeme">
      {main ? (
        <Button main busy={state === 'busy'} onClick={() => void save()}>
          <DownloadSimple size={20} aria-hidden /> {t('meSave')}
        </Button>
      ) : (
        <Quiet icon={DownloadSimple} label={t('meSaveAll')} onClick={() => void (state !== 'busy' && save())} />
      )}
      {state === 'failed' && <p role="alert">{t('meSaveFail')}</p>}
    </div>
  );
}

function Ranking({ view, onOpen }: { view: MemesView; onOpen: (meme: Meme) => void }) {
  const { t } = useI18n();
  const { nameOf } = useTable();
  return (
    <ol className="memeRanks">
      {[...view.seats]
        .sort((a, b) => b.points - a.points)
        .map((seat) => {
          const meme = view.made.find((m) => m.by === seat.id);
          return (
          <li key={seat.id}>
            {meme ? <Thumb meme={meme} onOpen={onOpen} /> : <span />}
            <span className="name">{nameOf(seat.id)}</span>
            <span className="muted tabular">+{seat.gained}</span>
            <strong className="tabular">{t('mePoints', { n: seat.points })}</strong>
          </li>
          );
        })}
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
      {view.missing && <p>{t('meMissing')}</p>}
      <h2>{t('meCollect', { n: PHOTO_EACH })}</h2>
      <ul className="photoGrid">
        {view.photos.map((id) => (
          <li key={id}>
            <img src={memeAddress(id)} alt="" />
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
