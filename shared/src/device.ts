import type { GameId } from './protocol.ts';
import type { TableView } from './views.ts';

/** Spiele an einem einzigen Gerät: von wie vielen bis zu wie vielen Personen. Was fehlt, geht nur in der Lobby:
 *  Dort tippen alle gleichzeitig, brauchen Netz, oder das Weitergeben würde eine Rolle verraten. */
export const DEVICE_GAMES: Partial<Record<GameId, readonly [from: number, to: number]>> = {
  blackjack: [1, 8], poker: [2, 8], baccarat: [1, 8], race: [1, 8], roulette: [1, 8], gems: [1, 1], rings: [1, 1], chicken: [1, 1], pegs: [1, 1],
  lastcard: [2, 8], clues: [4, 8], impostor: [3, 8], blanks: [3, 8], world: [3, 6], code: [1, 8], fives: [1, 8], halma: [2, 6], ludo: [2, 4],
  pairs: [2, 8], fortune: [1, 8], streets: [2, 6], sudoku: [1, 1], jade: [3, 6], isles: [2, 6], life: [2, 6], wires: [3, 6], chase: [2, 6], watten: [2, 4], skat: [3, 4], canasta: [2, 4], drakes: [3, 6], pablo: [2, 7], fever: [1, 1], thread: [2, 5],
  chess: [2, 8], go: [2, 8], shogi: [2, 8], backgammon: [2, 8], checkers: [2, 8], connect: [2, 8], tictactoe: [2, 8], ships: [2, 8], mill: [2, 8], xiangqi: [2, 8], lantern: [2, 8],
};
/** Bretter, die liegen bleiben können, wenn die andere Seite zieht. Backgammon zählt die Felder pro Seite und dreht sich immer. */
export const FLAT_BOARDS: readonly GameId[] = ['chess', 'go', 'shogi', 'checkers', 'connect', 'tictactoe', 'mill', 'xiangqi', 'lantern'];

export interface NextUp {
  id: string;
  /** Die Sicht dieser Person zeigt etwas, das die anderen nicht sehen dürfen. */
  secret: boolean;
}

/** Wer als Nächstes das Gerät braucht. `null`: egal, es gibt gerade nichts Geheimes und niemand ist dran. */
export function nextUp(table: TableView, you: string, chips: Record<string, number>): NextUp | null {
  /** Dürfen mehrere, bleibt das Gerät möglichst, wo es ist. */
  const among = (ids: string[], secret: boolean): NextUp | null => {
    const id = ids.includes(you) ? you : ids[0];
    return id === undefined ? null : { id, secret };
  };
  const ids = (seats: readonly { id: string }[]) => seats.map((s) => s.id);
  switch (table.game) {
    case 'poker':
    case 'lastcard':
    case 'world':
    case 'watten':
    case 'skat':
    case 'canasta':
    case 'drakes':
    case 'pablo':
    case 'wires':
      return table.view.turn ? { id: table.view.turn, secret: true } : null;
    case 'chase':
      // Nur das Phantom sieht etwas Geheimes, die Jagd darf offen auf dem Tisch liegen.
      return table.view.turn ? { id: table.view.turn, secret: table.view.turn === table.view.phantom } : null;
    case 'thread': {
      const { phase, seats, turn } = table.view;
      return phase === 'people' ? among(ids(seats.filter((s) => !s.people)), true) : turn ? { id: turn, secret: true } : null;
    }
    case 'jade': {
      const id = table.view.shower ?? table.view.turn;
      return id ? { id, secret: true } : null;
    }
    case 'ships': {
      const { phase, seas, turn } = table.view;
      return phase === 'place' ? among(ids(seas.filter((s) => !s.ready)), true) : turn ? { id: turn, secret: true } : null;
    }
    case 'impostor': {
      const { phase, seats, turn, impostor } = table.view;
      if (phase === 'hints') return turn ? { id: turn, secret: true } : null;
      if (phase === 'vote' || phase === 'call') return among(ids(seats.filter((s) => !s.voted)), true);
      return phase === 'guess' && impostor ? { id: impostor, secret: false } : null;
    }
    case 'blanks': {
      const { phase, seats, judge } = table.view;
      if (phase === 'answer') return among(ids(seats.filter((s) => !s.ready && s.id !== judge)), true);
      return phase === 'judge' && judge ? { id: judge, secret: true } : null;
    }
    case 'clues': {
      const { phase, teams, turn, leader } = table.view;
      if (phase === 'teams') return leader ? { id: leader, secret: false } : null;
      if (phase === 'done') return null;
      return among(ids(teams.filter((s) => s.team === turn && s.spy === (phase === 'clue'))), phase === 'clue');
    }
    case 'code': {
      const { phase, seats } = table.view;
      if (phase === 'done') return null;
      // Reihum: Wer die wenigsten Versuche hat, ist dran.
      const open = seats.filter((s) => !s.finished).sort((a, b) => a.marks.length - b.marks.length);
      return open[0] ? { id: open[0].id, secret: seats.length > 1 } : null;
    }
    case 'streets': {
      const { phase, seats, turn, offers } = table.view;
      if (phase === 'auction') return among(ids(seats.filter((s) => !s.out && !s.bid)), true);
      const asked = phase === 'done' ? undefined : offers[0]?.to;
      return asked ? { id: asked, secret: false } : turn ? { id: turn, secret: false } : null;
    }
    case 'isles': {
      const { phase, turn, owed, offers } = table.view;
      if (phase === 'done') return null;
      if (phase === 'discard' || phase === 'gold') return among(Object.keys(owed), true);
      // Am Brett ist beim Aufbau alles offen, danach hat jede Person Karten auf der Hand.
      const asked = offers.find((o) => o.to !== null)?.to ?? turn;
      return asked ? { id: asked, secret: phase !== 'place' } : null;
    }
    case 'baccarat':
    case 'race':
    case 'roulette': {
      const { phase, seats, step } = table.view;
      return phase === 'bet' ? among(ids(seats.filter((s) => s.total === null && (chips[s.id] ?? 0) >= step)), false) : null;
    }
    case 'blackjack': {
      const { phase, seats, step, turn } = table.view;
      if (phase === 'bet') return among(ids(seats.filter((s) => s.bet === null && (chips[s.id] ?? 0) >= step)), false);
      return turn ? { id: turn, secret: false } : null;
    }
    case 'go': {
      const { phase, black, white, agreed, turn } = table.view;
      if (phase === 'count') return among([black, white].filter((id) => !agreed.includes(id)), false);
      return turn ? { id: turn, secret: false } : null;
    }
    default: {
      const { view } = table;
      return 'turn' in view && typeof view.turn === 'string' ? { id: view.turn, secret: false } : null;
    }
  }
}
