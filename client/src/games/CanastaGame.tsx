import { ArrowFatLinesDown, ArrowFatLineUp, Cards, HandArrowDown } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { canastaRank, canastaValue, isWild, type CanastaGroup, type CanastaView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Round } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { CanastaCard, CardHand, DeckBack } from './DeckCard.tsx';
import { Fly } from './Fly.tsx';
import { Seat } from './Seat.tsx';
import { fromYou, RoundNext, useRoundNote } from './TurnGame.tsx';
import { Status, useTable } from './useTable.tsx';
import { NextDeal, useTeamName } from './WattenGame.tsx';
import './cardgames.css';

const ORDER = '456789TJQKA2*3';
const place = (id: number) => ORDER.indexOf(canastaRank(id)) * 200 + id;
const sum = (cards: readonly number[]) => cards.reduce((n, c) => n + canastaValue(c), 0);

export function CanastaGame({ view }: { view: CanastaView }) {
  const { t, number } = useI18n();
  const { you, send, busy } = useTable();
  const teamName = useTeamName(view.seats);
  const [picked, setPicked] = useState<number[]>([]);
  /** Vorgemerkte Gruppen, bis die erste Meldung genug Punkte hat. */
  const [staged, setStaged] = useState<CanastaGroup[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    setPicked([]);
    setHint(null);
  }, [view.step]);
  useEffect(() => setStaged([]), [view.turn, view.deal, view.round, view.teams]);

  const mine = view.seats.find((s) => s.id === you);
  const team = view.teams[mine?.team ?? 0]!;
  const myTurn = view.turn === you;
  const deal = `${view.round}-${view.deal}`;
  const { top } = view;
  const topRank = top === null ? '' : canastaRank(top);
  const held = view.hand.filter((c) => !staged.some((g) => g.cards.includes(c)));
  const ended = useRoundNote(view, view.winners);
  const open = view.phase === 'over' || view.phase === 'done';
  const stagedSum = sum(staged.flatMap((g) => g.cards));

  /** Fügt eine Gruppe zu den vorgemerkten, gleiche Werte zusammen. */
  const merge = (group: CanastaGroup): CanastaGroup[] =>
    staged.some((g) => g.rank === group.rank)
      ? staged.map((g) => (g.rank === group.rank ? { ...g, cards: [...g.cards, ...group.cards] } : g))
      : [...staged, group];

  /** Legt die ausgewählten Karten aus. Nur wilde Karten brauchen ein Ziel. */
  const meld = (onto?: string) => {
    const rank = onto ?? canastaRank(picked.find((c) => !isWild(c)) ?? 0);
    if (!onto && picked.every(isWild)) return setHint(t('cnWildAsk'));
    const groups = merge({ rank, cards: picked });
    const enough = sum(groups.flatMap((g) => g.cards)) >= team.opening;
    if (view.phase === 'play' && enough) return void send({ type: 'meld', groups });
    setStaged(groups);
    setPicked([]);
    setHint(null);
  };

  /** Nimmt den Haufen. Ohne Auswahl sucht die App die passenden Karten in der Hand. */
  const take = () => {
    const same = held.filter((c) => canastaRank(c) === topRank);
    const wild = held.filter(isWild);
    const known = team.melds.some((m) => m.rank === topRank);
    const stagedTop = staged.find((g) => g.rank === topRank)?.cards ?? [];
    const auto = same.length >= 2 || (known && !view.frozen) ? same : same.length === 1 && !view.frozen && !team.opening ? [...same, ...wild.slice(0, 1)] : same;
    const cards = picked.length ? picked : auto;
    const rest = staged.filter((g) => g.rank !== topRank);
    void send({ type: 'take', groups: [{ rank: topRank, cards: [...stagedTop, ...cards] }, ...rest] }).then((problem) => problem && setHint(t(team.opening ? 'cnTakeOpen' : 'cnTakeNo', { n: team.opening })));
  };

  const note =
    ended ??
    (view.phase === 'over'
      ? t('cnDealOver')
      : hint ??
        (myTurn
          ? staged.length
            ? t('cnOpening', { n: stagedSum, of: team.opening })
            : t(view.phase === 'draw' ? 'cnDrawAsk' : 'cnPlayAsk')
          : null));

  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} mark={number(seat.count)} />
        ))}
      </ul>
      <section className="felt cardTable canastaTable">
        {open && view.result ? (
          <table className="canastaScore tabular">
            <thead>
              <tr>
                <td />
                {view.teams.map((_, i) => (
                  <th key={i} scope="col">{teamName(i)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(['cards', 'canastas', 'reds', 'out', 'left', 'total'] as const).map((row) => (
                <tr key={row} className={row === 'total' ? 'total' : ''}>
                  <th scope="row">{t(`cnRow.${row}`)}</th>
                  {view.result!.map((r, i) => (
                    <td key={i}>{number(r[row])}</td>
                  ))}
                </tr>
              ))}
              <tr className="total">
                <th scope="row">{t('cnRow.points')}</th>
                {view.teams.map((x, i) => (
                  <td key={i}>{number(x.points)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        ) : (
          <>
            {view.teams.map((_, i) => (i === (mine?.team ?? 0) ? null : <Melds key={i} index={i} />))}
            <div className="piles">
              <Press kind="play" data-at="pile" aria-label={t('cnStock', { n: view.stock })} disabled={busy || !myTurn || view.phase !== 'draw'} onClick={() => void send({ type: 'draw' })}>
                <DeckBack />
                <span className="pileCount small tabular">{number(view.stock)}</span>
              </Press>
              <Press
                kind="play"
                className={view.frozen ? 'frozen' : ''}
                aria-label={t('cnPile', { n: view.pile })}
                disabled={busy || !myTurn || view.phase !== 'draw' || top === null}
                onClick={take}
              >
                {top === null ? <span className="slot" /> : (
                  <Fly key={`${deal}-${top}`} from={view.pile > 1 || view.phase === 'draw' ? 'tap' : 'pile'}>
                    <CanastaCard id={top} />
                  </Fly>
                )}
                <span className="pileCount small tabular">{number(view.pile)}</span>
              </Press>
              {view.frozen && <span className="small muted">{t('cnFrozen')}</span>}
            </div>
            <Melds index={mine?.team ?? 0} own />
          </>
        )}
      </section>
      {/* Nach dem Spiel zählt nur noch die Abrechnung, die Hand steht dort als Minus. */}
      {!open && <CardHand
        deal={deal}
        size={42}
        dense={held.length > 14}
        cards={[...held].sort((a, b) => place(a) - place(b)).map((card) => ({
          slot: String(card),
          face: <CanastaCard id={card} />,
          picked: picked.includes(card),
          onClick: myTurn ? () => setPicked(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card]) : undefined,
        }))}
      />}
      <Status turn={view.turn} note={note} hints={{ illegal: hint ?? t('cnNotAllowed') }} />
      {mine && view.phase === 'over' ? (
        <NextDeal />
      ) : mine && view.phase !== 'done' ? (
        <div className="actions">
          {view.phase === 'draw' && (
            <>
              <Round icon={Cards} label={t('cnDraw')} main={myTurn} busy={busy} off={!myTurn} onClick={() => void send({ type: 'draw' })} />
              <Round icon={ArrowFatLinesDown} label={t('cnTake')} busy={busy} off={!myTurn || top === null || isWild(top) || topRank === '3'} onClick={take} />
            </>
          )}
          {((myTurn && view.phase === 'play') || team.opening > 0) && (
            <Round
              icon={ArrowFatLineUp}
              label={t(view.phase === 'play' && stagedSum + sum(picked) >= team.opening ? 'cnMeld' : 'cnStage')}
              main={view.phase === 'play' && picked.length > 1}
              busy={busy}
              off={!myTurn || picked.length === 0}
              onClick={() => meld()}
            />
          )}
          {view.phase === 'play' && (
            <Round icon={HandArrowDown} label={t('cnDiscard')} main={picked.length === 1} busy={busy} off={!myTurn || picked.length !== 1} onClick={() => void send({ type: 'discard', card: picked[0]! })} />
          )}
        </div>
      ) : null}
      <RoundNext done={view.phase === 'done'} />
    </>
  );

  /** Was eine Seite ausgelegt hat: eine Karte pro Wert mit der Anzahl. Ab sieben ist es ein Canasta. */
  function Melds({ index, own = false }: { index: number; own?: boolean }) {
    const side = view.teams[index]!;
    return (
      <div className={own ? 'melds own' : 'melds'}>
        <p className="small">
          <strong>{teamName(index)}</strong> <span className="muted tabular">{number(side.points)}{side.opening ? `, ${t('cnNeeds', { n: side.opening })}` : ''}</span>
        </p>
        <div>
          {side.reds.length > 0 && <Meld rank="3" cards={side.reds} label={t('cnReds', { n: side.reds.length })} />}
          {side.melds.map(({ rank, cards }) => (
            <Meld
              key={rank}
              rank={rank}
              cards={cards}
              label={`${rank === 'T' ? '10' : rank}, ${t(cards.length < 7 ? 'cnCount' : cards.some(isWild) ? 'cnMixed' : 'cnPure', { n: cards.length })}`}
              onClick={own && myTurn && picked.length > 0 && !team.opening && view.phase === 'play' ? () => meld(rank) : undefined}
            />
          ))}
          {own &&
            staged.map((g) => (
              <Meld
                key={`x${g.rank}`}
                rank={g.rank}
                cards={g.cards}
                waiting
                label={t('cnStaged')}
                onClick={() => (picked.length && picked.every(isWild) ? meld(g.rank) : setStaged(staged.filter((x) => x !== g)))}
              />
            ))}
        </div>
      </div>
    );
  }
}

interface MeldProps {
  rank: string;
  cards: readonly number[];
  label: string;
  waiting?: boolean;
  onClick?: (() => void) | undefined;
}
function Meld({ cards, label, waiting = false, onClick }: MeldProps) {
  const { number } = useI18n();
  const wild = cards.filter(isWild).length;
  const full = cards.length >= 7;
  return (
    <Press
      kind="play"
      className={`meld${waiting ? ' waiting' : ''}${full ? ' canasta' : ''}`}
      aria-label={label}
      disabled={!onClick}
      onClick={onClick}
    >
      <CanastaCard id={cards.find((c) => !isWild(c)) ?? cards[0]!} />
      <span className="small tabular">
        {number(cards.length)}
        {wild > 0 && <i>{'*'.repeat(wild)}</i>}
      </span>
    </Press>
  );
}
