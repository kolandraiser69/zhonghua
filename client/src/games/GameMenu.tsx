import { lazy, Suspense, useEffect, useState } from 'react';
import { FLAT_BOARDS, NUDGE_AFTER_MS, type GameId, type LobbyView, type MemberView } from 'shared';
import { device as local } from '../device.ts';
import { useI18n } from '../i18n/index.ts';
import { savedTurning, saveTurning, type ThreeChoice } from '../storage.ts';
import { lobby, serverNow, type DeviceInfo, type Problem } from '../lobby.ts';
import { EffectsSheet, effectsPossible } from '../screens/Effects.tsx';
import { RulesSheet } from '../screens/RulesSheet.tsx';
import { TrollSheet } from '../screens/Troll.tsx';
import { LeaveSheet, MemberSheet } from '../screens/sheets.tsx';
import { useInvite } from '../screens/useInvite.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Choice, Confirm, Sheet, Toggle } from '../ui/controls.tsx';
import { chooseThree, THREE_GAMES, useThree } from '../three/three.ts';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';

const StandingSheet = lazy(() => import('../screens/Evening.tsx').then((f) => ({ default: f.StandingSheet })));

const OPEN: GameId[] = [
  'blackjack', 'poker', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken', 'pegs', 'lastcard', 'songs', 'clues', 'impostor', 'wolves', 'blanks',
  'code', 'fives', 'halma', 'ludo', 'pairs', 'sketch', 'doodles', 'tales', 'songspy', 'city', 'whoami', 'bluff', 'flags', 'runes', 'memes', 'fortune', 'beans', 'streets', 'mist',
  'lock', 'sudoku', 'jade', 'watten', 'skat', 'canasta', 'drakes', 'pablo', 'fever', 'thread', 'wires', 'chase', 'isles', 'life',
];

/** Alles, was nicht zum nächsten Zug gehört. */
export function GameMenu({ view, device, onClose }: { view: LobbyView; device?: DeviceInfo | undefined; onClose: () => void }) {
  const { t, number } = useI18n();
  const [open, setOpen] = useState<'end' | 'leave' | 'rules' | 'standing' | 'effects' | 'troll' | { member: string } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [invite, note] = useInvite(view.event?.code ?? view.code);
  const isHost = view.hostId === view.youId;
  const you = view.members.find((m) => m.id === view.youId);
  // Hier kann man jederzeit ein- und aussteigen. Die anderen Spiele haben feste Plätze.
  const cards = !!view.table && OPEN.includes(view.table.game);
  const waited = useWaited();
  const mayAsk = you?.role === 'player' || isHost;
  const canNudge = (m: MemberView) => mayAsk && m.id !== view.youId && m.connected && m.nudgedUntil === null && waited(m) >= NUDGE_AFTER_MS;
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
  if (open === 'effects') return <EffectsSheet view={view} onClose={onClose} />;
  if (open === 'troll') return <TrollSheet view={view} onClose={onClose} />;
  if (open === 'leave') return <LeaveSheet view={view} onClose={onClose} />;
  if (open === 'standing') {
    return (
      <Suspense>
        <StandingSheet onClose={onClose} />
      </Suspense>
    );
  }
  if (open === 'end' && !device && view.table?.game === 'poker' && view.table.view.phase === 'play') {
    return (
      <Sheet title={t('endGame')} onClose={onClose}>
        <p>{t('error.handRunning')}</p>
      </Sheet>
    );
  }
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
        {view.table && THREE_GAMES.includes(view.table.game) && <ThreeChoices />}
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
        canNudge={canNudge(member)}
        onClose={() => setOpen(null)}
      />
    );
  }

  return (
    <Sheet title={view.event?.title ?? `${t('code')} ${view.code}`} onClose={onClose}>
      {view.event && <Button onClick={() => setOpen('standing')}>{t('evStanding')}</Button>}
      <Button onClick={() => setOpen('rules')}>{t('rules')}</Button>
      {isHost && effectsPossible(view) && <Button onClick={() => setOpen('effects')}>{t('fxTitle')}</Button>}
      {view.troll && <Button onClick={() => setOpen('troll')}>{t('trollTitle')}</Button>}
      <Button onClick={() => void invite()}>{t('invite')}</Button>
      {note && <p role="status">{note}</p>}
      {view.table && THREE_GAMES.includes(view.table.game) && <ThreeChoices />}
      <div>
        <h2>{t('members')}</h2>
        {view.members.map((m) => {
          const usable = view.canGiveChips || (isHost && !m.connected && m.id !== view.youId) || canNudge(m);
          return (
            <Press
              kind="side"
              key={m.id}
              className="choice"
              disabled={!usable}
              onClick={() => setOpen({ member: m.id })}
            >
              <Avatar seed={m.avatar} frame={m.frame} size={40} />
              <span className="grow"><PersonName admin={m.admin} friend={m.friend}>{m.id === view.youId ? t('you') : m.name}</PersonName>
                {m.title && <span className="small muted">{t(`trophy.${m.title}`)}</span>}
              </span>
              <span className="muted tabular">
                {!m.connected ? t('offline') : m.nudgedUntil !== null ? t('nudged') : canNudge(m) ? t('waitsFor', { n: Math.floor(waited(m) / 60_000) }) : m.role === 'spectator' ? t('spectators') : number(m.chips)}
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

/** Der 3D-Tisch gilt nur für diese Person auf diesem Gerät. */
function ThreeChoices() {
  const { t, number } = useI18n();
  const { choice, trouble } = useThree();
  return (
    <>
      <Toggle label={t('three')} text={t('threeText', { n: number(THREE_KB) })} on={choice !== null} onChange={(on) => chooseThree(on ? 'auto' : null)} />
      {trouble && <p role="alert">{t(`threeTrouble.${trouble}`)}</p>}
      {choice && !trouble && (
        <Choice<ThreeChoice>
          label={t('threeLevel')}
          value={choice}
          onChange={chooseThree}
          options={[
            { value: 'auto', label: t('threeAuto') },
            { value: 'low', label: t('threeLow') },
            { value: 'medium', label: t('threeMedium') },
            { value: 'high', label: t('threeHigh') },
          ]}
        />
      )}
    </>
  );
}
/** Gepackte Größe der Datei mit Three.js. */
const THREE_KB = 160;

/** Wie lange das Spiel schon auf jemanden wartet. Zählt weiter, solange das Menü offen ist. */
function useWaited(): (m: MemberView) => number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 1_000);
    return () => clearInterval(timer);
  }, []);
  return (m) => (m.waitingSince === null ? 0 : now - m.waitingSince);
}
