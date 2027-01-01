import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/index.ts';
import { useTable } from '../games/useTable.tsx';
import { Quiet } from '../ui/controls.tsx';
import type { Scene } from './scene.ts';
import type { Level, Stage } from './stage.ts';
import { threeLost, threeSlow } from './three.ts';

/** So weit ragt der Ring um die Person am Zug hinaus. */
const RING = 6;
/** Die zuletzt ausgeteilte Hand. */
let dealt = '';

interface Table3DProps {
  Stage: typeof Stage;
  level: Level;
  scene: Scene;
  /** Mitspieler als `Seat`, in der Reihenfolge von `scene.seats`, ohne die eigene Person. */
  seats: ReactNode;
  /** Steht in der Mitte, zum Beispiel der Pot. */
  middle: ReactNode;
  /** Was auf dem Tisch liegt, für Vorleseprogramme. */
  spoken: string;
}

/** Der Tisch ist gezeichnet, Namen und Zahlen bleiben echte Texte darüber. */
export function Table3D({ Stage, level, scene, seats, middle, spoken }: Table3DProps) {
  const { t } = useI18n();
  const { lively } = useTable();
  const box = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLUListElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(scene);
  latest.current = scene;
  const [turned, setTurned] = useState(false);

  useLayoutEffect(() => {
    const host = box.current!;
    // Jede Bühne bekommt ein frisches Canvas, ein verlorenes lässt sich nicht weiter nutzen.
    const canvas = host.insertBefore(document.createElement('canvas'), host.firstChild);
    canvas.setAttribute('aria-hidden', 'true');
    const drawn = () => {
      const now = stage.current;
      if (!now) return;
      const { seats: all, front } = latest.current;
      const { clientWidth, clientHeight } = host;
      [...(names.current?.children ?? [])].forEach((item, i) => {
        if (!(item instanceof HTMLElement)) return;
        const spot = now.spotOf(i + (front ? 1 : 0), all.length, front);
        const [w, h] = [item.offsetWidth / 2, item.offsetHeight / 2];
        const inside = (at: number, half: number, size: number) => Math.min(Math.max(at, half + RING), size - half - RING);
        item.style.translate = `${Math.round(inside(spot.x, w, clientWidth) - w)}px ${Math.round(inside(spot.y, h, clientHeight) - h)}px`;
      });
      const middleSpot = now.potSpot();
      if (label.current) label.current.style.translate = `calc(${Math.round(middleSpot.x)}px - 50%) ${Math.round(middleSpot.y)}px`;
    };
    let made: Stage;
    try {
      made = new Stage(canvas, level, { drawn, turned: setTurned, lost: threeLost, slow: threeSlow });
    } catch (error) {
      console.error('3D geht hier nicht:', error);
      canvas.remove();
      threeLost();
      return;
    }
    stage.current = made;
    const fit = () => made.resize(host.clientWidth, host.clientHeight);
    fit();
    // Nach einem Stufenwechsel oder beim Weitergeben des Geräts liegt die Hand schon da.
    made.show(latest.current, lively() && dealt !== latest.current.round);
    dealt = latest.current.round;
    const sizes = new ResizeObserver(fit);
    sizes.observe(host);
    const theme = new MutationObserver(() => made.paint());
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    // Die Schrift der Karten ist beim ersten Mal vielleicht noch unterwegs.
    void document.fonts.load('600 20px "Instrument Sans"').then((fonts) => fonts.length && stage.current === made && made.paint(), () => undefined);
    return () => {
      sizes.disconnect();
      theme.disconnect();
      stage.current = null;
      setTurned(false);
      made.dispose();
      canvas.remove();
    };
  }, [Stage, level, lively]);

  const shown = JSON.stringify(scene);
  const first = useRef(shown);
  useEffect(() => {
    if (first.current === shown) return;
    first.current = shown;
    dealt = latest.current.round;
    stage.current?.show(latest.current, lively());
  }, [shown, lively]);

  return (
    <section className="stage3d" ref={box}>
      <p className="unseen">{spoken}</p>
      <ul className="members" ref={names}>
        {seats}
      </ul>
      <div className="middle3d muted tabular" ref={label}>
        {middle}
      </div>
      {turned && (
        <div className="back3d">
          <Quiet icon={ArrowCounterClockwise} label={t('threeBack')} onClick={() => stage.current?.reset()} />
        </div>
      )}
    </section>
  );
}
