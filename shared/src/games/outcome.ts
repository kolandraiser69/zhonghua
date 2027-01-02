import type { GameId } from '../protocol.ts';
import type { BoardResult, TableView } from '../views.ts';

/** Was die Statistik über eine Partie wissen muss. */
export interface Outcome {
  /** Alle am Tisch. Leer, solange sich die Runde erst findet. */
  players: string[];
  /** `null`: läuft noch. `void`: endete ohne Wertung. */
  end: { winners: string[] } | 'draw' | 'void' | null;
}

/** Hier zählen die Chips vom Start bis zum Ende des Tisches, nicht jede einzelne Runde. */
export const CHIP_GAMES: ReadonlySet<GameId> = new Set([
  'blackjack', 'poker', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken', 'pegs', 'mahjong',
]);

/** `null`: In diesem Spiel gewinnt niemand (Songbattle, Glücksrad, Nebelpfad, Tageswort) oder es geht um Chips. */
export function outcomeOf({ game, view }: TableView): Outcome | null {
  const ids = (seats: readonly { id: string }[]) => seats.map((s) => s.id);
  const duel = (players: string[], result: BoardResult | null): Outcome => ({
    players,
    end: result && (result.winner ? { winners: [result.winner] } : 'draw'),
  });
  const one = (players: string[], over: boolean, winner: string | null): Outcome => ({
    players,
    end: over ? (winner ? { winners: [winner] } : 'void') : null,
  });
  const many = (v: { phase: string; seats: readonly { id: string }[]; winners: string[] }): Outcome => ({
    players: ids(v.seats),
    end: v.phase === 'done' ? { winners: v.winners } : null,
  });

  switch (game) {
    case 'chess':
    case 'go':
    case 'backgammon':
    case 'checkers':
    case 'mill':
    case 'xiangqi':
    case 'lantern':
      return duel([view.white, view.black], view.result);
    case 'shogi':
      return duel([view.sente, view.gote], view.result);
    case 'connect':
    case 'tictactoe':
      return duel([view.first, view.second], view.result);
    case 'ships':
      return duel(ids(view.seas), view.result);
    case 'lastcard':
    case 'halma':
    case 'ludo':
    case 'jade':
      return one(ids(view.seats), view.phase === 'done', view.winner);
    case 'blanks':
      return view.phase === 'write' ? { players: [], end: null } : one(ids(view.seats), view.phase === 'done', view.winner);
    case 'world':
      return one(ids(view.seats), view.result !== null, view.result?.winner ?? null);
    case 'memes':
      return view.phase === 'collect' ? { players: [], end: null } : many(view);
    case 'fives':
    case 'pairs':
    case 'code':
    case 'sketch':
    case 'city':
    case 'bluff':
    case 'flags':
    case 'runes':
    case 'beans':
    case 'streets':
    case 'sudoku':
    case 'fever':
      return many(view);
    case 'lock':
      return view.mode === 'daily' ? null : many(view);
    case 'watten':
    case 'skat':
    case 'canasta':
    case 'drakes':
      // Geht jemand mittendrin, endet die Partie ohne Wertung.
      return { players: ids(view.seats), end: view.phase === 'done' ? (view.winners.length ? { winners: view.winners } : 'void') : null };
    case 'whoami':
      return { players: ids(view.seats), end: view.phase === 'done' ? { winners: ids(view.seats.filter((s) => s.place === 1)) } : null };
    case 'clues':
      if (view.phase === 'teams') return { players: [], end: null };
      return {
        players: ids(view.teams),
        end: view.phase === 'done' ? { winners: ids(view.teams.filter((s) => s.team === view.winner)) } : null,
      };
    case 'wires':
      // Alle gegen die Bombe: Entweder gewinnen alle oder niemand.
      return { players: ids(view.seats), end: view.phase !== 'done' ? null : view.result === 'left' ? 'void' : { winners: view.result === 'won' ? ids(view.seats) : [] } };
    case 'chase':
    case 'isles':
    case 'life':
    case 'pablo':
    case 'thread':
      return { players: ids(view.seats), end: view.phase !== 'done' ? null : view.result === 'left' ? 'void' : { winners: view.winners } };
    case 'songspy':
    case 'impostor': {
      const players = ids(view.seats);
      if (view.phase !== 'done') return { players, end: null };
      if (view.result === 'left' || !view.impostor) return { players, end: 'void' };
      const caught = view.result === 'found';
      return { players, end: { winners: players.filter((id) => (id === view.impostor) !== caught) } };
    }
    case 'wolves': {
      const players = ids(view.seats);
      if (view.phase !== 'done') return { players, end: null };
      if (!view.result || view.result === 'nobody') return { players, end: 'draw' };
      // Das Liebespaar gewinnt, wenn nur noch die beiden leben.
      const won = { village: 'role', wolves: 'role', lovers: 'alive' }[view.result];
      const winners = view.seats.filter((s) => (won === 'alive' ? s.alive : (s.role === 'wolf') === (view.result === 'wolves')));
      return { players, end: { winners: ids(winners) } };
    }
    default:
      return null;
  }
}
