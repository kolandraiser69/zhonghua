import { useEffect, useRef, useState } from 'react';
import { lobby } from '../lobby.ts';
import { useTable } from './useTable.tsx';

const RETRY_MS = 1_500;

/** Schickt einen Zwischenstand, sobald er sich ändert und `delay` lang ruht. Klappt das nicht, kommt er nach. */
export function useDraft(move: unknown, delay: number): void {
  const { tableKey } = useTable();
  const text = JSON.stringify(move);
  const sent = useRef(text);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (text === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = text;
      void lobby.move(tableKey, JSON.parse(text)).then((problem) => {
        if (!problem || sent.current !== text) return;
        sent.current = '';
        setTimeout(() => setAgain((n) => n + 1), RETRY_MS);
      });
    }, delay);
    return () => clearTimeout(timer);
  }, [text, delay, tableKey, again]);
}

/** Uhrzeit, die jede Sekunde neu zeichnet, solange sie gebraucht wird. */
export function useSeconds(on: boolean): void {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => tick((n) => n + 1), 1_000);
    return () => clearInterval(timer);
  }, [on]);
}

/** 65 Sekunden werden 1:05. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
