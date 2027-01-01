import { ArrowLeft, Eye, SignOut, SlidersHorizontal, UserPlus } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { EVENT_CHESS, EVENT_MIN, swissAdvice, swissLimit, type EventAction, type EventMatchView, type EventView, type Profile } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { useI18n } from '../i18n/index.ts';
import { evenings, useLobby, type Problem } from '../lobby.ts';
import { useProfile } from '../profile.ts';
import { play } from '../sound.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Choice, Confirm, Quiet, Round, Sheet } from '../ui/controls.tsx';
import { Loading } from '../ui/Loading.tsx';
import { Press } from '../ui/Press.tsx';
import { useWhen } from './Evenings.tsx';
import { SettingsButton } from './Settings.tsx';
import { Frame, ProfileForm } from './Simple.tsx';
import { useInvite } from './useInvite.ts';
import './evening.css';

type Open = 'start' | 'manage' | 'leave' | 'cancel' | 'finish' | { match: string } | { remove: string } | null;
type Run = (answer: Promise<Problem | null>) => void;

const nameIn = (event: EventView, t: ReturnType<typeof useI18n>['t']) => (id: string | null) => {
  const player = event.players.find((p) => p.id === id);
  return player ? player.name || t('evGone') : '';
};
const isOpen = (m: EventMatchView) => m.state === 'ready' || m.state === 'live';

/** Kann jetzt noch jemand dazukommen? Im Baum nur auf ein Freilos, aus dem noch nicht weitergespielt wurde. */
function mayJoin({ status, mode, rounds, totalRounds }: EventView): boolean {
  if (status !== 'running') return status === 'planned';
  if (mode === 'open') return true;
  if (mode === 'swiss') return rounds.length < totalRounds;
  return !!rounds[0]?.some((m, i) => {
    const next = rounds[1]?.[i >> 1];
    return m.how === 'bye' && !!next && (next.state === 'open' || next.state === 'ready');
  });
}

export function Evening() {
  const { t } = useI18n();
  const { event, eventProblem, waiting } = useLobby();
  if (event) return <Page event={event} />;
  return (
    <Frame
      nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={evenings.browse} />}
      actions={
        eventProblem && (
          <Button main onClick={evenings.browse}>
            {t('evTitle')}
          </Button>
        )
      }
    >
      {eventProblem ? <h1>{t(`error.${eventProblem}`)}</h1> : <Loading text={t(waiting ? 'waking' : 'evLoading')} />}
    </Frame>
  );
}

