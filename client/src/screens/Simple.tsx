import { ArrowLeft, Info } from '@phosphor-icons/react';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { cleanName, EVENT_CODE_LENGTH, NAME_MAX, parseCode, parseEventCode, type Profile } from 'shared';
import { Brand } from '../brand/Brand.tsx';
import { useI18n } from '../i18n/index.ts';
import { device } from '../device.ts';
import { evenings, lobby, useLobby, type Problem } from '../lobby.ts';
import { setProfile, useProfile } from '../profile.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Quiet } from '../ui/controls.tsx';
import { Loading } from '../ui/Loading.tsx';
import { WeebMascot } from '../weeb/WeebMascot.tsx';
import { SettingsButton } from './Settings.tsx';
import { InfoSheet } from './sheets.tsx';

interface FrameProps {
  nav?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: () => void;
}

export function Frame({ nav, children, actions, onSubmit }: FrameProps) {
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    onSubmit?.();
  };
  const content = (
    <>
      <nav>
        {nav}
        <SettingsButton />
      </nav>
      <div className="center">{children}</div>
      <div className="bottom">{actions}</div>
    </>
  );
  return onSubmit ? (
    <form className="screen simple" onSubmit={submit} noValidate>
      {content}
    </form>
  ) : (
    <main className="screen simple">{content}</main>
  );
}

/** `quiet`: Dass der Server aufwacht, steht schon unter der Ladeanimation. */
function ProblemLine({ problem, quiet = false }: { problem: Problem | null; quiet?: boolean }) {
  const { t } = useI18n();
  const { waiting } = useLobby();
  return problem || !waiting || quiet ? (
    <p className="problem" role="alert">
      {problem && t(`error.${problem}`)}
    </p>
  ) : (
    <p className="problem muted small" role="status">
      {t('waking')}
    </p>
  );
}

export function Start() {
  const { t } = useI18n();
  const [step, setStep] = useState<'home' | 'code' | 'create'>('home');
  const [info, setInfo] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const { waiting } = useLobby();
  const profile = useProfile();
  // Nach dem Namen wird nur beim ersten Mal gefragt.
  const create = async () => {
    if (!profile.name) return setStep('create');
    setBusy(true);
    setProblem(null);
    setProblem(await lobby.create(profile));
    setBusy(false);
  };

  if (step === 'code') return <EnterCode onBack={() => setStep('home')} />;
  if (step === 'create') {
    return <ProfileForm action={t('create')} send={lobby.create} onBack={() => setStep('home')} />;
  }
  return (
    <>
      <Frame
        nav={<Quiet icon={Info} label={t('info')} onClick={() => setInfo(true)} />}
        actions={
          <>
            <ProblemLine problem={problem} quiet={busy} />
            <Button main busy={busy} onClick={() => void create()}>
              {t('create')}
            </Button>
            <Button onClick={() => setStep('code')}>{t('enterCode')}</Button>
            <Button onClick={lobby.bets}>{t('btTitle')}</Button>
            <Button onClick={evenings.browse}>{t('evTitle')}</Button>
            <Button onClick={() => device.open((n) => t('dvPerson', { n }))}>{t('dvTitle')}</Button>
          </>
        }
      >
        {busy && waiting ? (
          <Loading text={t('waking')} />
        ) : (
          <>
            <h1>
              <Brand width={212} />
            </h1>
            <p className="muted" lang="zh-Latn">
              Zhōnghuá
            </p>
            <WeebMascot />
          </>
        )}
      </Frame>
      {info && <InfoSheet onClose={() => setInfo(false)} />}
    </>
  );
}

function EnterCode({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const submit = () => {
    const code = parseCode(input);
    const evening = parseEventCode(input);
    if (code) lobby.open(code);
    else if (evening) evenings.open(evening);
    else setProblem('lobbyNotFound');
  };
  return (
    <Frame
      nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={onBack} />}
      onSubmit={submit}
      actions={
        <>
          <ProblemLine problem={problem} />
          <Button main submit>
            {t('next')}
          </Button>
        </>
      }
    >
      <label className="field codeInput">
        <span>{t('evAnyCode')}</span>
        <input
          autoFocus
          value={input}
          onChange={(event) => {
            setInput(event.target.value.toUpperCase().replace(/[\s-]/g, '').slice(0, EVENT_CODE_LENGTH));
            setProblem(null);
          }}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
        />
      </label>
    </Frame>
  );
}

