import type { LastCardView, PokerView, TableView } from 'shared';
import type { MessageKey } from '../i18n/index.ts';
import type { Sound } from '../sound.ts';

export interface Say {
  id: string;
  key: MessageKey;
  values?: Record<string, string | number>;
  /** Person, deren Name als `{name}` eingesetzt wird. */
  about?: string;
}
export interface Feedback {
  sounds: Sound[];
  says: Say[];
  /** Verdeckte Karten, die zu einer Person fliegen, ohne `from` vom Stapel. */
  takes: { id: string; count: number; from?: string }[];
}

/** Von wem jemand die Hand bekommt, wenn alle weitergeben. */
export function giverOf(view: LastCardView, id: string): string {
  const { seats, clockwise } = view;
  const at = seats.findIndex((s) => s.id === id);
  return seats[(at + (clockwise ? -1 : 1) + seats.length) % seats.length]!.id;
}

/** Vergleicht zwei Stände und sagt, was man davon hören und sehen soll. */
export function feedback(old: TableView | null, next: TableView, you: string): Feedback {
  const out: Feedback = { sounds: [], says: [], takes: [] };
  const say = (id: string, key: MessageKey, more: Partial<Say> = {}) => out.says.push({ id, key, ...more });
  const sound = (...names: Sound[]) => out.sounds.push(...names);
  const ended = (winner: string | null, players: string[]) => {
    if (winner && players.includes(you)) sound(winner === you ? 'win' : 'lose');
  };

  if (next.game === 'lastcard') {
    const before = old?.game === 'lastcard' ? old.view : null;
    const v = next.view;
    if (before?.round !== v.round) out.takes.push(...v.seats.map((s) => ({ id: s.id, count: 3 })));
    else if (before.step !== v.step) {
      for (const e of v.events) {
        if (e.type === 'jump') say(e.id, 'sayJump');
        else if (e.type === 'many') say(e.id, e.cards.length === 2 ? 'sayBoth' : 'sayMany', { values: { n: e.cards.length } });
        else if (e.type === 'reverse') say(e.id, 'sayReverse');
        else if (e.type === 'skip') say(e.id, 'satOut');
        else if (e.type === 'pass') say(e.id, 'skip');
        else if (e.type === 'rotate') {
          say(e.id, 'sayRotate');
          out.takes.push(...v.seats.map((s) => ({ id: s.id, count: 3, from: giverOf(v, s.id) })));
        } else if (e.type === 'swap') {
          say(e.id, 'saySwap', { about: e.with });
          out.takes.push({ id: e.id, count: 3, from: e.with }, { id: e.with, count: 3, from: e.id });
        }
        else if (e.type === 'call') {
          say(e.id, 'lcCall');
          sound('call');
        } else if (e.type === 'draw') {
          say(e.id, 'sayDraw', { values: { n: e.count } });
          out.takes.push(e);
        } else if (e.type === 'caught') {
          say(e.id, 'sayCaught', { values: { n: e.count } });
          out.takes.push(e);
          sound('caught');
        }
      }
      if (v.phase === 'done' && before.phase !== 'done') ended(v.winner, v.seats.map((s) => s.id));
    }
  } else if (next.game === 'poker') {
    const before = old?.game === 'poker' ? old.view : null;
    const v = next.view;
    if (before?.hand !== v.hand) {
      out.takes.push(...v.seats.filter((s) => !s.folded).map((s) => ({ id: s.id, count: 2 })));
    } else {
      pokerSays(before, v, say, sound);
      if (v.phase === 'done' && before.phase !== 'done') {
        for (const s of v.seats) if (s.won > 0) say(s.id, 'sayWins', { values: { n: s.won } });
        if (v.seats.some((s) => s.id === you && s.won > 0)) sound('win');
      }
    }
  } else if (old?.game === 'blackjack' && next.game === 'blackjack') {
    const [before, v] = [old.view, next.view];
    for (const seat of v.seats) {
      const was = before.seats.find((s) => s.id === seat.id);
      if (before.round !== v.round || !was) continue;
      if (was.bet === null && seat.bet) sound('chip');
      if (seat.hands.some((h, i) => h.total > 21 && (was.hands[i]?.total ?? 0) <= 21)) say(seat.id, 'outcome.bust');
      if (seat.hands.some((h, i) => h.outcome === 'blackjack' && !was.hands[i]?.outcome)) say(seat.id, 'outcome.blackjack');
      const change = seat.hands.reduce((n, h) => n + h.change, 0);
      if (seat.id === you && v.phase === 'done' && before.phase !== 'done' && change) sound(change > 0 ? 'win' : 'lose');
    }
  } else if (
    (old?.game === 'baccarat' && next.game === 'baccarat') ||
    (old?.game === 'race' && next.game === 'race') ||
    (old?.game === 'roulette' && next.game === 'roulette')
  ) {
    const mine = next.view.seats.find((s) => s.id === you);
    if (next.view.seats.some((s) => s.total && old.view.seats.find((o) => o.id === s.id)?.total === null)) sound('chip');
    if (next.view.phase === 'done' && old.view.phase !== 'done' && mine?.change) sound(mine.change > 0 ? 'win' : 'lose');
  } else if (
    (old?.game === 'gems' && next.game === 'gems') ||
    (old?.game === 'rings' && next.game === 'rings') ||
    (old?.game === 'chicken' && next.game === 'chicken') ||
    (old?.game === 'pegs' && next.game === 'pegs')
  ) {
    for (const seat of next.view.seats) {
      const was = old.view.seats.find((s) => s.id === seat.id);
      if (!was || seat.count === was.count) continue;
      if (seat.id === you) {
        if (seat.paid > 0) sound(seat.paid >= seat.stake ? 'win' : 'chip');
      } else if (seat.paid > 0) say(seat.id, 'soWon', { values: { n: seat.paid } });
    }
    const mine = next.view.mine;
    if (mine && old.view.mine && mine.n !== old.view.mine.n) {
      if ('phase' in mine) sound(mine.phase === 'hit' ? 'lose' : 'place');
      else if ('sign' in mine) sound(mine.sign === 'skull' ? 'no' : 'place');
    }
  } else if (old?.game === 'mahjong' && next.game === 'mahjong') {
    const [before, v] = [old.view, next.view];
    if (before.hand === v.hand) {
      for (const seat of v.seats) {
        const was = before.seats.find((s) => s.id === seat.id);
        const melds = seat.melds.map((m) => m.type);
        const kongs = (types: string[]) => types.filter((type) => /kong/i.test(type)).length;
        if (!was) continue;
        if (seat.riichiAt !== null && was.riichiAt === null) say(seat.id, 'mjRiichi');
        else if (kongs(melds) > kongs(was.melds.map((m) => m.type))) say(seat.id, 'kong');
        else if (melds.length > was.melds.length) say(seat.id, melds.at(-1) === 'chow' ? 'chow' : 'pong');
        else continue;
        sound('call');
      }
      for (const win of v.wins.slice(before.wins.length)) {
        say(win.id, 'declareWin');
        if (win.id === you || win.from === you) sound(win.id === you ? 'win' : 'lose');
        else sound('call');
      }
      const winner = v.variant === 'sichuan' ? null : v.result?.winner;
      if (winner && !before.result) {
        say(winner, 'declareWin');
        ended(winner, v.seats.map((s) => s.id));
      }
    }
  } else if (old?.game === 'world' && next.game === 'world') {
    const [before, v] = [old.view, next.view];
    if (v.battle && JSON.stringify(v.battle) !== JSON.stringify(before.battle)) sound('dice');
    else if (v.toPlace < before.toPlace && v.turn === before.turn) sound('place');
    if (v.result && !before.result) ended(v.result.winner, v.seats.map((s) => s.id));
  } else if (old?.game === 'backgammon' && next.game === 'backgammon') {
    const [before, v] = [old.view, next.view];
    if (v.dice.length > 0 && before.phase === 'roll') sound('dice');
    if (JSON.stringify(v.men) !== JSON.stringify(before.men)) sound('place');
    if (v.result && !before.result) ended(v.result.winner, [v.white, v.black]);
  } else if (
    (old?.game === 'connect' && next.game === 'connect') ||
    (old?.game === 'tictactoe' && next.game === 'tictactoe')
  ) {
    const [before, v] = [old.view, next.view];
    if (v.last !== null && v.last !== before.last) sound('place');
    if (v.result && !before.result) ended(v.result.winner, [v.first, v.second]);
  } else if (old?.game === 'checkers' && next.game === 'checkers') {
    const [before, v] = [old.view, next.view];
    if (v.last && JSON.stringify(v.board) !== JSON.stringify(before.board)) sound('place');
    if (v.result && !before.result) ended(v.result.winner, [v.white, v.black]);
  } else if (old?.game === 'ships' && next.game === 'ships') {
    const [before, v] = [old.view, next.view];
    if (v.last && (v.last.at !== before.last?.at || v.last.by !== before.last.by)) {
      say(v.last.by, v.last.sunk ? 'saySunk' : v.last.hit ? 'sayHit' : 'sayMiss');
      sound(v.last.sunk ? 'call' : v.last.hit ? 'place' : 'flip');
    }
    if (v.result && !before.result) ended(v.result.winner, v.seas.map((s) => s.id));
  } else if (old?.game === 'clues' && next.game === 'clues') {
    const [before, v] = [old.view, next.view];
    const me = v.teams.find((s) => s.id === you);
    const opened = v.cards.findIndex((c, i) => c.open && before.cards[i]?.open === false);
    if (opened >= 0) sound(v.cards[opened]!.owner === before.turn ? 'place' : v.cards[opened]!.owner === 'bomb' ? 'caught' : 'no');
    if (v.winner !== null && before.winner === null) {
      if (me) sound(me.team === v.winner ? 'win' : 'lose');
    } else if (me?.team === v.turn && v.phase === (me?.spy ? 'clue' : 'guess') && (v.phase !== before.phase || v.turn !== before.turn)) sound('turn');
  } else if (old?.game === 'impostor' && next.game === 'impostor') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      const hints = (view: typeof v) => view.seats.reduce((n, s) => n + s.hints.length, 0);
      if (hints(v) > hints(before)) sound('place');
      if ((v.phase === 'vote' || v.phase === 'call') && before.phase !== v.phase && v.youAre) sound('turn');
      if (v.result && !before.result && v.result !== 'left' && v.youAre) {
        sound((v.youAre === 'impostor') === (v.result !== 'found') ? 'win' : 'lose');
      }
    }
  } else if (old?.game === 'songspy' && next.game === 'songspy') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      const ready = (view: typeof v) => view.seats.filter((s) => s.ready).length;
      if (v.phase === 'submit' && ready(v) > ready(before)) sound('place');
      if (v.phase !== before.phase && v.youAre && (v.phase === 'vote' || v.phase === 'submit')) sound('turn');
      if (v.result && !before.result && v.result !== 'left' && v.youAre) sound((v.youAre === 'impostor') === (v.result !== 'found') ? 'win' : 'lose');
    }
  } else if ((old?.game === 'doodles' && next.game === 'doodles') || (old?.game === 'tales' && next.game === 'tales')) {
    const [before, v] = [old.view, next.view];
    const ready = (view: typeof v) => view.seats.filter((s) => s.ready).length;
    if (v.phase === 'make') sound(...(v.step !== before.step || before.phase !== 'make' ? (['turn'] as const) : ready(v) > ready(before) ? (['place'] as const) : []));
    else if (v.phase === 'show' && (before.phase !== 'show' || v.album?.index !== before.album?.index || v.album?.parts.length !== before.album?.parts.length)) sound('flip');
  } else if (old?.game === 'blanks' && next.game === 'blanks') {
    const [before, v] = [old.view, next.view];
    const ready = (view: typeof v) => view.seats.filter((s) => s.ready).length;
    if (v.phase === 'answer' && ready(v) > ready(before)) sound('card');
    if (v.phase !== before.phase) {
      const best = v.answers.find((a) => a.won)?.by;
      if (v.phase === 'judge') sound(v.judge === you ? 'turn' : 'flip');
      if (v.phase === 'done') ended(v.winner, v.seats.map((s) => s.id));
      else if (v.phase === 'result') sound(best === you ? 'win' : 'place');
    }
  } else if (old?.game === 'wolves' && next.game === 'wolves') {
    // Nachts bleibt es still, auch bei der Hexe: Ein Ton würde im selben Raum die Rolle verraten.
    const [before, v] = [old.view, next.view];
    if (v.round === before.round && v.phase !== before.phase) {
      if (v.news.length > before.news.length) sound('caught');
      if (v.phase === 'day') sound('turn');
      if (v.phase === 'done' && v.me) {
        const won = v.result === 'lovers' ? v.me.lover !== null : v.result === (v.me.role === 'wolf' ? 'wolves' : 'village');
        sound(won ? 'win' : 'lose');
      }
    }
  } else if (old?.game === 'code' && next.game === 'code') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      for (const seat of v.seats) {
        const was = before.seats.find((s) => s.id === seat.id);
        if (seat.id === you && was && seat.marks.length > was.marks.length) sound('place');
        if (seat.solved && was && !was.solved) say(seat.id, 'cdSolved');
      }
      if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) {
        sound(v.winners.includes(you) ? 'win' : 'lose');
      }
    }
  } else if (old?.game === 'lock' && next.game === 'lock') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      for (const seat of v.seats) {
        const was = before.seats.find((s) => s.id === seat.id);
        if (seat.id === you && was && seat.marks.length > was.marks.length) sound('flip');
        if (seat.solved && was && !was.solved) say(seat.id, 'lkOpen');
      }
      const mine = (view: typeof v) => view.seats.find((s) => s.id === you);
      if (v.mode === 'daily') {
        if (mine(v)?.finished && mine(before)?.finished === false) sound(mine(v)!.solved ? 'win' : 'lose');
      } else if (v.phase === 'done' && before.phase !== 'done' && mine(v)) sound(v.winners.includes(you) ? 'win' : 'lose');
    }
  } else if (old?.game === 'sudoku' && next.game === 'sudoku') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      for (const seat of v.seats) {
        if (seat.time === null || before.seats.find((s) => s.id === seat.id)?.time !== null) continue;
        say(seat.id, 'sdDone');
        sound('call');
      }
      if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
    }
  } else if (old?.game === 'jade' && next.game === 'jade') {
    const [before, v] = [old.view, next.view];
    const entry = v.log.at(-1);
    if (before.round === v.round) {
      if (v.phase === 'done') {
        if (before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winner === you ? 'win' : 'lose');
      } else if (entry && entry.n !== before.log.at(-1)?.n) {
        if (entry.kind === 'accuse') {
          say(entry.by, 'jdWrong');
          sound('caught');
        } else {
          for (const id of entry.passed) say(id, 'jdSayNone');
          sound(v.shower === you ? 'turn' : 'place');
        }
      } else if (entry?.shower && before.step === 'show') {
        say(entry.shower, 'jdSayShow');
        sound('flip');
      }
    }
  } else if (old?.game === 'fives' && next.game === 'fives') {
    const [before, v] = [old.view, next.view];
    if (v.rolls > 0 && v.rolls !== before.rolls) sound('dice');
    if (v.last && !before.last) say(v.last.id, 'lcPoints', { values: { n: v.last.points } });
    if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) {
      sound(v.winners.includes(you) ? 'win' : 'lose');
    }
  } else if ((old?.game === 'mill' && next.game === 'mill') || (old?.game === 'xiangqi' && next.game === 'xiangqi')) {
    const [before, v] = [old.view, next.view];
    if (v.last && JSON.stringify(v.last) !== JSON.stringify(before.last)) sound('place');
    if ('phase' in v && v.phase === 'take' && 'phase' in before && before.phase !== 'take' && v.turn) say(v.turn, 'sayMill');
    if ('phase' in before && before.phase === 'take' && (v.turn !== before.turn || v.result)) sound('flip');
    if ('check' in v && v.check && !v.result && before.turn && before.turn !== v.turn) say(before.turn, 'inCheck');
    if (v.result && !before.result) ended(v.result.winner, [v.white, v.black]);
  } else if (old?.game === 'lantern' && next.game === 'lantern') {
    const [before, v] = [old.view, next.view];
    const men = (view: typeof v) => view.board.filter(Boolean).length;
    if (v.last && JSON.stringify(v.last) !== JSON.stringify(before.last)) sound(men(v) < men(before) ? 'caught' : 'place');
    if (v.result && !before.result) ended(v.result.winner, [v.white, v.black]);
  } else if (old?.game === 'halma' && next.game === 'halma') {
    const [before, v] = [old.view, next.view];
    if (v.path.length > 0 && v.path.join() !== before.path.join()) sound('place');
    if (v.phase === 'done' && before.phase !== 'done') ended(v.winner, v.seats.map((s) => s.id));
  } else if (old?.game === 'ludo' && next.game === 'ludo') {
    const [before, v] = [old.view, next.view];
    const spots = (view: typeof v) => JSON.stringify(view.seats.map((s) => s.pieces));
    if (v.rolls !== before.rolls) sound('dice');
    else if (spots(v) !== spots(before)) sound(v.last?.hit ? 'caught' : 'place');
    if (v.last?.hit && !before.last?.hit) say(v.last.id, 'ldHit', { about: v.last.hit });
    if (v.phase === 'done' && before.phase !== 'done') ended(v.winner, v.seats.map((s) => s.id));
  } else if (next.game === 'watten' || next.game === 'skat' || next.game === 'canasta' || next.game === 'drakes') {
    const before = old?.game === next.game ? old.view : null;
    const v = next.view;
    if (!before || before.deal !== v.deal || before.round !== v.round) out.takes.push(...v.seats.filter((s) => s.count > 0).map((s) => ({ id: s.id, count: 3 })));
    else if (before.step !== v.step && v.said && v.said.what !== 'draw') {
      const { id, what, n } = v.said as { id: string; what: string; n?: number };
      say(id, `said.${next.game}.${what}` as MessageKey, n === undefined ? {} : { values: { n } });
      if (what === 'raise' || what === 'canasta' || what === 'call') sound('call');
    }
    if (before && v.phase === 'done' && before.phase !== 'done' && v.winners.length > 0 && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
  } else if (next.game === 'pablo') {
    const before = old?.game === 'pablo' && old.view.game === next.view.game ? old.view : null;
    const { said, step, phase, winners, seats } = next.view;
    if (!before) out.takes.push(...seats.map((s) => ({ id: s.id, count: 3 })));
    else if (before.step !== step) {
      if (said) {
        say(said.id, `said.pablo.${said.what}` as MessageKey, { ...(said.n === undefined ? {} : { values: { n: said.n } }), ...(said.about ? { about: said.about } : {}) });
        sound(said.what === 'build' ? 'place' : said.what === 'raze' || said.what === 'robbed' ? 'caught' : said.n !== undefined && said.what !== 'redraw' ? 'chip' : 'flip');
      }
      if (phase === 'done' && before.phase !== 'done' && winners.length > 0 && seats.some((s) => s.id === you)) sound(winners.includes(you) ? 'win' : 'lose');
    }
  } else if (next.game === 'thread') {
    const before = old?.game === 'thread' && old.view.game === next.view.game ? old.view : null;
    const { said, step, phase, winners, seats } = next.view;
    if (before && before.step !== step) {
      if (said) {
        say(said.id, (said.what === 'step' ? `said.thread.${said.path!}` : `said.thread.${said.what}`) as MessageKey, { ...(said.n === undefined ? {} : { values: { n: said.n } }), ...(said.about ? { about: said.about } : {}) });
        sound(said.what === 'era' || said.what === 'wonder' ? 'call' : said.what === 'took' ? 'caught' : said.what === 'roll' ? 'dice' : said.what === 'find' || said.what === 'invent' ? 'flip' : 'place');
      } else if (next.view.turn === before.turn) sound('chip');
      if (phase === 'done' && before.phase !== 'done' && winners.length > 0 && seats.some((s) => s.id === you)) sound(winners.includes(you) ? 'win' : 'lose');
    }
  } else if (old?.game === 'fever' && next.game === 'fever') {
    const [before, v] = [old.view, next.view];
    const [was, now] = [before.mine, v.mine];
    if (v.phase === 'done' && before.phase !== 'done') {
      if (v.winners.length > 0 && now) sound(v.winners.includes(you) ? 'win' : 'lose');
    } else if (was && now && was.stage !== now.stage) sound(now.stage === 'out' ? 'lose' : now.stage === 'shop' && was.stage === 'play' ? 'call' : 'flip');
    else if (was && now && was.coins !== now.coins) sound('chip');
  } else if (old?.game === 'wires' && next.game === 'wires') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round && before.step !== v.step) {
      const { last } = v;
      if (last && last.kind !== 'tool') {
        const n = last.name;
        say(last.by, typeof n === 'number' ? 'wrSayNumber' : 'wrSayYellow', typeof n === 'number' ? { values: { n } } : {});
        if (last.kind === 'miss') say(last.id, 'wrSayNo');
      }
      if (v.phase === 'done') {
        if (v.result !== 'left' && v.seats.some((s) => s.id === you)) sound(v.result === 'won' ? 'win' : 'lose');
      } else if (before.phase === 'play') sound(last?.kind === 'miss' ? 'caught' : last?.kind === 'tool' ? 'chip' : 'flip');
      else sound('place');
    }
  } else if (old?.game === 'chase' && next.game === 'chase') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round && before.step !== v.step) {
      const ride = v.log.length > before.log.length ? v.log.at(-1)! : null;
      if (ride) say(v.phantom, `phRide.${ride.ride}`);
      if (v.phase === 'done') {
        if (v.winners.length > 0 && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
      } else sound(ride && v.shows.includes(v.log.length) ? 'call' : 'place');
    }
  } else if (old?.game === 'pairs' && next.game === 'pairs') {
    const [before, v] = [old.view, next.view];
    const shown = (view: typeof v) => view.cards.filter((c) => c.motif !== null).length;
    if (shown(v) !== shown(before)) sound('flip');
    if (v.found && !before.found) {
      say(v.found.id, 'prFound');
      sound('place');
    }
    if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
  } else if (old?.game === 'sketch' && next.game === 'sketch') {
    const [before, v] = [old.view, next.view];
    const since = before.chat.at(-1)?.n ?? 0;
    if (before.phase === 'draw') {
      for (const line of v.chat) {
        if (line.n <= since || line.id === you) continue;
        if (line.text === null) say(line.id, 'skRight');
      }
      const solved = (view: typeof v) => view.seats.filter((s) => s.solved).length;
      if (solved(v) > solved(before)) sound('place');
      if (v.seats.some((s) => s.id === you && s.solved) && !before.seats.some((s) => s.id === you && s.solved)) sound('call');
    }
    if (v.phase !== before.phase && ((v.phase === 'pick' && v.drawer === you) || (v.phase === 'draw' && v.drawer !== you))) sound('turn');
    if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
  } else if (old?.game === 'city' && next.game === 'city') {
    const [before, v] = [old.view, next.view];
    if (v.round !== before.round) sound('turn');
    if (v.phase === 'write') {
      for (const s of v.seats) {
        if (s.ready && !before.seats.some((b) => b.id === s.id && b.ready) && v.round === before.round) {
          say(s.id, 'ctStop');
          sound('call');
        }
      }
    }
    if (v.phase === 'check' && before.phase === 'write') sound('flip');
    if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
  } else if ((old?.game === 'flags' && next.game === 'flags') || (old?.game === 'runes' && next.game === 'runes')) {
    const [before, v] = [old.view, next.view];
    if (v.phase === 'done' && before.phase !== 'done') ended(v.winners[0] ?? null, v.seats.map((s) => s.id));
    else if (v.phase === 'ask' && v.round !== before.round) sound('flip');
    else if (v.phase === 'reveal' && before.phase === 'ask' && v.pick !== null) sound(v.pick === v.truth ? 'win' : 'no');
  } else if (old?.game === 'bluff' && next.game === 'bluff') {
    const [before, v] = [old.view, next.view];
    if (v.phase !== before.phase) {
      if (v.phase === 'write') sound('turn');
      else if (v.phase === 'pick') sound('flip');
      else if (v.phase === 'reveal') sound(v.seats.some((s) => s.id === you && s.gained > 0) ? 'call' : 'place');
      else if (v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
    }
  } else if (old?.game === 'mist' && next.game === 'mist') {
    const [before, v] = [old.view, next.view];
    const rolled = (view: typeof v) => view.check?.rolls.filter((r) => r.dice).length ?? 0;
    if (v.last && v.last.n !== before.last?.n) {
      if (v.last.strikes.length > 0) sound('dice', v.last.strikes.some((s) => s.damage > 0) ? 'caught' : 'no');
      else sound('call');
    } else if (rolled(v) > rolled(before)) sound('dice');
    else if (v.units.some((u) => before.units.some((b) => b.id === u.id && b.at !== u.at))) sound('place');
    if (v.open.length > before.open.length || v.place !== before.place) sound('flip');
    if (v.over && !before.over) sound(v.over === 'lost' ? 'lose' : v.over === 'won' ? 'win' : 'place');
    else if (v.check && !before.check && v.check.rolls.some((r) => r.id === you)) sound('turn');
    else if (v.phase === 'fight' && v.who === you && (before.who !== you || before.turn !== v.turn)) sound('turn');
  } else if (old?.game === 'memes' && next.game === 'memes') {
    const [before, v] = [old.view, next.view];
    if (v.phase === 'collect' && v.total > before.total) sound('place');
    if (v.phase === 'write' && before.phase !== 'write') sound('turn');
    if (v.phase === 'vote' && (before.phase !== 'vote' || v.at !== before.at)) sound('flip');
    if (v.phase === 'show' && before.phase === 'vote') sound('call');
    if (v.phase === 'done' && before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
  } else if (old?.game === 'whoami' && next.game === 'whoami') {
    const [before, v] = [old.view, next.view];
    if (v.phase === 'play' && before.phase === 'write') sound('flip');
    if (v.question && !before.question) sound('place');
    if (v.last && !before.last) {
      if (v.last.kind === 'guess' && v.last.yes) {
        say(v.last.id, 'waSolved');
        sound(v.last.id === you ? 'win' : 'call');
      } else sound(v.last.yes ? 'call' : 'no');
    }
  } else if (old?.game === 'beans' && next.game === 'beans') {
    const [before, v] = [old.view, next.view];
    if (v.phase === 'done') {
      if (before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
    } else {
      const crops = (view: typeof v) => view.seats.reduce((n, s) => n + s.fields.reduce((m, f) => m + (f?.count ?? 0), 0), 0);
      if (v.last && JSON.stringify(v.last) !== JSON.stringify(before.last)) {
        say(v.last.id, 'bnHarvested', { values: { n: v.last.coins } });
        sound('chip');
      } else if (crops(v) > crops(before)) sound('place');
      if (v.phase === 'trade' && before.phase === 'plant') sound('flip');
      if (v.offers.some((o) => o.forYou && !before.offers.some((b) => b.id === o.id))) sound('call');
      if (v.turn === you && before.turn !== you) sound('turn');
    }
  } else if (old?.game === 'life' && next.game === 'life') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      const since = before.log.at(-1)?.n ?? 0;
      const fresh = v.log.filter((entry) => entry.n > since);
      if (v.phase === 'done') {
        if (before.phase !== 'done' && v.result === 'finished' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
      } else {
        if (v.spins !== before.spins) sound('dice');
        if (fresh.some((entry) => entry.type === 'pay')) sound('chip');
        if (fresh.some((entry) => entry.type === 'wed')) sound('clap');
        if (v.turn === you && before.turn !== you) sound('turn');
      }
    }
  } else if (old?.game === 'isles' && next.game === 'isles') {
    const [before, v] = [old.view, next.view];
    if (before.round === v.round) {
      const since = before.log.at(-1)?.n ?? 0;
      const fresh = v.log.filter((entry) => entry.n > since);
      const has = (...types: string[]) => fresh.some((entry) => types.includes(entry.type));
      if (v.phase === 'done') {
        if (before.phase !== 'done' && v.result === 'finished' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
      } else {
        if (v.rolls !== before.rolls) sound('dice');
        else if (has('build', 'sail', 'march', 'improve')) sound('place');
        else if (has('scroll', 'play')) sound('flip');
        else if (has('bank', 'deal')) sound('chip');
        if (has('robbed', 'raidLost')) sound('caught');
        if (v.offers.some((o) => o.from !== you && (o.to === you || o.to === null) && !before.offers.some((b) => b.id === o.id))) sound('call');
        if ((v.turn === you && before.turn !== you) || (v.owed[you] && !before.owed[you])) sound('turn');
      }
    }
  } else if (old?.game === 'streets' && next.game === 'streets') {
    const [before, v] = [old.view, next.view];
    if (v.phase === 'done') {
      if (before.phase !== 'done' && v.seats.some((s) => s.id === you)) sound(v.winners.includes(you) ? 'win' : 'lose');
    } else {
      if (v.rolls !== before.rolls) sound('dice');
      const cash = (view: typeof v) => view.seats.find((s) => s.id === you)?.cash;
      if (cash(v) !== cash(before)) sound('chip');
      const since = before.log.at(-1)?.n ?? 0;
      if (v.log.some((entry) => entry.n > since && entry.type === 'jail')) sound('caught');
      if (v.offers.some((o) => o.to === you && !before.offers.some((b) => b.id === o.id))) sound('call');
      if (v.turn === you && before.turn !== you) sound('turn');
    }
  } else if (old?.game === 'chess' && next.game === 'chess') {
    const [before, v] = [old.view, next.view];
    if (JSON.stringify(v.board) !== JSON.stringify(before.board)) sound('place');
    if (v.check && !before.check && before.turn) say(before.turn, 'inCheck');
    if (v.result && !before.result) ended(v.result.winner, [v.white, v.black]);
  } else if (old?.game === 'shogi' && next.game === 'shogi') {
    const [before, v] = [old.view, next.view];
    if (JSON.stringify(v.board) !== JSON.stringify(before.board)) sound('place');
    if (v.check && !before.check && before.turn) say(before.turn, 'inCheck');
    if (v.result && !before.result) ended(v.result.winner, [v.sente, v.gote]);
  } else if (old?.game === 'go' && next.game === 'go') {
    const [before, v] = [old.view, next.view];
    if (JSON.stringify(v.board) !== JSON.stringify(before.board)) sound('place');
    if (v.passed && !before.passed && before.turn) say(before.turn, 'pass');
    if (v.result && !before.result) ended(v.result.winner, [v.black, v.white]);
  }

  const turnOf = (table: TableView | null) => (table && 'turn' in table.view ? table.view.turn : null);
  const claims = next.game === 'mahjong' && next.view.mayPass && !(old?.game === 'mahjong' && old.view.mayPass);
  if ((turnOf(next) === you && turnOf(old) !== you) || claims) sound('turn');
  return out;
}

/** Der Server schickt nur Stände, keine Aktionen. Die Chips verraten, was jemand getan hat. */
function pokerSays(
  before: PokerView,
  v: PokerView,
  say: (id: string, key: MessageKey, more?: Partial<Say>) => void,
  sound: (name: Sound) => void,
): void {
  if (!before.turn || v.turn === before.turn) return;
  const was = before.seats.find((s) => s.id === before.turn);
  const seat = v.seats.find((s) => s.id === before.turn);
  if (!was || !seat) return;
  if (seat.folded) return say(seat.id, 'fold');
  if (v.phase === 'done') return; // Der Pot ist schon verteilt.
  const { stack } = seat;
  const paid = was.stack - stack;
  if (paid <= 0) return say(seat.id, 'check');
  sound('chip');
  const highest = Math.max(...before.seats.map((s) => s.bet));
  if (stack === 0) say(seat.id, 'allIn');
  else if (was.bet + paid > highest) say(seat.id, 'raiseTo', { values: { n: was.bet + paid } });
  else say(seat.id, 'call');
}
