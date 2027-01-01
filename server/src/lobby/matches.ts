import type { GameId, TableView } from 'shared';
import { CHIP_GAMES, outcomeOf } from 'shared/games';

/** Eine beendete Partie. `people` sind nur die Personen mit Konto. */
export interface MatchReport {
  game: GameId;
  /** Wie viele mitgespielt haben, auch Gäste. */
  players: number;
  startedAt: number;
  endedAt: number;
  /** Alle Plätze, auch ohne Konto. Für Spieleabende. */
  seats: { id: string; result: 'win' | 'loss' | 'draw'; change: number | null }[];
  /** `fair`: hat wirklich mitgespielt. Nur das zählt für Trophäen. */
  people: { account: string; result: 'win' | 'loss' | 'draw'; change: number | null; fair: boolean }[];
  /** Code des Abends, zu dem der Tisch gehört. */
  event: string | null;
}

/** Kürzere Partien und solche ohne eigenes Zutun zählen nicht für Trophäen. */
export const FAIR_MS = 30_000;
const FAIR_MOVES = { duel: 3, table: 1 };

/** Führt an einem Tisch mit, wer spielt und wie es ausgeht. Kennt nur Ergebnisse, nie Karten. */
export class Scorer {
  /** Platz zu Konto. Bleibt, wenn jemand geht, sonst entginge man so der Niederlage. */
  private readonly accounts = new Map<string, string>();
  private readonly players = new Set<string>();
  private readonly changes = new Map<string, number>();
  /** Angenommene Züge pro Platz in dieser Partie, auch Striche und Entwürfe. */
  private readonly moves = new Map<string, number>();
  private over = false;
  /** Zuschauer oder der Trollmodus haben eingegriffen. Diese Partie zählt dann nirgends. */
  spoiled = false;

  constructor(
    private readonly game: GameId,
    private since: number,
  ) {}

  spoil(): void {
    this.spoiled = true;
  }

  moved(id: string): void {
    this.moves.set(id, (this.moves.get(id) ?? 0) + 1);
  }

  /** Nach jeder Änderung am Spiel. Liefert einen Bericht, sobald eine Partie gerade zu Ende ging. */
  follow(
    members: readonly { id: string; account: string | null }[],
    view: () => TableView,
    payouts: Record<string, number>,
    now: number,
  ): MatchReport | null {
    for (const { id, account } of members) if (account && !this.accounts.has(id)) this.accounts.set(id, account);
    for (const [id, change] of Object.entries(payouts)) this.changes.set(id, (this.changes.get(id) ?? 0) + change);
    if (CHIP_GAMES.has(this.game)) return null;
    const outcome = outcomeOf(view());
    if (!outcome) return null;
    if (!outcome.end) {
      if (this.over) {
        this.players.clear();
        this.moves.clear();
        this.since = now;
        this.over = false;
        this.spoiled = false;
      }
      for (const id of outcome.players) this.players.add(id);
      return null;
    }
    if (this.over) return null;
    this.over = true;
    for (const id of outcome.players) this.players.add(id);
    const { end } = outcome;
    if (end === 'void' || this.spoiled || this.players.size < 2) return null;
    return this.report([...this.players], now, (id) => ({
      result: end === 'draw' ? 'draw' : end.winners.includes(id) ? 'win' : 'loss',
      change: null,
    }));
  }

  /** Der Tisch schließt. Bei Spielen um Chips zählt jetzt, was übrig ist. */
  close(now: number): MatchReport | null {
    if (!CHIP_GAMES.has(this.game) || this.spoiled) return null;
    const report = this.report([...this.changes.keys()], now, (id) => {
      const change = this.changes.get(id)!;
      return { result: change > 0 ? 'win' : change < 0 ? 'loss' : 'draw', change };
    });
    this.changes.clear();
    this.moves.clear();
    this.since = now;
    return report;
  }

  private report(ids: string[], now: number, rate: (id: string) => Omit<MatchReport['seats'][number], 'id'>): MatchReport | null {
    const needed = ids.length > 2 ? FAIR_MOVES.table : FAIR_MOVES.duel;
    const long = now - this.since >= FAIR_MS;
    const seen = new Set<string>();
    const people = ids.flatMap((id) => {
      const account = this.accounts.get(id);
      if (!account || seen.has(account)) return [];
      seen.add(account);
      return [{ account, ...rate(id), fair: long && (this.moves.get(id) ?? 0) >= needed }];
    });
    const seats = ids.map((id) => ({ id, ...rate(id) }));
    return ids.length ? { game: this.game, players: ids.length, startedAt: this.since, endedAt: now, seats, people, event: null } : null;
  }
}
