import { Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { DOODLE_LIMIT, DOODLE_TEXT, TALE_TEXT, type ChainView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { calm } from '../theme.ts';
import { Button } from '../ui/controls.tsx';
import { Clock } from './BluffGame.tsx';
import { Paper } from './Paper.tsx';
import { TurnSeats, useRoundNote } from './TurnGame.tsx';
import { useDraft } from './useDraft.ts';
import { Status, useRemaining, useTable } from './useTable.tsx';

type Kind = 'doodles' | 'tales';

/** Kritzelpost und Fortsetzung folgt: Alle arbeiten gleichzeitig an einer Kette, am Ende liest man sie gemeinsam. */
export function ChainGame({ game, view }: { game: Kind; view: ChainView }) {
  const { t } = useI18n();
  const { you } = useTable();
  const roundNote = useRoundNote({ ...view, phase: view.phase === 'make' ? 'make' : 'show' }, []);
  const left = useRemaining(view.until);
  const ready = view.seats.find((s) => s.id === you)?.ready ?? false;
  const making = view.phase === 'make';
  const works = making && view.task !== null && !ready;
  const doodles = game === 'doodles';
  const note =
    roundNote && making
      ? roundNote
      : works
        ? t(view.task === 'draw' ? (view.prompt?.ink ? 'dzCopy' : 'dzDraw') : doodles ? (view.step === 1 ? 'dzFirst' : view.prompt?.ink ? 'dzSay' : 'dzAgain') : view.prompt ? 'taNext' : 'taFirst')
        : making
          ? t('blWait')
          : view.phase === 'done'
            ? t(view.album ? 'dzBrowse' : 'dzEmpty')
            : null;
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={making ? view.seats.filter((s) => !s.ready).map((s) => s.id) : []}
        mark={(seat) => (seat.ready ? <Check size={13} weight="bold" aria-label={t('shReady')} /> : null)}
      />
      {making ? (
        <section className="talkStage" key={view.step}>
          <Clock round={view.step} rounds={view.steps} left={left} />
          {works && <Prompt view={view} />}
          {ready && view.task === 'text' && (
            <div className="chainPrompt">
              <p className="small muted">{t(doodles ? 'dzSentence' : 'taLabel')}</p>
              <p className="slip">{view.text}</p>
            </div>
          )}
          {view.task === 'draw' && <Paper ink={view.ink} active={works} limit={DOODLE_LIMIT} finish={t('dzDone')} />}
        </section>
      ) : (
        <Album view={view} doodles={doodles} />
      )}
      <Status turn={works ? you : null} note={note} />
      {works && view.task === 'text' && <Writing key={view.step} view={view} doodles={doodles} />}
      {!making && <Leaf view={view} doodles={doodles} />}
    </>
  );
}

/** Womit man weiterarbeitet. */
function Prompt({ view }: { view: ChainView }) {
  const { t } = useI18n();
  const { prompt, idea } = view;
  if (!prompt && !idea) return null;
  return (
    <div className="chainPrompt">
      {prompt?.text && <p className="slip">{prompt.text}</p>}
      {prompt?.ink && <Paper ink={prompt.ink} active={false} />}
      {idea && (
        <p className="muted" lang={view.language}>
          {t('dzIdea', { word: idea })}
        </p>
      )}
    </div>
  );
}

/** Der Entwurf liegt auf dem Server: Ein Neuladen kostet nichts, und nach Ablauf gilt, was dasteht. */
function Writing({ view, doodles }: { view: ChainView; doodles: boolean }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [text, setText] = useState(view.text);
  useDraft({ type: 'draft', text }, 500);
  const label = t(doodles ? 'dzSentence' : 'taLabel');
  const shared = { 'aria-label': label, placeholder: label, value: text, maxLength: doodles ? DOODLE_TEXT : TALE_TEXT };
  return (
    <form
      className={`actions ${doodles ? 'hintForm' : 'taleForm'}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) void send({ type: 'ready', text });
      }}
    >
      {doodles ? (
        <input {...shared} autoComplete="off" enterKeyHint="send" onChange={(event) => setText(event.target.value)} />
      ) : (
        <textarea {...shared} rows={4} onChange={(event) => setText(event.target.value)} />
      )}
      <Button submit main busy={busy || !text.trim()}>
        {t('dzDone')}
      </Button>
    </form>
  );
}

function Album({ view, doodles }: { view: ChainView; doodles: boolean }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  const { album } = view;
  const newest = useRef<HTMLLIElement>(null);
  const count = album?.parts.length ?? 0;
  const place = `${album?.index}:${count}`;
  const seen = useRef(place);
  useEffect(() => {
    if (seen.current === place) return;
    const [chain] = seen.current.split(':');
    seen.current = place;
    // Eine neue Kette beginnt oben, ein neues Glied rückt ins Bild.
    if (view.phase === 'done' || chain !== String(album?.index)) scrollTo({ top: 0 });
    else newest.current?.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' });
  }, [place, view.phase, album?.index]);
  if (!album) return <section className="talkStage" />;
  return (
    <section className="talkStage">
      <p className="talkHead muted tabular">
        <span>{t('dzFrom', { name: nameOf(album.owner) })}</span>
        <span>
          {number(album.index + 1)} / {number(album.of)}
        </span>
      </p>
      {doodles ? (
        <ol className="chainLinks">
          {album.parts.map((part, i) => (
            <li key={`${album.index}:${i}`} ref={i === count - 1 ? newest : null}>
              <span className="small muted">{nameOf(part.by)}</span>
              {part.ink ? <Paper ink={part.ink} active={false} /> : <p className="slip">{part.text}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <article className="taleSheet">
          {album.parts.map((part, i) => (
            <p key={i}>
              <span className="small">{nameOf(part.by)}</span>
              {part.text}
            </p>
          ))}
        </article>
      )}
    </section>
  );
}

/** Erst blättert der Host für alle, danach jede Person für sich. */
function Leaf({ view, doodles }: { view: ChainView; doodles: boolean }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const { album } = view;
  const leads = view.leader === you;
  if (view.phase === 'show') {
    if (!leads) return view.leader ? <p className="small muted leafNote">{t('songLeads', { name: nameOf(view.leader) })}</p> : null;
    const last = album && album.index + 1 >= album.of;
    return (
      <div className="actions">
        <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
          {t(album?.more ? 'songNext' : last ? 'dzEnd' : doodles ? 'dzNext' : 'taNextOne')}
        </Button>
      </div>
    );
  }
  const turn = (by: number) => album && void send({ type: 'look', chain: (album.index + by + album.of) % album.of });
  const plays = view.seats.some((s) => s.id === you);
  if (!leads && !(plays && album && album.of > 1)) return null;
  return (
    <div className="actions">
      {plays && album && album.of > 1 && (
        <>
          <Button busy={busy} onClick={() => turn(-1)}>
            {t('back')}
          </Button>
          <Button busy={busy} onClick={() => turn(1)}>
            {t('songNext')}
          </Button>
        </>
      )}
      {leads && (
        <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
          {t('again')}
        </Button>
      )}
    </div>
  );
}
