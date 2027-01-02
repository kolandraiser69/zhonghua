import { lazy, Suspense } from 'react';
import { useI18n } from '../i18n/index.ts';

const Miko = lazy(() => import('../weeb/Mascot.tsx').then((f) => ({ default: f.Mascot })));
const Fries = lazy(() => import('../folk/Fries.tsx').then((f) => ({ default: f.Fries })));

/** Zwei Sprachen haben eine eigene Figur. Für alle anderen lädt nichts davon. */
export function LookMascot() {
  const { language } = useI18n();
  const Mascot = language === 'de-x-weeb' ? Miko : language === 'bs' ? Fries : null;
  return (
    Mascot && (
      <Suspense>
        <Mascot />
      </Suspense>
    )
  );
}
