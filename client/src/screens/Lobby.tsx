import { Armchair, BookOpen, CardsThree, Confetti, Eye, HandPalm, SignOut, UserPlus } from '@phosphor-icons/react';
import { useState, useEffect } from 'react';
import { MAX_PLAYERS, MAX_WISHES, type GameId, type LobbyView, type MemberView } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { preload } from '../games/load.ts';
import { StartSheet } from '../games/StartSheet.tsx';
import { useI18n } from '../i18n/index.ts';
import { lobby } from '../lobby.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Quiet, Round } from '../ui/controls.tsx';
import { ChatButton } from './ChatButton.tsx';
import { EffectsSheet, effectsPossible } from './Effects.tsx';
import { RulesSheet } from './RulesSheet.tsx';
import { SettingsButton } from './Settings.tsx';
import { GameSheet, Hands, LeaveSheet, MemberSheet, wishesOf } from './sheets.tsx';
import { useInvite } from './useInvite.ts';
import { Press } from '../ui/Press.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { WeebMascot } from '../weeb/WeebMascot.tsx';

type Open = { sheet: 'game' | 'start' | 'leave' | 'rules' | 'effects' } | { sheet: 'member'; id: string } | null;

export function Lobby({ view, connected }: { view: LobbyView; connected: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Open>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (view.game) preload(view.game);
  }, [view.game]);
  const [invite, invited] = useInvite(view.event?.code ?? view.code);
  const close = () => setOpen(null);

  const players = view.members.filter((m) => m.role === 'player');
  const spectators = view.members.filter((m) => m.role === 'spectator');
  const you = view.members.find((m) => m.id === view.youId);
  const host = view.members.find((m) => m.id === view.hostId);
  const isHost = view.hostId === view.youId;
  const selected = open?.sheet === 'member' ? view.members.find((m) => m.id === open.id) : undefined;

  const canRelease = (m: MemberView) => isHost && !m.connected && m.id !== view.youId;
  const seat = (member: MemberView) => ({
    member,
    you: member.id === view.youId,
    host: member.id === view.hostId,
    ...(view.canGiveChips || canRelease(member)
      ? { onOpen: () => setOpen({ sheet: 'member', id: member.id }) }
      : {}),
  });

  const wishes = wishesOf(view);
  /** Der Host übernimmt den Vorschlag, alle anderen schließen sich an oder nehmen die Hand wieder herunter. */
  const pickWish = async (game: GameId, mine: boolean) => {
    const problem = await (isHost ? lobby.setGame(game) : lobby.wish(game, !mine));
    setProblem(problem ? t(`error.${problem}`, { n: MAX_WISHES }) : '');
  };

  // Am Turniertisch beginnt der Server von selbst, sobald beide da sind.
  const match = view.event?.match;

  const switchRole = async () => {
    const problem = await lobby.setRole(you?.role === 'player' ? 'spectator' : 'player');
    setProblem(problem ? t(`error.${problem}`) : '');
  };

  return (
    <main className="screen lobby">
      <header>
        <Quiet icon={SignOut} label={t('leave')} onClick={() => setOpen({ sheet: 'leave' })} />
        <Press kind="side" className="quiet invite" onClick={() => void invite()}>
          <UserPlus size={22} aria-hidden />
          {t('invite')} <span className="code">{view.event?.code ?? view.code}</span>
        </Press>
        <ChatButton view={view} />
        <SettingsButton />
      </header>

      <section aria-label={t('atTable', { n: players.length, max: MAX_PLAYERS })}>
        <ul className="members">
          {players.map((m) => (
            <li key={m.id}>
              <Player {...seat(m)} />
            </li>
          ))}
        </ul>
        {spectators.length > 0 && (
          <div className="watchers">
            <span>{t('spectators')}</span>
            {spectators.map((m) => (
              <Watcher key={m.id} {...seat(m)} />
            ))}
            {effectsPossible(view) && (isHost || view.effects.calm || view.effects.twists) && (
              <Quiet icon={Confetti} label={t('fxTitle')} onClick={() => setOpen({ sheet: 'effects' })} />
            )}
          </div>
        )}
      </section>

      <section className="stage">
        {view.game ? <GamePiece game={view.game} /> : <WeebMascot />}
        {view.event && <p className="muted">{view.event.title}</p>}
        <h1>{view.game ? t(`game.${view.game}`) : t('noGame')}</h1>
        <p className="muted">
          {match
            ? match.over
              ? t('evOver')
              : match.missing[0]
                ? t('evWaitFor', { name: match.missing[0] })
                : t('evVersus', { a: match.names[0], b: match.names[1] })
            : view.game || isHost
            ? t('atTable', { n: players.length, max: MAX_PLAYERS })
            : t('hostChooses', { name: host?.name ?? '' })}
        </p>
        {view.game && <Quiet icon={BookOpen} label={t('rules')} onClick={() => setOpen({ sheet: 'rules' })} />}
        {!match && wishes.length > 0 && (
          <div className="wishes" role="group" aria-label={t('wished')}>
            <span className="small muted">{t('wished')}</span>
            {wishes.slice(0, 4).map(({ game, names, mine }) => (
              <Press kind="side" key={game} className="wish" aria-pressed={mine} disabled={view.off.includes(game)} onClick={() => void pickWish(game, mine)}>
                {t(`game.${game}`)}
                <Hands count={names.length} names={names} />
              </Press>
            ))}
          </div>
        )}
      </section>

      <p className="status" role="status">
        {connected ? problem || invited : t('reconnecting')}
      </p>

      {match?.over && (
        <div className="actions">
          <Button main onClick={() => void lobby.leave()}>
            {t('evBack')}
          </Button>
        </div>
      )}
      {!match && <div className="actions">
        {isHost && view.game && (
          <Round icon={CardsThree} label={t('chooseGame')} onClick={() => setOpen({ sheet: 'game' })} />
        )}
        {isHost && (
          <Button main onClick={() => setOpen({ sheet: view.game ? 'start' : 'game' })}>
            {view.game ? t('start') : t('chooseGame')}
          </Button>
        )}
        {!isHost && <Round icon={HandPalm} label={t('wish')} onClick={() => setOpen({ sheet: 'game' })} />}
        <Round
          icon={you?.role === 'player' ? Eye : Armchair}
          label={you?.role === 'player' ? t('watch') : t('play')}
          onClick={() => void switchRole()}
        />
      </div>}

      {open?.sheet === 'game' && !match && <GameSheet view={view} onClose={close} />}
      {open?.sheet === 'start' && isHost && view.game && <StartSheet game={view.game} view={view} onClose={close} />}
      {open?.sheet === 'rules' && view.game && <RulesSheet game={view.game} onClose={close} />}
      {open?.sheet === 'effects' && <EffectsSheet view={view} onClose={close} />}
      {open?.sheet === 'leave' && <LeaveSheet view={view} onClose={close} />}
      {selected && (
        <MemberSheet
          key={selected.id}
          member={selected}
          canGiveChips={view.canGiveChips}
          canRelease={canRelease(selected)}
          onClose={close}
        />
      )}
    </main>
  );
}

