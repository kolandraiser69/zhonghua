import { ArrowSquareOut } from '@phosphor-icons/react';
import { useState, type SubmitEvent } from 'react';
import { parseVideo, type Song } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import type { Problem } from '../lobby.ts';
import { Button } from '../ui/controls.tsx';
import { useTable } from './useTable.tsx';

interface SongFormProps {
  /** Warum dieses Video nicht geht, obwohl es der Server abspielen könnte. */
  known: (video: string) => MessageKey | null;
  onAdd: (song: Song) => Promise<Problem | null>;
}
/** Link einreichen. Ob es das Video gibt, prüft der Server vorher bei YouTube. */
export function SongForm({ known, onAdd }: SongFormProps) {
  const { t } = useI18n();
  const { busy } = useTable();
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const add = async (event: SubmitEvent) => {
    event.preventDefault();
    const video = parseVideo(link);
    if (!video) return setError('songBadLink');
    const reason = known(video);
    if (reason) return setError(reason);
    setLoading(true);
    setError(null);
    const info = await lookUp(video);
    setLoading(false);
    if (info.status === 'missing') return setError('songMissing');
    if (info.status === 'blocked') return setError('songBlocked');
    if (!(await onAdd({ video, title: info.title ?? '' }))) setLink('');
  };

  return (
    <form className="stack" onSubmit={(event) => void add(event)}>
      <label className="field">
        <span>{t('songLink')}</span>
        <input
          type="url"
          inputMode="url"
          autoComplete="off"
          maxLength={500}
          placeholder="https://youtu.be/…"
          value={link}
          onChange={(event) => {
            setLink(event.target.value);
            setError(null);
          }}
        />
      </label>
      {error && <p role="alert">{t(error)}</p>}
      <Button submit busy={loading || busy || !link.trim()}>
        {t('songAdd')}
      </Button>
    </form>
  );
}

type Info = { status: 'ok' | 'missing' | 'blocked' | 'unknown'; title?: string };

/** Ohne Antwort darf der Song trotzdem mitmachen, dann nur ohne Titel. */
async function lookUp(video: string): Promise<Info> {
  try {
    const response = await fetch(`/api/song?id=${video}`);
    return (await response.json()) as Info;
  } catch {
    return { status: 'unknown' };
  }
}

/**
 * Reiner Rahmen von YouTube ohne fremdes Skript. YouTube verlangt einen Absender,
 * darum hier eine eigene Regel: Es sieht nur unsere Domain, nie den Lobbycode.
 */
export function Player({ song, autoplay }: { song: Song; autoplay: boolean }) {
  const { t } = useI18n();
  // Die Adresse bleibt fest, sonst begänne das Video beim Wechsel zur Abstimmung von vorn.
  const [src] = useState(
    () => `https://www.youtube-nocookie.com/embed/${song.video}?playsinline=1&rel=0${autoplay ? '&autoplay=1' : ''}`,
  );
  return (
    <div className="player">
      <iframe
        src={src}
        title={song.title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <a className="quiet" href={`https://www.youtube.com/watch?v=${song.video}`} target="_blank" rel="noreferrer">
        <ArrowSquareOut size={22} aria-hidden />
        {t('songOpen')}
      </a>
    </div>
  );
}
