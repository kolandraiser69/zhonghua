import { DeviceTable, type DeviceState } from 'shared/games';
import type { GameId } from 'shared';

/** Eigene Datei, weil sie die Regeln aller Spiele enthält. In einer Lobby lädt sie niemand. */

/** Der Dateiname ändert sich mit den Regeln. Eine alte Partie passt dann vielleicht nicht mehr. */
export const BUILD = import.meta.url;

/** Gleichverteilte ganze Zahl von 0 bis max - 1. */
function random(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  for (;;) {
    const [n] = crypto.getRandomValues(new Uint32Array(1));
    if (n! < limit) return n! % max;
  }
}

export const start = (game: GameId, options: unknown, people: string[], turns: boolean): DeviceTable | null =>
  DeviceTable.start(game, options, people, Date.now, random, turns);

export function resume(data: DeviceState, turns: boolean): DeviceTable | null {
  try {
    const table = new DeviceTable(data, Date.now, random);
    table.turns = turns;
    table.view();
    return table;
  } catch {
    return null;
  }
}
