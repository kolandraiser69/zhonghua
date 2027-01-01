import { Pause } from '@phosphor-icons/react';
import { useState } from 'react';
import type { BetView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { ChipFace } from './Chip.tsx';

const CHIPS = [10, 50, 100, 500];

export const sumOf = (bets: number[]): number => bets.reduce((a, b) => a + b, 0);

/** Einsätze auf mehrere Felder. Erst das Feld antippen, dann Chips. */
export function useBets(view: BetView) {
  const { you, memberOf } = useTable();
  const chips = memberOf(you)?.chips ?? 0;
  const mine = view.seats.find((s) => s.id === you);
  const [draft, setDraft] = useState({ round: view.round, bets: view.lastBets, spot: 0 });
  // Eine neue Runde beginnt mit dem Einsatz von zuletzt.
  const current = draft.round === view.round ? draft : { round: view.round, bets: view.lastBets, spot: 0 };
  const bets = view.mayBet ? current.bets : (mine?.bets ?? view.lastBets.map(() => 0));
  return {
    bets,
    spot: view.mayBet ? current.spot : null,
    select: (spot: number) => setDraft({ ...current, spot }),
    add: (amount: number) =>
      setDraft({ ...current, bets: current.bets.map((b, i) => (i === current.spot ? b + amount : b)) }),
    put: (spot: number, amount: number) =>
      setDraft({ ...current, spot, bets: current.bets.map((b, i) => (i === spot ? b + amount : b)) }),
    clear: () => setDraft({ ...current, bets: current.bets.map(() => 0) }),
    rest: chips - sumOf(current.bets),
    change: mine?.change ?? 0,
  };
}
export type Bets = ReturnType<typeof useBets>;

/** Wer mitspielt, was gesetzt ist und am Ende, was es gebracht hat. */
export function BetSeats({ view }: { view: BetView }) {
  const { t, number } = useI18n();
  const { you } = useTable();
  return (
    <ul className="members compact">
      {view.seats
        .filter((s) => s.id !== you)
        .map((seat) => (
          <Seat key={seat.id} id={seat.id} active={false} faded={seat.total === 0}>
            <span className="muted tabular">
              {seat.total === null
                ? '…'
                : seat.total === 0
                  ? t('satOut')
                  : view.phase === 'done'
                    ? signed(seat.change, number)
                    : number(seat.total)}
            </span>
          </Seat>
        ))}
    </ul>
  );
}

const signed = (n: number, number: (n: number) => string): string => (n > 0 ? `+${number(n)}` : number(n));

interface BetControlsProps {
  view: BetView;
  bets: Bets;
  note: string | null;
  /** Mit `onChip` wählt man erst den Chip und tippt dann Felder an. */
  chip?: number;
  onChip?: (value: number) => void;
}

/** Chips, Hinweiszeile und Aktionen unter dem Tisch. */
export function BetControls({ view, bets, note, chip, onChip }: BetControlsProps) {
  const { t, number } = useI18n();
  const { you, memberOf, send, busy } = useTable();
  const me = memberOf(you);
  const seated = view.seats.some((s) => s.id === you);
  const total = sumOf(bets.bets);

  const line =
    note ??
    (view.phase === 'bet' && !view.mayBet
      ? seated && (me?.chips ?? 0) < view.step
        ? t('noChips')
        : t('waitingBets')
      : view.phase === 'done' && total > 0
        ? bets.change > 0
          ? t('youWon', { n: number(bets.change) })
          : bets.change < 0
            ? t('youLost', { n: number(-bets.change) })
            : t('youEven')
        : null);

  return (
    <>
      {view.mayBet && (
        <div className="stakes">
          <div className="chips">
            {CHIPS.map((value) => (
              <Press
                kind="chip"
                key={value}
                className="chip tabular"
                disabled={value > bets.rest}
                aria-label={`+${number(value)}`}
                aria-pressed={onChip && value === chip}
                onClick={() => (onChip ? onChip(value) : bets.add(value))}
              >
                <ChipFace value={value} />
              </Press>
            ))}
          </div>
          <Press kind="side" className="quiet" disabled={total === 0} onClick={bets.clear}>
            {t('clear')}
          </Press>
        </div>
      )}
      <Status turn={null} note={line ?? (view.mayBet ? `${t('betAmount')}: ${number(total)}` : null)} />
      {view.mayBet && (
        <div className="actions">
          <Round
            icon={Pause}
            label={t('sitOut')}
            busy={busy}
            onClick={() => send({ type: 'bet', bets: bets.bets.map(() => 0) })}
          />
          <Button main busy={busy || total === 0 || bets.rest < 0} onClick={() => send({ type: 'bet', bets: bets.bets })}>
            {t('bet')}
          </Button>
        </div>
      )}
      {/* Bleibt auch beim Warten stehen, damit das Spielfeld am Ende nicht springt. */}
      {!view.mayBet && me?.role === 'player' && (
        <div className="actions">
          <Button main busy={busy || view.phase !== 'done'} onClick={() => send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}
    </>
  );
}
