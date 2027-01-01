import { PaperPlaneRight, Smiley, Users, X } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CHAT_MAX, hushed, mayWhisper, REACTION_MS, REACTIONS, type ChatMessage, type MemberView, type LobbyView } from 'shared';
import { useChat } from '../chat.ts';
import { useI18n } from '../i18n/index.ts';
import { lobby, type Problem } from '../lobby.ts';
import { ChatText, EmoteImage } from '../ui/ChatText.tsx';
import { Quiet, Toggle } from '../ui/controls.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';
import { REACTION_ICONS } from '../ui/reactions.ts';

let reactedAt = 0;

/** Ein kleines Fenster über dem Chatknopf. Das Spiel dahinter bleibt bedienbar. */
function ChatWindow({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  // Die Tastatur am Handy verdeckt sonst das Eingabefeld.
  useEffect(() => {
    const screen = window.visualViewport;
    if (!screen) return;
    const fit = () => {
      const hidden = Math.max(0, window.innerHeight - screen.height - screen.offsetTop);
      ref.current?.style.setProperty('--keys', `${hidden}px`);
    };
    fit();
    screen.addEventListener('resize', fit);
    screen.addEventListener('scroll', fit);
    return () => {
      screen.removeEventListener('resize', fit);
      screen.removeEventListener('scroll', fit);
    };
  }, []);
  return (
    <section ref={ref} id="chat" className="chatWindow" role="dialog" aria-label={title} onKeyDown={(event) => event.key === 'Escape' && onClose()}>
      <header>
        <h2>{title}</h2>
        <Press kind="icon" className="quiet" aria-label={t('close')} onClick={onClose}>
          <X size={22} aria-hidden />
        </Press>
      </header>
      {children}
    </section>
  );
}

export function ChatSheet({ view, onClose }: { view: LobbyView; onClose: () => void }) {
  const { t } = useI18n();
  const { messages, emotes } = useChat();
  const [people, setPeople] = useState(false);
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState('');
  const [to, setTo] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const resting = useResting();

  useLayoutEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [messages.length, people, picking, emotes.size]);

  const you = view.members.find((m) => m.id === view.youId);
  const others = view.members.filter((m) => m.id !== view.youId);
  const off = view.off.includes('chat');
  const silent = off || hushed(view.table, view.youId);
  const open = (id: string) => {
    const other = others.find((m) => m.id === id);
    return !!you && !!other && (view.event?.match
      ? mayWhisper(view.table, false, { role: 'player' }, { role: 'player' })
      : mayWhisper(view.table, view.whisperInRound, you, other));
  };
  // Beginnt eine Runde oder geht die Person, darf die Nachricht nicht plötzlich an alle gehen.
  const lost = to !== '' && !open(to);

  if (people) return <People view={view} onBack={() => setPeople(false)} onClose={onClose} />;

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const words = text.trim();
    if (!words || busy || lost || silent) return;
    setBusy(true);
    const result = await lobby.say(words, to || null);
    setBusy(false);
    setProblem(result);
    if (!result) setText('');
    input.current?.focus();
  };
  const note = off ? t('error.switchedOff') : silent ? t('error.hushed') : lost ? t('error.noWhisper') : problem ? t(`error.${problem}`) : '';

  return (
    <ChatWindow title={t('chat')} onClose={onClose}>
      <div className="reactions">
        {REACTIONS.map((r) => {
          const Icon = REACTION_ICONS[r];
          return (
            <Press
              key={r}
              kind="side"
              disabled={silent || resting.on}
              onClick={() => {
                reactedAt = Date.now();
                resting.start();
                void lobby.react(r).then((result) => setProblem(result));
              }}
            >
              <Icon size={22} aria-hidden />
              <span>{t(`react.${r}`)}</span>
            </Press>
          );
        })}
      </div>
      <div className={picking ? 'chatLog short' : 'chatLog'} ref={list} role="log" tabIndex={0} aria-label={t('chat')}>
        {messages.length === 0 && <p className="muted">{t('chatEmpty')}</p>}
        {messages.map((m) => (
          <Line key={m.id} message={m} you={view.youId} person={view.members.find((p) => p.id === m.from)} />
        ))}
      </div>
      <form className="chatForm" onSubmit={(e) => void send(e)}>
        <select value={to} aria-label={t('chatTo')} onChange={(e) => setTo(e.target.value)}>
          <option value="">{t('chatAll')}</option>
          {others.map((m) => (
            <option key={m.id} value={m.id} disabled={!open(m.id)}>
              {t('whisperTo', { name: m.name })}
            </option>
          ))}
          {to && !others.some((m) => m.id === to) && <option value={to}>{t('gone')}</option>}
        </select>
        <input
          ref={input}
          value={text}
          maxLength={CHAT_MAX}
          autoComplete="off"
          enterKeyHint="send"
          disabled={silent}
          placeholder={t('chatWrite')}
          aria-label={t('chatWrite')}
          onChange={(e) => {
            setText(e.target.value);
            setProblem(null);
          }}
        />
        <Press kind="icon" type="submit" className="send" aria-label={t('chatSend')} disabled={!text.trim() || lost || silent}>
          <PaperPlaneRight size={22} aria-hidden />
        </Press>
      </form>
      {note && (
        <p className="small" role="alert">
          {note}
        </p>
      )}
      {picking && (
        <div className="emotePicker">
          <p className="small muted">{t('emotesFrom')}</p>
          {[...emotes.values()].map((e) => (
            <Press
              key={e.name}
              kind="icon"
              aria-label={e.name}
              onClick={() => {
                const next = `${text.trim()} ${e.name} `.trimStart();
                if ([...next].length <= CHAT_MAX) setText(next);
              }}
            >
              <EmoteImage emote={e} />
            </Press>
          ))}
        </div>
      )}
      <div className="chatTools">
        <Quiet icon={Users} label={t('chatPeople')} onClick={() => setPeople(true)} />
        {emotes.size > 0 && <Quiet icon={Smiley} label={t('emotes')} onClick={() => setPicking(!picking)} />}
      </div>
    </ChatWindow>
  );
}

