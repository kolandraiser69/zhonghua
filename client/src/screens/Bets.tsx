import { ArrowLeft, X } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import {
  BET_STAKES, combined, hasDraw, LEAGUES, MAX_LEGS, MAX_STAKE, MIN_STAKE, payoutOf, SIDES,
  type BetAnswers, type BetError, type Fixture, type League, type Leg, type Rank, type Side, type Slip,
} from 'shared';
import { askBets } from '../bets.ts';
import { LANGUAGES, useI18n } from '../i18n/index.ts';
import { lobby } from '../lobby.ts';
import { play } from '../sound.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Choice, Quiet, Sheet } from '../ui/controls.tsx';
import { Loading } from '../ui/Loading.tsx';
import { Press } from '../ui/Press.tsx';
import { SettingsButton } from './Settings.tsx';
import './evening.css';
import './bets.css';

const AccountSheet = lazy(() => import('./Account.tsx').then((f) => ({ default: f.AccountSheet })));
/** Eigennamen, in jeder Sprache gleich. */
const LEAGUE_NAMES: Record<League, string> = { bundesliga: 'Bundesliga', bundesliga2: '2. Bundesliga', champions: 'Champions League', premier: 'Premier League', nfl: 'NFL' };

/** Was gerade auf dem Wettschein steht. */
type Draft = { fixture: Fixture; side: Side }[];

