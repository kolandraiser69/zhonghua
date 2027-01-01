import { PEG_BALLS, PEG_RISKS, PEG_ROWS, pegsMs, pegSlot, PEGS, type PegRisk } from '../odds.ts';
import type { PegsMine } from '../views.ts';
import { soloGame } from './solo.ts';

type Move = { type: 'drop'; risk: PegRisk; balls: number };

/** Kugelfall: Jede Kugel springt an jedem Nagel zufällig nach links oder rechts. Jede kostet den Einsatz. */
export const pegs = soloGame<PegsMine, Move, PegsMine>({
  fresh: () => ({ risk: 'low', balls: [] }),
  parse({ type, risk, balls }) {
    const [r, n] = [PEG_RISKS.find((v) => v === risk), PEG_BALLS.find((v) => v === balls)];
    return type === 'drop' && r && n ? { type, risk: r, balls: n } : null;
  },
  play(table, { risk, balls }, stake, ctx) {
    table.risk = risk;
    table.balls = Array.from({ length: balls }, () => ctx.random(2 ** PEG_ROWS));
    // Zehntel rechnen, damit nichts durch Rundung verloren geht.
    const tenths = table.balls.reduce((n, path) => n + Math.round(PEGS[risk][pegSlot(path)]! * 10), 0);
    return { bet: true, times: balls, pay: (stake / 10) * tenths, wait: pegsMs(balls) };
  },
  worth: () => 0,
  running: () => false,
  view: (table) => table,
});
