import { useSyncExternalStore } from 'react';

/** Dieselbe Grenze wie in `games/wide.css`. */
const big = matchMedia('(min-width: 1100px) and (min-height: 600px)');

/** Genug Platz für die großen Bretter. Nur für Spiele, die dafür anders aufgebaut sind. */
export const useWide = (): boolean =>
  useSyncExternalStore(
    (changed) => {
      big.addEventListener('change', changed);
      return () => big.removeEventListener('change', changed);
    },
    () => big.matches,
  );
