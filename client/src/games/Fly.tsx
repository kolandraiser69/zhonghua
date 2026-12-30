import { animate } from 'motion/mini';
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { play, type Sound } from '../sound.ts';
import { calm } from '../theme.ts';
import { useTable } from './useTable.tsx';

export const FLIGHT = 0.32;

/** Wo zuletzt eine eigene Karte angetippt wurde. Von dort fliegt sie los. */
let tapped: DOMRect[] = [];
/** Mehrere Karten in der Reihenfolge, in der sie abfliegen. */
export const rememberTap = (...elements: Element[]): void =>
  void (tapped = elements.map((element) => element.getBoundingClientRect()));

/** Karten einer Reihe starten nacheinander, auch wenn sie im selben Moment ankommen. */
let nextFree = 0;
function queued(gap: number): number {
  const now = performance.now() / 1000;
  const start = Math.max(now, nextFree);
  nextFree = start + gap;
  return start - now;
}

function origin(from: string): DOMRect {
  const rect = from === 'tap' ? tapped.shift() : undefined;
  if (rect) return rect;
  const spot = document.querySelector(`[data-at="${CSS.escape(from)}"]`)?.getBoundingClientRect();
  // Ohne sichtbaren Stapel kommen Karten vom Kartenschlitten rechts oben.
  return spot ?? new DOMRect(innerWidth - 48, -100, 60, 84);
}

/** Schneller Start, weiche Landung, wie eine geschobene Karte. */
const GLIDE = [0.25, 0.7, 0.25, 1] as const;

/** Ein flacher Bogen statt einer Geraden. Die Karte liegt am Anfang leicht schräg und richtet sich auf. */
function arc(x: number, y: number, scale: number, lift: number): string[] {
  const height = Math.min(36, Math.hypot(x, y) * 0.12);
  const tilt = Math.max(-10, Math.min(10, x / 20));
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const rest = 1 - t;
    const hump = 4 * t * rest;
    const size = 1 + (scale - 1) * rest + lift * hump;
    return `translate(${x * rest}px, ${y * rest - height * hump}px) rotate(${tilt * rest}deg) scale(${size})`;
  });
}

/** Dreht erst die Rückseite weg, dann die Vorderseite her. */
function turnOver(rear: HTMLElement, front: HTMLElement, delay: number): () => void {
  const away = animate(rear, { transform: ['rotateY(0deg)', 'rotateY(-90deg)'] }, { duration: 0.14, delay, ease: 'easeIn' });
  const here = animate(front, { transform: ['rotateY(90deg)', 'rotateY(0deg)'] }, { duration: 0.14, delay: delay + 0.14, ease: 'easeOut' });
  void away.finished.then(() => (rear.hidden = true));
  return () => {
    away.cancel();
    here.cancel();
  };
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
  /** Rückseite. Damit startet die Karte verdeckt und dreht sich unterwegs um. */
  back?: ReactNode;
  /** Zwischengeworfen: schneller und von oben. */
  thrown?: boolean;
}

/** Bewegt den Inhalt einmal beim Erscheinen von einem anderen Ort hierher. */
export function Fly({ from, children, delay = 0, gap, sound = 'card', className = '', vanish = false, back, thrown = false }: FlyProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const rear = useRef<HTMLSpanElement>(null);
  const front = useRef<HTMLSpanElement>(null);
  const { lively } = useTable();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const still = !lively();
    if (rear.current && (still || calm())) rear.current.hidden = true;
    if (still) {
      if (vanish) element.hidden = true;
      return;
    }
    const time = thrown ? 0.24 : FLIGHT;
    const wait = gap === undefined ? delay : queued(gap);
    play(sound, wait + (calm() ? 0 : time * (sound === 'card' ? 0.3 : 0.6)));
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
      {
        transform: arc(x, y, scale, thrown ? 0.35 : 0.06),
        ...(vanish ? { opacity: [1, 1, 1, 0] } : {}),
      },
      { duration: time, delay: wait, ease: GLIDE },
    );
    const stopTurn = rear.current && front.current ? turnOver(rear.current, front.current, wait + 0.06) : undefined;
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
      stopTurn?.();
    };
    // Nur beim Erscheinen. Spätere Änderungen lösen keinen neuen Flug aus.
  }, []);
  return (
    <span ref={ref} className={`fly ${className}`}>
      {back ? <TwoSides rear={rear} front={front} back={back} children={children} /> : children}
    </span>
  );
}

interface TwoSidesProps {
  rear: RefObject<HTMLSpanElement | null>;
  front: RefObject<HTMLSpanElement | null>;
  back: ReactNode;
  children: ReactNode;
}
const TwoSides = ({ rear, front, back, children }: TwoSidesProps) => (
  <>
    <span ref={rear} className="side3d" aria-hidden>
      {back}
    </span>
    <span ref={front} className="side3d front">
      {children}
    </span>
  </>
);

/** Liegt verdeckt da und dreht sich nach `delay` um. */
export function Flip({ delay, back, children }: { delay: number; back: ReactNode; children: ReactNode }) {
  const front = useRef<HTMLSpanElement>(null);
  const rear = useRef<HTMLSpanElement>(null);
  const { lively } = useTable();
  useLayoutEffect(() => {
    if (!front.current || !rear.current) return;
    if (lively() && !calm()) return turnOver(rear.current, front.current, delay);
    rear.current.hidden = true;
  }, []);
  return <TwoSides rear={rear} front={front} back={back} children={children} />;
}

/** Rückt die übrigen Karten weich zusammen, wenn eine dazukommt oder geht. Kinder brauchen `data-slot`. */
export function useCloseUp(row: RefObject<HTMLElement | null>): void {
  const spots = useRef(new Map<string, { x: number; y: number }>());
  const { lively } = useTable();
  useLayoutEffect(() => {
    const old = spots.current;
    spots.current = new Map();
    for (const card of row.current?.children ?? []) {
      if (!(card instanceof HTMLElement) || !card.dataset.slot) continue;
      // Lage im Layout, unabhängig von laufenden Bewegungen.
      const [x, y] = [card.offsetLeft, card.offsetTop];
      spots.current.set(card.dataset.slot, { x, y });
      const was = old.get(card.dataset.slot);
      if (!was || (was.x === x && was.y === y) || !lively() || calm()) continue;
      const move = animate(
        card,
        { transform: [`translate(${was.x - x}px, ${was.y - y}px)`, 'translate(0px, 0px)'] },
        { duration: 0.2, ease: GLIDE },
      );
      void move.finished.then(() => (card.style.transform = ''));
    }
  });
}

/** Eine Zahl rückt kurz nach, wenn sie sich ändert. */
export function Tick({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(children);
  useLayoutEffect(() => {
    if (shown.current === children) return;
    shown.current = children;
    if (!ref.current || calm()) return;
    const tick = animate(
      ref.current,
      { transform: ['translateY(5px)', 'translateY(0px)'], opacity: [0, 1] },
      { duration: 0.18, ease: 'easeOut' },
    );
    return () => tick.cancel();
  }, [children]);
  return (
    <span ref={ref} className="tick">
      {children}
    </span>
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
