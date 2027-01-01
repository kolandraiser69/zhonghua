import { ArrowLeft } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useState, type SubmitEvent } from 'react';
import { EVENT_CHESS, EVENT_GO, EVENT_MODES, EVENT_TITLE_MAX, TOURNAMENT_GAMES, type EventCard, type EventMode, type GameId } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { LANGUAGES, useI18n } from '../i18n/index.ts';
import { evenings, lobby, useLobby, type Problem } from '../lobby.ts';
import { useProfile } from '../profile.ts';
import { savedAccount } from '../storage.ts';
import { Button, Choice, Quiet } from '../ui/controls.tsx';
import { Loading } from '../ui/Loading.tsx';
import { Press } from '../ui/Press.tsx';
import { SettingsButton } from './Settings.tsx';
import { GROUPS } from './sheets.tsx';
import './evening.css';

const AccountSheet = lazy(() => import('./Account.tsx').then((f) => ({ default: f.AccountSheet })));

/** Chrome formatiert Bosnisch englisch. Kroatische Wochentage heißen gleich. */
export function useWhen(): (at: number) => string {
  const { language } = useI18n();
  const locale = language === 'bs' ? 'hr-HR' : LANGUAGES[language].numbers;
  return (at) => {
    const year = new Date(at).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const };
    return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'numeric', ...year, hour: '2-digit', minute: '2-digit' }).format(at);
  };
}

export function Evenings() {
  const { t } = useI18n();
  const { waiting } = useLobby();
  const when = useWhen();
  const [list, setList] = useState<EventCard[] | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [step, setStep] = useState<'list' | 'plan' | 'account'>('list');
  const load = () =>
    void evenings.list().then((answer) => {
      if ('problem' in answer) return setProblem(answer.problem);
      setProblem(null);
      setList(answer.data);
    });
  useEffect(load, []);

  if (step === 'plan') return <Plan onBack={() => setStep('list')} onAccount={() => setStep('account')} />;
  const plan = () => setStep(savedAccount() ? 'plan' : 'account');
  return (
    <main className="screen evening">
      <header>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={lobby.home} />
        <SettingsButton />
      </header>
      <div className="eveningTitle">
        <h1>{t('evTitle')}</h1>
        <p className="muted">{t('evIntro')}</p>
      </div>
      {!list && !problem && <Loading text={t(waiting ? 'waking' : 'evLoading')} />}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      {list?.length === 0 && <p>{t('evNone')}</p>}
      {list && list.length > 0 && (
        <ul className="eveningList">
          {list.map((e) => (
            <li key={e.code}>
              <Press kind="side" className="choice" onClick={() => evenings.open(e.code)}>
                <GamePiece game={e.game} />
                <span className="grow">
                  <strong>{e.title}</strong>
                  <span className="small muted">
                    {t(`evMode.${e.mode}`)}, {when(e.startsAt)}
                  </span>
                </span>
                <span className="small muted">{t(`evStatus.${e.status}`)}</span>
              </Press>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        {problem ? (
          <Button main onClick={load}>
            {t('evRetry')}
          </Button>
        ) : (
          <Button main onClick={plan}>
            {t('evPlan')}
          </Button>
        )}
      </div>
      {step === 'account' && (
        <Suspense>
          <AccountSheet onClose={() => setStep(savedAccount() ? 'plan' : 'list')} />
        </Suspense>
      )}
    </main>
  );
}

/** Heute um 20 Uhr, oder zur nächsten vollen Stunde, wenn es schon später ist. */
function suggested(): string {
  const at = new Date();
  if (at.getHours() < 20) at.setHours(20, 0, 0, 0);
  else at.setHours(at.getHours() + 1, 0, 0, 0);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function Plan({ onBack, onAccount }: { onBack: () => void; onAccount: () => void }) {
  const { t } = useI18n();
  const profile = useProfile();
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<EventMode>('open');
  const [game, setGame] = useState<GameId>('chess');
  const [minutes, setMinutes] = useState(5);
  const [size, setSize] = useState(9);
  const [when, setWhen] = useState(suggested);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const cup = mode !== 'open';

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const setting = !cup ? 0 : game === 'chess' ? minutes : game === 'go' ? size : 0;
    const result = await evenings.create({ title: title.trim() || t('evTitleOne'), game, mode, setting, startsAt: new Date(when).getTime() }, profile);
    setBusy(false);
    if (result === 'accountNeeded') return onAccount();
    setProblem(result);
  };
  return (
    <form className="screen evening" onSubmit={(event) => void submit(event)} noValidate>
      <header>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={onBack} />
        <SettingsButton />
      </header>
      <h1>{t('evPlan')}</h1>
      <label className="field">
        <span>{t('evName')}</span>
        <input value={title} placeholder={t('evTitleOne')} maxLength={EVENT_TITLE_MAX} autoComplete="off" enterKeyHint="done" onChange={(event) => setTitle(event.target.value)} />
      </label>
      <div className="eveningMode">
        <Choice
          label={t('evModeLabel')}
          value={mode}
          options={EVENT_MODES.map((value) => ({ value, label: t(`evMode.${value}`) }))}
          onChange={(next) => {
            setMode(next);
            if (next !== 'open' && !TOURNAMENT_GAMES.includes(game)) setGame('chess');
          }}
        />
        <p className="small muted">{t(`evModeText.${mode}`)}</p>
      </div>
      <label className="field">
        <span>{t(cup ? 'evGame' : 'evFirstGame')}</span>
        <select value={game} onChange={(event) => setGame(event.target.value as GameId)}>
          {cup
            ? TOURNAMENT_GAMES.map((id) => (
                <option key={id} value={id}>
                  {t(`game.${id}`)}
                </option>
              ))
            : GROUPS.map(([group, games]) => (
                <optgroup key={group} label={t(group)}>
                  {games.map((id) => (
                    <option key={id} value={id}>
                      {t(`game.${id}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
        </select>
      </label>
      {cup && game === 'chess' && (
        <Choice
          label={t('evTempo')}
          value={minutes}
          options={Object.entries(EVENT_CHESS).map(([value, bonus]) => ({ value: Number(value), label: `${value} + ${bonus}` }))}
          onChange={setMinutes}
        />
      )}
      {cup && game === 'go' && <Choice label={t('size')} value={size} options={EVENT_GO.map((value) => ({ value, label: `${value} × ${value}` }))} onChange={setSize} />}
      <label className="field">
        <span>{t('evWhen')}</span>
        <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
      </label>
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      <div className="actions">
        <Button main submit busy={busy}>
          {t('evCreate')}
        </Button>
      </div>
    </form>
  );
}
