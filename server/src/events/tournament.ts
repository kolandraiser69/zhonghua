import type { EventRow, MatchHow } from 'shared';

/** Paarungen und Tabellen. Reine Funktionen, der Zufall kommt von außen. */
export interface Match {
  id: string;
  /** `a` beginnt im Schweizer System. */
  a: string | null;
  b: string | null;
  /** `winner: null` ist ein Remis. */
  result: { winner: string | null; how: MatchHow } | null;
  /** Remis, die im Baum schon wiederholt wurden. */
  draws: number;
}
type Random = (max: number) => number;
type Blocked = (match: Match) => boolean;

export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
const fresh = (round: number, index: number, a: string | null, b: string | null): Match => ({ id: `${round + 1}-${index + 1}`, a, b, result: null, draws: 0 });

/** Setzliste, bei der sich die ersten beiden erst im Finale treffen und nie zwei Freilose aufeinander. */
function seeds(size: number): number[] {
  let order = [0];
  while (order.length < size) order = order.flatMap((s) => [s, order.length * 2 - 1 - s]);
  return order;
}

export function knockout(ids: readonly string[], random: Random): Match[][] {
  const drawn = shuffle(ids, random);
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, ids.length)));
  const slots = seeds(size).map((s) => drawn[s] ?? null);
  const rounds: Match[][] = [];
  for (let n = size / 2; n >= 1; n /= 2) {
    const round = rounds.length;
    rounds.push(Array.from({ length: n }, (_, i) => fresh(round, i, round ? null : (slots[i * 2] ?? null), round ? null : (slots[i * 2 + 1] ?? null))));
  }
  settleKnockout(rounds, new Set());
  return rounds;
}

/** Trägt Freilose und kampflose Siege ein und schickt alle Sieger weiter. */
export function settleKnockout(rounds: Match[][], out: ReadonlySet<string>): void {
  rounds.forEach((round, r) =>
    round.forEach((m, i) => {
      if (!m.result && r === 0 && m.a && !m.b) m.result = { winner: m.a, how: 'bye' };
      if (!m.result && m.a && m.b && (out.has(m.a) || out.has(m.b))) m.result = { winner: out.has(m.a) ? m.b : m.a, how: 'forfeit' };
      const next = rounds[r + 1]?.[i >> 1];
      if (!next) return;
      const side = i % 2 ? 'b' : 'a';
      const winner = m.result?.winner ?? null;
      if (next[side] !== winner) Object.assign(next, { [side]: winner, draws: 0, result: null });
    }),
  );
}

/** Wer zu spät kommt, nimmt ein Freilos, solange die Person daraus noch nicht weitergespielt hat. */
export function joinKnockout(rounds: Match[][], id: string, live: Blocked): boolean {
  const at = rounds[0]!.findIndex((m, i) => {
    const next = rounds[1]?.[i >> 1];
    return m.result?.how === 'bye' && !!next && !next.result && !live(next);
  });
  if (at < 0) return false;
  Object.assign(rounds[0]![at]!, { b: id, result: null });
  settleKnockout(rounds, new Set());
  return true;
}

/** Ein Ergebnis lässt sich ändern, solange danach niemand weitergespielt hat. */
export function editable(mode: 'knockout' | 'swiss', rounds: Match[][], match: Match, live: Blocked): boolean {
  const r = rounds.findIndex((round) => round.includes(match));
  if (!match.a || !match.b || r < 0) return false;
  if (mode === 'swiss') return r === rounds.length - 1;
  const next = rounds[r + 1]?.[rounds[r]!.indexOf(match) >> 1];
  return !next || (!live(next) && (!next.result || next.result.how === 'forfeit'));
}

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/**
 * Nächste Runde im Schweizer System: möglichst Gleichstarke, nie zweimal dieselben, höchstens ein Freilos pro Person.
 * `null`, wenn es keine solche Runde mehr gibt.
 */