function Line({ message: { from, name, to, text }, you, person }: { message: ChatMessage; you: string; person: MemberView | undefined }) {
  const { t } = useI18n();
  const who = from === you ? t('you') : name;
  return (
    <p className={to ? 'whisper' : undefined}>
      <strong><PersonName admin={person?.admin} friend={person?.friend}>{who}</PersonName></strong>{' '}
      {to && <span className="small muted">{to.id === you ? t('whispersYou') : t('whisperTo', { name: to.name })} </span>}
      <ChatText text={text} />
    </p>
  );
}

/** Stummschalten und, für den Host, Flüstern in der Runde. */
function People({ view, onBack, onClose }: { view: LobbyView; onBack: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const others = view.members.filter((m) => m.id !== view.youId);
  const host = view.hostId === view.youId;
  return (
    <ChatWindow title={t('chatPeople')} onClose={onClose}>
      {host ? (
        <Toggle label={t('whisperRound')} text={t('whisperRoundText')} on={view.whisperInRound} onChange={(on) => void lobby.allowWhisper(on).then(setProblem)} />
      ) : (
        <p>{t(view.whisperInRound ? 'whisperIsOn' : 'whisperIsOff')}</p>
      )}
      {others.length === 0 && <p className="muted">{t('chatAlone')}</p>}
      {others.map((m) => {
        const off = view.muted.includes(m.id);
        return <Toggle key={m.id} label={t('mute', { name: m.name })} text={t('muteText')} on={off} onChange={(on) => void lobby.mute(m.id, on).then(setProblem)} />;
      })}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      <Press kind="main" className="button" onClick={onBack}>
        {t('back')}
      </Press>
    </ChatWindow>
  );
}

/** Pause nach einem Zuruf, auch wenn das Blatt dazwischen zu war. */
function useResting(): { on: boolean; start: () => void } {
  const [, tick] = useState(0);
  const left = reactedAt + REACTION_MS + 200 - Date.now();
  const on = left > 0;
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => tick((n) => n + 1), left);
    return () => clearTimeout(timer);
  });
  return { on, start: () => tick((n) => n + 1) };
}
