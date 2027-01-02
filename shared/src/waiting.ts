import type { TableView } from './views.ts';

/** So lange muss man auf jemanden warten, bevor man nachfragen darf. */
export const NUDGE_AFTER_MS = 2 * 60_000;
/** So lange hat die Person dann Zeit für eine Antwort. */
export const NUDGE_ANSWER_MS = 30_000;
/** So oft genügt „Ich bin da“. Danach hilft nur noch ein Zug. */
export const NUDGE_EXCUSES = 2;

/**
 * Auf wen das Spiel gerade wartet, aus der Sicht von Unbeteiligten. `null` heißt: Das darf oder kann niemand wissen,
 * etwa nachts bei Werwölfe. Dann darf man bei allen nachfragen.
 */
export function waitingFor(table: TableView, chips: Record<string, number>): string[] | null {
  const ids = (seats: readonly { id: string }[]) => seats.map((s) => s.id);
  const one = (id: string | null | undefined) => (id ? [id] : []);
  switch (table.game) {
    case 'gems':
    case 'rings':
    case 'chicken':
    case 'pegs':
    case 'fortune':
      return [];
    case 'flags':
    case 'runes':
      // Hier läuft eine kurze Uhr, niemand hält das Spiel auf.
      return table.view.phase === 'done' ? one(table.view.leader) : [];
    case 'wolves':
    case 'songs':
    case 'mist':
    case 'city':
    case 'bluff':
    case 'memes':
      return null;
    case 'mahjong':
      if (table.view.phase === 'void') return ids(table.view.seats.filter((s) => !s.chosen));
      return table.view.phase === 'claim' ? null : one(table.view.turn);
    case 'blackjack': {
      const { phase, seats, step, turn } = table.view;
      return phase === 'bet' ? ids(seats.filter((s) => s.bet === null && (chips[s.id] ?? 0) >= step)) : one(turn);
    }
    case 'baccarat':
    case 'race':
    case 'roulette': {
      const { phase, seats, step } = table.view;
      return phase === 'bet' ? ids(seats.filter((s) => s.total === null && (chips[s.id] ?? 0) >= step)) : [];
    }
    case 'ships': {
      const { phase, seas, turn } = table.view;
      return phase === 'place' ? ids(seas.filter((s) => !s.ready)) : one(turn);
    }
    case 'songspy': {
      const { phase, seats, turn } = { ...table.view, turn: table.view.phase === 'guess' ? table.view.impostor : table.view.leader };
      if (phase === 'done') return [];
      return phase === 'submit' ? ids(seats.filter((s) => !s.ready)) : phase === 'vote' ? ids(seats.filter((s) => !s.voted)) : one(turn);
    }
    case 'doodles':
    case 'tales': {
      const { phase, seats, leader } = table.view;
      return phase === 'make' ? ids(seats.filter((s) => !s.ready)) : phase === 'show' ? one(leader) : [];
    }
    case 'impostor': {
      const { phase, seats, turn } = table.view;
      return phase === 'vote' || phase === 'call' ? ids(seats.filter((s) => !s.voted)) : one(turn);
    }
    case 'blanks': {
      const { phase, seats, judge, leader } = table.view;
      if (phase === 'write') return one(leader);
      if (phase === 'answer') return ids(seats.filter((s) => !s.ready && s.id !== judge));
      return phase === 'judge' ? one(judge) : [];
    }
    case 'clues': {
      const { phase, teams, turn, leader } = table.view;
      if (phase === 'teams') return one(leader);
      return phase === 'done' ? [] : ids(teams.filter((s) => s.team === turn && s.spy === (phase === 'clue')));
    }
    case 'code':
    case 'lock':
      return table.view.phase === 'done' ? [] : ids(table.view.seats.filter((s) => !s.finished));
    case 'sudoku':
      return table.view.phase === 'done' ? [] : ids(table.view.seats.filter((s) => s.time === null && !s.quit));
    case 'fever':
      return table.view.phase === 'done' ? [] : ids(table.view.seats.filter((s) => s.stage !== 'out' && s.stage !== 'won'));
    case 'thread':
      return table.view.phase === 'people' ? ids(table.view.seats.filter((s) => !s.people)) : one(table.view.turn);
    case 'jade':
      return one(table.view.shower ?? table.view.turn);
    case 'streets': {
      const { phase, seats, turn, offers } = table.view;
      if (phase === 'done') return [];
      if (phase === 'auction') return ids(seats.filter((s) => !s.out && !s.bid));
      return [...one(turn), ...offers.map((o) => o.to)];
    }
    case 'isles': {
      const { phase, turn, owed, offers } = table.view;
      if (phase === 'discard' || phase === 'gold') return Object.keys(owed);
      return [...one(turn), ...offers.flatMap((o) => one(o.to))];
    }
    case 'whoami': {
      const { phase, seats, turn, question } = table.view;
      if (phase === 'write') return ids(seats.filter((s) => !s.ready));
      return question ? ids(seats.filter((s) => s.id !== turn && !(s.id in question.answers))) : one(turn);
    }
    case 'sketch':
      return [];
    case 'go': {
      const { phase, black, white, agreed, turn } = table.view;
      return phase === 'count' ? [black, white].filter((id) => !agreed.includes(id)) : one(turn);
    }
    default:
      return one(table.view.turn);
  }
}
