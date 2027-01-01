import type { Emote } from 'shared';
import { useChat } from '../chat.ts';
import { calm } from '../theme.ts';

/** Text mit Emotes: Ein Wort, das genau so heißt wie ein Emote, wird zum Bild. Alles andere bleibt reiner Text. */
export function ChatText({ text }: { text: string }) {
  const { emotes } = useChat();
  if (emotes.size === 0) return text;
  return text.split(/(\s+)/).map((word, i) => {
    const emote = emotes.get(word);
    return emote ? <EmoteImage key={i} emote={emote} /> : word;
  });
}

export function EmoteImage({ emote }: { emote: Emote }) {
  const source = calm() ? emote.still : emote;
  const light = document.documentElement.dataset.theme === 'light';
  return <img className="emote" src={light ? source.light : source.dark} alt={emote.name} title={emote.name} height={28} loading="lazy" />;
}