/** Chrome formatiert Bosnisch englisch. Kroatische Wochentage heißen gleich. */
function useFormats() {
  const { language } = useI18n();
  const { numbers } = LANGUAGES[language];
  const dates = language === 'bs' ? 'hr-HR' : numbers;
  const two = new Intl.NumberFormat(numbers, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = new Intl.DateTimeFormat(dates, { weekday: 'long', day: 'numeric', month: 'numeric' });
  const time = new Intl.DateTimeFormat(dates, { hour: '2-digit', minute: '2-digit' });
  const short = new Intl.DateTimeFormat(dates, { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
  return { odds: (n: number) => two.format(n / 100), day: (at: number) => day.format(at), time: (at: number) => time.format(at), when: (at: number) => short.format(at) };
}

export function Bets() {
  const { t, number } = useI18n();
  const [tab, setTab] = useState<'games' | 'mine' | 'ranks'>('games');
  const [mine, setMine] = useState<BetAnswers['mine'] | null>(null);
  const [error, setError] = useState<BetError | null>(null);
  const [draft, setDraft] = useState<Draft>([]);
  const [open, setOpen] = useState<'slip' | 'account' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [fresh, setFresh] = useState(0);
  const load = () =>
    void askBets('mine').then((answer) => {
      if ('error' in answer) return setError(answer.error);
      setError(null);
      setMine((old) => ({ ...answer.data, topUp: answer.data.topUp || (old?.topUp ?? 0) }));
    });
  useEffect(load, []);

  const pick = (fixture: Fixture, side: Side) => {
    setNote(null);
    setDraft((now) => {
      const rest = now.filter((d) => d.fixture.id !== fixture.id);
      if (rest.length < now.length && now.some((d) => d.fixture.id === fixture.id && d.side === side)) return rest;
      if (rest.length >= MAX_LEGS) {
        setNote(t('btMaxLegs', { n: MAX_LEGS }));
        return now;
      }
      return [...rest, { fixture, side }];
    });
  };
  const placed = (coins: number) => {
    play('chip');
    setMine((old) => old && { ...old, coins });
    setDraft([]);
    setOpen(null);
    setNote(t('btPlaced'));
    load();
  };
  return (
    <main className="screen evening bets">
      <header>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={lobby.home} />
        <SettingsButton />
      </header>
      <div className="eveningTitle">
        <h1>{t('btTitle')}</h1>
        {mine ? (
          <p className="tabular">
            <strong>{number(mine.coins)}</strong> {t('btCoins')}
          </p>
        ) : (
          <p className="muted">{t('btIntro')}</p>
        )}
        {!!mine?.topUp && <p className="small muted">{t('btTopUp', { n: number(mine.topUp) })}</p>}
      </div>
      {error && (
        <div className="betProblem">
          <p role="alert">{t(`btError.${error}`)}</p>
          {error === 'signedOut' ? (
            <Button main onClick={() => setOpen('account')}>
              {t('account')}
            </Button>
          ) : (
            error !== 'noKey' && error !== 'switchedOff' && <Button onClick={load}>{t('tryAgain')}</Button>
          )}
        </div>
      )}
      {!mine && !error && <Loading text={t('btLoading')} />}
      {mine && !error && (
        <>
          <Choice
            label={t('btView')}
            value={tab}
            onChange={(next) => {
              setNote(null);
              setTab(next);
            }}
            options={(['games', 'mine', 'ranks'] as const).map((value) => ({ value, label: t(`btTab.${value}`) }))}
          />
          {tab === 'games' && <Board key={fresh} draft={draft} onPick={pick} />}
          {tab === 'mine' && <Mine slips={mine.slips} />}
          {tab === 'ranks' && <Ranks />}
        </>
      )}
      {note && (
        <p className="eveningNews" role="status">
          {note}
        </p>
      )}
      {mine && !error && draft.length > 0 && tab === 'games' && (
        <div className="actions">
          <Button main onClick={() => setOpen('slip')}>
            {t(draft.length === 1 ? 'btOpenOne' : 'btOpen', { n: draft.length })}
          </Button>
        </div>
      )}
      {open === 'slip' && mine && (
        <SlipSheet
          draft={draft}
          coins={mine.coins}
          onDrop={(id) => {
            const rest = draft.filter((d) => d.fixture.id !== id);
            setDraft(rest);
            if (!rest.length) setOpen(null);
          }}
          onPlaced={placed}
          onStale={() => {
            setDraft([]);
            setFresh((n) => n + 1);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'account' && (
        <Suspense>
          <AccountSheet
            onClose={() => {
              setOpen(null);
              load();
            }}
          />
        </Suspense>
      )}
    </main>
  );
}

function Board({ draft, onPick }: { draft: Draft; onPick: (fixture: Fixture, side: Side) => void }) {
  const { t } = useI18n();
  const { odds, day, time, when } = useFormats();
  const [league, setLeague] = useState<League>('bundesliga');
  const [board, setBoard] = useState<BetAnswers['board'] | null>(null);
  const [error, setError] = useState<BetError | null>(null);
  useEffect(() => {
    let here = true;
    setBoard(null);
    setError(null);
    void askBets('board', { league }).then((answer) => {
      if (!here) return;
      if ('error' in answer) setError(answer.error);
      else setBoard(answer.data);
    });
    return () => void (here = false);
  }, [league]);
  const days = new Map<string, Fixture[]>();
  for (const f of board?.fixtures ?? []) days.set(day(f.startsAt), [...(days.get(day(f.startsAt)) ?? []), f]);
  return (
    <>
      <label className="field">
        <span>{t('btLeague')}</span>
        <select value={league} onChange={(event) => setLeague(event.target.value as League)}>
          {LEAGUES.map((id) => (
            <option key={id} value={id}>
              {LEAGUE_NAMES[id]}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{t(`btError.${error}`)}</p>}
      {!board && !error && <Loading text={t('btLoading')} />}
      {board?.fixtures.length === 0 && <p>{t('btNone')}</p>}
      {[...days].map(([label, fixtures]) => (
        <section key={label}>
          <h2>{label}</h2>
          <ul className="betList">
            {fixtures.map((f) => (
              <li key={f.id}>
                <span className="betTeams">
                  <span>{f.home}</span>
                  <span>{f.away}</span>
                  <span className="small muted tabular">{time(f.startsAt)}</span>
                </span>
                <span className="betSides">
                  {SIDES.filter((s) => s !== 'draw' || hasDraw(league)).map((side) => (
                    <Press
                      key={side}
                      kind="side"
                      className="betSide"
                      aria-pressed={draft.some((d) => d.fixture.id === f.id && d.side === side)}
                      aria-label={`${side === 'draw' ? t('btDraw') : f[side]}, ${odds(f.odds[side]!)}`}
                      onClick={() => onPick(f, side)}
                    >
                      <span className="small">{{ home: '1', draw: 'X', away: '2' }[side]}</span>
                      <strong className="tabular">{odds(f.odds[side]!)}</strong>
                    </Press>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {board?.updatedAt && <p className="small muted">{t('btUpdated', { when: when(board.updatedAt) })}</p>}
    </>
  );
}

function SlipSheet({ draft, coins, onDrop, onPlaced, onStale, onClose }: { draft: Draft; coins: number; onDrop: (id: string) => void; onPlaced: (coins: number) => void; onStale: () => void; onClose: () => void }) {
  const { t, number } = useI18n();
  const { odds, when } = useFormats();
  const [stake, setStake] = useState<number>(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BetError | null>(null);
  const total = combined(draft.map((d) => d.fixture.odds[d.side]!));
  const fits = Number.isSafeInteger(stake) && stake >= MIN_STAKE && stake <= Math.min(MAX_STAKE, coins);
  const send = async () => {
    setBusy(true);
    setError(null);
    const answer = await askBets('place', { stake, picks: draft.map((d) => ({ fixture: d.fixture.id, side: d.side, odds: d.fixture.odds[d.side] })) });
    setBusy(false);
    if ('data' in answer) return onPlaced(answer.data.coins);
    setError(answer.error);
    if (answer.error === 'oddsChanged' || answer.error === 'started') onStale();
  };
  return (
    <Sheet title={t('btSlip')} onClose={onClose}>
      <ul className="betLegs">
        {draft.map(({ fixture: f, side }) => (
          <li key={f.id}>
            <span className="grow">
              <strong>{side === 'draw' ? t('btDraw') : f[side]}</strong>
              <span className="small muted">
                {f.home} – {f.away}, {when(f.startsAt)}
              </span>
            </span>
            <span className="tabular">{odds(f.odds[side]!)}</span>
            <Press kind="icon" className="quiet" aria-label={t('btDrop')} onClick={() => onDrop(f.id)}>
              <X size={20} aria-hidden />
            </Press>
          </li>
        ))}
      </ul>
      {draft.length > 0 && (
        <>
          {draft.length > 1 && <p className="small muted">{t('btCombi')}</p>}
          <Choice<number> label={t('btStake')} value={stake} onChange={setStake} options={BET_STAKES.map((n) => ({ value: n, label: number(n) }))} />
          <label className="field">
            <span>{t('btOwnStake', { min: MIN_STAKE, max: number(MAX_STAKE) })}</span>
            <input type="text" inputMode="numeric" value={stake || ''} maxLength={4} autoComplete="off" onChange={(event) => setStake(Number(event.target.value.replace(/\D/g, '')))} />
          </label>
          <dl className="betSum tabular">
            <div>
              <dt>{t('btOdds')}</dt>
              <dd>{odds(total)}</dd>
            </div>
            <div>
              <dt>{t('btWin')}</dt>
              <dd>
                <strong>{number(payoutOf(stake, total))}</strong>
              </dd>
            </div>
          </dl>
          <Button main busy={busy || !fits} onClick={() => void send()}>
            {t('btPlace', { n: number(stake) })}
          </Button>
          {stake > coins && <p role="status">{t('btError.poor')}</p>}
        </>
      )}
      {error && <p role="alert">{t(`btError.${error}`)}</p>}
    </Sheet>
  );
}

function Mine({ slips }: { slips: Slip[] }) {
  const { t, number } = useI18n();
  const { odds, when } = useFormats();
  if (!slips.length) return <p>{t('btNoSlips')}</p>;
  const score = (leg: Leg) => (leg.score ? leg.score.join(':') : leg.result === 'void' ? t('btLeg.void') : when(leg.startsAt));
  return (
    <ul className="betSlips">
      {slips.map((slip) => (
        <li key={slip.id} data-state={slip.status}>
          <p className="betHead tabular">
            <strong>{t(`btStatus.${slip.status}`)}</strong>
            <span>
              {slip.status === 'open' ? t('btMaybe', { n: number(payoutOf(slip.stake, slip.odds)) }) : slip.paid > 0 ? `+${number(slip.paid)}` : `−${number(slip.stake)}`}
            </span>
          </p>
          <ul>
            {slip.legs.map((leg) => (
              <li key={leg.fixture} data-state={leg.result}>
                <span className="grow">
                  <span>{leg.side === 'draw' ? t('btDraw') : leg[leg.side]}</span>
                  <span className="small muted">
                    {leg.home} – {leg.away}
                  </span>
                </span>
                <span className="small tabular">
                  {score(leg)}
                  {(leg.result === 'won' || leg.result === 'lost') && <span className="muted">{t(`btLeg.${leg.result}`)}</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="small muted tabular">{t('btLine', { stake: number(slip.stake), odds: odds(slip.odds) })}</p>
        </li>
      ))}
    </ul>
  );
}

function Ranks() {
  const { t, number } = useI18n();
  const [ranks, setRanks] = useState<Rank[] | null>(null);
  const [error, setError] = useState<BetError | null>(null);
  useEffect(() => {
    void askBets('ranks').then((answer) => ('error' in answer ? setError(answer.error) : setRanks(answer.data.ranks)));
  }, []);
  if (error) return <p role="alert">{t(`btError.${error}`)}</p>;
  if (!ranks) return <Loading text={t('btLoading')} />;
  return (
    <>
      <ol className="betRanks">
        {ranks.map((r) => (
          <li key={r.id}>
            <span className="muted tabular">{1 + ranks.filter((other) => other.coins > r.coins).length}</span>
            <Avatar seed={r.avatar} size={40} />
            <span className={r.you ? 'grow you' : 'grow'}>{r.you ? t('you') : r.name}</span>
            <span className="tabular">{number(r.coins)}</span>
          </li>
        ))}
      </ol>
      <p className="small muted">{t('btRanksText')}</p>
    </>
  );
}
