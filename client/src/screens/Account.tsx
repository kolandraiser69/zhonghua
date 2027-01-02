import { ArrowLeft, Trash } from '@phosphor-icons/react';
import { lazy, Suspense, useEffect, useState, type SubmitEvent } from 'react';
import { BANNERS, cleanBio, PASSWORD_MAX, PASSWORD_MIN, PROFILE_BIO, PROFILE_PRONOUNS, USERNAME, USERNAME_MAX, withPicture, type About, type ProfileCard as Card, type AccountError, type AccountState, type AccountView, type GameStats } from 'shared';
import { account } from '../account.ts';
import { useI18n } from '../i18n/index.ts';
import { useProfile } from '../profile.ts';
import { Button, Quiet, Sheet, Toggle } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { ProfileCard } from '../ui/ProfileCard.tsx';
import { AdminName, PersonName } from '../ui/PersonName.tsx';
import { Frame } from './Simple.tsx';
import { Trophies } from './Trophies.tsx';
import './account.css';

const AdminSheet = lazy(() => import('./Admin.tsx').then((f) => ({ default: f.AdminSheet })));

type Page = 'home' | 'profile' | 'signUp' | 'password' | 'delete' | 'admin' | 'trophies';
const TITLES = { home: 'account', profile: 'pfTitle', signUp: 'accNew', password: 'accPassword', delete: 'accDelete', admin: 'adTitle', trophies: 'trTitle' } as const;

