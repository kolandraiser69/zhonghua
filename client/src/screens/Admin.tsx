import { ArrowLeft, Trash } from '@phosphor-icons/react';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { AUDIT_KINDS, FEATURES, withPicture, type AdminAction, type AdminAnswers, type AdminError, type AuditKind, type EventCard, type LogRow, type PersonRow, type Switch, type TableRow } from 'shared';
import { ask } from '../admin.ts';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { evenings, useLobby } from '../lobby.ts';
import { useProfile } from '../profile.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Confirm, Quiet, Sheet } from '../ui/controls.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';
import { GROUPS } from './sheets.tsx';
import './account.css';
import './admin.css';

type Page = { at: 'home' | 'people' | 'tables' | 'events' | 'switches' | 'log' | 'picture' } | { at: 'table' | 'chat'; code: string };
const SECTIONS = [
  ['people', 'adPeople'],
  ['tables', 'adTables'],
  ['events', 'evTitle'],
  ['switches', 'adSwitches'],
  ['log', 'adLog'],
  ['picture', 'adPicture'],
] as const;
const ERRORS: Record<AdminError, MessageKey> = {
  invalid: 'error.invalid', denied: 'adDenied', offline: 'error.offline', gone: 'adGone', protected: 'adProtected', tooFast: 'error.tooFast', noPicture: 'adPictureBad',
};
/** Was eine Nachfrage braucht, bevor es passiert. */
interface Sure {
  title: string;
  text: string;
  action: string;
  run: () => void;
}
interface PageProps {
  go: (page: Page) => void;
  sure: (next: Sure) => void;
}

