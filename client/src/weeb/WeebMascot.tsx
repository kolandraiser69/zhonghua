import { lazy, Suspense } from 'react';
import { useI18n } from '../i18n/index.ts';

const Mascot = lazy(() => import('./Mascot.tsx').then((f) => ({ default: f.Mascot })));

/** Die Miko erscheint nur bei „Doitsu für Noah“, sonst wird sie nicht einmal geladen. */
export function WeebMascot() {
  const { language } = useI18n();
  return (
    language === 'de-x-weeb' && (
      <Suspense>
        <Mascot />
      </Suspense>
    )
  );
}
