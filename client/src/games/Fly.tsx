import { animate } from 'motion/mini';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { play, type Sound } from '../sound.ts';
import { calm } from '../theme.ts';
import { useTable } from './useTable.tsx';

export const FLIGHT = 0.32;

/** Wo zuletzt eine eigene Karte angetippt wurde. Von dort fliegt sie los. */
let tapped: DOMRect | null = null;
export const rememberTap = (element: Element): void => void (tapped = element.getBoundingClientRect());

/** Karten einer Reihe starten nacheinander, auch wenn sie im selben Moment ankommen. */
let nextFree = 0;
function queued(gap: number): number {
  const now = performance.now() / 1000;
  const start = Math.max(now, nextFree);
  nextFree = start + gap;
  return start - now;
}

function origin(from: string): DOMRect {
  if (from === 'tap' && tapped) {
    const rect = tapped;
    tapped = null;
    return rect;
  }
  const spot = document.querySelector(`[data-at="${CSS.escape(from)}"]`)?.getBoundingClientRect();
  // Ohne sichtbaren Stapel kommen Karten vom Kartenschlitten rechts oben.
  return spot ?? new DOMRect(innerWidth - 48, -100, 60, 84);
}

interface FlyProps {
  /** `data-at` des Startpunkts, `tap` für die angetippte Karte. */
  from: string;
  children: ReactNode;
  delay?: number;
  /** Abstand zur vorigen Karte statt fester Verzögerung. */
  gap?: number;
  sound?: Sound;
  className?: string;
  /** Verschwindet am Ziel, zum Beispiel in der Hand eines Mitspielers. */
  vanish?: boolean;
}

/** Bewegt den Inhalt einmal beim Erscheinen von einem anderen Ort hierher. */
export function Fly({ from, children, delay = 0, gap, sound = 'card', className = '', vanish = false }: FlyProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const { lively } = useTable();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!lively()) {
      if (vanish) element.hidden = true;
      return;
    }
    const wait = gap === undefined ? delay : queued(gap);
    play(sound, wait + (calm() ? 0 : FLIGHT * 0.7));
    if (calm()) {
      if (vanish) element.hidden = true;
      return;
    }
    const start = origin(from);
    const end = element.getBoundingClientRect();
    const x = start.x + start.width / 2 - end.x - end.width / 2;
    const y = start.y + start.height / 2 - end.y - end.height / 2;
    const scale = Math.min(2, Math.max(0.4, start.width / (end.width || 1)));
    const flight = animate(
      element,
      { transform: [`translate(${x}px, ${y}px) scale(${scale})`, 'translate(0px, 0px) scale(1)'] },
      { duration: FLIGHT, delay: wait, ease: 'easeOut' },
    );
    element.style.zIndex = '3';
    let active = true;
    void flight.finished.then(() => {
      if (!active) return;
      element.style.zIndex = '';
      element.style.transform = '';
      if (vanish) element.hidden = true;
    });
    return () => {
      active = false;
      flight.cancel();
    };
    // Nur beim Erscheinen. Spätere Änderungen lösen keinen neuen Flug aus.
  }, []);
  return (
    <span ref={ref} className={`fly ${className}`}>
      {children}
    </span>
  );
}

/** Dreht erst die Rückseite weg, dann die Vorderseite her. */
export function Flip({ delay, back, children }: { delay: number; back: ReactNode; children: ReactNode }) {
  const front = useRef<HTMLSpanElement>(null);
  const rear = useRef<HTMLSpanElement>(null);
  const { lively } = useTable();
  useLayoutEffect(() => {
    if (!front.current || !rear.current) return;
    if (!lively() || calm()) {
      rear.current.hidden = true;
      return;
    }
    const element = rear.current;
    const away = animate(element, { transform: ['rotateY(0deg)', 'rotateY(-90deg)'] }, { duration: 0.14, delay, ease: 'easeIn' });
    const here = animate(
      front.current,
      { transform: ['rotateY(90deg)', 'rotateY(0deg)'] },
      { duration: 0.14, delay: delay + 0.14, ease: 'easeOut' },
    );
    void away.finished.then(() => (element.hidden = true));
    return () => {
      away.cancel();
      here.cancel();
    };
  }, []);
  return (
    <>
      <span ref={rear} className="side3d">
        {back}
      </span>
      <span ref={front} className="side3d front">
        {children}
      </span>
    </>
  );
}

/** Eine Figur zieht sichtbar von ihrem alten Feld herüber. `null`: Sie steht schon da. */
export function Glide({ from, children }: { from: string | null; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { lively } = useTable();
  useLayoutEffect(() => {
    const element = ref.current;
    const start = from && document.querySelector(`[data-at="${CSS.escape(from)}"]`)?.getBoundingClientRect();
    if (!element || !start || !lively() || calm()) return;
    const end = element.getBoundingClientRect();
    const x = start.x + start.width / 2 - end.x - end.width / 2;
    const y = start.y + start.height / 2 - end.y - end.height / 2;
    element.style.zIndex = '3';
    const glide = animate(element, { transform: [`translate(${x}px, ${y}px)`, 'translate(0px, 0px)'] }, { duration: 0.2, ease: 'easeOut' });
    void glide.finished.then(() => {
      element.style.zIndex = '';
      element.style.transform = '';
    });
    return () => glide.cancel();
  }, [from]);
  return (
    <span ref={ref} className="glide">
      {children}
    </span>
  );
}
