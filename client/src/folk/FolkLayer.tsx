import { useEffect, useRef } from 'react';
import { useLobby } from '../lobby.ts';
import { calm } from '../theme.ts';
import { useMusic } from './music.ts';
import type { Folk } from './tunes.ts';

/** Musik und alles, was Boarisch und Smajicianisch um das Spiel herum zeigen. Fängt nie einen Tipper ab. */
export function FolkLayer({ folk }: { folk: Folk }) {
  useMusic(folk, useLobby().view?.table?.game ?? null);
  return folk === 'bar' ? <Mug /> : <Stand />;
}

/** So lange läuft ein Krug aus, danach ist er wieder voll. */
const POUR = 950;
const DROPS = [-10, -3, 4, 11, -15, 8, 0];

/** Der Mauszeiger ist ein Maßkrug (folk.css). Beim Klick kippt er hier als Zeichnung um und läuft aus. */
function Mug() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    let over: ReturnType<typeof setTimeout> | undefined;
    const spot = (event: PointerEvent) => layer.current?.style.setProperty('translate', `${event.clientX}px ${event.clientY}px`);
    const down = (event: PointerEvent) => {
      const place = layer.current;
      if (!place || calm()) return;
      spot(event);
      place.dataset.touch = String(event.pointerType !== 'mouse');
      root.dataset.pour = '';
      clearTimeout(over);
      over = setTimeout(() => {
        delete root.dataset.pour;
        place.hidden = true;
      }, POUR);
      place.hidden = false;
      // Auch beim schnellen Klicken beginnt jeder Krug von vorn.
      for (const part of place.getAnimations({ subtree: true })) {
        part.currentTime = 0;
        part.play();
      }
    };
    const move = (event: PointerEvent) => {
      if ('pour' in root.dataset && event.pointerType === 'mouse') spot(event);
    };
    addEventListener('pointerdown', down, { passive: true, capture: true });
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointerdown', down, { capture: true });
      removeEventListener('pointermove', move);
      clearTimeout(over);
      delete root.dataset.pour;
    };
  }, []);
  return (
    <div className="mugSpill" ref={layer} aria-hidden hidden>
      {DROPS.map((x, i) => (
        <i key={i} style={{ left: x - 14, animationDelay: `${180 + i * 62}ms` }} />
      ))}
      <svg viewBox="0 0 32 32" width="48" height="48">
        <clipPath id="mugGlass">
          <path d="M5 9H21L20 29H6Z" />
        </clipPath>
        <path fill="none" stroke="#33444f" strokeWidth="5" d="M21 13H25Q28 13 28 16V21Q28 24 25 24H20.500" />
        <path fill="none" stroke="#dbe7ec" strokeWidth="2.400" d="M21 13H25Q28 13 28 16V21Q28 24 25 24H20.500" />
        <path fill="#dbe7ec" d="M5 9H21L20 29H6Z" />
        <g clipPath="url(#mugGlass)">
          <rect className="mugBeer" x="-8" y="10" width="42" height="26" fill="#e3a017" />
        </g>
        <path fill="none" stroke="#fff" strokeWidth="1.600" opacity=".7" d="M9 14V25M13 14V25M17 14V25" />
        <path fill="none" stroke="#33444f" strokeWidth="1.600" strokeLinejoin="round" d="M5 9H21L20 29H6Z" />
        <path className="mugFoam" fill="#fffaf0" stroke="#33444f" strokeWidth="1.400" d="M4 10Q1 6 5 5 7 1 11 3 15 0 18 4 24 4 22 10Z" />
      </svg>
    </div>
  );
}

const FALLING = 16;

/** Dins Frittenbude: Markise, Schild, Wimpel und fallende Pommes. */
function Stand() {
  return (
    <>
      <div className="standSky" aria-hidden>
        <Flag />
        <Flag />
        {Array.from({ length: FALLING }, (_, i) => (
          // Negativer Versatz wie bei den Blütenblättern: Beim ersten Bild ist schon alles verteilt.
          <svg
            key={i}
            className="standFall"
            viewBox="0 0 24 24"
            style={{ left: `${(i * 37 + 5) % 100}%`, width: 18 + ((i * 7) % 12), animationDuration: `${12 + ((i * 5) % 9)}s`, animationDelay: `${-((i * 31) % 21)}s`, top: `${(i * 53) % 96}%` }}
          >
            {i % 2 ? (
              <path fill="#f5b91f" stroke="#a86d00" d="M10 1H14V23H10Z" />
            ) : (
              <>
                <path fill="#1b45b4" stroke="#fff" strokeWidth=".8" d="M1 5H23V19H1Z" />
                <path fill="#fecb00" d="M8 5.400H20V18.600Z" />
                <path stroke="#fff" strokeWidth="1.800" strokeDasharray="1.800 1.600" d="M5.500 6 17 18.500" />
              </>
            )}
          </svg>
        ))}
      </div>
      <div className="standRoof">
        <p className="standSign">
          <span>Dins Frittenbude</span>
        </p>
      </div>
    </>
  );
}

/** Die Flagge von Bosnien und Herzegowina, 2 zu 1, hier wellenförmig. Nur am PC neben dem Inhalt. */
function Flag() {
  return (
    <svg className="standFlag" viewBox="0 0 400 220">
      <g>
        <path fill="#1b45b4" d="M10 20Q105-10 200 20T390 20V200Q295 230 200 200T10 200Z" />
        <path fill="#fecb00" d="M106 9Q155 5 200 20T298 34V214Z" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path key={i} fill="#fff" transform={`translate(${88 + i * 26} ${18 + i * 27}) scale(.95)`} d="M0-11 3-3.500 11-3.500 4.500 1.500 7 9.500 0 4.500-7 9.500-4.500 1.500-11-3.500-3-3.500Z" />
        ))}
      </g>
      <path stroke="#8a5a2b" strokeWidth="8" strokeLinecap="round" d="M8 10V218" />
    </svg>
  );
}
