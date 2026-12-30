import { useState } from 'react';
import { useI18n } from '../i18n/index.ts';

/** Am Handy das Teilen-Menü, am PC die Zwischenablage für Discord. */
export function useInvite(code: string): [() => Promise<void>, string] {
  const { t } = useI18n();
  const [note, setNote] = useState('');
  const invite = async () => {
    const url = `${location.origin}/${code}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ url }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote(t('linkCopied'));
    } catch {
      setNote(t('copyByHand', { code }));
    }
  };
  return [invite, note];
}
