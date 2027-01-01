import type { Luck, Prank, TableView } from 'shared';
import { GAME_MODULES, type Ctx, type Step } from 'shared/games';

/** Was der Trollmodus an einem Tisch gerade tut. Liegt neben dem Spiel, die Spielmodule wissen nichts davon. */
export interface Troll {
  by: string;
  name: string;
  used: Set<Prank>;
  luck: Map<string, Luck>;
  /** Wer wann Glück oder Pech hatte, für die Auflösung. */
  steered: Map<string, { name: string; luck: Luck }>;
  /** Chips vor dem ersten gelenkten Ergebnis. `null`: Es ging nie um Chips. */
  before: Map<string, number> | null;
}

/** So viele Würfe zieht der Server zur Auswahl. Jeder einzelne ist echt, darum bleibt das Ergebnis glaubhaft. */
const DRAWS = 24;

/** Wie gut ein Ergebnis für eine Person ist. Bei Spielen um Chips das Geld, bei Würfelspielen der Wurf. */
export function worth(game: TableView['game'], step: Step<unknown>, id: string, ctx: Ctx): number {
  const module = GAME_MODULES[game];
  const { view } = { game, view: module.view(step.state, '') } as TableView;
  if (game === 'ludo') {
    const { last, die, turn } = view as Extract<TableView, { game: 'ludo' }>['view'];
    return (die !== null && turn === id ? die : 0) + (last?.id === id ? last.die : 0);
  }
  if (game === 'fives') {
    const { dice, turn } = view as Extract<TableView, { game: 'fives' }>['view'];
    if (turn !== id) return 0;
    const most = Math.max(0, ...[1, 2, 3, 4, 5, 6].map((n) => dice.filter((d) => d === n).length));
    return most * 30 + dice.reduce((a, b) => a + b, 0);
  }
  return (step.payouts?.[id] ?? 0) + (module.close?.(step.state, ctx)[id] ?? 0);
}

/** Führt einen Schritt aus. Hat jemand Glück oder Pech, gilt der beste oder schlechteste von mehreren echten Würfen. */
export function steer(game: TableView['game'], luck: ReadonlyMap<string, Luck> | undefined, ctx: Ctx, run: (ctx: Ctx) => Step<unknown> | null): Step<unknown> | null {
  let drawn = false;
  const first = run({ ...ctx, random: (max) => ((drawn = true), ctx.random(max)) });
  if (!first || !drawn || !luck?.size) return first;
  const rate = (step: Step<unknown>) => [...luck].reduce((sum, [id, sign]) => sum + sign * worth(game, step, id, ctx), 0);
  let [best, top] = [first, rate(first)];
  for (let i = 1; i < DRAWS; i++) {
    const next = run(ctx);
    const value = next ? rate(next) : -Infinity;
    if (next && value > top) [best, top] = [next, value];
  }
  return best;
}
