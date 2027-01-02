import { savedMusic, savedSound, saveMusic, saveSound } from './storage.ts';

/** Alle Töne entstehen im Browser, ohne Tondateien. Bewusst leise und kurz. */
export type Sound = 'card' | 'flip' | 'place' | 'chip' | 'dice' | 'turn' | 'call' | 'caught' | 'no' | 'win' | 'lose' | 'clap';

let on = savedSound();
let audio: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** Browser erlauben Ton erst nach einer Berührung. Das iPhone hält ihn nach Pausen wieder an. */
function unlock(): void {
  if (!on) return;
  audio ??= new AudioContext();
  if (audio.state !== 'running') void audio.resume().catch(() => undefined);
}
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

export const soundOn = (): boolean => on;
export function setSound(next: boolean): void {
  on = next;
  saveSound(next);
  if (!on) return;
  unlock();
  play('turn');
}

/** Die Musik selbst liegt in folk/music.ts und lädt nur mit ihrer Sprache. */
let music = savedMusic();
export const musicOn = (): boolean => music;
export function setMusic(next: boolean): void {
  music = next;
  saveMusic(next);
}

function output(ctx: AudioContext, at: number, volume: number, length: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(ctx.destination);
  return gain;
}

function tone(ctx: AudioContext, at: number, from: number, to: number, length: number, volume: number, type: OscillatorType = 'sine') {
  const source = ctx.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, at);
  source.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(output(ctx, at, volume, length));
  source.start(at);
  source.stop(at + length);
}

function hiss(ctx: AudioContext): AudioBufferSourceNode {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = noise;
  return source;
}

/** Weiches Gleiten einer Karte: Rauschen, das heller wird, sanft ein- und ausgeblendet. Jede klingt minimal anders. */
function slide(ctx: AudioContext, at: number) {
  const source = hiss(ctx);
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const vary = 0.94 + Math.random() * 0.12;
  filter.type = 'bandpass';
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(1700 * vary, at);
  filter.frequency.exponentialRampToValueAtTime(3400 * vary, at + 0.17);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.085, at + 0.05);
  gain.gain.setTargetAtTime(0, at + 0.05, 0.03);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(at, Math.random() * 0.2, 0.27);
}

function rustle(ctx: AudioContext, at: number, pitch: number, length: number, volume: number) {
  const source = hiss(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = 0.8;
  source.connect(filter).connect(output(ctx, at, volume, length));
  source.start(at, Math.random() * 0.2, length);
}

const SOUNDS: Record<Sound, (ctx: AudioContext, at: number) => void> = {
  card: slide,
  flip: (c, at) => rustle(c, at, 4200, 0.05, 0.16),
  place: (c, at) => {
    rustle(c, at, 1500, 0.03, 0.25);
    tone(c, at, 420, 170, 0.08, 0.16, 'triangle');
  },
  chip: (c, at) => {
    tone(c, at, 2900, 2500, 0.05, 0.06, 'triangle');
    tone(c, at + 0.06, 3400, 3000, 0.06, 0.05, 'triangle');
  },
  dice: (c, at) => [0, 0.07, 0.13, 0.22, 0.29].forEach((d) => rustle(c, at + d, 1100 + d * 2000, 0.035, 0.28)),
  turn: (c, at) => {
    tone(c, at, 587, 587, 0.14, 0.09);
    tone(c, at + 0.11, 880, 880, 0.24, 0.09);
  },
  call: (c, at) => [659, 880, 1175].forEach((f, i) => tone(c, at + i * 0.09, f, f, 0.2, 0.12, 'triangle')),
  caught: (c, at) => [440, 330, 220].forEach((f, i) => tone(c, at + i * 0.12, f, f * 0.94, 0.18, 0.13, 'triangle')),
  no: (c, at) => tone(c, at, 170, 120, 0.16, 0.14, 'triangle'),
  win: (c, at) => [523, 659, 784, 1047].forEach((f, i) => tone(c, at + i * 0.11, f, f, 0.32, 0.1, 'triangle')),
  // Viele kleine Schläge durcheinander, leise auslaufend.
  clap: (c, at) => {
    for (let i = 0; i < 26; i++) rustle(c, at + i * 0.05 + Math.random() * 0.045, 1000 + Math.random() * 900, 0.03, 0.09 * (1 - i / 34));
  },
  lose: (c, at) => [392, 330, 262].forEach((f, i) => tone(c, at + i * 0.16, f, f, 0.3, 0.09)),
};

/** Ein Streich: Jeder Ton wird zur Ente. Wer Töne aus hat, hört auch davon nichts. */
let quacking = false;
export const setQuack = (next: boolean): void => void (quacking = next);
function quack(ctx: AudioContext, at: number): void {
  const source = ctx.createOscillator();
  const nose = ctx.createBiquadFilter();
  source.type = 'sawtooth';
  source.frequency.setValueAtTime(330, at);
  source.frequency.exponentialRampToValueAtTime(190, at + 0.2);
  nose.type = 'bandpass';
  nose.Q.value = 4;
  nose.frequency.setValueAtTime(1_250, at);
  nose.frequency.exponentialRampToValueAtTime(760, at + 0.2);
  source.connect(nose).connect(output(ctx, at, 0.2, 0.22));
  source.start(at);
  source.stop(at + 0.22);
}

/** `delay` in Sekunden, damit der Ton zur fliegenden Karte passt. */
export function play(sound: Sound, delay = 0): void {
  if (!on || audio?.state !== 'running' || document.hidden) return;
  if (quacking) return quack(audio, audio.currentTime + delay);
  SOUNDS[sound](audio, audio.currentTime + delay);
}
