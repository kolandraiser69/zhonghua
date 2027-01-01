import { useI18n } from '../i18n/index.ts';
import { useLobby } from '../lobby.ts';
import { Button } from '../ui/controls.tsx';

/** Revanche. Im Turnier gibt es keine, dort führt der Knopf oben zurück. */
export function Again({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  const { t } = useI18n();
  const { view } = useLobby();
  if (view?.event?.match) return null;
  return (
    <Button main busy={busy} onClick={onClick}>
      {t('again')}
    </Button>
  );
}
