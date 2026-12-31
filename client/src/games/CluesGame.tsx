import { Bomb } from '@phosphor-icons/react';
import { useEffect, useState, type SubmitEvent } from 'react';
import { HINT_MAX, type CluesOwner, type CluesView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button } from '../ui/controls.tsx';
import { Status, useTable } from './useTable.tsx';
import { Token } from './WorldToken.tsx';
import { Press } from '../ui/Press.tsx';

const TEAMS = [0, 1] as const;

export function CluesGame({ view }: { view: CluesView }) {
  return view.phase === 'teams' ? <Teams view={view} /> : <Play view={view} />;
}

function Teams({ view }: { view: CluesView }) {
  const { t } = useI18n();
  const { you, nameOf, send, busy } = useTable();
  const me = view.teams.find((s) => s.id === you);
  const leads = view.leader === you;
  const waiting = !leads && view.leader ? t('clWaitHost', { name: nameOf(view.leader) }) : '';
  return (
    <>
      <section className="teamPick">
        {TEAMS.map((team) => (
          <div key={team} className="team" role="group" aria-label={t(`clTeam${team}`)}>
            <h2>
              <Shape owner={team} />
              {t(`clTeam${team}`)}
            </h2>
            <ul>
              {view.teams
                .filter((s) => s.team === team)
                .sort((a, b) => Number(b.spy) - Number(a.spy))
                .map((s) => (
                  <Person key={s.id} id={s.id} note={s.spy ? t('clSpy') : ''} />
                ))}
            </ul>
            {me &&
              ([true, false] as const).map((spy) => (
                <Button
                  key={String(spy)}
                  busy={busy || (me.team === team && me.spy === spy)}
                  onClick={() => void send({ type: 'join', team, spy })}
                >
                  {t(spy ? 'clSpy' : 'clGuesser')}
                </Button>
              ))}
          </div>
        ))}
      </section>
      <Status turn={null} note={view.mayBegin ? waiting : t('clNeedTeams')} />
      {leads && (
        <div className="actions">
          <Button busy={busy} onClick={() => void send({ type: 'shuffle' })}>
            {t('clShuffle')}
          </Button>
          <Button main busy={busy || !view.mayBegin} onClick={() => void send({ type: 'begin' })}>
            {t('startGame')}
          </Button>
        </div>
      )}
    </>
  );
}

function Person({ id, note }: { id: string; note: string }) {
  const { nameOf, memberOf } = useTable();
  const member = memberOf(id);
  return (
    <li className={member?.connected ? 'person' : 'person away'}>
      <Avatar seed={member?.avatar ?? 'leer'} size={32} />
      <span>
        <span className="name">{nameOf(id)}</span>
        {note && <span className="small muted">{note}</span>}
      </span>
    </li>
  );
}

