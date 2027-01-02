import { useEffect } from 'react';
import { musicOn, soundOn } from '../sound.ts';
import { chordsOf, notesOf, TUNES, type Folk, type Tune } from './tunes.ts';

/** Ruhe zwischen zwei Stücken. */
const PAUSE = 2.5;
const AHEAD = 0.35;
/** Musik bleibt deutlich leiser als die Töne des Spiels. */
const LOUD = 0.5;

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
type Event = { at: number; play: (ctx: BaseAudioContext, out: AudioNode, at: number) => void };

/** Ein Ton mit weichem Anfang und Ende. */
function voice(ctx: BaseAudioContext, out: AudioNode, at: number, long: number, loud: number, cut: number, waves: [OscillatorType, number, number][], soft = 0.02): void {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + soft);
  gain.gain.setValueAtTime(loud * 0.85, Math.max(at + soft, at + long - 0.05));
  gain.gain.linearRampToValueAtTime(0, at + long + 0.03);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cut;
  filter.connect(gain).connect(out);
  for (const [type, frequency, detune] of waves) {
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.value = frequency;
    source.detune.value = detune;
    source.connect(filter);
    source.start(at);
    source.stop(at + long + 0.05);
  }
}
/** Ziehharmonika: zwei leicht verstimmte Zungen und eine hohe. */
const squeeze = (ctx: BaseAudioContext, out: AudioNode, at: number, long: number, midi: number, loud: number) =>
  voice(ctx, out, at, long, loud, 2_400, [['sawtooth', hertz(midi), -7], ['sawtooth', hertz(midi), 7], ['square', hertz(midi + 12), 0]]);
const clarinet = (ctx: BaseAudioContext, out: AudioNode, at: number, long: number, midi: number, loud: number) =>
  voice(ctx, out, at, long, loud, 1_500, [['square', hertz(midi), 0]], 0.03);
const tuba = (ctx: BaseAudioContext, out: AudioNode, at: number, long: number, midi: number, loud: number) =>
  voice(ctx, out, at, long, loud, 420, [['triangle', hertz(midi), 0], ['sawtooth', hertz(midi), 4]], 0.015);
/** Gezupft: verklingt von selbst. */
function pluck(ctx: BaseAudioContext, out: AudioNode, at: number, midi: number, loud: number): void {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(loud / 200, at + 0.7);
  const source = ctx.createOscillator();
  source.type = 'triangle';
  source.frequency.value = hertz(midi);
  source.connect(gain).connect(out);
  source.start(at);
  source.stop(at + 0.72);
}
function drum(ctx: BaseAudioContext, out: AudioNode, at: number, from: number, loud: number): void {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(loud / 100, at + 0.13);
  const source = ctx.createOscillator();
  source.frequency.setValueAtTime(from, at);
  source.frequency.exponentialRampToValueAtTime(from / 2.2, at + 0.12);
  source.connect(gain).connect(out);
  source.start(at);
  source.stop(at + 0.14);
}