/** Nur für Besitzer und Admins. Was hier steht, hat der Server schon geprüft und gefiltert. */
export function AdminSheet({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const [page, setPage] = useState<Page>({ at: 'home' });
  const [sure, setSure] = useState<Sure | null>(null);
  const title = page.at === 'home' ? t('adTitle') : page.at === 'chat' ? t('chat') : page.at === 'table' ? `${t('code')} ${page.code}` : t(SECTIONS.find(([at]) => at === page.at)![1]);
  const back = () => {
    if (page.at === 'home') onBack();
    else setPage(page.at === 'chat' ? { at: 'table', code: page.code } : { at: page.at === 'table' ? 'tables' : 'home' });
  };
  const props = { go: setPage, sure: setSure };
  return (
    <>
      <Sheet admin title={title} onClose={onClose}>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={back} />
        {page.at === 'home' &&
          SECTIONS.map(([at, label]) => (
            <Button key={at} onClick={() => setPage({ at })}>
              {t(label)}
            </Button>
          ))}
        {page.at === 'people' && <People {...props} />}
        {page.at === 'tables' && <Tables {...props} />}
        {page.at === 'table' && <Table {...props} code={page.code} />}
        {page.at === 'chat' && <Chat code={page.code} />}
        {page.at === 'events' && <Evenings {...props} />}
        {page.at === 'switches' && <Switches />}
        {page.at === 'log' && <Log />}
        {page.at === 'picture' && <MyPicture />}
      </Sheet>
      {sure && <Confirm title={sure.title} text={sure.text} action={sure.action} onConfirm={sure.run} onClose={() => setSure(null)} />}
    </>
  );
}

/** Lädt eine Seite und führt Aktionen darauf aus. Danach steht der neue Stand da. */
function useAdmin<A extends AdminAction>(action: A, input: object = {}) {
  const { t } = useI18n();
  const [data, setData] = useState<AdminAnswers[A] | null>(null);
  const [error, setError] = useState<AdminError | null>(null);
  const wish = JSON.stringify(input);
  const load = useCallback(async () => {
    const answer = await ask(action, JSON.parse(wish) as object);
    if ('error' in answer) return setError(answer.error);
    setError(null);
    setData(answer);
  }, [action, wish]);
  useEffect(() => void load(), [load]);
  const act = async <B extends AdminAction>(next: B, more: object): Promise<AdminAnswers[B] | null> => {
    const answer = await ask(next, more);
    if ('error' in answer) {
      setError(answer.error);
      return null;
    }
    await load();
    return answer;
  };
  const note = error ? <p role="alert">{t(ERRORS[error])}</p> : data ? null : <p className="muted">{t('accLoading')}</p>;
  return { data, act, note };
}

function People({ sure }: PageProps) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [link, setLink] = useState<{ id: string; url: string; copied: boolean } | null>(null);
  const { data, act, note } = useAdmin('people', { search });
  const offline = useNoDatabase();
  const createLink = async (id: string) => {
    const answer = await act('link', { id });
    // Der Schlüssel steht hinter dem #, damit er in keinem Protokoll landet.
    if (answer) setLink({ id, url: `${location.origin}/#reset=${answer.token}`, copied: false });
  };
  const block = (p: PersonRow) =>
    p.blocked
      ? void act('block', { id: p.id, on: false })
      : sure({ title: t('adBlockOne', { name: p.username }), text: t('adBlockText'), action: t('adBlock'), run: () => void act('block', { id: p.id, on: true }) });
  return (
    <>
      {offline ? (
        <p>{t('adNoDb')}</p>
      ) : (
        <SearchField label={t('adSearch')} value={text} onChange={setText} onSearch={() => setSearch(text.trim())} />
      )}
      {note}
      {data && data.guests.length > 0 && (
        <section className="adGroup">
          <h3>{t('adGuests')}</h3>
          {data.guests.map((g) => (
            <div key={g.id} className="adLine">
              <span>{g.name}</span>
              <Button onClick={() => void act('guest', { id: g.id })}>{t('adUnblock')}</Button>
            </div>
          ))}
        </section>
      )}
      {data && !offline && data.people.length === 0 && <p className="muted">{t('adNoPeople')}</p>}
      <ul className="accPeople">
        {data?.people.map((p) => (
          <li key={p.id}>
            <Press kind="side" className="choice" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              <Avatar seed={p.avatar} size={40} />
              <span>
                <PersonName admin={p.role === 'admin'} friend={p.friend}>{p.username}</PersonName>
                <span className="small muted">{[p.name, p.role === 'admin' && t('accAdmin'), p.blocked && t('adBlocked')].filter(Boolean).join(', ')}</span>
              </span>
            </Press>
            {open === p.id && (
              <div className="accLink">
                {link?.id === p.id ? (
                  <>
                    <p className="small">{t('adLinkText')}</p>
                    <code className="small">{link.url}</code>
                    <Button main onClick={() => void navigator.clipboard.writeText(link.url).then(() => setLink({ ...link, copied: true }), () => undefined)}>
                      {t(link.copied ? 'linkCopied' : 'accCopy')}
                    </Button>
                  </>
                ) : (
                  <Button onClick={() => void createLink(p.id)}>{t('adLink')}</Button>
                )}
                {p.role !== 'admin' && <Button onClick={() => void act('friend', { id: p.id, on: !p.friend })}>{t(p.friend ? 'adUnfriend' : 'adFriend')}</Button>}
                {p.blocked || !p.protected ? <Button onClick={() => block(p)}>{t(p.blocked ? 'adUnblock' : 'adBlock')}</Button> : p.role === 'admin' && <p className="small muted">{t('adProtected')}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {data?.people.length === 100 && <p className="small muted">{t('adMax')}</p>}
    </>
  );
}

/** Das eigene Profilbild. Der Server holt es ab und prüft es, bevor es gilt. */
function MyPicture() {
  const { t } = useI18n();
  const { avatar } = useProfile();
  const { data, act, note } = useAdmin('picture');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (url: string | null) => {
    setBusy(true);
    if (await act('picture', { url })) setText('');
    setBusy(false);
  };
  if (!data) return note;
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) void save(text.trim());
      }}
    >
      <div className="trophyLook">
        <Avatar seed={data.id ? withPicture(avatar, data.id) : avatar} size={88} />
      </div>
      <p className="small muted">{t('adPictureText')}</p>
      <label className="field">
        <span>{t('adPictureUrl')}</span>
        <input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={500} placeholder={data.url ?? 'https://'} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {note}
      <Button main submit busy={busy}>
        {t('adPictureSave')}
      </Button>
      {data.url && (
        <Button busy={busy} onClick={() => void save(null)}>
          {t('adPictureOff')}
        </Button>
      )}
    </form>
  );
}

function Tables({ go }: PageProps) {
  const { t } = useI18n();
  const { data, note } = useAdmin('tables');
  return (
    <>
      <p className="small muted">{t('adTableText')}</p>
      {note}
      {data?.tables.length === 0 && <p className="muted">{t('adNoTables')}</p>}
      <div className="adList">
        {data?.tables.map((table) => (
          <Press key={table.code} kind="side" className="adRow" onClick={() => go({ at: 'table', code: table.code })}>
            <strong>{table.game ? t(`game.${table.game}`) : t('noGame')}</strong>
            <span className="tabular">{table.code}</span>
            <span className="small muted">
              {[t(table.running ? 'adRunning' : 'adWaiting'), table.event, table.people.map((p) => p.name).join(', ')].filter(Boolean).join(' · ')}
            </span>
          </Press>
        ))}
      </div>
    </>
  );
}

function Table({ code, go, sure }: PageProps & { code: string }) {
  const { t } = useI18n();
  const { data, act, note } = useAdmin('tables');
  const [open, setOpen] = useState<string | null>(null);
  const table = data?.tables.find((x) => x.code === code);
  if (!table) return data ? <p role="alert">{t('adGone')}</p> : note;
  const block = (p: TableRow['people'][number]) =>
    sure({ title: t('adBlockOne', { name: p.name }), text: t(p.guest ? 'adBlockGuest' : 'adBlockText'), action: t('adBlock'), run: () => void act('kick', { code, member: p.id, block: true }) });
  return (
    <>
      <p>{[table.game ? t(`game.${table.game}`) : t('noGame'), t(table.running ? 'adRunning' : 'adWaiting'), table.event].filter(Boolean).join(' · ')}</p>
      {note}
      <ul className="accPeople">
        {table.people.map((p) => (
          <li key={p.id}>
            <Press kind="side" className="choice" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              <Avatar seed={p.avatar} size={40} />
              <span>
                {p.name}
                <span className="small muted">
                  {[p.host && t('host'), p.role === 'spectator' && t('fxCrowd'), p.guest && t('adGuest'), !p.connected && t('offline'), p.silenced && t('adSilenced')].filter(Boolean).join(', ')}
                </span>
              </span>
            </Press>
            {open === p.id && (
              <div className="accLink">
                <Button onClick={() => void act('silence', { code, member: p.id, on: !p.silenced })}>{t(p.silenced ? 'adUnsilence' : 'adSilence')}</Button>
                <Button onClick={() => sure({ title: t('adKickOne', { name: p.name }), text: t('adKickText'), action: t('adKick'), run: () => void act('kick', { code, member: p.id }) })}>{t('adKick')}</Button>
                {!p.protected && <Button onClick={() => block(p)}>{t('adBlock')}</Button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      <Button onClick={() => go({ at: 'chat', code })}>{t('chat')}</Button>
      <Button
        onClick={() =>
          sure({ title: t('adClose'), text: t('adCloseText'), action: t('adClose'), run: () => void act('close', { code }).then((ok) => ok && go({ at: 'tables' })) })
        }
      >
        {t('adClose')}
      </Button>
    </>
  );
}

function Chat({ code }: { code: string }) {
  const { t, language } = useI18n();
  const { data, act, note } = useAdmin('chat', { code });
  return (
    <>
      <p className="small muted">{t('adChatText')}</p>
      {note}
      {data?.messages.length === 0 && <p className="muted">{t('chatEmpty')}</p>}
      <ul className="adChat">
        {data?.messages.map((m) => (
          <li key={m.id}>
            <p>
              <strong>{m.name}</strong> <span className="small muted tabular">{new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(m.at)}</span>
              <br />
              {m.text}
            </p>
            <Press kind="icon" className="quiet" aria-label={t('adErase')} onClick={() => void act('erase', { code, message: m.id })}>
              <Trash size={22} aria-hidden />
            </Press>
          </li>
        ))}
      </ul>
    </>
  );
}

function Evenings({ sure }: PageProps) {
  const { t, language } = useI18n();
  const { data, act, note } = useAdmin('events');
  const { phase } = useLobby();
  const [open, setOpen] = useState<string | null>(null);
  const change = (e: EventCard, type: 'finish' | 'cancel') =>
    sure({
      title: `${t(type === 'finish' ? 'evFinish' : 'evCancel')}: ${e.title}`,
      text: t(type === 'finish' ? 'evFinishText' : 'evCancelText'),
      action: t(type === 'finish' ? 'evFinish' : 'evCancel'),
      run: () => void act('event', { code: e.code, type }),
    });
  return (
    <>
      {note}
      {data?.events.length === 0 && <p className="muted">{t('adNoEvents')}</p>}
      <div className="adList">
        {data?.events.map((e) => (
          <div key={e.code}>
            <Press kind="side" className="adRow" aria-expanded={open === e.code} onClick={() => setOpen(open === e.code ? null : e.code)}>
              <strong>{e.title}</strong>
              <span className="tabular">{e.code}</span>
              <span className="small muted">
                {[t(`game.${e.game}`), new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(e.startsAt), t(`evStatus.${e.status}` as MessageKey)].join(' · ')}
              </span>
            </Press>
            {open === e.code && (
              <div className="accLink">
                {/* Aus einer Lobby heraus würde man seinen Platz verlassen. */}
                {phase !== 'lobby' && <Button onClick={() => evenings.open(e.code)}>{t('adShow')}</Button>}
                {e.status === 'running' && <Button onClick={() => change(e, 'finish')}>{t('evFinish')}</Button>}
                <Button onClick={() => change(e, 'cancel')}>{t('evCancel')}</Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function Switches() {
  const { t } = useI18n();
  const { data, act, note } = useAdmin('switches');
  const row = (name: Switch, label: string) => {
    const on = !data?.off.includes(name);
    return (
      <Press key={name} kind="side" className="adSwitch" role="switch" aria-checked={on} onClick={() => void act('switch', { name, on: !on })}>
        {label}
        <span className={on ? 'muted' : 'adOff'}>{t(on ? 'on' : 'off')}</span>
      </Press>
    );
  };
  return (
    <>
      <p className="small muted">{t('adSwitchText')}</p>
      {note}
      {data && (
        <>
          <div>{FEATURES.map((f) => row(f, t(`switch.${f}`)))}</div>
          {GROUPS.map(([group, games]) => (
            <section key={group} className="adGroup">
              <h3>{t(group)}</h3>
              <div>{games.map((g) => row(g, t(`game.${g}`)))}</div>
            </section>
          ))}
        </>
      )}
    </>
  );
}

const until = (from: AuditKind, to?: AuditKind) => AUDIT_KINDS.slice(AUDIT_KINDS.indexOf(from), to ? AUDIT_KINDS.indexOf(to) : undefined);
/** `AUDIT_KINDS` ist schon so sortiert. Was nach Schummeln aussieht, steht zwischen den Aktionen am Tisch. */
const ODD: readonly AuditKind[] = ['sameSeat', 'sameNetwork', 'returned', 'rejected', 'denied', 'flood', 'codeGuessing', 'ownerWrong', 'ownerBlocked', 'loginBlocked'];
const LOG_GROUPS = [
  ['lgTables', until('start', 'rejected').filter((k) => !ODD.includes(k))],
  ['lgOdd', ODD],
  ['lgAdmin', until('ownerLogin').filter((k) => !ODD.includes(k))],
] as const;

function Log() {
  const { t } = useI18n();
  const [kind, setKind] = useState('');
  const [person, setPerson] = useState('');
  const [lobby, setLobby] = useState('');
  const [find, setFind] = useState({ person: '', lobby: '' });
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<AdminError | null>(null);
  const offline = useNoDatabase();
  const load = useCallback(
    async (skip: number, before: LogRow[]) => {
      const group = LOG_GROUPS.find(([name]) => name === kind)?.[1];
      const answer = await ask('log', { ...find, kinds: group ?? (kind ? [kind] : []), skip });
      if ('error' in answer) return setError(answer.error);
      setError(null);
      setRows([...before, ...answer.rows.filter((r) => !before.some((b) => b.id === r.id))]);
      setMore(answer.more);
    },
    [kind, find],
  );
  useEffect(() => void load(0, []), [load]);
  if (offline) return <p>{t('adNoDb')}</p>;
  const search = () => setFind({ person: person.trim(), lobby: lobby.trim() });
  return (
    <>
      <label className="field">
        <span>{t('adKind')}</span>
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">{t('adAll')}</option>
          {LOG_GROUPS.map(([name, kinds]) => (
            <optgroup key={name} label={t(name)}>
              <option value={name}>
                {t(name)}: {t('adAll')}
              </option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {t(`log.${k}`)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="adFilters">
        <SearchField label={t('evPerson')} value={person} onChange={setPerson} onSearch={search} />
        <SearchField label={t('code')} value={lobby} onChange={setLobby} onSearch={search} />
      </div>
      {error ? <p role="alert">{t(ERRORS[error])}</p> : !rows && <p className="muted">{t('accLoading')}</p>}
      {rows?.length === 0 && <p className="muted">{t('adNoLog')}</p>}
      <ul className="adLog">
        {rows?.map((row) => (
          <Entry key={row.id} row={row} />
        ))}
      </ul>
      {more && rows && <Button onClick={() => void load(rows.length, rows)}>{t('adMore')}</Button>}
    </>
  );
}

function Entry({ row }: { row: LogRow }) {
  const { t, number, language } = useI18n();
  const { detail } = row;
  const on = detail?.on ?? detail?.allowed;
  const name = detail?.name;
  const extra = [
    typeof detail?.amount === 'number' && `+${number(detail.amount)}`,
    typeof name === 'string' && t(((FEATURES as readonly string[]).includes(name) ? `switch.${name}` : `game.${name}`) as MessageKey),
    typeof detail?.calm === 'boolean' && t(detail.calm ? 'fxCalm' : 'fxTwist'),
    typeof on === 'boolean' && t(on ? 'on' : 'off'),
  ];
  const where = [row.game && t(`game.${row.game}`), row.lobby ?? (typeof detail?.code === 'string' && detail.code)];
  return (
    <li>
      <span>
        <strong>{t(`log.${row.kind}`)}</strong> {extra.filter(Boolean).join(', ')}
      </span>
      {(row.by ?? row.to) && <span>{[row.by, row.to].filter(Boolean).join(' → ')}</span>}
      <span className="small muted tabular">
        {[new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' }).format(row.at), ...where].filter(Boolean).join(' · ')}
      </span>
    </li>
  );
}

interface SearchProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
}
/** Sucht beim Abschicken und beim Verlassen des Felds. */
function SearchField({ label, value, onChange, onSearch }: SearchProps) {
  return (
    <form
      onSubmit={(event: SubmitEvent) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <label className="field">
        <span>{label}</span>
        <input type="search" value={value} maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" onChange={(e) => onChange(e.target.value)} onBlur={onSearch} />
      </label>
    </form>
  );
}

/** Ohne Datenbank gibt es weder Konten noch Protokoll. */
function useNoDatabase(): boolean {
  const [none, setNone] = useState(false);
  useEffect(() => {
    void fetch('/api/account')
      .then((r) => r.json() as Promise<{ enabled: boolean }>)
      .then(({ enabled }) => setNone(!enabled))
      .catch(() => undefined);
  }, []);
  return none;
}
