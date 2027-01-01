import { useEffect, useRef, useState } from 'react';
import { useLobby } from '../lobby.ts';
import { calm } from '../theme.ts';

const PETALS = 14;
const SHOUTS = ['HAJIMARU!', 'IKUZO!', 'GANBATTE!', 'YOSHA!'];
const SHAPES = [
  // Herz, Stern, Blüte
  'M12 21C5 16 1 12 1 7 1 2 8 0 12 5 16 0 23 2 23 7 23 12 19 16 12 21Z',
  'M12 0Q13 11 24 12 13 13 12 24 11 13 0 12 11 11 12 0Z',
  'M12 12C5 1 19 1 12 12ZM12 12C20 2 27 14 12 12ZM12 12C24 17 13 27 12 12ZM12 12C11 27 0 17 12 12ZM12 12C-3 14 4 2 12 12Z',
];

/** Alles, was „Doitsu für Noah“ um das Spiel herum zeigt. Fängt nie einen Tipper ab. */
export function WeebLayer() {
  const game = useLobby().view?.table?.game ?? null;
  const sparks = useRef<HTMLDivElement>(null);
  const before = useRef(game);
  const [shout, setShout] = useState<string | null>(null);

  useEffect(() => {
    const started = game !== null && before.current === null;
    before.current = game;
    if (!started || calm()) return;
    setShout(SHOUTS[Math.floor(Math.random() * SHOUTS.length)]!);
    const timer = setTimeout(() => setShout(null), 1100);
    return () => clearTimeout(timer);
  }, [game]);

  // Jeder Tipper sprüht Herzen und Sterne.
  useEffect(() => {
    const burst = (event: PointerEvent) => {
      const layer = sparks.current;
      if (!layer || calm() || layer.childElementCount > 24) return;
      for (let i = 0; i < 6; i++) {
        const spark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        spark.setAttribute('viewBox', '0 0 24 24');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', SHAPES[i % SHAPES.length]!);
        spark.append(path);
        spark.style.left = `${event.clientX - 8}px`;
        spark.style.top = `${event.clientY - 8}px`;
        layer.append(spark);
        const angle = (i / 6) * Math.PI * 2 + Math.random();
        const far = 30 + Math.random() * 26;
        const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
        spark.animate(
          [
            { transform: 'scale(.4)', opacity: 1 },
            { transform: `translate(${x}px, ${y}px) rotate(${x * 3}deg) scale(1)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${x * 1.2}px, ${y * 1.2 + 14}px) rotate(${x * 4}deg) scale(.5)`, opacity: 0 },
          ],
          { duration: 620, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        ).onfinish = () => spark.remove();
      }
    };
    addEventListener('pointerdown', burst, { passive: true });
    return () => removeEventListener('pointerdown', burst);
  }, []);

  return (
    <>
      <div className="weebSky" aria-hidden>
        <i className="weebSun" />
        <span className="weebSfx" lang="ja">ドキドキ</span>
        <span className="weebSfx" lang="ja">ゴゴゴゴ</span>
        {Array.from({ length: PETALS }, (_, i) => (
          // Negativer Versatz: Die Blätter sind beim ersten Bild schon überall verteilt.
          <svg
            key={i}
            className="weebPetal"
            viewBox="0 0 24 24"
            style={{ left: `${(i * 37 + 5) % 100}%`, width: 12 + ((i * 7) % 12), animationDuration: `${13 + ((i * 5) % 9)}s`, animationDelay: `${-((i * 31) % 21)}s`, top: `${(i * 53) % 96}%` }}
          >
            <path d="M12 23C3 16 1 7 7 2L12 6 17 2C23 7 21 16 12 23Z" />
          </svg>
        ))}
      </div>
      <div className="weebSparks" ref={sparks} aria-hidden />
      {shout && (
        <div className="weebCut" aria-hidden>
          <strong>{shout}</strong>
        </div>
      )}
    </>
  );
}
