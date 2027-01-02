import { X } from '@phosphor-icons/react';
import { useState } from 'react';
import { cleanText, type SongsView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Sheet } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { Player, SongForm } from './SongParts.tsx';
import { Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

export function SongBattle({ view }: { view: SongsView }) {
  if (view.phase === 'submit') return <Submit view={view} />;
  if (view.phase === 'done') return <Ranking view={view} />;
  // Jedes Duell beginnt ohne Auswahl.
  return <Duel key={`${view.round}-${view.duel!.songs[0].video}`} view={view} duel={view.duel!} />;
}

/** Der Host schaltet weiter, alle anderen sehen, auf wen sie warten. */
function Next({ view, label, note }: { view: SongsView; label: MessageKey; note: string | null }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const leads = view.leader === you;
  const waiting = !leads && view.leader ? t('songLeads', { name: nameOf(view.leader) }) : null;
  return (
    <>
      <Status turn={null} note={note ?? waiting} />
      {leads && (
        <div className="actions">
          <Button main busy={busy || !view.mayNext} onClick={() => send({ type: 'next' })}>
            {t(label)}
          </Button>
        </div>
      )}
    </>
  );
}

function Submit({ view }: { view: SongsView }) {
  const { t, number } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  const player = memberOf(you)?.role === 'player';

  return (
    <>
      <ul className="members compact">
        {view.counts
          .filter((c) => c.id !== you)
          .map(({ id, count }) => (
            <Seat key={id} id={id} active={false}>
              <span className="muted tabular">
                {count} / {view.perPerson}
              </span>
            </Seat>
          ))}
      </ul>
      <section className="songList">
        <h2>{view.theme}</h2>
        {player && view.mine.length < view.perPerson && (
          <SongForm known={(video) => (view.mine.some((s) => s.video === video) ? 'songTwice' : null)} onAdd={(song) => send({ type: 'add', ...song })} />
        )}
        <p className="small muted">{t('songPrivacy')}</p>
        {player && (
          <p className="tabular">
            {number(view.mine.length)} / {number(view.perPerson)}
          </p>
        )}
        {[...view.mine].reverse().map((song) => (
          <div key={song.video} className="song">
            <span className="title">{song.title}</span>
            <Press
              kind="icon"
              className="removeSong"
              aria-label={`${t('songRemove')}: ${song.title}`}
              disabled={busy}
              onClick={() => send({ type: 'remove', video: song.video })}
            >
              <X size={22} aria-hidden />
            </Press>
          </div>
        ))}
      </section>
      <Next view={view} label="songStart" note={view.leader === you && !view.mayNext ? t('songNeedTwo') : null} />
    </>
  );
}

function Duel({ view, duel }: { view: SongsView; duel: NonNullable<SongsView['duel']> }) {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const [pick, setPick] = useState<0 | 1 | null>(null);
  const { phase } = view;
  const open = phase === 'vote' && duel.mine === null && !duel.barred;
  const shown = phase === 'play' ? duel.playing : (duel.winner ?? pick ?? duel.playing);
  const marked = phase === 'play' ? duel.playing : (duel.winner ?? duel.mine ?? pick);

  const note =
    phase === 'vote'
      ? open && pick === null
        ? t('songPick')
        : t('songVoted', { n: number(duel.voted), of: number(duel.voters) })
      : phase === 'result' && duel.lot
        ? t('songLot')
        : null;

  return (
    <>
      <p className="muted duelTitle">
        {view.theme}, {t('songDuel', { n: number(duel.number), of: number(duel.of) })}
      </p>
      <section className="songList">
        <Player key={duel.songs[shown].video} song={duel.songs[shown]} autoplay={phase === 'play'} />
        {duel.songs.map((song, i) => (
          <Press
            kind="play"
            key={song.video}
            className={`song${duel.winner !== null && duel.winner !== i ? ' idle' : ''}`}
            aria-pressed={marked === i}
            disabled={!open}
            onClick={() => setPick(i as 0 | 1)}
          >
            <span className="title">{song.title}</span>
            {duel.votes && <strong className="tabular">{number(duel.votes[i]!)}</strong>}
          </Press>
        ))}
        {duel.barred && phase !== 'result' && <p className="small muted">{t('songBarred')}</p>}
      </section>
      {open && pick !== null ? (
        <>
          <Status turn={null} note={note} />
          <div className="actions">
            <Button main busy={busy} onClick={() => send({ type: 'vote', choice: pick })}>
              {t('songVote')}
            </Button>
          </div>
        </>
      ) : open ? (
        <Status turn={null} note={note} />
      ) : (
        <Next
          view={view}
          label={phase === 'vote' ? 'songClose' : phase === 'result' ? 'songNext' : duel.playing === 0 ? 'songSecond' : 'songToVote'}
          note={note}
        />
      )}
    </>
  );
}

function Ranking({ view }: { view: SongsView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const [asking, setAsking] = useState(false);
  const [first, ...others] = view.ranking!;
  return (
    <>
      <p className="muted duelTitle">{view.theme}</p>
      <section className="songList">
        <Player song={first!.song} autoplay={false} />
        <h2>{first!.song.title}</h2>
        <p>{t('songFrom', { names: first!.by.map(nameOf).join(', ') })}</p>
        {others.map(({ song, by, wins }) => (
          <div key={song.video} className="song">
            <span className="title">
              {song.title}
              <span className="small muted">{by.map(nameOf).join(', ')}</span>
            </span>
            <span className="muted tabular">{t('songWins', { n: number(wins) })}</span>
          </div>
        ))}
      </section>
      <Status turn={null} note={null} />
      {view.leader === you && (
        <div className="actions">
          <Button main busy={busy} onClick={() => setAsking(true)}>
            {t('songAgain')}
          </Button>
        </div>
      )}
      {asking && (
        <Sheet title={t('songAgain')} onClose={() => setAsking(false)}>
          <ThemeForm onTheme={(theme) => send({ type: 'again', theme })} />
        </Sheet>
      )}
    </>
  );
}

function ThemeForm({ onTheme }: { onTheme: (theme: string) => void }) {
  const { t } = useI18n();
  const [theme, setTheme] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        onTheme(theme);
      }}
    >
      <label className="field">
        <span>{t('songTheme')}</span>
        <input maxLength={60} value={theme} onChange={(event) => setTheme(event.target.value)} />
      </label>
      <Button main submit busy={!cleanText(theme, 60)}>
        {t('startGame')}
      </Button>
    </form>
  );
}