export function AccountSheet({ start = 'home', onClose }: { start?: 'home' | 'profile'; onClose: () => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<AccountState | 'loading' | null>('loading');
  const [page, setPage] = useState<Page>(start);
  const [note, setNote] = useState('');
  const reload = () => void account.load().then(setState);
  useEffect(reload, []);

  const home = (text = '') => {
    setNote(text);
    setPage('home');
    reload();
  };
  const ready = state !== 'loading' && state?.enabled && !state.offline ? state : null;
  if (page === 'admin') {
    return (
      <Suspense>
        <AdminSheet onBack={() => home()} onClose={onClose} />
      </Suspense>
    );
  }
  return (
    <Sheet title={t(TITLES[page])} onClose={onClose}>
      {page !== 'home' && <Quiet icon={ArrowLeft} label={t('back')} onClick={() => home()} />}
      {/* Steht schon da, bevor die Antwort kommt, damit das Blatt nicht leer aufgeht. */}
      {state === 'loading' && <p className="muted">{t('accLoading')}</p>}
      {state !== 'loading' && !ready && <p>{t(state && !state.enabled ? 'accOff' : 'accError.offline')}</p>}
      {ready && page === 'home' && (ready.account ? <Mine state={ready} me={ready.account} note={note} go={setPage} /> : <SignIn note={note} done={home} go={setPage} />)}
      {ready && page === 'signUp' && <SignUp done={home} />}
      {ready && page === 'profile' && ready.account && <EditProfile state={ready} me={ready.account} done={home} />}
      {ready && page === 'trophies' && ready.account && <Trophies avatar={ready.picture ? withPicture(ready.account.avatar, ready.picture) : ready.account.avatar} />}
      {ready && page === 'password' && <ChangePassword done={home} />}
      {ready && page === 'delete' && <Delete done={home} />}
      {/* Mit dem Passwort des Besitzers geht die Verwaltung auch ohne Konto und ohne Datenbank. */}
      {state !== 'loading' && state?.owner && !state.account && page === 'home' && <Button onClick={() => setPage('admin')}>{t('adTitle')}</Button>}
    </Sheet>
  );
}

/** Schickt ein Formular ab und zeigt, was nicht geklappt hat. */
function useSend() {
  const { t } = useI18n();
  const [error, setError] = useState<AccountError | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (action: () => Promise<AccountError | null>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (result) setError(result);
    else done();
  };
  const problem = error && (
    <p role="alert" className="accProblem">
      {t(`accError.${error}`, { n: PASSWORD_MIN })}
    </p>
  );
  return { send, setError, busy, problem };
}
const onSubmit = (run: () => void) => (event: SubmitEvent) => {
  event.preventDefault();
  run();
};

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  complete: 'username' | 'current-password' | 'new-password';
}
function Field({ label, value, onChange, complete }: FieldProps) {
  const name = complete === 'username';
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={name ? 'text' : 'password'}
        name={complete}
        autoComplete={complete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={name ? USERNAME_MAX : PASSWORD_MAX}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SignIn({ note, done, go }: { note: string; done: () => void; go: (page: Page) => void }) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const { send, busy, problem } = useSend();
  return (
    <form className="stack" noValidate onSubmit={onSubmit(() => void send(() => account.signIn(name, password), done))}>
      <p>{note || t('accWhy')}</p>
      <Field label={t('accUsername')} value={name} onChange={setName} complete="username" />
      <Field label={t('password')} value={password} onChange={setPassword} complete="current-password" />
      {problem}
      <Button main submit busy={busy}>
        {t('signIn')}
      </Button>
      <Button onClick={() => go('signUp')}>{t('accNew')}</Button>
      <p className="small muted">{t('accForgot')}</p>
    </form>
  );
}

function SignUp({ done }: { done: () => void }) {
  const { t } = useI18n();
  const profile = useProfile();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const { send, setError, busy, problem } = useSend();
  const submit = () => {
    if (!USERNAME.test(name.trim())) return setError('usernameInvalid');
    if (password.length < PASSWORD_MIN) return setError('passwordShort');
    void send(() => account.signUp(name.trim(), password, profile), done);
  };
  return (
    <form className="stack" noValidate onSubmit={onSubmit(submit)}>
      <Field label={t('accUsername')} value={name} onChange={setName} complete="username" />
      <Field label={t('accPasswordMin', { n: PASSWORD_MIN })} value={password} onChange={setPassword} complete="new-password" />
      {problem}
      <Button main submit busy={busy}>
        {t('accCreate')}
      </Button>
      <p className="small muted">
        {t('accPrivacy')} {t('logNote')}
      </p>
    </form>
  );
}

function Mine({ state, me, note, go }: { state: AccountState; me: AccountView; note: string; go: (page: Page) => void }) {
  const { t } = useI18n();
  const { send, busy, problem } = useSend();
  const [out, setOut] = useState(false);
  const card = useCard();
  if (out) return <SignIn note="" done={() => go('home')} go={go} />;
  return (
    <>
      <ProfileCard {...faceOf(state, me)} card={card} />
      <p className="small muted">
        {t('accUsername')}: {me.username}
        {me.role === 'admin' && `, ${t('accAdmin')}`}
      </p>
      {note && <p role="status">{note}</p>}
      <Button onClick={() => go('profile')}>{t('pfEdit')}</Button>
      <Stats stats={state.stats} />
      {problem}
      <Button onClick={() => go('trophies')}>{t('trTitle')}</Button>
      {me.role === 'admin' && <Button onClick={() => go('admin')}><AdminName>{t('adTitle')}</AdminName></Button>}
      <Button onClick={() => go('password')}>{t('accPassword')}</Button>
      <Button busy={busy} onClick={() => void send(account.signOut, () => setOut(true))}>
        {t('signOut')}
      </Button>
      <Quiet icon={Trash} label={t('accDelete')} onClick={() => go('delete')} />
    </>
  );
}

const faceOf = (state: AccountState, me: AccountView) => ({
  name: <PersonName admin={me.role === 'admin'} friend={me.friend}>{me.name}</PersonName>,
  avatar: state.picture ? withPicture(me.avatar, state.picture) : me.avatar,
  frame: state.look.frame,
  title: state.look.title,
});

/** Die eigene Karte, `undefined` bis sie da ist. */
function useCard(): Card | undefined {
  const [card, setCard] = useState<Card | undefined>();
  useEffect(() => void account.card().then((next) => next && setCard(next)), []);
  return card;
}

/** Profil bearbeiten: oben die Karte, wie sie die anderen sehen, darunter die Felder. */
function EditProfile({ state, me, done }: { state: AccountState; me: AccountView; done: (note: string) => void }) {
  const { t, number } = useI18n();
  const card = useCard();
  const [change, setChange] = useState<Partial<About>>({});
  const { send, busy, problem } = useSend();
  if (!card) return <ProfileCard {...faceOf(state, me)} card={undefined} />;
  const about: About = { banner: card.banner, pronouns: card.pronouns, bio: card.bio, numbers: card.numbers, ...change };
  const set = (next: Partial<About>) => setChange({ ...change, ...next });
  const hidden = about.numbers ? {} : { played: null, won: null, games: [] };
  return (
    <form className="stack" noValidate onSubmit={onSubmit(() => void send(() => account.setAbout(about), () => done(t('pfSaved'))))}>
      <ProfileCard {...faceOf(state, me)} card={{ ...card, ...about, ...hidden, bio: cleanBio(about.bio) }} />
      <fieldset className="plain">
        <legend>{t('pfBanner')}</legend>
        <div className="bannerDots">
          {BANNERS.map((banner) => (
            <Press key={banner} kind="chip" className="bannerDot" data-banner={banner} aria-pressed={about.banner === banner} aria-label={t(`pfBanner.${banner}`)} onClick={() => set({ banner })} />
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>{t('pfPronouns')}</span>
        <input maxLength={PROFILE_PRONOUNS} placeholder={t('pfPronounsHint')} value={about.pronouns} onChange={(event) => set({ pronouns: event.target.value })} />
      </label>
      <label className="field">
        <span>{t('pfBio')}</span>
        <textarea rows={4} maxLength={PROFILE_BIO} value={about.bio} onChange={(event) => set({ bio: event.target.value })} />
        <span className="small muted tabular">{t('pfLeft', { n: number(PROFILE_BIO - [...about.bio].length) })}</span>
      </label>
      <Toggle label={t('pfNumbers')} text={t('pfNumbersText')} on={about.numbers} onChange={(numbers) => set({ numbers })} />
      {problem}
      <Button main submit busy={busy}>
        {t('pfSave')}
      </Button>
      <p className="small muted">{t('pfWho')}</p>
    </form>
  );
}

function Stats({ stats }: { stats: GameStats[] }) {
  const { t, number } = useI18n();
  if (stats.length === 0) return <p className="muted">{t('accNoStats')}</p>;
  const chips = stats.some((s) => s.change !== null);
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n).replace('-', '−'));
  return (
    <table className="accStats tabular">
      <thead>
        <tr className="small muted">
          <th scope="col">{t('accGame')}</th>
          <th scope="col">{t('accPlayed')}</th>
          <th scope="col">{t('accWon')}</th>
          {chips && <th scope="col">{t('chips')}</th>}
        </tr>
      </thead>
      <tbody>
        {[...stats]
          .sort((a, b) => b.played - a.played)
          .map((s) => (
            <tr key={s.game}>
              <th scope="row">{t(`game.${s.game}`)}</th>
              <td>{number(s.played)}</td>
              <td>{number(s.won)}</td>
              {chips && <td>{s.change === null ? '' : signed(s.change)}</td>}
            </tr>
          ))}
      </tbody>
    </table>
  );
}

function ChangePassword({ done }: { done: (note: string) => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [next, setNext] = useState('');
  const { send, setError, busy, problem } = useSend();
  const submit = () => {
    if (next.length < PASSWORD_MIN) return setError('passwordShort');
    void send(() => account.setPassword(password, next), () => done(t('accPasswordDone')));
  };
  return (
    <form className="stack" noValidate onSubmit={onSubmit(submit)}>
      <Field label={t('accPasswordOld')} value={password} onChange={setPassword} complete="current-password" />
      <Field label={t('accPasswordMin', { n: PASSWORD_MIN })} value={next} onChange={setNext} complete="new-password" />
      {problem}
      <Button main submit busy={busy}>
        {t('accPassword')}
      </Button>
    </form>
  );
}

function Delete({ done }: { done: (note: string) => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const { send, busy, problem } = useSend();
  return (
    <form className="stack" noValidate onSubmit={onSubmit(() => void send(() => account.remove(password), () => done(t('accDeleted'))))}>
      <p>{t('accDeleteText')}</p>
      <Field label={t('password')} value={password} onChange={setPassword} complete="current-password" />
      {problem}
      <Button submit busy={busy}>
        {t('accDeleteSure')}
      </Button>
    </form>
  );
}

/** Öffnet sich über den Einmal-Link vom Admin. */
export function ResetPassword({ token, onDone }: { token: string; onDone: () => void }) {
  const { t } = useI18n();
  const [next, setNext] = useState('');
  const [over, setOver] = useState(false);
  const { send, setError, busy, problem } = useSend();
  const submit = () => {
    if (over) return onDone();
    if (next.length < PASSWORD_MIN) return setError('passwordShort');
    void send(() => account.reset(token, next), () => setOver(true));
  };
  return (
    <Frame
      nav={<Quiet icon={ArrowLeft} label={t('toStart')} onClick={onDone} />}
      onSubmit={submit}
      actions={
        <>
          <div className="problem">{problem}</div>
          <Button main submit busy={busy}>
            {t(over ? 'toStart' : 'accPasswordSave')}
          </Button>
        </>
      }
    >
      <h1>{t(over ? 'accPasswordDone' : 'accPasswordNew')}</h1>
      {over ? (
        <p className="muted">{t('accResetDone')}</p>
      ) : (
        <Field label={t('accPasswordMin', { n: PASSWORD_MIN })} value={next} onChange={setNext} complete="new-password" />
      )}
    </Frame>
  );
}
