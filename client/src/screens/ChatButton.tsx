import { ChatCircle } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LobbyView } from 'shared';
import { chat, useChat, type Shout } from '../chat.ts';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { ChatText } from '../ui/ChatText.tsx';
import { REACTION_ICONS } from '../ui/reactions.ts';
import './chat.css';

const ChatSheet = lazy(() => import('./Chat.tsx').then((f) => ({ default: f.ChatSheet })));

/** Steht neben dem Zahnrad, in der Lobby und in jedem Spiel an derselben Stelle. */
export function ChatButton({ view }: { view: LobbyView }) {
  const { t } = useI18n();
  const { unread, shouts } = useChat();
  const [open, setOpen] = useState(false);
  useEffect(() => chat.setOwn(view.youId), [view.youId]);
  useEffect(() => {
    chat.setOpen(open);
    return () => chat.setOpen(false);
  }, [open]);
  return (
    <>
      <Press
        kind="icon"
        className="quiet gear chatButton"
        aria-label={unread ? `${t('chat')}, ${t('chatNew', { n: unread })}` : t('chat')}
        onClick={() => setOpen(true)}
      >
        <ChatCircle size={22} aria-hidden />
        {unread > 0 && <span className="unread tabular">{Math.min(unread, 99)}</span>}
      </Press>
      {shouts.map((s) => (
        <ShoutBubble key={s.key} shout={s} view={view} />
      ))}
      {open && (
        <Suspense>
          <ChatSheet view={view} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

/** Ein Zuruf steht am Avatar, eine Nachricht unter dem Chatknopf. Beides verschiebt nichts und fängt keine Tipper ab. */
function ShoutBubble({ shout, view }: { shout: Shout; view: LobbyView }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const { from, reaction, message } = shout;
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || !reaction) return;
    const spot = [...document.querySelectorAll<HTMLElement>(`[data-at="${CSS.escape(from)}"]`)].find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    });
    if (!spot) return;
    // Der eigene Zuruf steht über der eigenen Hand, damit er Stand und Hinweis nicht verdeckt.
    const wide = spot.getBoundingClientRect().width > 120;
    const hand = wide ? document.querySelector('.game :is(.own, .hands, .lastHand)') : null;
    const at = (hand ?? spot).getBoundingClientRect();
    const own = box.getBoundingClientRect();
    const x = wide ? at.x + at.width / 2 : at.x + Math.min(at.width, 56) / 2;
    box.style.left = `${Math.max(8, Math.min(innerWidth - own.width - 8, x - own.width / 2))}px`;
    box.style.top = `${Math.max(8, at.y - own.height + (wide ? -6 : 10))}px`;
    box.style.right = 'auto';
    setPinned(true);
  }, [from, reaction]);
  const Icon = reaction && REACTION_ICONS[reaction];
  const name = from === view.youId ? t('you') : (message?.name ?? view.members.find((m) => m.id === from)?.name ?? '');
  return (
    <div ref={ref} className={message ? 'shout note' : 'shout'} role="status">
      {Icon && <Icon size={22} aria-hidden />}
      {!pinned && <strong>{name}</strong>}
      {reaction && <span>{t(`react.${reaction}`)}</span>}
      {message && (
        <span className="words">
          {message.to && <em>{t('whispersYou')}: </em>}
          <ChatText text={message.text} />
        </span>
      )}
    </div>
  );
}
