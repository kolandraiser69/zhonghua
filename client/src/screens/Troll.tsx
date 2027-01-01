import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { PRANKS, type LobbyView, type Luck, type TrollWish } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby, serverNow, type Problem } from '../lobby.ts';
import { setQuack } from '../sound.ts';
import { calm } from '../theme.ts';
import { Button, Choice, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import './troll.css';

/** Nur Admins sehen dieses Blatt, und nur, wenn der Server es ihnen anbietet. */
export function TrollSheet({ view, onClose }: { view: LobbyView; onClose: () => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const { troll, prank } = view;
  if (!troll) return null;
  const act = (wish: TrollWish, close = false) =>
    void lobby.troll(wish).then((failed) => {
      setProblem(failed);
      if (close && !failed) onClose();
    });
  const people = view.members.filter((m) => m.role === 'player');
  return (
    <Sheet title={t('trollTitle')} onClose={onClose}>
      <p>{t('trollText')}</p>
      <fieldset className="options trollPranks" disabled={!!prank}>
        <legend>{t('trollPranks')}</legend>
        {PRANKS.map((kind) => (
          <Press key={kind} kind="side" className="trollPrank" aria-pressed={prank?.kind === kind} onClick={() => act({ type: 'prank', prank: kind }, true)}>
            {t(`prank.${kind}`)}
          </Press>
        ))}
      </fieldset>
      {troll.steers ? (
        <>
          <p className="small muted">{t('trollLuckText')}</p>
          {people.map((m) => (
            <Choice<Luck | 0>
              key={m.id}
              label={m.id === view.youId ? t('you') : m.name}
              value={troll.luck[m.id] ?? 0}
              onChange={(luck) => act({ type: 'luck', to: m.id, luck })}
              options={([-1, 0, 1] as const).map((value) => ({ value, label: t(value === 1 ? 'luckGood' : value ? 'luckBad' : 'luckNone') }))}
            />
          ))}
        </>
      ) : (
        <p className="small muted">{t('trollNoLuck')}</p>
      )}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      {troll.active && (
        <Button main onClick={() => act({ type: 'reveal' }, true)}>
          {t('trollReveal')}
        </Button>
      )}
    </Sheet>
  );
}

/** So oft weicht der Knopf aus. Danach bleibt er stehen, damit niemand seinen Zug verpasst. */
const DODGES = 3;

/** Zeigt den laufenden Streich. Ohne Animationen bleiben nur die, die sich nicht bewegen. */
export function PrankLayer({ view }: { view: LobbyView }) {
  const kind = view.prank?.kind ?? null;
  const until = view.prank?.until ?? 0;
  const [on, setOn] = useState(true);
  // Hört auch dann auf, wenn die Nachricht des Servers ausbleibt.
  useEffect(() => {
    setOn(true);
    if (!kind) return;
    const timer = setTimeout(() => setOn(false), Math.max(0, until - serverNow()));
    return () => clearTimeout(timer);
  }, [kind, until]);
  const now = on ? kind : null;
  useLayoutEffect(() => {
    if (!now) return;
    document.documentElement.dataset.prank = now;
    setQuack(now === 'quack');
    return () => {
      delete document.documentElement.dataset.prank;
      setQuack(false);
    };
  }, [now]);
  useEffect(() => (now === 'button' && !calm() ? dodge() : undefined), [now, until]);
  return now === 'chickens' && !calm() ? <Chickens /> : null;
}

/** Der Hauptknopf springt vor dem Finger weg. Der Klick, der dazu gehört, zählt nicht. */
function dodge(): () => void {
  let left = DODGES;
  let fled: HTMLElement | null = null;
  const target = (event: Event) => (event.target instanceof Element ? event.target.closest<HTMLElement>('.screen.game .actions button:enabled') : null);
  const down = (event: PointerEvent) => {
    const button = target(event);
    if (!button || left === 0) return;
    left--;
    event.preventDefault();
    event.stopPropagation();
    fled = button;
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2 > innerWidth / 2 ? -1 : 1;
    button.style.transition = 'translate 180ms var(--ease-out)';
    button.style.translate = `${x * Math.min(120, innerWidth / 4)}px ${-60 - left * 24}px`;
  };
  const click = (event: MouseEvent) => {
    if (!fled) return;
    // Auch der Klick daneben gehört noch zu dieser Berührung.
    if (target(event) === fled || event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    fled = null;
  };
  const moved = new Set<HTMLElement>();
  const note = (event: PointerEvent) => {
    down(event);
    if (fled) moved.add(fled);
  };
  window.addEventListener('pointerdown', note, { capture: true });
  window.addEventListener('click', click, { capture: true });
  return () => {
    window.removeEventListener('pointerdown', note, { capture: true });
    window.removeEventListener('click', click, { capture: true });
    for (const button of moved) button.style.translate = '';
  };
}

const FLOCK = Array.from({ length: 9 }, (_, i) => i);
function Chickens() {
  return (
    <div className="prankFlock" aria-hidden>
      {FLOCK.map((i) => (
        <span key={i} className={i % 3 === 2 ? 'back' : ''} style={{ top: `${8 + ((i * 37) % 80)}%`, '--wait': `${i * 1_500}ms`, '--run': `${3_200 + ((i * 7) % 5) * 300}ms` } as CSSProperties}>
          <svg viewBox="0 0 60 60" width="52">
            <path d="M24 52V44M34 52V44M20 53H27M30 53H37" stroke="var(--yellow)" strokeWidth="3" strokeLinecap="round" />
            <path d="M36 11C35 5 41 4 42 8 46 5 49 10 45 14Z" fill="var(--red)" />
            <path d="M8 20C12 24 18 26 25 24 30 22 31 10 41 10 49 10 51 18 48 25 47 38 41 46 28 46 14 46 6 36 8 20Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M49 17 57 20 49 23Z" fill="var(--yellow)" />
            <circle cx="43" cy="17" r="2" fill="var(--ink)" />
          </svg>
        </span>
      ))}
    </div>
  );
}

/** Schon gelesen. Gilt, bis die Seite neu lädt. */
let read: string | null = null;

/** Die Auflösung, für alle am Tisch gleich. */
export function RevealSheet({ view }: { view: LobbyView }) {
  const { t } = useI18n();
  const [, again] = useState(0);
  const { reveal } = view;
  if (!reveal || reveal.id === read) return null;
  const close = () => {
    read = reveal.id;
    again((n) => n + 1);
  };
  const mine = reveal.by === view.youId;
  return (
    <Sheet title={t('revealTitle')} onClose={close}>
      <p>{mine ? t('revealMine') : t('revealBy', { name: reveal.name })}</p>
      <ul className="plain">
        {reveal.pranks.map((kind) => (
          <li key={kind}>{t(`prank.${kind}`)}</li>
        ))}
        {reveal.luck.map(({ name, luck }) => (
          <li key={name}>{t(luck === 1 ? 'revealGood' : 'revealBad', { name })}</li>
        ))}
      </ul>
      <p className="small muted">{t(reveal.restored ? 'revealRestored' : 'revealNoCount')}</p>
      <Button main onClick={close}>
        {t('close')}
      </Button>
    </Sheet>
  );
}
