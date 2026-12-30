import { ArrowLeft, ArrowsClockwise, Info, PaintBrush, Translate } from '@phosphor-icons/react';
import { lazy, Suspense, useState, type ReactNode, type SubmitEvent } from 'react';
import { cleanName, CODE_LENGTH, NAME_MAX, parseCode, type Profile } from 'shared';
import { Brand } from '../brand/Brand.tsx';
import { useI18n } from '../i18n/index.ts';
import { lobby, useLobby, type Problem } from '../lobby.ts';
import { randomSeed, savedProfile, saveProfile } from '../storage.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Quiet } from '../ui/controls.tsx';
import { InfoSheet, LanguageSheet } from './sheets.tsx';

/** Kommt mit dem Zeichner, damit der Start klein bleibt. */
const AvatarEditor = lazy(() => import('../ui/AvatarEditor.tsx').then((f) => ({ default: f.AvatarEditor })));

interface FrameProps {
  nav?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: () => void;
}

function Frame({ nav, children, actions, onSubmit }: FrameProps) {
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    onSubmit?.();
  };
  const content = (
    <>
      <nav>{nav}</nav>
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

function ProblemLine({ problem }: { problem: Problem | null }) {
  const { t } = useI18n();
  const { waiting } = useLobby();
  return problem || !waiting ? (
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
  const [sheet, setSheet] = useState<'language' | 'info' | null>(null);

  if (step === 'code') return <EnterCode onBack={() => setStep('home')} />;
  if (step === 'create') {
    return <ProfileForm action={t('create')} send={lobby.create} onBack={() => setStep('home')} />;
  }
  return (
    <>
      <Frame
        nav={
          <>
            <Quiet icon={Translate} label={t('language')} onClick={() => setSheet('language')} />
            <Quiet icon={Info} label={t('info')} onClick={() => setSheet('info')} />
          </>
        }
        actions={
          <>
            <ProblemLine problem={null} />
            <Button main onClick={() => setStep('create')}>
              {t('create')}
            </Button>
            <Button onClick={() => setStep('code')}>{t('enterCode')}</Button>
          </>
        }
      >
        <h1>
          <Brand width={212} />
        </h1>
        <p className="muted" lang="zh-Latn">
          Zhōnghuá
        </p>
      </Frame>
      {sheet === 'language' && <LanguageSheet onClose={() => setSheet(null)} />}
      {sheet === 'info' && <InfoSheet onClose={() => setSheet(null)} />}
    </>
  );
}

function EnterCode({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const submit = () => {
    const code = parseCode(input);
    if (code) lobby.open(code);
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
        <span>{t('code')}</span>
        <input
          autoFocus
          value={input}
          onChange={(event) => {
            setInput(event.target.value.toUpperCase().replace(/[\s-]/g, '').slice(0, CODE_LENGTH));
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

function ProfileForm({ title, action, send, onBack }: ProfileFormProps) {
  const { t } = useI18n();
  const [profile, setProfile] = useState(savedProfile);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const submit = async () => {
    if (busy) return;
    const clean = { ...profile, name: cleanName(profile.name) };
    if (!clean.name) return setProblem('nameNeeded');
    saveProfile(clean);
    setBusy(true);
    setProblem(null);
    const result = await send(clean);
    setBusy(false);
    setProblem(result);
  };

  return (
    <Frame
      nav={<Quiet icon={ArrowLeft} label={t('back')} onClick={onBack} />}
      onSubmit={() => void submit()}
      actions={
        <>
          <ProblemLine problem={problem} />
          <Button main submit busy={busy}>
            {action}
          </Button>
        </>
      }
    >
      {title && <h1>{title}</h1>}
      <div className="picker">
        <Avatar seed={profile.avatar} size={128} />
        <div className="pickerActions">
          <Quiet
            icon={ArrowsClockwise}
            label={t('otherAvatar')}
            onClick={() => setProfile({ ...profile, avatar: randomSeed() })}
          />
          <Quiet icon={PaintBrush} label={t('avatarEdit')} onClick={() => setEditing(true)} />
        </div>
      </div>
      {editing && (
        <Suspense>
          <AvatarEditor
            avatar={profile.avatar}
            onChange={(avatar) => setProfile((old) => ({ ...old, avatar }))}
            onClose={() => setEditing(false)}
          />
        </Suspense>
      )}
      <label className="field">
        <span>{t('yourName')}</span>
        <input
          value={profile.name}
          onChange={(event) => setProfile({ ...profile, name: event.target.value })}
          maxLength={NAME_MAX * 2}
          autoComplete="nickname"
          enterKeyHint="go"
        />
      </label>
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
      <p role="status">{t(waiting ? 'waking' : 'resuming')}</p>
    </Frame>
  );
}

const ENDINGS = {
  gone: { title: 'goneTitle', text: 'goneText' },
  released: { title: 'releasedTitle', text: 'releasedText', action: 'join', run: lobby.rejoin },
  elsewhere: { title: 'elsewhereTitle', text: 'elsewhereText', action: 'continueHere', run: lobby.resumeHere },
} as const;

export function Ended({ reason }: { reason: keyof typeof ENDINGS }) {
  const { t } = useI18n();
  const ending = ENDINGS[reason];
  return (
    <Frame
      actions={
        <>
          {'action' in ending && (
            <Button main onClick={ending.run}>
              {t(ending.action)}
            </Button>
          )}
          <Button main={!('action' in ending)} onClick={lobby.home}>
            {t('toStart')}
          </Button>
        </>
      }
    >
      <h1>{t(ending.title)}</h1>
      <p className="muted">{t(ending.text)}</p>
    </Frame>
  );
}