interface SeatProps {
  member: MemberView;
  you: boolean;
  host: boolean;
  onOpen?: () => void;
}

function Player({ member, you, host, onOpen }: SeatProps) {
  const { t, number } = useI18n();
  const className = member.connected ? 'member' : 'member away';
  const content = (
    <>
      <span className="seat" data-at={member.id}>
        <Avatar seed={member.avatar} frame={member.frame} size={56} />
        {host && <span className="mark">{t('host')}</span>}
      </span>
      <span className="name"><PersonName admin={member.admin} friend={member.friend}>{you ? t('you') : member.name}</PersonName></span>
      {member.title && <span className="wornTitle">{t(`trophy.${member.title}`)}</span>}
      <span className="muted tabular">{member.connected ? number(member.chips) : t('offline')}</span>
    </>
  );
  return onOpen ? (
    <Press kind="side" className={className} onClick={onOpen}>
      {content}
    </Press>
  ) : (
    <div className={className}>{content}</div>
  );
}

function Watcher({ member, you, host, onOpen }: SeatProps) {
  const { t } = useI18n();
  const className = member.connected ? 'watcher' : 'watcher away';
  const content = (
    <>
      <span className="seat" data-at={member.id}>
        <Avatar seed={member.avatar} size={24} />
      </span>
      <PersonName admin={member.admin} friend={member.friend}>{you ? t('you') : member.name}</PersonName>
      {host && ` (${t('host')})`}
    </>
  );
  return onOpen ? (
    <Press kind="side" className={className} onClick={onOpen}>
      {content}
    </Press>
  ) : (
    <span className={className}>{content}</span>
  );
}
