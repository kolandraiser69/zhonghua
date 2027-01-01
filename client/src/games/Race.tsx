import { useEffect, useRef } from 'react';
import { raceProgress, type RaceView } from 'shared';
import { calm } from '../theme.ts';
import { useI18n } from '../i18n/index.ts';
import { serverNow } from '../lobby.ts';
import { BetControls, BetSeats, useBets } from './Bets.tsx';
import { SHAPES } from './chessPieces.tsx';
import { Press } from '../ui/Press.tsx';
import { ChipStack } from './Chip.tsx';

/** Farbe und Schriftfarbe pro Startnummer. */
const COLORS = [
  ['var(--red)', 'var(--piece)'],
  ['var(--blue)', 'var(--piece)'],
  ['var(--green)', 'var(--piece)'],
  ['var(--yellow)', 'var(--ink)'],
  ['var(--piece)', 'var(--ink)'],
  ['var(--ink)', 'var(--piece)'],
] as const;

/** Unser Schachspringer als Rennpferd, mit Startnummer. */
function Horse({ index }: { index: number }) {
  const [fill, text] = COLORS[index]!;
  return (
    <svg viewBox="0 0 45 45" aria-hidden>
      <path
        transform="translate(45 0) scale(-1 1)"
        d={SHAPES.n.body}
        fill={fill}
        stroke={index === 4 ? 'var(--ink)' : 'var(--piece)'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <text x="20" y="33" textAnchor="middle" fontSize="15" fontWeight="600" fill={text}>
        {index + 1}
      </text>
    </svg>
  );
}

export function Race({ view }: { view: RaceView }) {
  const { t, number } = useI18n();
  const bets = useBets(view);
  const track = useTrack(view);
  const { runs, horses } = view;
  const places = runs && [...runs.keys()].sort((a, b) => runs[a]!.finish - runs[b]!.finish);
  const done = view.phase === 'done';

  return (
    <>
      <BetSeats view={view} />
      <section className="lanes" ref={track} aria-label={t('game.race')}>
        {horses.map((horse, i) => (
          <Press
            kind="play"
            key={i}
            className={`lane${done && places?.[0] === i ? ' first' : ''}`}
            aria-pressed={bets.spot === i}
            disabled={!view.mayBet}
            onClick={() => bets.select(i)}
          >
            <span className="runner">
              <Horse index={i} />
            </span>
            <span className={view.phase === 'run' ? 'horse muted' : 'horse'}>
              {done && places ? `${places.indexOf(i) + 1}. ` : ''}
              {horse.name}
            </span>
            {bets.bets[i]! > 0 && (
              <strong className="wager tabular">
                <ChipStack amount={bets.bets[i]!} />
                {number(bets.bets[i]!)}
              </strong>
            )}
            <span className="odds muted tabular">× {number(horse.odds)}</span>
          </Press>
        ))}
      </section>
      <BetControls
        view={view}
        bets={bets}
        note={
          view.phase === 'run'
            ? t('raceRunning')
            : done && places
              ? raceNote(t('raceWins', { name: horses[places[0]!]!.name }), bets.change, number)
              : null
        }
      />
    </>
  );
}

const raceNote = (text: string, change: number, number: (n: number) => string): string =>
  change === 0 ? text : `${text} (${change > 0 ? '+' : ''}${number(change)})`;

/** Bewegt die Pferde nach der Serverzeit, damit alle dasselbe Rennen sehen. */
function useTrack({ runs, startsAt, phase }: RaceView) {
  const track = useRef<HTMLElement>(null);
  useEffect(() => {
    const runners = [...(track.current?.querySelectorAll<HTMLElement>('.runner') ?? [])];
    const still = calm();
    const place = (elapsed: number) =>
      runners.forEach((runner, i) => {
        const run = runs?.[i];
        const at = run ? raceProgress(run, elapsed) : 0;
        const length = runner.parentElement!.clientWidth - runner.clientWidth;
        const galloping = !still && run && elapsed > 0 && elapsed < run.finish;
        const beat = galloping ? Math.sin(elapsed / 62 + i) : 0;
        runner.style.transform = `translate(${at * length}px, ${-Math.abs(beat) * 3}px) rotate(${beat * 5}deg)`;
      });
    if (phase !== 'run' || startsAt === null) {
      // Nach dem Rennen stehen alle wieder links, damit Namen und Plätze lesbar sind.
      place(0);
      return;
    }
    let frame = 0;
    const tick = () => {
      place(serverNow() - startsAt);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [runs, startsAt, phase]);
  return track;
}
