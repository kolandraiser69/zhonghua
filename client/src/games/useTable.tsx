import { createContext, use, useCallback, useEffect, useRef, useState } from 'react';
import type { BoardResult, LobbyView, MemberView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby, serverNow, type Problem } from '../lobby.ts';

export interface TableContext {
  you: string;
  members: MemberView[];
  /** "Du", der Name oder "Gegangen". */
  nameOf: (id: string) => string;
  memberOf: (id: string) => MemberView | undefined;
  /** Schickt einen Zug zur aktuellen Stellung. Weitere Züge warten auf die Antwort. */
  send: (move: unknown) => void;
  busy: boolean;
  problem: Problem | null;
}

const Context = createContext<TableContext | null>(null);
export const TableProvider = Context.Provider;

export function useTable(): TableContext {
  const value = use(Context);
  if (!value) throw new Error('TableProvider fehlt');
  return value;
}

export function useTableState(view: LobbyView): TableContext {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const key = view.table?.key;
  const pending = useRef(false);

  // Eine neue Stellung macht alte Hinweise gegenstandslos.
  useEffect(() => setProblem(null), [key]);

  const send = useCallback(
    (move: unknown) => {
      if (!key || pending.current) return;
      pending.current = true;
      setBusy(true);
      setProblem(null);
      void lobby.move(key, move).then((result) => {
        pending.current = false;
        setBusy(false);
        setProblem(result);
      });
    },
    [key],
  );
  const memberOf = (id: string) => view.members.find((m) => m.id === id);
  return {
    you: view.youId,
    members: view.members,
    memberOf,
    nameOf: (id) => (id === view.youId ? t('you') : (memberOf(id)?.name ?? t('gone'))),
    send,
    busy,
    problem,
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

/** Eine Zeile, die immer sagt, worauf gerade gewartet wird. */
export function Status({ turn, note }: { turn: string | null; note?: string | null | undefined }) {
  const { t } = useI18n();
  const { you, nameOf, memberOf, problem } = useTable();
  const mine = turn === you;
  const away = turn !== null && !mine && memberOf(turn)?.connected === false;
  const text = problem
    ? t(`error.${problem}`)
    : note
      ? note
      : mine
        ? t('yourTurn')
        : turn
          ? t(away ? 'isAway' : 'turnOf', { name: nameOf(turn) })
          : '';
  return (
    <p className={mine && !problem ? 'status mine' : 'status'} role="status">
      {text}
    </p>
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