function Page({ event }: { event: EventView }) {
  const { t } = useI18n();
  const { connected } = useLobby();
  const when = useWhen();
  const profile = useProfile();
  const [open, setOpen] = useState<Open>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  /** Wer noch keinen Namen hat, gibt ihn erst ein. */
  const [naming, setNaming] = useState<{ send: (profile: Profile) => Promise<Problem | null> } | null>(null);
  const [invite, invited] = useInvite(event.code);
  const close = () => setOpen(null);
  const name = nameIn(event, t);

  const you = event.players.find((p) => p.id === event.youId && !p.out);
  const people = event.players.filter((p) => !p.out);
  const all = event.rounds.flat();
  const mine = you && all.find((m) => isOpen(m) && (m.a === you.id || m.b === you.id));
  const winner = event.status === 'done' ? event.table.find((r) => r.place === 1) : undefined;
  const winners = event.table.filter((r) => r.place === 1);

  // Ein Ton, wenn das eigene Spiel bereit ist. Zu sehen ist es gleichzeitig.
  const ready = mine?.id;
  const before = useRef(ready);
  useEffect(() => {
    if (ready && before.current !== ready) play('turn');
    before.current = ready;
  }, [ready]);

  const run: Run = (answer) => {
    setBusy(true);
    setProblem(null);
    void answer.then((result) => {
      setBusy(false);
      setProblem(result);
    });
  };
  const named = (send: (profile: Profile) => Promise<Problem | null>) => (profile.name ? run(send(profile)) : setNaming({ send }));
  const act = (action: EventAction) => run(evenings.act(action));
  const sit = (match: string | null) => named((who) => evenings.sit(match, who));
  const join = () => named(evenings.join);

  if (naming) {
    return (
      <ProfileForm
        title={event.title}
        action={t('next')}
        onBack={() => setNaming(null)}
        send={async (who) => {
          const result = await naming.send(who);
          if (!result) setNaming(null);
          return result;
        }}
      />
    );
  }

  const canJoin = !you && mayJoin(event);
  const left = (event.rounds.at(-1) ?? []).filter((m) => m.state !== 'done').length;
  const main =
    event.status === 'planned' && event.manages
      ? { label: t('evStart'), run: () => setOpen('start') }
      : mine
        ? { label: t('evSit'), run: () => sit(mine.id) }
        : event.mode === 'open' && event.status === 'running' && you
          ? { label: t('evSit'), run: () => sit(null) }
          : event.canNext && event.manages
            ? { label: t('evNext'), run: () => act({ type: 'next' }) }
            : canJoin
              ? { label: t('evJoin'), run: join }
              : null;

  const news = () => {
    if (event.status === 'planned') return you ? t('evYouIn') : t('evPlanned');
    if (event.status === 'done') return '';
    if (mine) return t('evYouPlay', { name: name(mine.a === you!.id ? mine.b : mine.a) });
    if (event.mode === 'open') return t('evOpenNow');
    if (event.canNext) return event.manages ? t('evNextReady') : t('evNextWait', { name: event.hostName });
    if (you && event.rounds.at(-1)?.some((m) => m.how === 'bye' && m.a === you.id) && event.mode === 'swiss') return t('evBye');
    if (you && event.mode === 'knockout') {
      const lost = event.table.find((r) => r.id === you.id)?.place;
      return t(lost ? 'evLost' : 'evWaitNext');
    }
    return left ? t('evLeft', { n: left }) : '';
  };
  const note = !connected ? t('reconnecting') : problem ? t(`error.${problem}`) : invited || news();
  const shown = typeof open === 'object' && open && 'match' in open ? all.find((m) => m.id === open.match) : undefined;
  const removing = typeof open === 'object' && open && 'remove' in open ? open.remove : null;

  return (
    <main className={`screen evening ${event.mode}`}>
      <header>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={evenings.browse} />
        <Press kind="side" className="quiet invite" onClick={() => void invite()}>
          <UserPlus size={22} aria-hidden />
          {t('invite')} <span className="code">{event.code}</span>
        </Press>
        <SettingsButton />
      </header>

      <div className="eveningTitle">
        {winner ? (
          <>
            <span className="eveningWinners">
              {winners.map((w) => (
                <Avatar key={w.id} seed={event.players.find((p) => p.id === w.id)?.avatar ?? ''} size={96} />
              ))}
            </span>
            <h1>{t('wins', { name: winners.map((w) => name(w.id)).join(', ') })}</h1>
            <p className="muted">{event.title}</p>
          </>
        ) : (
          <>
            <GamePiece game={event.game} />
            <h1>{event.title}</h1>
          </>
        )}
        <p className="muted">
          <Terms event={event} />
        </p>
        <p className="muted tabular">
          {when(event.startsAt)}
          {event.hostName && `, ${t('evBy', { name: event.hostName })}`}
        </p>
      </div>

      <p className="eveningNews" role="status">
        {note}
      </p>

      <Standing event={event} onOpen={(match) => setOpen({ match })} />

      {event.status !== 'done' && (event.status === 'planned' || event.mode === 'open') && (
        <section>
          <h2>{t('evPeople', { n: people.length })}</h2>
          <ul className="eveningPeople">
            {people.map((p) => (
              <li key={p.id}>
                <Avatar seed={p.avatar} size={48} />
                <span>{p.id === event.youId ? t('you') : p.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="actions">
        {event.manages && <Round icon={SlidersHorizontal} label={t('evManage')} onClick={() => setOpen('manage')} />}
        {main && (
          <Button main busy={busy} onClick={main.run}>
            {main.label}
          </Button>
        )}
        {canJoin && main && main.run !== join && <Round icon={UserPlus} label={t('evJoin')} onClick={join} />}
        {you && event.status !== 'done' && <Round icon={SignOut} label={t('evLeave')} onClick={() => setOpen('leave')} />}
      </div>

      {open === 'start' && <StartSheet event={event} onStart={(rounds) => act({ type: 'start', rounds })} onClose={close} />}
      {open === 'manage' && (
        <Sheet title={t('evManage')} onClose={close}>
          {event.status !== 'done' && people.length > 0 && (
            <div>
              <h2>{t('evRemove')}</h2>
              {people.map((p) => (
                <Press kind="side" key={p.id} className="choice" onClick={() => setOpen({ remove: p.id })}>
                  <Avatar seed={p.avatar} size={32} />
                  <span className="grow">{p.id === event.youId ? t('you') : p.name}</span>
                </Press>
              ))}
            </div>
          )}
          {event.status === 'running' && <Button onClick={() => setOpen('finish')}>{t('evFinish')}</Button>}
          <Button onClick={() => setOpen('cancel')}>{t('evCancel')}</Button>
        </Sheet>
      )}
      {open === 'finish' && <Confirm title={t('evFinish')} text={t('evFinishText')} action={t('evFinish')} onConfirm={() => act({ type: 'finish' })} onClose={close} />}
      {open === 'cancel' && <Confirm title={t('evCancel')} text={t('evCancelText')} action={t('evCancel')} onConfirm={() => act({ type: 'cancel' })} onClose={close} />}
      {open === 'leave' && (
        <Confirm
          title={t('evLeave')}
          text={t(event.status === 'planned' || event.mode === 'open' ? 'evLeaveText' : 'evLeaveCup')}
          action={t('evLeave')}
          onConfirm={() => run(evenings.leave())}
          onClose={close}
        />
      )}
      {removing && (
        <Confirm
          title={t('evRemoveOne', { name: name(removing) })}
          text={t(event.status === 'running' && event.mode !== 'open' ? 'evRemoveCup' : 'evRemoveText')}
          action={t('evRemove')}
          onConfirm={() => act({ type: 'remove', player: removing })}
          onClose={close}
        />
      )}
      {shown && <MatchSheet event={event} match={shown} act={act} sit={sit} onClose={close} />}
    </main>
  );
}

/** Spiel, Einstellung und Art in einer Zeile. */
function Terms({ event }: { event: EventView }) {
  const { t } = useI18n();
  const { game, mode, setting } = event;
  const extra = game === 'chess' && setting ? ` ${setting} + ${EVENT_CHESS[setting as keyof typeof EVENT_CHESS]}` : game === 'go' && setting ? ` ${setting} × ${setting}` : '';
  return mode === 'open' ? t('evMode.open') : `${t(`game.${game}`)}${extra}, ${t(`evMode.${mode}`)}`;
}

function StartSheet({ event, onStart, onClose }: { event: EventView; onStart: (rounds: number) => void; onClose: () => void }) {
  const { t } = useI18n();
  const n = event.players.length;
  const [rounds, setRounds] = useState(() => swissAdvice(n));
  const enough = n >= EVENT_MIN[event.mode];
  const picked = Math.min(rounds, swissLimit(n));
  return (
    <Sheet title={t('evStart')} onClose={onClose}>
      <p>{enough ? t(`evStartText.${event.mode}`, { n }) : t('evTooFew', { n: EVENT_MIN[event.mode] })}</p>
      {enough && event.mode === 'swiss' && (
        <>
          <Choice label={t('evRounds')} value={picked} options={Array.from({ length: swissLimit(n) }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} onChange={setRounds} />
          <p className="small muted">{t('evRoundsText', { n: swissAdvice(n) })}</p>
        </>
      )}
      {enough && (
        <Button
          main
          onClick={() => {
            onStart(picked);
            onClose();
          }}
        >
          {t('evStart')}
        </Button>
      )}
    </Sheet>
  );
}

interface MatchSheetProps {
  event: EventView;
  match: EventMatchView;
  act: (action: EventAction) => void;
  sit: (match: string) => void;
  onClose: () => void;
}

/** Ein Spiel: zusehen, und für die Leitung das Ergebnis eintragen. */
function MatchSheet({ event, match, act, sit, onClose }: MatchSheetProps) {
  const { t } = useI18n();
  const name = nameIn(event, t);
  const [result, setResult] = useState('');
  const plays = event.youId === match.a || event.youId === match.b;
  const stillIn = [match.a, match.b].every((id) => event.players.some((p) => p.id === id && !p.out));
  const options = [
    { value: match.a!, label: t('wins', { name: name(match.a) }) },
    { value: match.b!, label: t('wins', { name: name(match.b) }) },
    ...(event.mode === 'swiss' ? [{ value: 'draw', label: t('draw') }] : []),
    ...(match.state === 'done' && event.status === 'running' && stillIn ? [{ value: 'open', label: t('evReplay') }] : []),
  ];
  return (
    <Sheet title={t('evVersus', { a: name(match.a), b: name(match.b) })} onClose={onClose}>
      <p>{useOutcome(event)(match)}</p>
      {match.state === 'live' && !plays && (
        <Button
          main
          onClick={() => {
            onClose();
            sit(match.id);
          }}
        >
          <Eye size={22} aria-hidden />
          {t('watch')}
        </Button>
      )}
      {event.manages && match.editable && (
        <>
          <Choice label={t('evSetResult')} value={result} options={options} onChange={setResult} />
          <p className="small muted">{t('evSetText')}</p>
          {result && (
            <Button
              onClick={() => {
                act({ type: 'result', match: match.id, winner: result });
                onClose();
              }}
            >
              {t('evSave')}
            </Button>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Wie ein Spiel steht oder ausging, in einem Satz. */
function useOutcome(event: EventView): (m: EventMatchView) => string {
  const { t } = useI18n();
  const name = nameIn(event, t);
  return (m) => {
    if (m.state === 'live') return t('evLive');
    if (m.state === 'ready') return m.seated.length ? t('evSeated', { name: name(m.seated[0]!) }) : t('evReady');
    if (m.state === 'open') return t('evUnknown');
    if (m.how === 'bye') return t('evByeShort');
    if (!m.winner) return t('draw');
    return t(m.how === 'forfeit' ? 'evForfeit' : m.how === 'lot' ? 'evLot' : m.how === 'host' ? 'evByHost' : 'wins', { name: name(m.winner) });
  };
}

/** Stand des Abends. Steht auf der Seite und im Spielmenü. */
function Standing({ event, onOpen }: { event: EventView; onOpen?: (match: string) => void }) {
  if (event.status === 'planned') return null;
  if (event.mode === 'open') return <OpenStanding event={event} />;
  return event.mode === 'knockout' ? <Bracket event={event} onOpen={onOpen} /> : <Swiss event={event} onOpen={onOpen} />;
}

export function StandingSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { event, eventProblem } = useLobby();
  return (
    <Sheet title={t('evStanding')} onClose={onClose}>
      {event ? <Standing event={event} /> : <p>{t(eventProblem ? `error.${eventProblem}` : 'evLoading')}</p>}
    </Sheet>
  );
}

interface PartProps {
  event: EventView;
  onOpen: ((match: string) => void) | undefined;
}

function Match({ event, match, onOpen }: PartProps & { match: EventMatchView }) {
  const { t } = useI18n();
  const name = nameIn(event, t);
  const outcome = useOutcome(event)(match);
  const side = (id: string | null) => (
    <span className={`matchSide${match.winner && match.winner === id ? ' sideWon' : ''}${match.state === 'done' && match.winner !== id ? ' sideLost' : ''}`}>
      {id ? (
        <>
          <Avatar seed={event.players.find((p) => p.id === id)?.avatar ?? ''} size={24} />
          <span className="name">{id === event.youId ? t('you') : name(id)}</span>
          {match.state === 'done' && match.how !== 'bye' && <span className="tabular">{match.winner === id ? '1' : match.winner ? '0' : '½'}</span>}
        </>
      ) : (
        <span className="muted">{match.how === 'bye' ? t('evByeShort') : t('evUnknown')}</span>
      )}
    </span>
  );
  // Nur was vom gewöhnlichen Ergebnis abweicht, steht noch einmal darunter.
  const note = isOpen(match) || (match.how && match.how !== 'played' && match.how !== 'bye') ? outcome : '';
  const content = (
    <>
      {side(match.a)}
      {side(match.b)}
      {note && <span className="small muted">{note}</span>}
    </>
  );
  const own = !!event.youId && (match.a === event.youId || match.b === event.youId) && isOpen(match);
  return onOpen && match.a && match.b ? (
    <Press kind="side" className={own ? 'match own' : 'match'} onClick={() => onOpen(match.id)}>
      {content}
    </Press>
  ) : (
    <div className={own ? 'match own' : 'match'}>{content}</div>
  );
}

function Bracket({ event, onOpen }: PartProps) {
  const { t } = useI18n();
  const now = event.rounds.findIndex((round) => round.some((m) => m.state !== 'done'));
  const current = now < 0 ? event.rounds.length - 1 : now;
  const [picked, setPicked] = useState<number | null>(null);
  const round = picked ?? current;
  const label = (r: number) => {
    const size = event.rounds[r]!.length;
    return size === 1 ? t('evFinal') : size === 2 ? t('evSemi') : size === 4 ? t('evQuarter') : t('evRound', { n: r + 1 });
  };
  return (
    <section className="bracketBox" aria-label={t('evBracket')}>
      {event.rounds.length > 1 && (
        <div className="bracketPick">
          <Choice label={t('evBracket')} value={round} options={event.rounds.map((_, r) => ({ value: r, label: label(r) }))} onChange={setPicked} />
        </div>
      )}
      <div className="bracket">
        {event.rounds.map((matches, r) => (
          <div key={r} className={r === round ? 'bracketRound on' : 'bracketRound'}>
            <h2>{label(r)}</h2>
            <ol>
              {matches.map((m) => (
                <li key={m.id}>
                  <Match event={event} match={m} onOpen={onOpen} />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

function Swiss({ event, onOpen }: PartProps) {
  const { t, number } = useI18n();
  const name = nameIn(event, t);
  const last = event.rounds.length - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const round = picked !== null && picked <= last ? picked : last;
  return (
    <div className="swissBox">
      <section>
        <h2>{t('evRoundOf', { n: round + 1, of: event.totalRounds })}</h2>
        {event.rounds.length > 1 && (
          <Choice label={t('evRounds')} value={round} options={event.rounds.map((_, r) => ({ value: r, label: String(r + 1) }))} onChange={(r) => setPicked(r === last ? null : r)} />
        )}
        <ol className="swissRound">
          {event.rounds[round]!.map((m) => (
            <li key={m.id}>
              <Match event={event} match={m} onOpen={onOpen} />
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h2>{t('evTable')}</h2>
        <table className="eveningTable tabular">
          <thead>
            <tr className="small muted">
              <th scope="col" aria-label={t('evPlace')} />
              <th scope="col">{t('evPerson')}</th>
              <th scope="col">{t('evPoints')}</th>
              <th scope="col">{t('evBuchholz')}</th>
              <th scope="col" className="wide">
                {t('evBerger')}
              </th>
            </tr>
          </thead>
          <tbody>
            {event.table.map((row) => (
              <tr key={row.id} className={event.players.find((p) => p.id === row.id)?.out ? 'muted' : undefined}>
                <td className="muted">{row.place ?? ''}</td>
                <th scope="row">{row.id === event.youId ? t('you') : name(row.id)}</th>
                <td>
                  <strong>{number(row.points)}</strong>
                </td>
                <td>{number(row.buchholz)}</td>
                <td className="wide">{number(row.berger)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">{t('evTieText')}</p>
      </section>
    </div>
  );
}

function OpenStanding({ event }: { event: EventView }) {
  const { t, number } = useI18n();
  const name = nameIn(event, t);
  if (event.games.length === 0) return <p className="muted eveningNews">{t('evNoGames')}</p>;
  return (
    <>
      <section>
        <h2>{t('evTable')}</h2>
        <table className="eveningTable tabular">
          <thead>
            <tr className="small muted">
              <th scope="col" aria-label={t('evPlace')} />
              <th scope="col">{t('evPerson')}</th>
              <th scope="col">{t('evWins')}</th>
              <th scope="col">{t('evGames')}</th>
            </tr>
          </thead>
          <tbody>
            {event.table.map((row) => (
              <tr key={row.id}>
                <td className="muted">{row.place ?? ''}</td>
                <th scope="row">{row.id === event.youId ? t('you') : name(row.id)}</th>
                <td>
                  <strong>{number(row.won)}</strong>
                </td>
                <td>{number(row.played)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>{t('evPlayed')}</h2>
        <ol className="eveningGames">
          {event.games.map((g) => (
            <li key={g.at}>
              <GamePiece game={g.game} />
              <span>{t(`game.${g.game}`)}</span>
              <span className="muted">{g.winners.length ? g.winners.map(name).join(', ') : t('draw')}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
