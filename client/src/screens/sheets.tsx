import { useEffect, useState, type SubmitEvent } from 'react';
import { GAMES, MAX_CHIP_GIFT, type GameId, type LobbyView, type MemberView } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { useInstall } from '../install.ts';
import { lobby, type Problem } from '../lobby.ts';
import { Button, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';

const SOURCE = 'https://github.com/kolandraiser69/zhonghua';

export function InfoSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const install = useInstall();
  return (
    <Sheet title={t('info')} onClose={onClose}>
      <p>{t('about')}</p>
      <p className="small muted">{t('logNote')}</p>
      <p className="small muted">{t('evNote')}</p>
      {install === 'manual' ? (
        <p>{t('installApple')}</p>
      ) : (
        install && <Button onClick={install}>{t('install')}</Button>
      )}
      <ul className="info small muted">
        <li>
          <a href="https://www.dicebear.com/styles/jonna/">{t('avatarCredit')}</a>
        </li>
        <li>
          <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>
        </li>
        <li>
          <a href={SOURCE}>{t('source')}</a>
        </li>
        <li>
          <a href={`${SOURCE}/blob/main/LICENSE`}>GPL-3.0</a>
        </li>
        <li>
          <a href="https://threejs.org">{t('threeCredit')}</a>
        </li>
        <li>{t('emoteCredit')}</li>
      </ul>
      <OwnerAccount />
    </Sheet>
  );
}

type OwnerState = 'loading' | 'off' | 'out' | 'in';
const LOGIN_ERRORS: Record<number, MessageKey> = { 401: 'wrongPassword', 429: 'waitPassword', 503: 'ownerOff' };

function OwnerAccount() {
  const { t } = useI18n();
  const [state, setState] = useState<OwnerState>('loading');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/owner')
      .then((response) => response.json() as Promise<{ enabled: boolean; owner: boolean }>)
      .then(({ enabled, owner }) => active && setState(owner ? 'in' : enabled ? 'out' : 'off'))
      .catch(() => active && setError('error.offline'));
    return () => {
      active = false;
    };
  }, []);

  const send = async (init: RequestInit, next: OwnerState) => {
    setError(null);
    try {
      const response = await fetch('/api/owner', init);
      if (!response.ok) return setError(LOGIN_ERRORS[response.status] ?? 'error.invalid');
      setPassword('');
      setState(next);
      lobby.reconnect();
    } catch {
      setError('error.offline');
    }
  };
  const signIn = (event: SubmitEvent) => {
    event.preventDefault();
    const headers = { 'content-type': 'application/json' };
    void send({ method: 'POST', headers, body: JSON.stringify({ password }) }, 'in');
  };

  return (
    <>
      {state === 'off' && <p className="small muted">{t('ownerOff')}</p>}
      {state === 'in' && (
        <>
          <p>{t('signedIn')}</p>
          <Button onClick={() => void send({ method: 'DELETE' }, 'out')}>{t('signOut')}</Button>
        </>
      )}
      {state === 'out' && (
        <form className="stack" onSubmit={signIn}>
          <h2>{t('ownerLogin')}</h2>
          <input type="text" name="username" value="zhonghua" autoComplete="username" readOnly hidden />
          <label className="field">
            <span>{t('password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <p className="small muted">{t('ownerAdmin')}</p>
          <Button submit>{t('signIn')}</Button>
        </form>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </>
  );
}

const split = (from: GameId, to?: GameId): readonly GameId[] =>
  GAMES.slice(GAMES.indexOf(from), to ? GAMES.indexOf(to) : undefined);
/** `GAMES` ist schon so sortiert. Hier steht nur, wo eine Gruppe beginnt. */
export const GROUPS = [
  ['group.chips', split('blackjack', 'lastcard')],
  ['group.party', split('lastcard', 'chess')],
  ['group.duel', split('chess')],
] as const;

export function GameSheet({ current, off, onClose }: { current: GameId | null; off: readonly string[]; onClose: () => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const choose = async (game: GameId) => {
    const result = await lobby.setGame(game);
    if (result) setProblem(result);
    else onClose();
  };
  return (
    <Sheet title={t('chooseGame')} onClose={onClose}>
      {GROUPS.map(([group, games]) => (
        <section key={group} className="gameGroup" aria-label={t(group)}>
          <h3>{t(group)}</h3>
          <div className="gameList">
            {games.map((game) => (
              <Press
                kind="side"
                key={game}
                className="choice"
                aria-pressed={game === current}
                disabled={off.includes(game)}
                onClick={() => void choose(game)}
              >
                <GamePiece game={game} />
                {t(`game.${game}`)}
              </Press>
            ))}
          </div>
        </section>
      ))}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
    </Sheet>
  );
}

export function LeaveSheet({ view, onClose }: { view: LobbyView; onClose: () => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const match = view.event?.match;
  const loses = match && !match.over && view.table && view.members.find((m) => m.id === view.youId)?.role === 'player';
  return (
    <Sheet title={t(match ? 'evLeaveTable' : 'leaveTitle')} onClose={onClose}>
      <p>{t(loses ? 'evLeaveLose' : match ? 'evLeaveBack' : 'leaveText')}</p>
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      <Button onClick={() => void lobby.leave().then(setProblem)}>{t('leave')}</Button>
    </Sheet>
  );
}

interface MemberSheetProps {
  member: MemberView;
  canGiveChips: boolean;
  canRelease: boolean;
  /** Alle warten schon lange auf diese Person. */
  canNudge?: boolean;
  onClose: () => void;
}

export function MemberSheet({ member, canGiveChips, canRelease, canNudge = false, onClose }: MemberSheetProps) {
  const { t, number } = useI18n();
  const [amount, setAmount] = useState('1000');
  const [problem, setProblem] = useState<Problem | null>(null);
  const finish = (result: Problem | null) => (result ? setProblem(result) : onClose());

  return (
    <Sheet title={member.name} onClose={onClose}>
      <p className="muted tabular">
        {number(member.chips)} {t('chips')}
      </p>
      {canGiveChips && (
        <form
          className="stack"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void lobby.giveChips(member.id, Number(amount)).then(finish);
          }}
        >
          <label className="field">
            <span>{t('amount')}</span>
            <input
              className="tabular"
              inputMode="numeric"
              value={amount}
              onChange={(event) =>
                setAmount(event.target.value.replace(/\D/g, '').slice(0, String(MAX_CHIP_GIFT).length))
              }
            />
          </label>
          <Button main submit>
            {t('giveChips')}
          </Button>
        </form>
      )}
      {canNudge && (
        <>
          <p>{t('nudgeText', { name: member.name })}</p>
          <Button onClick={() => void lobby.nudge(member.id).then(finish)}>{t('nudge')}</Button>
        </>
      )}
      {canRelease && (
        <>
          <p>{t('releaseText')}</p>
          <Button onClick={() => void lobby.release(member.id).then(finish)}>{t('release')}</Button>
        </>
      )}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
    </Sheet>
  );
}
