import { ArrowLeft, Trash } from '@phosphor-icons/react';
import { useEffect, useState, type SubmitEvent } from 'react';
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME, USERNAME_MAX, type AccountError, type AccountState, type AccountView, type GameStats } from 'shared';
import { account } from '../account.ts';
import { useI18n } from '../i18n/index.ts';
import { useProfile } from '../profile.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Quiet, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { Frame } from './Simple.tsx';
import './account.css';

type Page = 'home' | 'signUp' | 'password' | 'delete' | 'people';
const TITLES = { home: 'account', signUp: 'accNew', password: 'accPassword', delete: 'accDelete', people: 'accPeople' } as const;

export function AccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<AccountState | 'loading' | null>('loading');
  const [page, setPage] = useState<Page>('home');
  const [note, setNote] = useState('');
  const reload = () => void account.load().then(setState);
  useEffect(reload, []);

  const home = (text = '') => {
    setNote(text);
    setPage('home');
    reload();
  };
  const ready = state !== 'loading' && state?.enabled && !state.offline ? state : null;
  return (
    <Sheet title={t(TITLES[page])} onClose={onClose}>
      {page !== 'home' && <Quiet icon={ArrowLeft} label={t('back')} onClick={() => home()} />}
      {/* Steht schon da, bevor die Antwort kommt, damit das Blatt nicht leer aufgeht. */}
      {state === 'loading' && <p className="muted">{t('accLoading')}</p>}
      {state !== 'loading' && !ready && <p>{t(state && !state.enabled ? 'accOff' : 'accError.offline')}</p>}
      {ready && page === 'home' && (ready.account ? <Mine state={ready} me={ready.account} note={note} go={setPage} /> : <SignIn note={note} done={home} go={setPage} />)}
      {ready && page === 'signUp' && <SignUp done={home} />}
      {ready && page === 'password' && <ChangePassword done={home} />}
      {ready && page === 'delete' && <Delete done={home} />}
      {ready && page === 'people' && <People />}
      {ready && page === 'home' && !ready.account && ready.owner && <Button onClick={() => setPage('people')}>{t('accPeople')}</Button>}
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
  if (out) return <SignIn note="" done={() => go('home')} go={go} />;
  return (
    <>
      <div className="accMe">
        <Avatar seed={me.avatar} size={56} />
        <div>
          <strong>{me.name}</strong>
          <span className="small muted">
            {me.username}
            {me.role === 'admin' && `, ${t('accAdmin')}`}
          </span>
        </div>
      </div>
      {note && <p role="status">{note}</p>}
      <Stats stats={state.stats} />
      {problem}
      {(me.role === 'admin' || state.owner) && <Button onClick={() => go('people')}>{t('accPeople')}</Button>}
      <Button onClick={() => go('password')}>{t('accPassword')}</Button>
      <Button busy={busy} onClick={() => void send(account.signOut, () => setOut(true))}>
        {t('signOut')}
      </Button>
      <Quiet icon={Trash} label={t('accDelete')} onClick={() => go('delete')} />
    </>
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

/** Nur für Admins. Der Server prüft das bei jeder Anfrage selbst. */
function People() {
  const { t } = useI18n();
  const [people, setPeople] = useState<AccountView[] | 'loading' | null>('loading');
  const [link, setLink] = useState<{ id: string; url: string; copied: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => void account.list().then(setPeople), []);
  const create = async (id: string) => {
    setFailed(false);
    const url = await account.link(id);
    if (!url) return setFailed(true);
    setLink({ id, url, copied: false });
  };
  if (people === 'loading') return <p className="muted">{t('accLoading')}</p>;
  if (!people) return <p role="alert">{t('accError.offline')}</p>;
  return (
    <>
      <p>{t('accLinkText')}</p>
      <ul className="accPeople">
        {people.map((p) => (
          <li key={p.id}>
            <Press kind="side" className="choice" onClick={() => void create(p.id)}>
              <Avatar seed={p.avatar} size={40} />
              <span>
                {p.username}
                <span className="small muted">{p.role === 'admin' ? `${p.name}, ${t('accAdmin')}` : p.name}</span>
              </span>
            </Press>
            {link?.id === p.id && (
              <div className="accLink">
                <code className="small">{link.url}</code>
                <Button
                  main
                  onClick={() =>
                    void navigator.clipboard.writeText(link.url).then(
                      () => setLink({ ...link, copied: true }),
                      () => undefined,
                    )
                  }
                >
                  {t(link.copied ? 'linkCopied' : 'accCopy')}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {failed && <p role="alert">{t('accError.offline')}</p>}
    </>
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
