import { SUDOKU_PEERS, SUDOKU_UNITS, type SudokuLevel } from '../sudoku.ts';
import type { Ctx } from './module.ts';

const ALL = 0x1ff;
const size = (mask: number): number => {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
};
const digitOf = (mask: number): number => Math.log2(mask) + 1;

function shuffled<T>(list: readonly T[], random: Ctx['random']): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const allowed = (cells: number[], at: number): number => {
  let mask = ALL;
  for (const p of SUDOKU_PEERS[at]!) if (cells[p]) mask &= ~(1 << (cells[p]! - 1));
  return mask;
};
/** Das leere Feld mit den wenigsten Möglichkeiten. `null`: nichts mehr leer. */
function tightest(cells: number[]): { at: number; mask: number } | null {
  let best: { at: number; mask: number } | null = null;
  let least = 10;
  for (let at = 0; at < 81; at++) {
    if (cells[at]) continue;
    const mask = allowed(cells, at);
    const n = size(mask);
    if (n < least) [best, least] = [{ at, mask }, n];
    if (n < 2) break;
  }
  return best;
}

/** Zählt Lösungen durch Ausprobieren, höchstens bis `max`. */
export function countSolutions(puzzle: string, max = 2): number {
  const cells = [...puzzle].map(Number);
  const go = (): number => {
    const next = tightest(cells);
    if (!next) return 1;
    let n = 0;
    for (let d = 1; d <= 9 && n < max; d++) {
      if (!(next.mask & (1 << (d - 1)))) continue;
      cells[next.at] = d;
      n += go();
    }
    cells[next.at] = 0;
    return n;
  };
  return go();
}

function fullGrid(random: Ctx['random']): number[] {
  const cells = Array<number>(81).fill(0);
  const go = (): boolean => {
    const next = tightest(cells);
    if (!next) return true;
    for (const d of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random)) {
      if (!(next.mask & (1 << (d - 1)))) continue;
      cells[next.at] = d;
      if (go()) return true;
    }
    cells[next.at] = 0;
    return false;
  };
  go();
  return cells;
}

/**
 * Löst wie ein Mensch, ohne zu raten. Gelingt das, ist die Lösung eindeutig, denn jeder Schritt ist zwingend.
 * `simple`: nur Felder, für die es genau eine Möglichkeit gibt. `clever`: dazu Paare und Ziffern, die in einem Kasten auf einer Linie liegen.
 */
export function solvable(puzzle: string, how: 'simple' | 'clever'): boolean {
  const cells = [...puzzle].map(Number);
  const marks = cells.map((d, at) => (d ? 0 : allowed(cells, at)));
  let left = cells.filter((d) => !d).length;
  const put = (at: number, mask: number) => {
    cells[at] = digitOf(mask);
    marks[at] = 0;
    left--;
    for (const p of SUDOKU_PEERS[at]!) marks[p]! &= ~mask;
  };
  const singles = (): boolean => {
    for (let at = 0; at < 81; at++) {
      if (!cells[at] && size(marks[at]!) === 1) {
        put(at, marks[at]!);
        return true;
      }
    }
    for (const unit of SUDOKU_UNITS) {
      let once = 0;
      let twice = 0;
      for (const at of unit) {
        twice |= once & marks[at]!;
        once |= marks[at]!;
      }
      const only = once & ~twice;
      if (!only) continue;
      const bit = only & -only;
      put(unit.find((at) => marks[at]! & bit)!, bit);
      return true;
    }
    return false;
  };
  const strike = (cellsToClear: readonly number[], mask: number): boolean => {
    let hit = false;
    for (const at of cellsToClear) {
      if (!(marks[at]! & mask)) continue;
      marks[at]! &= ~mask;
      hit = true;
    }
    return hit;
  };
  const tricks = (): boolean => {
    for (const unit of SUDOKU_UNITS) {
      // Kommt eine Ziffer hier nur in Feldern vor, die auch eine andere Einheit teilen, fällt sie dort sonst überall weg.
      for (let bit = 1; bit <= ALL; bit <<= 1) {
        const spots = unit.filter((at) => marks[at]! & bit);
        if (spots.length < 2 || spots.length > 3) continue;
        for (const other of SUDOKU_UNITS) {
          if (other !== unit && spots.every((at) => other.includes(at)) && strike(other.filter((at) => !spots.includes(at)), bit)) return true;
        }
      }
      // Zwei Felder mit denselben zwei Möglichkeiten.
      const pairs = unit.filter((at) => size(marks[at]!) === 2);
      for (const a of pairs) {
        const twins = pairs.filter((b) => marks[b] === marks[a]);
        if (twins.length === 2 && strike(unit.filter((at) => !twins.includes(at)), marks[a]!)) return true;
      }
    }
    return false;
  };
  while (left > 0) if (!singles() && (how === 'simple' || !tricks())) return false;
  return true;
}

/** Wie viele Ziffern stehen bleiben, mindestens. */
const GIVENS: Record<SudokuLevel, number> = { easy: 40, medium: 31, hard: 24 };
const TRIES = 40;

export function makeSudoku(level: SudokuLevel, random: Ctx['random']): { puzzle: string; solution: string } {
  let made = { puzzle: '', solution: '' };
  for (let i = 0; i < TRIES; i++) {
    const cells = fullGrid(random);
    const solution = cells.join('');
    let givens = 81;
    for (const at of shuffled([...cells.keys()], random)) {
      if (givens <= GIVENS[level]) break;
      const digit = cells[at]!;
      cells[at] = 0;
      if (solvable(cells.join(''), level === 'hard' ? 'clever' : 'simple')) givens--;
      else cells[at] = digit;
    }
    made = { puzzle: cells.join(''), solution };
    // Schwer heißt: Ohne Notizen und Paare geht es nicht.
    if (level === 'hard' ? !solvable(made.puzzle, 'simple') : givens <= GIVENS[level] + 1) break;
  }
  return made;
}
