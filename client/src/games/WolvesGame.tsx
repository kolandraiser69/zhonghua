import { Check, Crosshair, Eye, EyeClosed, Flask, Heart, House, Moon, PawPrint, Shield, Sun, type Icon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { WOLVES_MIN, type WolfRole, type WolvesView } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Seat } from './Seat.tsx';
import { Status, useTable } from './useTable.tsx';

const ICONS: Record<WolfRole, Icon> = {
  wolf: PawPrint,
  villager: House,
  seer: Eye,
  witch: Flask,
  hunter: Crosshair,
  amor: Heart,
  girl: EyeClosed,
  guard: Shield,
};
/** Rollen, die nachts jemanden antippen, und was darunter steht. */
const NIGHT: Partial<Record<WolfRole, MessageKey>> = { wolf: 'wwPickWolf', seer: 'wwPickSeer', guard: 'wwPickGuard', amor: 'wwPickAmor' };

export function WolvesGame({ view }: { view: WolvesView }) {
  const { t, number } = useI18n();
  const { you, members, nameOf, memberOf, send, busy } = useTable();
  const [picked, setPicked] = useState<string[]>([]);
  const [heal, setHeal] = useState(false);
  useEffect(() => {
    setPicked([]);
    setHeal(false);
  }, [view.phase, view.day, view.round]);

  const { phase, me } = view;
  const alive = me?.alive === true;
  const night = phase === 'night' || phase === 'witch';
  const task = phase === 'night' && alive && !me.acted && !(me.role === 'amor' && view.day > 1) ? NIGHT[me.role] : undefined;
  const brewing = phase === 'witch' && alive && me.role === 'witch';
  const shooting = phase === 'hunter' && view.turn === you;
  const voting = phase === 'day' && alive && !me.voted;
  const names = (ids: string[]) => ids.map(nameOf).join(', ');

  const mayPick = (seat: WolvesView['seats'][number]): boolean => {
    if (!seat.alive) return false;
    if (shooting || voting) return true;
    if (brewing) return me.poison;
    if (!task || !me) return false;
    if (me.role === 'wolf') return seat.role !== 'wolf';
    if (me.role === 'seer') return seat.id !== you;
    return me.role !== 'guard' || seat.id !== me.lastGuarded;
  };
  const toggle = (id: string) => {
    const many = me?.role === 'amor' && task ? 2 : 1;
    setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id].slice(-many));
  };
  const known = (seat: WolvesView['seats'][number]): WolfRole | null =>
    seat.id === you ? null : (seat.role ?? me?.seen.find((s) => s.id === seat.id)?.role ?? null);

  const target = picked[0];
  const own = me?.role === 'wolf' ? me.picks[you] : undefined;
  const disagree = me?.role === 'wolf' && new Set(Object.values(me.picks)).size > 1;
  const deaths = view.news.length > 0 ? t('wwDied', { names: names(view.news) }) : t('wwNobodyDied');
  const status = view.result
    ? null
    : shooting
      ? t('wwShootNow')
      : phase === 'hunter'
        ? t('wwHunterWait', { name: view.turn ? nameOf(view.turn) : '' })
        : brewing
          ? me.poison
            ? target
              ? t('wwPoisoned', { name: nameOf(target) })
              : t('wwPoison')
            : ''
          : phase === 'witch'
            ? t('wwWitchWait')
            : !me && memberOf(you)?.role === 'player'
              ? t('nextRoundOnly')
              : me && !alive
                ? t('wwDead')
                : phase === 'night'
                  ? disagree
                    ? t('wwDisagree')
                    : task
                      ? t(task)
                      : me?.acted
                        ? t('wwWait')
                        : me
                          ? me.role === 'girl'
                            ? ''
                            : t('wwNightPlain')
                          : ''
                  : phase === 'day'
                    ? voting
                      ? t('wwVoteNow')
                      : t('imVoted', { n: view.seats.filter((s) => s.voted).length, of: view.seats.filter((s) => s.alive).length })
                    : view.leader && view.leader !== you
                      ? t('songLeads', { name: nameOf(view.leader) })
                      : '';

  const act = () => {
    if (shooting) return send({ type: 'shoot', id: target });
    if (voting) return send({ type: 'vote', id: target });
    if (me?.role === 'amor') return send({ type: 'love', ids: picked });
    return send({ type: 'pick', id: target });
  };
  const ready = me?.role === 'amor' && task ? picked.length === 2 : target !== undefined && target !== own;
  const players = members.filter((m) => m.role === 'player').length;
  const Role = me && ICONS[me.role];
  const Sky = night ? Moon : Sun;

  return (
    <>
      <ul className="members village">
        {view.seats.map((seat) => {
          const role = known(seat);
          const pick = me?.picks[seat.id] ?? seat.vote;
          const votes = view.seats.filter((s) => s.vote === seat.id).length;
          return (
            <Seat
              key={seat.id}
              id={seat.id}
              active={picked.includes(seat.id) || view.turn === seat.id}
              faded={!seat.alive}
              mark={votes > 0 ? number(votes) : seat.voted ? <Check size={13} weight="bold" aria-label={t('imVote')} /> : undefined}
              {...(mayPick(seat) && !busy ? { onOpen: () => toggle(seat.id) } : {})}
            >
              <span className="muted">{pick ? t('wwVotedFor', { name: nameOf(pick) }) : role ? t(`wwRole.${role}`) : ''}</span>
              {pick && role && <span className="muted">{t(`wwRole.${role}`)}</span>}
            </Seat>
          );
        })}
      </ul>
      <section className="villageStage">
        <h2>
          <Sky size={22} aria-hidden />
          {view.result ? t(`wwWins.${view.result}`) : t(night ? 'wwNight' : 'wwDay', { n: view.day })}
        </h2>
        {!night && <p>{deaths}</p>}
        {brewing && <p>{me.victim ? t('wwVictim', { name: nameOf(me.victim) }) : t('wwNoVictim')}</p>}
        {me && Role && (
          <div className={alive ? 'roleCard' : 'roleCard over'}>
            <Role size={34} aria-hidden />
            <strong>{t(`wwRole.${me.role}`)}</strong>
            <span className="small">{t(`wwRoleText.${me.role}`)}</span>
          </div>
        )}
        {me?.lover && <p className="muted">{t('wwLover', { name: nameOf(me.lover) })}</p>}
        {me?.peek && <p>{t('wwPeekSaw', { names: names(me.peek) })}</p>}
        <p className="small muted">
          {[t('wwCount', { n: view.wolves }), ...view.extras.map((role) => t(`wwRole.${role}`))].join(', ')}
        </p>
      </section>
      <Status turn={shooting ? you : null} note={status} />
      {phase === 'night' && alive && !task && !me.acted && (
        <div className="actions evenActions">
          {me.role === 'girl' && (
            <Button busy={busy} onClick={() => void send({ type: 'peek' })}>
              {t('wwPeek')}
            </Button>
          )}
          <Button main busy={busy} onClick={() => void send({ type: 'sleep' })}>
            {t('wwSleep')}
          </Button>
        </div>
      )}
      {(task || shooting || voting) && (
        <div className="actions evenActions">
          {voting && (
            <Button busy={busy} onClick={() => void send({ type: 'vote', id: null })}>
              {t('wwAbstain')}
            </Button>
          )}
          <Button main busy={busy || !ready} onClick={() => void act()}>
            {t(shooting ? 'wwShoot' : voting ? 'imVote' : 'wwChoose')}
          </Button>
        </div>
      )}
      {brewing && (
        <div className="actions">
          <Round icon={Heart} label={t('wwHeal')} pressed={heal} off={!me.heal || !me.victim} onClick={() => setHeal(!heal)} />
          <Button main busy={busy} onClick={() => void send({ type: 'brew', heal, poison: target ?? null })}>
            {t('wwDone')}
          </Button>
        </div>
      )}
      {(phase === 'dusk' || phase === 'done') && view.leader === you && (
        <div className="actions">
          <Button main busy={busy || (phase === 'done' && players < WOLVES_MIN)} onClick={() => void send({ type: 'next' })}>
            {t(phase === 'done' ? 'again' : 'wwNextNight')}
          </Button>
        </div>
      )}
    </>
  );
}
