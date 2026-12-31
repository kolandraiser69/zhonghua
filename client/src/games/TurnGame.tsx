import type { ReactNode } from 'react';
import { useI18n } from '../i18n/index.ts';
import { Button } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';

/** Mitspieler in Zugreihenfolge ab der eigenen Person, die selbst nicht oben steht. */
export function fromYou<S extends { id: string }>(seats: readonly S[], you: string): S[] {
  const at = seats.findIndex((s) => s.id === you);
  return at < 0 ? [...seats] : [...seats.slice(at + 1), ...seats.slice(0, at)];
}

interface TurnSeatsProps<S> {
  seats: readonly S[];
  turn: string | null;
  winners: readonly string[];
  mark?: (seat: S) => ReactNode;
  /** Farbe und Form dieser Person auf dem Brett. */
  token?: (seat: S) => number;
}
/** Alle Personen einer Runde, die eigene zuerst. */
export function TurnSeats<S extends { id: string }>({ seats, turn, winners, mark, token }: TurnSeatsProps<S>) {
  const { you } = useTable();
  const own = seats.filter((s) => s.id === you);
  return (
    <ul className="members compact">
      {[...own, ...fromYou(seats, you)].map((seat) => (
        <Seat key={seat.id} id={seat.id} active={turn ? turn === seat.id : winners.includes(seat.id)} mark={mark?.(seat)}>
          {token && (
            <svg className="seatToken" viewBox="-17 -17 34 34" aria-hidden>
              <Token seat={token(seat)} />
            </svg>
          )}
        </Seat>
      ))}
    </ul>
  );
}

/** Wer gewonnen hat, oder dass man erst ab der nächsten Runde dabei ist. */
export function useRoundNote(view: { phase: string; seats: readonly { id: string }[] }, winners: readonly string[]): string | null {
  const { t } = useI18n();
  const { you, nameOf, memberOf } = useTable();
  if (view.phase === 'done') {
    if (winners.length === 0) return t('draw');
    if (winners.length === 1) return winners[0] === you ? t('youWin') : t('wins', { name: nameOf(winners[0]!) });
    return t('winners', { names: winners.map(nameOf).join(', ') });
  }
  const waits = memberOf(you)?.role === 'player' && !view.seats.some((s) => s.id === you);
  return waits ? t('nextRoundOnly') : null;
}

/** „Nächste Runde“ für alle, die mitspielen. */
export function RoundNext({ done }: { done: boolean }) {
  const { t } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  if (!done || memberOf(you)?.role !== 'player') return null;
  return (
    <div className="actions">
      <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
        {t('nextRound')}
      </Button>
    </div>
  );
}
