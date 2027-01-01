import { Fingerprint, Notebook } from '@phosphor-icons/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  JADE_CARDS, JADE_LANES, JADE_PLACES, JADE_SPOTS, JADE_TOOLS, JADE_WHO, jadeReach,
  type JadeCard, type JadeMarks, type JadePlace, type JadeTip, type JadeTool, type JadeView, type JadeWho,
} from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { JadeArt } from './JadeArt.tsx';
import { PointBoard } from './PointBoard.tsx';
import { fromYou } from './TurnGame.tsx';
import { Seat } from './Seat.tsx';
import { useDraft } from './useDraft.ts';
import { Status, useTable } from './useTable.tsx';

const GROUPS: [MessageKey, readonly JadeCard[]][] = [['jdWho', JADE_WHO], ['jdTool', JADE_TOOLS], ['jdPlace', JADE_PLACES]];
const WIDE = matchMedia('(min-width: 1000px)');
const useWide = () => useSyncExternalStore((change) => (WIDE.addEventListener('change', change), () => WIDE.removeEventListener('change', change)), () => WIDE.matches);
type Mark = 'x' | 'o' | '?' | ' ';

/** Was sicher ist: eigene und offene Karten, was gezeigt wurde und wer nichts zeigen konnte. */
function knownMarks(view: JadeView, you: string): Map<string, Mark> {
  const facts = new Map<string, Mark>();
  if (!view.mine) return facts;
  const set = (id: string, card: JadeCard, mark: Mark) => facts.set(`${id} ${card}`, mark);
  for (const entry of view.log) if (entry.kind === 'ask') for (const id of entry.passed) for (const card of [entry.who, entry.tool, entry.place]) set(id, card, 'x');
  const owned = [
    ...view.mine.hand.map((card) => ({ card, owner: you })),
    ...view.open.map((card) => ({ card, owner: '' })),
    ...view.mine.seen.map(({ card, from }) => ({ card, owner: from })),
  ];
  for (const { card, owner } of owned) for (const s of view.seats) set(s.id, card, s.id === owner ? 'o' : 'x');
  for (const card of JADE_CARDS) if (!view.mine.hand.includes(card)) set(you, card, 'x');
  return facts;
}

export function JadeGame({ view }: { view: JadeView }) {
  const { you } = useTable();
  return <Market key={`${view.round}:${you}`} view={view} />;
}

