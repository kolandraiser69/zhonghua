import type { BaccaratView, Card } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { BetControls, BetSeats, useBets } from './Bets.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { Press } from '../ui/Press.tsx';
import { ChipStack } from './Chip.tsx';

const SPOTS = [
  { key: 'bacPlayer', odds: '1:1', hint: null },
  { key: 'bacBank', odds: '1:1', hint: 'bacSix' },
  { key: 'bacTie', odds: '8:1', hint: null },
] as const;
const WINS = { player: 'bacPlayerWins', bank: 'bacBankWins', tie: 'bacTie' } as const;

const points = (cards: Card[]): number =>
  cards.reduce((n, c) => n + (c[0] === 'A' ? 1 : 'TJQK'.includes(c[0]!) ? 0 : Number(c[0])), 0) % 10;

export function Baccarat({ view }: { view: BaccaratView }) {
  const { t, number } = useI18n();
  const bets = useBets(view);
  return (
    <>
      <BetSeats view={view} />
      <section className="felt">
        <div className="versus">
          {(['player', 'bank'] as const).map((side, s) => (
            <div key={side} className={view.outcome && view.outcome !== side && view.outcome !== 'tie' ? 'idle' : ''}>
              <div className="cards">
                {view[side].length === 0 && [0, 1].map((i) => <span key={i} className="slot" />)}
                {view[side].map((card, i) => (
                  // Abwechselnd Spieler und Bank, dann die dritten Karten.
                  <PlayingCard key={`${view.round}-${i}`} card={card} order={dealOrder(view, s, i) * 5} />
                ))}
              </div>
              <p className="tabular">
                {t(SPOTS[s]!.key)} {view.outcome && <strong>{points(view[side])}</strong>}
              </p>
            </div>
          ))}
        </div>
        {view.outcome && <h2>{t(WINS[view.outcome])}</h2>}
      </section>
      <div className="spots" role="group" aria-label={t('betAmount')}>
        {SPOTS.map(({ key, odds, hint }, i) => (
          <Press
            kind="play"
            key={key}
            className="spot"
            aria-pressed={bets.spot === i}
            disabled={!view.mayBet}
            onClick={() => bets.select(i)}
          >
            <span>{t(key)}</span>
            <span className="small muted tabular">{hint ? t(hint) : odds}</span>
            <strong className="tabular">
              <ChipStack amount={bets.bets[i] ?? 0} />
              {bets.bets[i] ? number(bets.bets[i]) : ''}
            </strong>
          </Press>
        ))}
      </div>
      <BetControls view={view} bets={bets} note={null} />
    </>
  );
}

function dealOrder(view: BaccaratView, side: number, index: number): number {
  if (index < 2) return index * 2 + side;
  return side === 1 && view.player.length === 3 ? 5 : 4;
}
