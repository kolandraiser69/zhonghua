import { HandPalm } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useState, type SubmitEvent } from 'react';
import { GAMES, MAX_CHIP_GIFT, MAX_PLAYERS, MAX_WISHES, suits, type GameId, type LobbyView, type MemberView, type ProfileCard as Card } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { useInstall } from '../install.ts';
import { lobby, type Problem } from '../lobby.ts';
import { Button, Choice, Sheet } from '../ui/controls.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';
import { ProfileCard } from '../ui/ProfileCard.tsx';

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
        <li>
          <a href="https://github.com/lipis/flag-icons">{t('flagCredit')}</a>
        </li>
        <li>
          <a href="https://imgflip.com">{t('memeCredit')}</a>
        </li>
        <li>{t('runesCredit')}</li>
        <li>{t('emoteCredit')}</li>
        <li>
          <a href="https://the-odds-api.com">{t('btCredit')}</a>
        </li>
      </ul>
      <OwnerAccount />
    </Sheet>
  );
}

type OwnerState = 'loading' | 'off' | 'noAccount' | 'out' | 'in';
const LOGIN_ERRORS: Record<number, MessageKey> = { 401: 'wrongPassword', 403: 'ownerAccount', 429: 'waitPassword', 503: 'ownerOff' };

function OwnerAccount() {
  const { t } = useI18n();
  const [state, setState] = useState<OwnerState>('loading');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/owner')
      .then((response) => response.json() as Promise<{ enabled: boolean; owner: boolean; account: boolean }>)
      .then(({ enabled, owner, account }) => active && setState(owner ? 'in' : !enabled ? 'off' : account ? 'out' : 'noAccount'))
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
      {state === 'noAccount' && <p className="small muted">{t('ownerAccount')}</p>}
      {state === 'in' && <p className="small muted">{t('ownerIn')}</p>}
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

/** Wer für welches Spiel die Hand hebt, das beliebteste zuerst. */
export function wishesOf(view: LobbyView): { game: GameId; names: string[]; mine: boolean }[] {
  return GAMES.flatMap((game) => {
    const people = view.members.filter((m) => m.wishes.includes(game));
    return people.length ? [{ game, names: people.map((m) => m.name), mine: people.some((m) => m.id === view.youId) }] : [];
  }).sort((a, b) => b.names.length - a.names.length);
}

/** Bleibt gewählt, bis die Seite neu lädt. 0 heißt alle. */
let lastCount = 0;

/** Der Host wählt hier das Spiel. Alle anderen sehen dieselbe Auswahl und heben die Hand. */
export function GameSheet({ view, onClose }: { view: LobbyView; onClose: () => void }) {
  const { t, number } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const isHost = view.hostId === view.youId;
  const host = view.members.find((m) => m.id === view.hostId);
  const wishes = new Map(wishesOf(view).map((w) => [w.game, w]));
  const [count, setCount] = useState(lastCount);
  const choose = async (game: GameId) => {
    const result = isHost ? await lobby.setGame(game) : await lobby.wish(game, !wishes.get(game)?.mine);
    setProblem(result);
    if (isHost && !result) onClose();
  };
  const row = (game: GameId) => {
    const wish = wishes.get(game);
    return (
      <Press
        kind="side"
        key={game}
        className="choice"
        aria-pressed={isHost ? game === view.game : !!wish?.mine}
        disabled={view.off.includes(game)}
        onClick={() => void choose(game)}
      >
        <GamePiece game={game} />
        <span className="grow">{t(`game.${game}`)}</span>
        {wish && <Hands count={wish.names.length} names={wish.names} />}
      </Press>
    );
  };
  return (
    <Sheet title={t(isHost ? 'chooseGame' : 'wishTitle')} onClose={onClose} wide>
      {!isHost && <p>{t('wishText', { name: host?.name ?? '', n: MAX_WISHES })}</p>}
      {problem && <p role="alert">{t(`error.${problem}`, { n: MAX_WISHES })}</p>}
      <div className="countFilter">
        <Choice
          label={t('filterPeople')}
          value={count}
          onChange={(n) => setCount((lastCount = n))}
          options={Array.from({ length: MAX_PLAYERS + 1 }, (_, n) => ({ value: n, label: n ? number(n) : t('filterAll') }))}
        />
      </div>
      {isHost && wishes.size > 0 && (
        <section className="gameGroup" aria-label={t('wished')}>
          <h3>{t('wished')}</h3>
          <div className="gameList">{[...wishes.keys()].map(row)}</div>
        </section>
      )}
      {GROUPS.map(([group, games]) => [group, count ? games.filter((game) => suits(game, count)) : games] as const).map(
        ([group, games]) =>
          games.length > 0 && (
            <section key={group} className="gameGroup" aria-label={t(group)}>
              <h3>{t(group)}</h3>
              <div className="gameList">{games.map(row)}</div>
            </section>
          ),
      )}
    </Sheet>
  );
}

export function Hands({ count, names }: { count: number; names: string[] }) {
  const { t } = useI18n();
  return (
    <span className="handsUp tabular" role="img" aria-label={t('wishBy', { names: names.join(', ') })} title={names.join(', ')}>
      <HandPalm size={22} aria-hidden />
      {count}
    </span>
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

const AccountSheet = lazy(() => import('./Account.tsx').then((f) => ({ default: f.AccountSheet })));

interface MemberSheetProps {
  member: MemberView;
  you?: boolean;
  canGiveChips: boolean;
  canRelease: boolean;
  /** Alle warten schon lange auf diese Person. */
  canNudge?: boolean;
  onClose: () => void;
}

export function MemberSheet({ member, you = false, canGiveChips, canRelease, canNudge = false, onClose }: MemberSheetProps) {
  const { t, number } = useI18n();
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    let here = true;
    void lobby.card(member.id).then((next) => here && setCard(next));
    return () => void (here = false);
  }, [member.id]);
  const [amount, setAmount] = useState('1000');
  const [problem, setProblem] = useState<Problem | null>(null);
  const finish = (result: Problem | null) => (result ? setProblem(result) : onClose());
  if (editing) {
    return (
      <Suspense>
        <AccountSheet start="profile" onClose={onClose} />
      </Suspense>
    );
  }

  return (
    <Sheet title={t('pfTitle')} onClose={onClose}>
      <ProfileCard name={<PersonName admin={member.admin} friend={member.friend}>{member.name}</PersonName>} avatar={member.avatar} frame={member.frame} title={member.title} card={card} />
      <p className="muted tabular">
        {number(member.chips)} {t('chips')}
      </p>
      {you && card && <Button onClick={() => setEditing(true)}>{t('pfEdit')}</Button>}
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
