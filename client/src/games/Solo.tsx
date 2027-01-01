import { useState } from 'react';
import type { SoloView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Seat } from './Seat.tsx';
import { useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { ChipFace } from './Chip.tsx';

const STAKES = [10, 20, 50, 100, 200, 500];

/** Einsatz und Züge für Spiele, in denen jede Person für sich spielt. */
export function useSolo<V>(view: SoloView<V>) {
  const { you, memberOf, send, busy } = useTable();
  const chips = memberOf(you)?.chips ?? 0;
  const { mine } = view;
  const [wish, setWish] = useState<number | null>(null);
  const stake = mine?.fixed ? mine.stake : (wish ?? mine?.stake ?? view.step);
  return {
    mine,
    stake,
    setStake: setWish,
    chips,
    busy,
    canBet: mine !== null && !mine.busy && !busy && chips >= stake,
    broke: mine !== null && !mine.fixed && !mine.busy && chips < view.step,
    worth: view.seats.find((s) => s.id === you)?.worth ?? 0,
    paid: view.seats.find((s) => s.id === you)?.paid ?? 0,
    play: (type: string, more: object = {}) => void send({ type, n: mine?.n, stake, ...more }),
  };
}
export type Solo = ReturnType<typeof useSolo>;

/** Die anderen: was sie gerade mitnehmen könnten oder zuletzt bekamen. */
export function SoloSeats({ view }: { view: SoloView<unknown> }) {
  const { number } = useI18n();
  const { you } = useTable();
  return (
    <ul className="members compact">
      {view.seats
        .filter((s) => s.id !== you)
        .map((seat) => (
          <Seat key={seat.id} id={seat.id} active={false}>
            <span className="muted tabular">
              {seat.busy ? '…' : seat.worth > 0 ? number(seat.worth) : seat.paid > 0 ? `+${number(seat.paid)}` : number(0)}
            </span>
          </Seat>
        ))}
    </ul>
  );
}

export function StakeBar({ solo }: { solo: Solo }) {
  const { t, number } = useI18n();
  const { mine, stake, setStake, chips } = solo;
  return (
    <div className="stakeBar" role="group" aria-label={t('betAmount')}>
      {STAKES.map((value) => (
        <Press
          kind="chip"
          key={value}
          className="chip tabular"
          aria-label={`${t('betAmount')} ${number(value)}`}
          aria-pressed={value === stake}
          disabled={!mine || mine.fixed || mine.busy || value > chips}
          onClick={() => setStake(value)}
        >
          <ChipFace value={value} />
        </Press>
      ))}
    </div>
  );
}
