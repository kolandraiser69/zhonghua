import { useEffect, useState } from 'react';
import type { TrophyId } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { onTrophy } from '../lobby.ts';
import { play } from '../sound.ts';
import { TrophyTile } from '../ui/TrophyTile.tsx';

const SHOW_MS = 6_000;

/** Meldet neue Trophäen, egal auf welchem Screen. Fängt keine Tipper ab. */
export function TrophyNote() {
  const { t } = useI18n();
  const [won, setWon] = useState<TrophyId[]>([]);
  useEffect(
    () =>
      onTrophy((more) => {
        setWon((all) => [...all, ...more]);
        // Erst der Ton für Sieg oder Niederlage, dann dieser.
        play('call', 0.6);
      }),
    [],
  );
  useEffect(() => {
    if (won.length === 0) return;
    const timer = setTimeout(() => setWon([]), SHOW_MS);
    return () => clearTimeout(timer);
  }, [won]);
  const first = won[0];
  if (!first) return null;
  return (
    <div className="trophyNote" role="status">
      <TrophyTile id={first} won />
      <span>
        <span>{t('trNew')}</span>
        <strong>{won.map((id) => t(`trophy.${id}`)).join(', ')}</strong>
        <span>{t('trWhere')}</span>
      </span>
    </div>
  );
}
