import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import type { BoardResult, LobbyView, MemberView, TableView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby, serverNow, type Problem } from '../lobby.ts';
import { play } from '../sound.ts';
import { feedback } from './feedback.ts';

export interface TableContext {
  you: string;
  /** Wessen Seite unten liegt. `null`: Das Brett bleibt für alle gleich liegen. */
  base: string | null;
  /** Die Stellung, zu der ein Zug gehört. */
  tableKey: string;
  members: MemberView[];
  /** "Du", der Name oder "Gegangen". */
  nameOf: (id: string) => string;
  memberOf: (id: string) => MemberView | undefined;
  /** Schickt einen Zug zur aktuellen Stellung. Weitere Züge warten auf die Antwort. */
  send: (move: unknown) => Promise<Problem | null>;
  busy: boolean;
  problem: Problem | null;
  /** Sprechblasen und fliegende Karten pro Person. */
  moments: Record<string, Moment>;
  /** Falsch beim Laden der Seite, damit dann nichts fliegt. */
  lively: () => boolean;
  onLoaded: () => void;
}
export interface Moment {
  /** Neu bei jedem Ereignis, damit die Bewegung von vorn beginnt. */
  id: number;
  text: string;
  cards: number;
  /** Woher die Karten kommen. */
  from: string;
}

const Context = createContext<TableContext | null>(null);
export const TableProvider = Context.Provider;

export function useTable(): TableContext {
  const value = use(Context);
  if (!value) throw new Error('TableProvider fehlt');
  return value;
}

const MOMENT_MS = 2_400;
let moments = 0;

export function useTableState(view: LobbyView, fresh: boolean, flat = false): TableContext {
  const { t, number } = useI18n();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const key = view.table?.key;
  const pending = useRef(false);

  // Eine neue Stellung macht alte Hinweise gegenstandslos.
  useEffect(() => setProblem(null), [key]);

  const send = useCallback(
    (move: unknown): Promise<Problem | null> => {
      if (!key || pending.current) return Promise.resolve(null);
      pending.current = true;
      setBusy(true);
      setProblem(null);
      return lobby.move(key, move).then((result) => {
        pending.current = false;
        setBusy(false);
        setProblem(result);
        if (result) play('no');
        return result;
      });
    },
    [key],
  );
  const memberOf = (id: string) => view.members.find((m) => m.id === id);
  const nameOf = (id: string) => (id === view.youId ? t('you') : (memberOf(id)?.name ?? t('gone')));

  // Beim Start aus der Lobby fliegen die ersten Karten, nach dem Neuladen der Seite nicht.
  const [started] = useState(fresh);
  const loaded = useRef(0);
  const onLoaded = useCallback(() => void (loaded.current = Date.now()), []);
  const lively = useCallback(() => started || (loaded.current > 0 && Date.now() - loaded.current > 300), [started]);
  const [active, setActive] = useState<Record<string, Moment>>({});
  const previous = useRef<TableView | null>(null);
  const watcher = useRef(view.youId);
  const { table } = view;
  useEffect(() => {
    const old = previous.current;
    if (!table || old === table) return;
    previous.current = table;
    // Am gemeinsamen Gerät: gleiche Stellung, nur schaut jetzt jemand anderes.
    const swapped = watcher.current !== view.youId && old?.key === table.key;
    watcher.current = view.youId;
    if (swapped) return;
    if (!old && !started) return;
    const { sounds, says, takes } = feedback(old, table, view.youId);
    sounds.forEach((name) => play(name));
    const next: Record<string, Moment> = {};
    const entry = (id: string) => (next[id] ??= { id: ++moments, text: '', cards: 0, from: 'pile' });
    for (const { id, key, values = {}, about } of says) {
      const shown = Object.fromEntries(
        Object.entries(values).map(([name, value]) => [name, typeof value === 'number' ? number(value) : value]),
      );
      const text = t(key, { ...shown, ...(about ? { name: nameOf(about) } : {}) });
      const it = entry(id);
      it.text = it.text ? `${it.text}, ${text}` : text;
    }
    for (const { id, count, from = 'pile' } of takes) Object.assign(entry(id), { cards: count, from });
    const ids = Object.entries(next).map(([id, { id: n }]) => [id, n] as const);
    if (ids.length === 0) return;
    setActive((now) => ({ ...now, ...next }));
    // Räumt nur auf, was seitdem nicht ersetzt wurde.
    setTimeout(() => {
      setActive((now) => Object.fromEntries(Object.entries(now).filter(([id, m]) => !ids.some(([i, n]) => i === id && n === m.id))));
    }, MOMENT_MS);
  });

  return {
    you: view.youId,
    base: flat ? null : view.youId,
    tableKey: key ?? '',
    members: view.members,
    memberOf,
    nameOf,
    send,
    busy,
    problem,
    moments: active,
    lively,
    onLoaded,
  };
}

/** Restzeit in ms bis zu einem Zeitpunkt des Servers, einmal pro Sekunde neu. */
export function useRemaining(until: number | null): number | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (until === null) return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? null : Math.max(0, until - serverNow());
}

export function Bubble({ id }: { id: string }) {
  const moment = useTable().moments[id];
  return moment?.text ? (
    <span key={moment.id} className="bubble" role="status" style={{ zIndex: 4 + moment.id }}>
      {moment.text}
    </span>
  ) : null;
}

/** Eine Zeile, die immer sagt, worauf gerade gewartet wird. */
interface StatusProps {
  turn: string | null;
  note?: string | null | undefined;
  /** Eigene Hinweise, wenn der Server einen Zug ablehnt. */
  hints?: Partial<Record<Problem, string>>;
}
export function Status({ turn, note, hints }: StatusProps) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, problem } = useTable();
  const mine = turn === you;
  const away = turn !== null && !mine && memberOf(turn)?.connected === false;
  const text = problem
    ? (hints?.[problem] ?? t(`error.${problem}`))
    : note
      ? note
      : mine
        ? t('yourTurn')
        : turn
          ? t(away ? 'isAway' : 'turnOf', { name: nameOf(turn) })
          : '';
  return (
    <div className="statusLine" data-at={you}>
      <p className={mine && !problem ? 'status mine' : 'status'} role="status">
        {text}
      </p>
    </div>
  );
}

export function useResultText() {
  const { t } = useI18n();
  const { you, nameOf } = useTable();
  return (result: BoardResult, score?: { a: string; b: string }) => {
    const head = !result.winner
      ? t('draw')
      : result.winner === you
        ? t('youWin')
        : t('wins', { name: nameOf(result.winner) });
    return `${head}. ${t(`reason.${result.reason}`, score ?? {})}`;
  };
}