interface ProfileFormProps {
  title?: string;
  action: string;
  send: (profile: Profile) => Promise<Problem | null>;
  onBack: () => void;
}

export function ProfileForm({ title, action, send, onBack }: ProfileFormProps) {
  const { t } = useI18n();
  const profile = useProfile();
  const { waiting } = useLobby();
  const [asks] = useState(!profile.name);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const clean = { ...profile, name: cleanName(name) || profile.name };
    if (!clean.name) return setProblem('nameNeeded');
    setProfile(clean);
    setBusy(true);
    setProblem(null);
    const result = await send(clean);
    setBusy(false);
    setProblem(result);
  };

  if (busy && waiting) {
    return (
      <Frame nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={onBack} />}>
        <Loading text={t('waking')} />
      </Frame>
    );
  }
  return (
    <Frame
      nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={onBack} />}
      onSubmit={() => void submit()}
      actions={
        <>
          <ProblemLine problem={problem} quiet={busy} />
          <Button main submit busy={busy}>
            {action}
          </Button>
        </>
      }
    >
      {title && <h1>{title}</h1>}
      <div className="picker">
        <Avatar seed={profile.avatar} size={128} />
        {!asks && <p>{profile.name}</p>}
      </div>
      {asks && (
        <label className="field">
          <span>{t('yourName')}</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_MAX * 2}
            autoComplete="nickname"
            enterKeyHint="go"
          />
        </label>
      )}
      <p className="muted small">{t('gearHint')}</p>
    </Frame>
  );
}

export function Join({ code }: { code: string }) {
  const { t } = useI18n();
  return (
    <ProfileForm
      title={`${t('code')} ${code}`}
      action={t('join')}
      send={(profile) => lobby.join(code, profile)}
      onBack={lobby.home}
    />
  );
}

export function Resuming() {
  const { t } = useI18n();
  const { waiting } = useLobby();
  return (
    <Frame nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={lobby.home} />}>
      <Loading text={t(waiting ? 'waking' : 'resuming')} />
    </Frame>
  );
}

const ENDINGS = {
  gone: { title: 'goneTitle', text: 'goneText' },
  released: { title: 'releasedTitle', text: 'releasedText', action: 'join', run: lobby.rejoin },
  elsewhere: { title: 'elsewhereTitle', text: 'elsewhereText', action: 'continueHere', run: lobby.resumeHere },
  kicked: { title: 'kickedTitle', text: 'kickedText' },
  closed: { title: 'closedTitle', text: 'closedText' },
  blocked: { title: 'blockedTitle', text: 'blockedText', action: 'tryAgain', run: () => void lobby.reconnect() },
} as const;

export function Ended({ reason }: { reason: keyof typeof ENDINGS }) {
  const { t } = useI18n();
  const ending = ENDINGS[reason];
  // Vom Tisch eines Abends geht es zurück zum Abend. Dort gibt es den Platz auch nach einem Neustart.
  const { eventCode } = useLobby();
  return (
    <Frame
      actions={
        <>
          {eventCode && reason !== 'blocked' && (
            <Button main onClick={() => evenings.open(eventCode)}>
              {t('evBack')}
            </Button>
          )}
          {'action' in ending && !(eventCode && reason === 'released') && (
            <Button main={!eventCode || reason === 'blocked'} onClick={ending.run}>
              {t(ending.action)}
            </Button>
          )}
          {reason !== 'blocked' && (
            <Button main={!eventCode && !('action' in ending)} onClick={lobby.home}>
              {t('toStart')}
            </Button>
          )}
        </>
      }
    >
      <h1>{t(ending.title)}</h1>
      <p className="muted">{t(ending.text)}</p>
    </Frame>
  );
}