function Play({ view }: { view: CluesView }) {
  const { t, number } = useI18n();
  const { you, nameOf, memberOf, send, busy } = useTable();
  const [picked, setPicked] = useState<number | null>(null);
  const me = view.teams.find((s) => s.id === you);
  const opened = view.cards.filter((c) => c.open).length;
  useEffect(() => setPicked(null), [opened, view.phase, view.turn]);

  const done = view.phase === 'done';
  const mine = me !== undefined && me.team === view.turn;
  const guessing = mine && !me.spy && view.phase === 'guess';
  const hinting = mine && me.spy && view.phase === 'clue';
  const team = (which: 0 | 1 | null) => t(which === 1 ? 'clTeam1' : 'clTeam0');
  const spy = view.teams.find((s) => s.spy && s.team === view.turn);
  const plan = done || me?.spy === true;
  const note = done
    ? t(view.reason === 'bomb' ? 'clBombed' : view.reason === 'left' ? 'clLeft' : 'clWins', { team: team(view.winner) })
    : hinting
      ? t('clGiveNow')
      : guessing
        ? t('clGuessNow', { n: view.left })
        : view.phase === 'clue'
          ? t('clWaitClue', { name: spy ? nameOf(spy.id) : '' })
          : t('clGuessing', { team: team(view.turn), n: view.left });

  return (
    <>
      <section className="teamBar">
        {TEAMS.map((which) => {
          const people = view.teams.filter((s) => s.team === which);
          const leader = people.find((s) => s.spy);
          return (
            <div key={which} className={view.turn === which ? 'team now' : 'team'} role="group" aria-label={team(which)}>
              <Shape owner={which} />
              <strong className="tabular">{number(view.remaining[which])}</strong>
              <span className="faces">
                {people.map((s) => (
                  <span key={s.id} className={memberOf(s.id)?.connected ? 'seat' : 'seat away'}>
                    <Avatar seed={memberOf(s.id)?.avatar ?? 'leer'} size={28} />
                  </span>
                ))}
              </span>
              <span className="small names">
                {leader && t('clGives', { name: nameOf(leader.id) })}
                <span className="muted">
                  {people
                    .filter((s) => !s.spy)
                    .map((s) => nameOf(s.id))
                    .join(', ')}
                </span>
              </span>
            </div>
          );
        })}
      </section>
      <section className="clueStage">
        <p className="clueNow" aria-live="polite">
          {view.clue ? `${view.clue.word} ${number(view.clue.count)}` : ''}
        </p>
        <div className="clueBoard" lang={view.language}>
          {view.cards.map((card, at) => (
            <Press
              kind="play"
              key={at}
              className={`clue ${looks(card.owner)}${card.open ? ' open' : ''}${plan ? ' plan' : ''}${at === view.last && card.open ? ' latest' : ''}`}
              aria-pressed={picked === at}
              aria-label={`${card.word}, ${card.owner === null ? t('clClosed') : ownerName(card.owner)}`}
              disabled={!guessing || card.open || busy}
              onClick={() => setPicked(picked === at ? null : at)}
            >
              {card.owner !== null && card.owner !== 'neutral' && <Shape owner={card.owner} />}
              <span>{card.word}</span>
            </Press>
          ))}
        </div>
        <p className="small muted clueLog">
          {view.log.slice(-4).map((entry, i) => (
            <span key={i}>
              <Shape owner={entry.team} /> {entry.word} {number(entry.count)}
            </span>
          ))}
        </p>
      </section>
      <Status turn={hinting || guessing ? you : null} note={note} hints={hinting ? { illegal: t('clBadWord') } : {}} />
      {hinting && <Hint key={view.log.length} />}
      {guessing && (
        <div className="actions evenActions">
          <Button busy={busy || !view.mayPass} onClick={() => void send({ type: 'pass' })}>
            {t('clStop')}
          </Button>
          <Button main busy={busy || picked === null} onClick={() => void send({ type: 'guess', at: picked })}>
            {t('clOpen')}
          </Button>
        </div>
      )}
      {done && memberOf(you)?.role === 'player' && (
        <div className="actions">
          <Button main busy={busy} onClick={() => void send({ type: 'next' })}>
            {t('nextRound')}
          </Button>
        </div>
      )}
    </>
  );

  function ownerName(owner: CluesOwner): string {
    return owner === 'bomb' ? t('clBomb') : owner === 'neutral' ? t('clNeutral') : team(owner);
  }
}

const looks = (owner: CluesOwner | null): string => (owner === null ? 'secretWord' : typeof owner === 'number' ? `team${owner}` : owner);

function Hint() {
  const { t, number } = useI18n();
  const { send, busy } = useTable();
  const [word, setWord] = useState('');
  const [count, setCount] = useState(1);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type: 'clue', word, count });
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input
        aria-label={t('clWord')}
        placeholder={t('clWord')}
        autoComplete="off"
        maxLength={HINT_MAX}
        value={word}
        onChange={(event) => setWord(event.target.value)}
      />
      <select aria-label={t('clCount')} value={count} onChange={(event) => setCount(Number(event.target.value))}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <option key={n} value={n}>
            {number(n)}
          </option>
        ))}
      </select>
      <Button submit main busy={busy || !word.trim()}>
        {t('imGive')}
      </Button>
    </form>
  );
}

/** Rot ist rund, Blau eckig. Die Form steht immer neben der Farbe. */
function Shape({ owner }: { owner: 0 | 1 | 'bomb' }) {
  if (owner === 'bomb') return <Bomb className="shape" aria-hidden />;
  return (
    <svg className="shape" viewBox="-14 -14 28 28" aria-hidden>
      <Token seat={owner} />
    </svg>
  );
}