function Market({ view }: { view: JadeView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const wide = useWide();
  const [place, setPlace] = useState<JadePlace | null>(null);
  const [open, setOpen] = useState<'ask' | 'accuse' | 'notes' | null>(null);
  const [card, setCard] = useState<JadeCard | null>(null);
  const [marks, setMarks] = useState<JadeMarks>(view.mine?.marks ?? {});
  const here = Object.fromEntries(Object.entries(marks).filter(([id]) => view.seats.some((s) => s.id === id)));
  useDraft(view.mine && view.phase === 'play' ? { type: 'notes', marks: here } : null, 250);

  const me = view.seats.find((s) => s.id === you);
  const mine = view.mine;
  const myTurn = view.turn === you;
  const asking = myTurn && view.step === 'ask';
  const showing = view.shower === you;
  const last = view.log.at(-1);
  const choices = mine?.choices ?? [];
  useEffect(() => {
    setPlace(null);
    setOpen((now) => (now === 'notes' ? now : null));
  }, [view.turn, view.step]);
  useEffect(() => setCard(choices.length === 1 ? choices[0]! : null), [showing, last?.n]);

  const name = (c: JadeCard) => t(`jdCard.${c}`);
  const facts = knownMarks(view, you);
  const reach = asking && me ? jadeReach(me.at) : [];
  const shown = mine?.seen.find((s) => s.n === last?.n);
  const tip = last && `${name(last.who)}, ${name(last.tool)}, ${name(last.place)}`;

  const note = view.phase === 'done'
    ? view.winner === you
      ? t('youWin')
      : view.winner
        ? t('wins', { name: nameOf(view.winner) })
        : t('jdNobody')
    : showing
      ? t('jdShowHint', { name: nameOf(last!.by) })
      : asking
        ? t(place ? 'jdAskHint' : 'jdGoHint')
        : view.step === 'show' && last
          ? t('jdMustShow', { name: nameOf(view.shower!) })
          : myTurn
            ? t('jdAfter')
            : me?.out
              ? t('jdOut')
              : !me && memberOf(you)?.role === 'player'
                ? t('nextRoundOnly')
                : null;

  const notes = mine && <Notes view={view} marks={here} facts={facts} onChange={setMarks} />;
  return (
    <>
      <ul className="members compact">
        {fromYou(view.seats, you).filter((s) => s.id !== you).map((s) => (
          <Seat key={s.id} id={s.id} active={view.phase === 'done' ? view.winner === s.id : (view.shower ?? view.turn) === s.id} faded={s.out} mark={number(s.count)}>
            {s.out && <span className="small muted">{t('jdOutShort')}</span>}
          </Seat>
        ))}
      </ul>
      <div className={wide && notes ? 'jadeStage withNotes' : 'jadeStage'}>
        <div className="jadeTable">
          {view.solution ? (
            <div className="jadeSolution">
              <p className="muted">{t('jdSolution')}</p>
              <Cards cards={[view.solution.who, view.solution.tool, view.solution.place]} />
            </div>
          ) : (
            <PointBoard
              className="jadeMap"
              label={t('jdMap')}
              box={[0, 0, 100, 86]}
              size={17}
              points={JADE_PLACES.map((id) => {
                const guests = view.seats.filter((s) => s.at === id);
                const can = reach.includes(id);
                return {
                  id,
                  x: JADE_SPOTS[id][0],
                  y: JADE_SPOTS[id][1],
                  className: `jadeSpot${can ? ' can' : ''}`,
                  selected: place === id,
                  label: [name(id), ...guests.map((s) => nameOf(s.id))].join(', '),
                  onClick: can ? () => setPlace(id) : undefined,
                  children: (
                    <>
                      <JadeArt card={id} />
                      <span className="spotName">{name(id)}</span>
                      {guests.length > 0 && (
                        <span className="guests">
                          {guests.map((s) => (
                            <Avatar key={s.id} seed={memberOf(s.id)?.avatar ?? 'leer'} size={22} />
                          ))}
                        </span>
                      )}
                    </>
                  ),
                };
              })}
            >
              {JADE_LANES.map(([a, b]) => (
                <line key={a + b} className="jadeLane" x1={JADE_SPOTS[a][0]} y1={JADE_SPOTS[a][1]} x2={JADE_SPOTS[b][0]} y2={JADE_SPOTS[b][1]} />
              ))}
            </PointBoard>
          )}
          {last && view.phase === 'play' && (
            <p className="jadeLast small">
              <strong>{t(last.kind === 'ask' ? 'jdAsked' : 'jdAccused', { name: nameOf(last.by) })}</strong> {tip}
              {view.step !== 'show' && last.kind === 'ask' && <span className="muted"> {last.shower ? t('jdShowed', { name: nameOf(last.shower) }) : t('jdNone')}</span>}
            </p>
          )}
        </div>
        {wide && notes && <aside className="jadeNotes">{notes}</aside>}
      </div>
      <Status turn={view.turn} note={note} />
      <section className="own jadeHand" aria-label={t('jdHand')}>
        {shown && myTurn && view.step === 'after' ? (
          <div className="jadeShown">
            <p>{t('jdShownBy', { name: nameOf(shown.from) })}</p>
            <Cards cards={[shown.card]} />
          </div>
        ) : (
          mine && <Cards cards={mine.hand} {...(showing ? { allowed: choices, chosen: card, onPick: setCard } : {})} />
        )}
        {view.open.length > 0 && !shown && (
          <p className="small muted">
            {t('jdOpen')} {view.open.map(name).join(', ')}
          </p>
        )}
      </section>
      {view.phase === 'done' ? (
        memberOf(you)?.role === 'player' && (
          <div className="actions">
            <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
              {t('jdNext')}
            </Button>
          </div>
        )
      ) : mine ? (
        <div className="actions">
          {showing ? (
            <Button main busy={busy || !card} onClick={() => card && void send({ type: 'show', card })}>
              {t('jdShow')}
            </Button>
          ) : myTurn && view.step === 'after' ? (
            <Button main busy={busy} onClick={() => void send({ type: 'end' })}>
              {t('jdEnd')}
            </Button>
          ) : (
            <Button main busy={busy || !asking || !place} onClick={() => setOpen('ask')}>
              {t('jdAsk')}
            </Button>
          )}
          <Round icon={Fingerprint} label={t('jdAccuse')} off={!myTurn || view.step === 'show'} onClick={() => setOpen('accuse')} />
          {!wide && <Round icon={Notebook} label={t('jdNotes')} onClick={() => setOpen('notes')} />}
        </div>
      ) : null}
      {open === 'ask' && place && <TipSheet place={place} facts={facts} view={view} onClose={() => setOpen(null)} />}
      {open === 'accuse' && <TipSheet facts={facts} view={view} onClose={() => setOpen(null)} />}
      {open === 'notes' && !wide && (
        <Sheet title={t('jdNotes')} onClose={() => setOpen(null)}>
          {notes}
        </Sheet>
      )}
    </>
  );
}

interface CardsProps {
  cards: JadeCard[];
  allowed?: JadeCard[];
  chosen?: JadeCard | null;
  onPick?: (card: JadeCard) => void;
}
function Cards({ cards, allowed, chosen, onPick }: CardsProps) {
  const { t } = useI18n();
  return (
    <ul className="jadeCards">
      {cards.map((card) => {
        const face = (
          <>
            <JadeArt card={card} />
            <span>{t(`jdCard.${card}`)}</span>
          </>
        );
        return (
          <li key={card}>
            {onPick ? (
              <Press kind="play" className="jadeCard" aria-pressed={chosen === card} disabled={!allowed?.includes(card)} onClick={() => onPick(card)}>
                {face}
              </Press>
            ) : (
              <span className="jadeCard">{face}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Ohne `place` ist es die Anklage: Dann gehört auch der Ort dazu, und ein Irrtum kostet das Spiel. */
function TipSheet({ place, facts, view, onClose }: { place?: JadePlace; facts: Map<string, Mark>; view: JadeView; onClose: () => void }) {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [who, setWho] = useState<JadeWho | null>(null);
  const [tool, setTool] = useState<JadeTool | null>(null);
  const [spot, setSpot] = useState<JadePlace | null>(place ?? null);
  /** Diese Karte hat sicher jemand oder sie liegt offen. */
  const ruledOut = (card: JadeCard) => view.open.includes(card) || view.seats.some((s) => facts.get(`${s.id} ${card}`) === 'o');
  const pick = <T extends JadeCard>(label: MessageKey, cards: readonly T[], value: T | null, set: (card: T) => void) => (
    <fieldset className="tipRow">
      <legend>{t(label)}</legend>
      {cards.map((card) => (
        <Press key={card} kind="play" className={`jadeCard${ruledOut(card) ? ' known' : ''}`} aria-pressed={value === card} onClick={() => set(card)}>
          <JadeArt card={card} />
          <span>{t(`jdCard.${card}`)}</span>
        </Press>
      ))}
    </fieldset>
  );
  const ready = who && tool && spot;
  return (
    <Sheet title={place ? t('jdAskAt', { place: t(`jdCard.${place}`) }) : t('jdAccuse')} onClose={onClose}>
      <p>{t(place ? 'jdAskText' : 'jdAccuseText')}</p>
      {pick('jdWho', JADE_WHO, who, setWho)}
      {pick('jdTool', JADE_TOOLS, tool, setTool)}
      {!place && pick('jdPlace', JADE_PLACES, spot, setSpot)}
      <div className="tipSend">
        <Button
          main
          busy={busy || !ready}
          onClick={() => {
            if (!ready) return;
            const tip: JadeTip = { who, tool, place: spot };
            void send({ type: place ? 'ask' : 'accuse', ...tip });
            onClose();
          }}
        >
          {t(place ? 'jdAsk' : 'jdAccuse')}
        </Button>
      </div>
    </Sheet>
  );
}

const NEXT: Record<Mark, Mark> = { ' ': 'x', x: '?', '?': 'o', o: ' ' };
const SIGN: Record<Mark, string> = { ' ': '', x: '×', '?': '?', o: '●' };
const MEANS: Record<Mark, MessageKey> = { ' ': 'jdMark.none', x: 'jdMark.no', '?': 'jdMark.maybe', o: 'jdMark.yes' };

function Notes({ view, marks, facts, onChange }: { view: JadeView; marks: JadeMarks; facts: Map<string, Mark>; onChange: (marks: JadeMarks) => void }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf } = useTable();
  const people = [...view.seats.filter((s) => s.id === you), ...fromYou(view.seats, you).filter((s) => s.id !== you)];
  const empty = ' '.repeat(JADE_CARDS.length);
  const own = (id: string, i: number) => ((marks[id] ?? empty)[i] ?? ' ') as Mark;
  const tap = (id: string, i: number) => {
    const row = marks[id] ?? empty;
    onChange({ ...marks, [id]: row.slice(0, i) + NEXT[own(id, i)] + row.slice(i + 1) });
  };
  return (
    <div className="jadePad">
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="small muted">{t('jdLegend')}</span>
            </th>
            {people.map((s) => (
              <th key={s.id} scope="col">
                <Avatar seed={memberOf(s.id)?.avatar ?? 'leer'} size={28} />
                <span className="padName">{nameOf(s.id)}</span>
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map(([label, cards]) => (
          <tbody key={label}>
            <tr className="padGroup">
              <th scope="rowgroup" colSpan={people.length + 1}>
                {t(label)}
              </th>
            </tr>
            {cards.map((card) => {
              const i = JADE_CARDS.indexOf(card);
              const known = view.open.includes(card) || people.some((s) => facts.get(`${s.id} ${card}`) === 'o');
              return (
                <tr key={card} className={known ? 'known' : ''}>
                  <th scope="row">{t(`jdCard.${card}`)}</th>
                  {people.map((s) => {
                    const sure = facts.get(`${s.id} ${card}`);
                    const mark = sure ?? own(s.id, i);
                    return (
                      <td key={s.id}>
                        <Press kind="field" className={sure ? 'padCell sure' : 'padCell'} disabled={!!sure} aria-label={`${nameOf(s.id)}, ${t(`jdCard.${card}`)}: ${t(MEANS[mark])}`} onClick={() => tap(s.id, i)}>
                          {SIGN[mark]}
                        </Press>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
      {view.log.length > 0 && (
        <>
          <h3>{t('jdLog')}</h3>
          <ol className="jadeLog small">
            {[...view.log].reverse().map((entry) => {
              const seen = view.mine?.seen.find((s) => s.n === entry.n);
              return (
                <li key={entry.n}>
                  <strong>{t(entry.kind === 'ask' ? 'jdAsked' : 'jdAccused', { name: nameOf(entry.by) })}</strong>{' '}
                  {[entry.who, entry.tool, entry.place].map((c) => t(`jdCard.${c}`)).join(', ')}.{' '}
                  <span className="muted">
                    {entry.kind === 'accuse' ? t('jdWrong') : entry.shower ? t('jdShowed', { name: nameOf(entry.shower) }) : t('jdNone')}
                    {seen && ` (${t(`jdCard.${seen.card}`)})`}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
