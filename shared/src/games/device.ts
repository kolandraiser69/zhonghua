import { DEVICE_GAMES, FLAT_BOARDS, nextUp } from '../device.ts';
import { START_CHIPS, type ErrorCode, type GameId } from '../protocol.ts';
import type { TableView } from '../views.ts';
import { GAME_MODULES } from './index.ts';
import type { Ctx, Step } from './module.ts';

/** Reine JSON-Daten, damit eine Partie das Schließen der App übersteht. */
export interface DeviceState {
  game: GameId;
  state: unknown;
  /** In Sitzreihenfolge. Die erste Person zählt als Host. */
  ids: string[];
  chips: Record<string, number>;
  /** Wessen Sicht das Gerät zeigt. */
  you: string;
  /** `hold`: erst das Ergebnis ansehen, dann weitergeben. `cover`: Zwischenbild, nichts ist zu sehen. `soon`: wechselt gleich von selbst. */
  pass: { to: string; how: 'hold' | 'cover' | 'soon' } | null;
  /** Alle dürfen gerade auf das Gerät schauen. */
  open: boolean;
}

/** Leitet ein Spiel ohne Server, für alle Personen an einem Gerät. */
export class DeviceTable {
  /** Bretter drehen sich zur Person am Zug. */
  turns = false;

  constructor(
    readonly data: DeviceState,
    private readonly now: () => number,
    private readonly random: Ctx['random'],
  ) {}

  static start(game: GameId, options: unknown, people: string[], now: () => number, random: Ctx['random'], turns = false): DeviceTable | null {
    const module = GAME_MODULES[game];
    const range = DEVICE_GAMES[game];
    const parsed = module.parseOptions(options);
    if (!range || !parsed || !people[0]) return null;
    // Wer für sich allein spielt, braucht keine Mitspieler am Tisch.
    const ids = range[1] === 1 ? people.slice(0, 1) : people;
    const chips = Object.fromEntries(ids.map((id) => [id, START_CHIPS]));
    const table = new DeviceTable({ game, state: null, ids, chips, you: ids[0]!, pass: null, open: true }, now, random);
    table.turns = turns;
    const step = module.start(parsed, table.ctx());
    if (!step) return null;
    table.apply(step);
    return table;
  }

  move(key: string, input: unknown): ErrorCode | null {
    const { state, you } = this.data;
    if (this.module.key(state) !== key || this.data.pass?.how === 'cover') return 'stale';
    const move = this.module.parseMove(input);
    const step = move === null ? null : this.module.move(state, you, move, this.ctx());
    if (!step) return 'illegal';
    this.apply(step);
    return null;
  }

  wakeAt(): number | null {
    return this.module.wakeAt(this.data.state);
  }
  wake(): void {
    this.apply(this.module.wake(this.data.state, this.ctx()));
  }

  /** Das Gerät ist weitergegeben, jetzt soll das Zwischenbild erscheinen. */
  cover(): void {
    if (this.data.pass) this.data.pass = { ...this.data.pass, how: 'cover' };
  }
  /** Die nächste Person hat übernommen. */
  take(): void {
    const { pass } = this.data;
    if (!pass) return;
    this.data.you = pass.to;
    this.data.pass = null;
  }

  view(id = this.data.you): TableView {
    const { game, state } = this.data;
    return { game, key: this.module.key(state), view: this.module.view(state, id) } as TableView;
  }

  private get module() {
    return GAME_MODULES[this.data.game];
  }

  private ctx(): Ctx {
    const { ids, chips } = this.data;
    return {
      now: this.now(),
      random: this.random,
      seats: ids.map((id, i) => ({ id, role: 'player', connected: true, chips: chips[id] ?? 0, host: i === 0 })),
      photos: [],
    };
  }

  private apply(step: Step<unknown>): void {
    const { data } = this;
    data.state = step.state;
    for (const [id, change] of Object.entries(step.payouts ?? {})) data.chips[id] = (data.chips[id] ?? 0) + change;
    const wasOpen = data.open;
    const up = nextUp(this.view(), data.you, data.chips);
    data.open = !up?.secret;
    // Bis eben schauten alle zu, die neue Sicht zeigt aber schon Geheimes. Beim Wortnetz sieht nur die nächste Person mehr.
    if (up?.secret && wasOpen && (up.id === data.you || data.game !== 'clues')) {
      data.pass = { to: up.id, how: 'cover' };
    } else if (!up || up.id === data.you) {
      data.pass = null;
    } else if (up.secret) {
      data.pass = { to: up.id, how: 'hold' };
    } else if (wasOpen && (this.turns || !FLAT_BOARDS.includes(data.game))) {
      data.pass = { to: up.id, how: 'soon' };
    } else {
      data.you = up.id;
      data.pass = null;
    }
  }
}
