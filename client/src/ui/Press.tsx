import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { calm } from '../theme.ts';

/**
 * main: großer Knopf. play: Karte, Ziegel, Feld zum Setzen. chip: kleines rundes Spielstück.
 * round: Kreis mit Beschriftung. side: Nebenaktion. icon: Zeichen ohne Text. field: Brettfeld, ändert nur den Ton.
 */
export type PressKind = 'main' | 'play' | 'chip' | 'round' | 'side' | 'icon' | 'field';

/** Jeder Knopf der App. Die Bewegung steht in press.css, der Klick wartet nie darauf. */
export function Press({ kind, type = 'button', ...rest }: ComponentProps<'button'> & { kind: PressKind }) {
  return <button {...rest} type={type} data-press={kind} />;
}

/** Kurzes Tippen bleibt so lange sichtbar. Der Klick selbst geht sofort raus. */
const SEEN = 90;
addEventListener(
  'pointerdown',
  (event) => {
    const button = event.button === 0 && event.target instanceof Element && event.target.closest<HTMLElement>('[data-press]');
    if (!button) return;
    const since = event.timeStamp;
    const mark = String(since); // Ein zweites Tippen soll das erste nicht vorzeitig beenden.
    button.dataset.down = mark;
    const stop = new AbortController();
    const up = (end: PointerEvent) => {
      if (end.pointerId !== event.pointerId) return;
      stop.abort();
      const rest = end.type === 'pointerup' ? SEEN - (end.timeStamp - since) : 0;
      setTimeout(() => {
        if (button.dataset.down === mark) delete button.dataset.down;
      }, Math.max(0, rest));
    };
    addEventListener('pointerup', up, { signal: stop.signal, capture: true });
    addEventListener('pointercancel', up, { signal: stop.signal, capture: true });
  },
  { capture: true, passive: true },
);

let left: { box: Element; rect: DOMRect } | null = null;

/** Ein Knopf in einer Auswahlreihe (`.options`). Die Markierung gleitet vom alten Platz herüber. */
export function Option({ on, children, onClick, ...rest }: Omit<ComponentProps<'button'>, 'aria-pressed'> & { on: boolean }) {
  const thumb = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const mark = thumb.current;
    if (!mark || !left || left.box !== mark.closest('.options')) return;
    const old = left.rect;
    left = null;
    if (calm()) return;
    const now = mark.getBoundingClientRect();
    mark.animate(
      { transform: [`translate(${old.x - now.x}px, ${old.y - now.y}px) scaleX(${old.width / now.width})`, 'none'] },
      { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }, [on]);
  return (
    <Press
      {...rest}
      kind="side"
      aria-pressed={on}
      onClick={(event) => {
        const box = event.currentTarget.closest('.options');
        const mark = box?.querySelector('.thumb');
        left = box && mark && !on ? { box, rect: mark.getBoundingClientRect() } : null;
        onClick?.(event);
      }}
    >
      {on && <span ref={thumb} className="thumb" />}
      <span className="label">{children}</span>
    </Press>
  );
}
