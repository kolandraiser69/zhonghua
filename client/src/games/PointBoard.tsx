import { useRef, type ReactNode } from 'react';
import type { DuelColor } from 'shared';
import { Press } from '../ui/Press.tsx';
import { useCloseUp } from './Fly.tsx';

export interface Point {
  id: string;
  x: number;
  y: number;
  label: string;
  className?: string | undefined;
  selected?: boolean;
  onClick?: (() => void) | undefined;
  /** Durchmesser in Rastereinheiten, sonst `size` des Bretts. */
  size?: number;
  /** Gleitet an seinen neuen Platz, wenn er sich ändert. */
  slides?: boolean;
  children?: ReactNode;
}
interface PointBoardProps {
  className: string;
  label: string;
  /** Ausschnitt des Rasters: links, oben, Breite, Höhe. */
  box: readonly [number, number, number, number];
  size: number;
  points: Point[];
  /** Zeichnung unter den Punkten, im selben Raster. */
  children: ReactNode;
}

/** Brett aus Punkten statt Feldern: Linien als Zeichnung, darüber antippbare Stellen. */
export function PointBoard({ className, label, box, size, points, children }: PointBoardProps) {
  const [left, top, width, height] = box;
  const ref = useRef<HTMLDivElement>(null);
  useCloseUp(ref);
  return (
    <div ref={ref} className={`pointBoard ${className}`} role="group" aria-label={label} style={{ aspectRatio: `${width} / ${height}` }}>
      <svg viewBox={box.join(' ')} aria-hidden>
        {children}
      </svg>
      {points.map(({ id, x, y, label: name, className: extra = '', selected = false, onClick, size: own = size, slides, children: piece }) => (
        <Press
          kind="field"
          key={id}
          data-at={id}
          data-slot={slides ? id : undefined}
          className={`point ${extra}${selected ? ' picked' : ''}`}
          aria-label={name}
          aria-pressed={selected}
          disabled={!onClick}
          onClick={onClick}
          style={{ left: `${((x - left) / width) * 100}%`, top: `${((y - top) / height) * 100}%`, width: `${(own / width) * 100}%` }}
        >
          {piece}
        </Press>
      ))}
    </div>
  );
}

/** Runder Stein für Mühle. */
export function Stone({ color }: { color: DuelColor }) {
  const [fill, line] = color === 'white' ? ['var(--piece)', 'var(--ink)'] : ['var(--ink)', 'var(--piece)'];
  return (
    <svg className="stone" viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="18.5" fill={fill} stroke={line} strokeWidth="1.4" />
      <circle cx="20" cy="20" r="11" fill="none" stroke={line} opacity="0.5" />
    </svg>
  );
}
