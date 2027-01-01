import { describe, expect, it } from 'vitest';
import { SUDOKU_LEVELS, SUDOKU_REST_MS, SUDOKU_UNITS, sudokuClashes } from '../sudoku.ts';
import { sudoku, type SudokuState } from './sudoku.ts';
import { countSolutions, makeSudoku, solvable } from './sudokugen.ts';
import { rng, table } from './testing.ts';

const ctx = (now = 0, ids = ['a', 'b']) => table(Object.fromEntries(ids.map((id) => [id, 0])), rng(7), now);
const start = () => sudoku.start({ level: 'easy' }, ctx())!.state;
const notes = Array<number>(81).fill(0);
const save = (s: SudokuState, id: string, cells: string, now = 1_000) => sudoku.move(s, id, { type: 'save', cells, notes }, ctx(now))?.state ?? null;

describe('Sudoku bauen', () => {
  it.each(SUDOKU_LEVELS)('%s hat genau eine Lösung und passt zur Stufe', (level) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { puzzle, solution } = makeSudoku(level, rng(seed * 101));
      expect(countSolutions(puzzle)).toBe(1);
      for (const unit of SUDOKU_UNITS) expect(new Set(unit.map((i) => solution[i])).size).toBe(9);
      [...puzzle].forEach((c, i) => expect(c === '0' || c === solution[i]).toBe(true));
      const givens = [...puzzle].filter((c) => c !== '0').length;
      if (level === 'hard') expect(solvable(puzzle, 'simple')).toBe(false);
      else expect(solvable(puzzle, 'simple')).toBe(true);
      expect(solvable(puzzle, 'clever')).toBe(true);
      expect(givens).toBeLessThanOrEqual({ easy: 41, medium: 32, hard: 32 }[level]);
    }
  });

  it('zählt mehrere Lösungen', () => {
    expect(countSolutions('0'.repeat(81))).toBe(2);
    expect(solvable('0'.repeat(81), 'clever')).toBe(false);
  });

  it('findet doppelte Ziffern', () => {
    expect([...sudokuClashes(`5${'0'.repeat(7)}5${'0'.repeat(72)}`)]).toEqual([0, 8]);
  });
});

describe('Sudoku spielen', () => {
  it('nimmt nur Stände an, die zur Vorlage passen', () => {
    const s = start();
    const given = [...s.puzzle].findIndex((c) => c !== '0');
    const cells = [...s.puzzle];
    cells[given] = cells[given] === '1' ? '2' : '1';
    expect(save(s, 'a', cells.join(''))).toBeNull();
    expect(save(s, 'x', s.puzzle)).toBeNull();
  });

  it('zeigt anderen nur, wie weit jemand ist, und die Lösung erst am Ende', () => {
    const s = start();
    const free = s.puzzle.indexOf('0');
    const cells = s.puzzle.slice(0, free) + s.solution[free] + s.puzzle.slice(free + 1);
    const view = sudoku.view(save(s, 'a', cells)!, 'b');
    expect(view.seats[0]!.filled).toBe(1);
    expect(view.mine!.cells).toBe(s.puzzle);
    expect(view.solution).toBeNull();
    expect(JSON.stringify(view)).not.toContain(cells);
  });

  it('gewinnt, wer zuerst fertig ist, danach läuft die Frist', () => {
    const s = start();
    const first = save(s, 'b', s.solution, 9_000)!;
    expect(first).toMatchObject({ phase: 'play', until: 9_000 + SUDOKU_REST_MS });
    expect(save(first, 'b', s.puzzle)).toBeNull();
    const late = sudoku.wake(first, ctx(first.until!)).state;
    expect(late).toMatchObject({ phase: 'done', winners: ['b'] });
    expect(sudoku.view(late, 'a').solution).toBe(s.solution);
    expect(save(first, 'a', s.solution, 9_500)!.winners).toEqual(['b']);
  });

  it('endet ohne Sieger, wenn alle aufgeben', () => {
    const quit = (s: SudokuState, id: string) => sudoku.move(s, id, { type: 'quit' }, ctx())!.state;
    const s = quit(quit(start(), 'a'), 'b');
    expect(s).toMatchObject({ phase: 'done', winners: [] });
    expect(sudoku.move(s, 'a', { type: 'next' }, ctx())!.state).toMatchObject({ round: 2, phase: 'play' });
  });
});