/** Alles, was in einem Stück klingt, in Sekunden ab seinem Anfang. */
function arrange(tune: Tune): { events: Event[]; long: number } {
  const step = 60 / tune.tempo / 4;
  const events: Event[] = [];
  const chords = chordsOf(tune.chords);
  for (const part of tune.parts) {
    for (const { at, long, midi } of notesOf(part.notes, tune.bar)) {
      const length = long * step * 0.94;
      events.push({ at: at * step, play: (c, o, t) => (part.voice === 'second' ? clarinet(c, o, t, length, midi, 0.035) : squeeze(c, o, t, length, midi, 0.05)) });
    }
  }
  const stab = (at: number, long: number, tones: number[], loud = 0.018) => {
    for (const midi of tones) events.push({ at, play: (c, o, t) => squeeze(c, o, t, long, midi, loud) });
  };
  chords.forEach(({ root, tones }, i) => {
    const start = i * tune.bar * step;
    const beat = 4 * step;
    const bass = (at: number, midi: number, long = beat * 0.7) => events.push({ at, play: (c, o, t) => tuba(c, o, t, long, midi, 0.13) });
    const hit = (at: number, from: number, loud: number) => events.push({ at, play: (c, o, t) => drum(c, o, t, from, loud) });
    // Der zweite Takt mit demselben Akkord nimmt die Quinte, wie eine echte Tuba.
    const low = i % 2 === 1 && chords[i - 1]?.root === root ? root - 5 : root;
    if (tune.feel === 'waltz') {
      bass(start, low - 12);
      stab(start + beat, beat * 0.4, tones);
      stab(start + 2 * beat, beat * 0.4, tones);
      hit(start, 110, 0.07);
    } else if (tune.feel === 'polka') {
      bass(start, root - 12, beat * 0.6);
      bass(start + beat, root - 5, beat * 0.6);
      stab(start + beat / 2, beat * 0.28, tones);
      stab(start + beat * 1.5, beat * 0.28, tones);
      hit(start, 110, 0.08);
      hit(start + beat, 110, 0.05);
    } else if (tune.feel === 'kolo') {
      // 3 + 3 + 2 Sechzehntel, der Schwung des Kolos.
      bass(start, root - 12, step * 2.4);
      bass(start + 6 * step, root - 5, step * 1.6);
      for (const n of [2, 3, 5, 7]) stab(start + n * step, step * 0.7, tones, 0.014);
      for (const [n, from] of [[0, 130], [3, 210], [6, 130], [7, 210]] as const) hit(start + n * step, from, 0.06);
    } else {
      bass(start, root - 12, beat * 2.4);
      [0, 1, 2, 1, 2, 1].forEach((n, k) => events.push({ at: start + k * 2 * step, play: (c, o, t) => pluck(c, o, t, tones[n]!, 0.06) }));
    }
  });
  events.sort((a, b) => a.at - b.at);
  return { events, long: chords.length * tune.bar * step };
}

let songs: { folk: Folk; list: ReturnType<typeof arrange>[] } | null = null;
const songsOf = (folk: Folk) => (songs?.folk === folk ? songs : (songs = { folk, list: TUNES[folk].map(arrange) })).list;

/** Für die Messung: ein ganzes Stück ohne Lautsprecher. */
export function rehearse(folk: Folk, index: number, rate = 22_050): Promise<AudioBuffer> {
  const { events, long } = songsOf(folk)[index]!;
  const ctx = new OfflineAudioContext(1, Math.ceil((long + 1) * rate), rate);
  const out = ctx.createGain();
  out.gain.value = LOUD;
  out.connect(ctx.destination);
  for (const { at, play } of events) play(ctx, out, at);
  return ctx.startRendering();
}

/** Spielt die Stücke reihum, bis die zurückgegebene Funktion aufgerufen wird. Beginnt erst nach einer Berührung, vorher erlaubt kein Browser Ton. */
export function startMusic(folk: Folk, mayPlay: () => boolean): () => void {
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let [song, next, began] = [0, 0, 0];
  const list = songsOf(folk);
  const wanted = () => soundOn() && musicOn() && !document.hidden && mayPlay();
  const unlock = () => {
    if (!wanted()) return;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = LOUD;
      out.connect(ctx.destination);
      began = ctx.currentTime + 0.3;
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  };
  const tick = () => {
    if (!ctx || !out) return;
    if (!wanted()) {
      if (ctx.state === 'running') void ctx.suspend();
      return;
    }
    if (ctx.state !== 'running') return void ctx.resume().catch(() => undefined);
    const { events, long } = list[song]!;
    while (next < events.length && began + events[next]!.at < ctx.currentTime + AHEAD) {
      const at = began + events[next]!.at;
      // Nach einer Pause des Browsers wird Verpasstes nicht nachgeholt.
      if (at >= ctx.currentTime) events[next]!.play(ctx, out, at);
      next++;
    }
    if (next >= events.length && ctx.currentTime > began + long) {
      song = (song + 1) % list.length;
      next = 0;
      began += long + PAUSE;
    }
  };
  addEventListener('pointerdown', unlock, { capture: true });
  addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', tick);
  const timer = setInterval(tick, 100);
  return () => {
    removeEventListener('pointerdown', unlock, { capture: true });
    removeEventListener('keydown', unlock, { capture: true });
    document.removeEventListener('visibilitychange', tick);
    clearInterval(timer);
    void ctx?.close();
  };
}

/** Wo YouTube spielt, schweigt die Musik. */
let quiet = false;
export function useMusic(folk: Folk, game: string | null): void {
  useEffect(() => void (quiet = game === 'songs' || game === 'songspy'), [game]);
  useEffect(() => startMusic(folk, () => !quiet), [folk]);
}
