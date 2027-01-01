import { Drop, FlagCheckered, Lightning, LockKey, Question, Receipt, Siren, Train, Tree, type Icon } from '@phosphor-icons/react';
import { useState } from 'react';
import { LOTS } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Die } from './Die.tsx';
import { useTable } from './useTable.tsx';

export const GROUP_COLORS = ['var(--green)', 'var(--yellow)', 'var(--red)', 'var(--blue)', 'var(--muted)', 'var(--ink)'];
const ICONS = { start: FlagCheckered, jail: LockKey, park: Tree, toJail: Siren, event: Question, tax: Receipt } as const;

/** Lage auf dem Ring, 9 × 9. Start unten rechts, dann im Uhrzeigersinn. */
export function place(at: number): { column: number; row: number } {
  if (at <= 8) return { column: 9 - at, row: 9 };
  if (at <= 16) return { column: 1, row: 17 - at };
  if (at <= 24) return { column: at - 15, row: 1 };
  return { column: 9, row: at - 23 };
}

export function useLotName() {
  const { t } = useI18n();
  return (at: number): string => {
    const lot = LOTS[at]!;
    return t((lot.type === 'city' || lot.type === 'station' || lot.type === 'works' ? `st.${at}` : `st.${lot.type}`) as MessageKey);
  };
}

/** Was auf dem Feld zu sehen ist, eine Stadt hat kein Zeichen. */
export function iconOf(at: number): Icon | null {
  const lot = LOTS[at]!;
  if (lot.type === 'city') return null;
  return lot.type === 'station' ? Train : lot.type === 'works' ? (lot.code === 'W' ? Drop : Lightning) : ICONS[lot.type];
}

export function Dice({ dice }: { dice: [number, number] }) {
  const { lively } = useTable();
  const [fresh] = useState(lively);
  return (
    <span className="streetDice" role="img" aria-label={dice.join(' + ')}>
      {dice.map((value, i) => (
        <svg key={i} className={fresh ? 'rolled' : ''} viewBox="0 0 26 26">
          <Die value={value} x={0} y={0} />
        </svg>
      ))}
    </span>
  );
}
