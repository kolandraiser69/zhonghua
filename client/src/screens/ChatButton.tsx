import { ChatCircle } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LobbyView } from 'shared';
import { chat, useChat, type Shout } from '../chat.ts';
import { useI18n } from '../i18n/index.ts';
import { Press } from '../ui/Press.tsx';
import { ChatText } from '../ui/ChatText.tsx';
import { pin } from '../ui/pin.ts';
import { REACTION_ICONS } from '../ui/reactions.ts';
import './chat.css';

const ChatSheet = lazy(() => import('./Chat.tsx').then((f) => ({ default: f.ChatSheet })));

/** Bleibt offen, wenn aus der Lobby ein Spiel wird. */
let wasOpen = false;

/** Steht unten rechts in der Ecke, in der Lobby und in jedem Spiel an derselben Stelle. */
export function ChatButton({ view }: { view: LobbyView }) {
  const { t } = useI18n();
  const { unread, shouts } = useChat();
  const [open, setOpen] = useState(wasOpen);
  useEffect(() => chat.setOwn(view.youId), [view.youId]);
  useEffect(() => {
    wasOpen = open;
    chat.setOpen(open);
    return () => chat.setOpen(false);
  }, [open]);
  return (
    <>
      <Press
        kind="icon"
        className="chatCorner"
        aria-expanded={open}
        aria-label={unread ? `${t('chat')}, ${t('chatNew', { n: unread })}` : t('chat')}
        onClick={() => setOpen(!open)}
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
    if (ref.current && reaction && pin(ref.current, from)) setPinned(true);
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
