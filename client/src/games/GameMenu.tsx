import { useState } from 'react';
import { FLAT_BOARDS, type GameId, type LobbyView } from 'shared';
import { device as local } from '../device.ts';
import { useI18n } from '../i18n/index.ts';
import { savedTurning, saveTurning } from '../storage.ts';
import { lobby, type DeviceInfo, type Problem } from '../lobby.ts';
import { RulesSheet } from '../screens/RulesSheet.tsx';
import { LeaveSheet, MemberSheet } from '../screens/sheets.tsx';
import { useInvite } from '../screens/useInvite.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Confirm, Sheet, Toggle } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';

const OPEN: GameId[] = [
  'blackjack', 'poker', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken', 'lastcard', 'songs', 'clues', 'impostor', 'wolves', 'blanks',
  'code', 'fives', 'halma', 'ludo', 'pairs', 'sketch', 'city', 'whoami', 'bluff', 'memes', 'fortune', 'beans', 'streets', 'mist',
];

/** Alles, was nicht zum nächsten Zug gehört. */
export function GameMenu({ view, device, onClose }: { view: LobbyView; device?: DeviceInfo | undefined; onClose: () => void }) {
  const { t, number } = useI18n();
  const [open, setOpen] = useState<'end' | 'leave' | 'rules' | { member: string } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [invite, note] = useInvite(view.code);
  const isHost = view.hostId === view.youId;
  const you = view.members.find((m) => m.id === view.youId);
  // Hier kann man jederzeit ein- und aussteigen. Die anderen Spiele haben feste Plätze.
  const cards = !!view.table && OPEN.includes(view.table.game);
  const finish = (result: Problem | null) => (result ? setProblem(result) : onClose());

  if (open === 'rules' && view.table) {
    return (
      <RulesSheet
        game={view.table.game}
        extra={view.table.game === 'lastcard' ? view.table.view.rules : undefined}
        onClose={onClose}
      />
    );
  }
  if (open === 'leave') return <LeaveSheet onClose={onClose} />;
  if (open === 'end') {
    return (
      <Confirm
        title={t('endGame')}
        text={t(device ? 'dvEndText' : 'endGameText')}
        action={t('endGame')}
        onConfirm={() => void lobby.endGame()}
        onClose={onClose}
      />
    );
  }
  if (device) {
    return (
      <Sheet title={t('dvTitle')} onClose={onClose}>
        <Button onClick={() => setOpen('rules')}>{t('rules')}</Button>
        {view.table && FLAT_BOARDS.includes(view.table.game) && (
          <Toggle
            label={t('dvTurn')}
            text={t('dvTurnText')}
            on={savedTurning()}
            onChange={(on) => {
              saveTurning(on);
              local.turning(on);
            }}
          />
        )}
        <Button onClick={() => setOpen('end')}>{t('endGame')}</Button>
      </Sheet>
    );
  }
  const member = typeof open === 'object' && open && view.members.find((m) => m.id === open.member);
  if (member) {
    return (
      <MemberSheet
        member={member}
        canGiveChips={view.canGiveChips}
        canRelease={isHost && !member.connected}
        onClose={() => setOpen(null)}
      />
    );
  }

  return (
    <Sheet title={`${t('code')} ${view.code}`} onClose={onClose}>
      <Button onClick={() => setOpen('rules')}>{t('rules')}</Button>
      <Button onClick={() => void invite()}>{t('invite')}</Button>
      {note && <p role="status">{note}</p>}
      <div>
        <h2>{t('members')}</h2>
        {view.members.map((m) => {
          const usable = view.canGiveChips || (isHost && !m.connected && m.id !== view.youId);
          return (
            <Press
              kind="side"
              key={m.id}
              className="choice"
              disabled={!usable}
              onClick={() => setOpen({ member: m.id })}
            >
              <Avatar seed={m.avatar} size={32} />
              <span className="grow">{m.id === view.youId ? t('you') : m.name}</span>
              <span className="muted tabular">
                {!m.connected ? t('offline') : m.role === 'spectator' ? t('spectators') : number(m.chips)}
              </span>
            </Press>
          );
        })}
      </div>
      {cards && you && (
        <Button
          onClick={() => void lobby.setRole(you.role === 'player' ? 'spectator' : 'player').then(finish)}
        >
          {you.role === 'player' ? t('watch') : t('play')}
        </Button>
      )}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      {isHost && <Button onClick={() => setOpen('end')}>{t('endGame')}</Button>}
      <Button onClick={() => setOpen('leave')}>{t('leave')}</Button>
    </Sheet>
  );
}