export function swissRound(ids: readonly string[], rounds: Match[][], random: Random): Match[] | null {
  const points = new Map(swissTable(ids, rounds).map((row) => [row.id, row.points]));
  const order = shuffle(ids, random).sort((a, b) => points.get(b)! - points.get(a)!);
  const met = new Set<string>();
  const rested = new Set<string>();
  const began = new Map<string, number>();
  for (const m of rounds.flat()) {
    if (m.a && m.b) {
      met.add(pairKey(m.a, m.b));
      began.set(m.a, (began.get(m.a) ?? 0) + 1);
    } else if (m.a) rested.add(m.a);
  }

  const pairUp = (people: string[]): [string, string][] | null => {
    const hopeless = new Set<string>();
    const solve = (left: string[]): [string, string][] | null => {
      const [top, ...rest] = left;
      if (!top) return [];
      const key = left.join();
      if (hopeless.has(key)) return null;
      for (const other of rest) {
        if (met.has(pairKey(top, other))) continue;
        const more = solve(rest.filter((id) => id !== other));
        if (more) return [[top, other], ...more];
      }
      hopeless.add(key);
      return null;
    };
    return solve(people);
  };

  const byes = order.length % 2 ? [...order].reverse().filter((id) => !rested.has(id)) : [null];
  for (const bye of byes) {
    const pairs = pairUp(order.filter((id) => id !== bye));
    if (!pairs) continue;
    const round = rounds.length;
    const list = pairs.map(([x, y], i) => {
      const lead = (began.get(x) ?? 0) - (began.get(y) ?? 0) || random(2) - 0.5;
      return lead > 0 ? fresh(round, i, y, x) : fresh(round, i, x, y);
    });
    if (bye) list.push({ ...fresh(round, list.length, bye, null), result: { winner: bye, how: 'bye' } });
    return list;
  }
  return null;
}

/** Steigt jemand aus, gewinnt die andere Person das offene Spiel. */
export function settleSwiss(rounds: Match[][], out: ReadonlySet<string>): void {
  for (const m of rounds.at(-1) ?? []) {
    if (m.result || !m.a || !m.b) continue;
    const [a, b] = [out.has(m.a), out.has(m.b)];
    if (a || b) m.result = { winner: a && b ? null : a ? m.b : m.a, how: 'forfeit' };
  }
}

export function swissTable(ids: readonly string[], rounds: Match[][]): EventRow[] {
  const games = (id: string) => rounds.flat().filter((m) => m.result && (m.a === id || m.b === id));
  const worth = (m: Match, id: string) => (m.result!.winner === id ? 1 : m.result!.winner === null && m.b && m.a ? 0.5 : 0);
  const points = new Map(ids.map((id) => [id, games(id).reduce((sum, m) => sum + worth(m, id), 0)]));
  const rows = ids.map((id) => {
    const mine = games(id);
    let [buchholz, berger] = [0, 0];
    for (const m of mine) {
      const other = points.get((m.a === id ? m.b : m.a) ?? '') ?? 0;
      buchholz += other;
      berger += other * worth(m, id);
    }
    return { id, place: null, points: points.get(id)!, played: mine.length, won: mine.filter((m) => m.result!.winner === id).length, buchholz, berger };
  });
  return rank(rows, (a, b) => b.points - a.points || b.buchholz - a.buchholz || b.berger - a.berger);
}

/** Wer nach allen Regeln gleich steht, teilt den Platz. */
function rank(rows: EventRow[], compare: (a: EventRow, b: EventRow) => number): EventRow[] {
  rows.sort(compare);
  const begun = rows.some((r) => r.played > 0);
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    row.place = !begun ? null : above && compare(above, row) === 0 ? above.place : i + 1;
  });
  return rows;
}

export function knockoutTable(ids: readonly string[], rounds: Match[][]): EventRow[] {
  const rows = ids.map((id): EventRow => {
    const mine = rounds.flat().filter((m) => m.result && m.a && m.b && (m.a === id || m.b === id));
    const won = mine.filter((m) => m.result!.winner === id).length;
    const lost = rounds.findIndex((round) => round.some((m) => m.result && m.a && m.b && (m.a === id || m.b === id) && m.result.winner !== id));
    // Wer in derselben Runde ausscheidet, teilt den Platz.
    const place = lost >= 0 ? 2 ** (rounds.length - lost - 1) + 1 : rounds.at(-1)?.[0]?.result?.winner === id ? 1 : null;
    return { id, place, points: won, played: mine.length, won, buchholz: 0, berger: 0 };
  });
  return rows.sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || b.won - a.won);
}

/** Offener Abend: gewonnene Spiele, bei Gleichstand zählt, wer weniger gebraucht hat. */
export function openTable(ids: readonly string[], games: readonly { players: string[]; winners: string[] }[]): EventRow[] {
  const rows = ids.map((id): EventRow => {
    const won = games.filter((g) => g.winners.includes(id)).length;
    return { id, place: null, points: won, played: games.filter((g) => g.players.includes(id)).length, won, buchholz: 0, berger: 0 };
  });
  return rank(rows, (a, b) => b.won - a.won || a.played - b.played);
}
