import { useEffect, useState } from 'react';
import { FIVES, type FivesKind, type FivesView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Sheet } from '../ui/controls.tsx';
import { Die } from './Die.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

const UPPER = FIVES.slice(0, 6);
const LOWER = FIVES.slice(6);
const BONUS_FROM = 63;
type FivesSeat = FivesView['seats'][number];
const NONE = [false, false, false, false, false];

export function FivesGame({ view }: { view: FivesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [keep, setKeep] = useState(NONE);
  const [picked, setPicked] = useState<FivesKind | null>(null);
  const [looking, setLooking] = useState<string | null>(null);
  const mine = view.seats.find((s) => s.id === you);
  const index = view.seats.findIndex((s) => s.id === you);
  const others = index < 0 ? view.seats : [...view.seats.slice(index + 1), ...view.seats.slice(0, index)];
  const myTurn = view.turn === you;
  const done = view.phase === 'done';
  const player = memberOf(you)?.role === 'player';
  // Nach einem Wurf bleibt markiert, was liegen blieb. Die Feldwahl beginnt neu.
  useEffect(() => {
    setPicked(null);
    setKeep(view.kept);
  }, [view.round, view.turn, view.rolls]);

  const rollsLeft = view.left;
  const note = done
    ? view.winners.length === 1 && view.winners[0] === you
      ? t('youWin')
      : t('winners', { names: view.winners.map(nameOf).join(', ') })
    : myTurn && view.rolls > 0
      ? t(rollsLeft > 0 && !picked ? 'fvKeep' : 'fvPick')
      : myTurn && mine?.extra
        ? t('fvBonusRoll')
      : !mine && player
        ? t('nextRoundOnly')
        : null;
  const watched = view.seats.find((s) => s.id === looking);

  return (
    <>
      <ul className="members compact">
        {others.map((seat) => (
          <Seat
            key={seat.id}
            id={seat.id}
            active={done ? view.winners.includes(seat.id) : view.turn === seat.id}
            mark={number(seat.total)}
            onOpen={() => setLooking(seat.id)}
          />
        ))}
      </ul>
      <div className="diceRow" role="group" aria-label={t('roll')}>
        {NONE.map((_, i) => {
          const value = view.dice[i];
          const held = myTurn ? keep[i]! : view.kept[i]!;
          return (
            <Press
              kind="chip"
              key={i}
              className={held ? 'held' : ''}
              aria-pressed={held}
              aria-label={value ? String(value) : undefined}
              disabled={!myTurn || busy || !value || rollsLeft === 0}
              onClick={() => setKeep(keep.map((k, j) => (i === j ? !k : k)))}
            >
              {value ? <Rolled key={view.kept[i] ? 'held' : `${view.turn}-${view.rolls}`} value={value} /> : <span className="noDie" />}
            </Press>
          );
        })}
      </div>
      <section className="own" aria-label={t('you')}>
        <Bubble id={you} />
        {mine && (
          <Card seat={mine} options={view.options} picked={picked} onPick={(kind) => setPicked(kind === picked ? null : kind)} />
        )}
      </section>
      <Status turn={view.turn} note={note} />
      {mine && !done && (
        <div className="actions evenActions">
          <Button
            main={!picked}
            busy={busy || !myTurn || rollsLeft === 0 || (view.rolls > 0 && keep.every(Boolean))}
            onClick={() => void send({ type: 'roll', keep })}
          >
            {t('fvRoll', { n: myTurn ? rollsLeft : mine.extra ? 4 : 3 })}
          </Button>
          <Button main={picked !== null} busy={busy || !picked} onClick={() => void send({ type: 'write', kind: picked })}>
            {t('fvWrite')}
          </Button>
        </div>
      )}
      {done && player && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}
      {watched && (
        <Sheet title={`${nameOf(watched.id)}: ${number(watched.total)}`} onClose={() => setLooking(null)}>
          <Card seat={watched} options={{}} picked={null} />
        </Sheet>
      )}
    </>
  );
}

/** Neue Würfel rollen kurz aus. Liegen gebliebene bewegen sich nicht. */
function Rolled({ value }: { value: number }) {
  const { lively } = useTable();
  const [fresh] = useState(lively);
  return (
    <svg className={fresh ? 'rolled' : ''} viewBox="0 0 26 26" aria-hidden>
      <Die value={value} x={0} y={0} />
    </svg>
  );
}

interface CardProps {
  seat: FivesSeat;
  options: FivesView['options'];
  picked: FivesKind | null;
  onPick?: (kind: FivesKind) => void;
}

function Card({ seat, options, picked, onPick }: CardProps) {
  const { t, number } = useI18n();
  const row = (kind: FivesKind) => {
    const written = seat.card[kind];
    const option = options[kind];
    const upper = UPPER.indexOf(kind) + 1;
    const label = upper ? t('fvUpper', { n: upper }) : t(`fv.${kind}` as MessageKey);
    return (
      <Press
        kind="play"
        key={kind}
        className={written !== undefined ? 'written' : ''}
        aria-pressed={kind === picked}
        disabled={option === undefined}
        onClick={() => onPick?.(kind)}
      >
        <span>{label}</span>
        <span className="tabular">{written !== undefined ? number(written) : option !== undefined ? number(option) : ''}</span>
      </Press>
    );
  };
  return (
    <div className="scoreCard">
      <div>
        {UPPER.map(row)}
        <p className="small muted">
          <span>{t('fvBonus', { n: BONUS_FROM })}</span>
          <span className="tabular">{seat.bonus ? `+${number(seat.bonus)}` : `${number(seat.upper)}/${BONUS_FROM}`}</span>
        </p>
      </div>
      <div>{LOWER.map(row)}</div>
    </div>
  );
}
