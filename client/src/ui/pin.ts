/**
 * Setzt eine Blase an den Avatar einer Person, ohne etwas zu verschieben. `false`: Die Person ist gerade nicht zu sehen.
 * Für die eigene Person steht sie über der eigenen Hand, damit sie Stand und Hinweis nicht verdeckt.
 */
export function pin(box: HTMLElement, person: string, below = false): boolean {
  const spot = [...document.querySelectorAll<HTMLElement>(`[data-at="${CSS.escape(person)}"]`)].find((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
  });
  if (!spot) return false;
  const wide = spot.getBoundingClientRect().width > 120;
  const hand = wide ? document.querySelector('.game :is(.own, .hands, .lastHand)') : null;
  const at = (hand ?? spot).getBoundingClientRect();
  const own = box.getBoundingClientRect();
  const x = wide ? at.x + at.width / 2 : at.x + Math.min(at.width, 56) / 2;
  const top = below && !wide ? at.bottom + 8 : at.y - own.height + (wide ? -6 : 10);
  box.style.left = `${Math.max(8, Math.min(innerWidth - own.width - 8, x - own.width / 2))}px`;
  box.style.top = `${Math.max(8, top)}px`;
  box.style.right = 'auto';
  return true;
}
