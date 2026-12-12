import { settings } from './state';

const base = 'assets/audio/';
const ext = (() => {
  const a = document.createElement('audio');
  return a.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
})();

let current: { name: string; el: HTMLAudioElement } | null = null;
let pendingResume: HTMLAudioElement | null = null;

const fade = (el: HTMLAudioElement, to: number, ms: number, done?: () => void) => {
  const from = el.volume; const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step); else done?.();
  };
  requestAnimationFrame(step);
};

export const music = {
  play(name: string | null) {
    if (current && current.name === name) return;
    const old = current;
    if (old) fade(old.el, 0, 900, () => old.el.pause());
    if (!name) { current = null; return; }
    const el = new Audio(`${base}${name}.${ext}`);
    el.loop = true; el.volume = 0;
    current = { name, el };
    el.play().then(() => fade(el, settings.music, 1200)).catch(() => { pendingResume = el; });
  },
  refreshVolume() { if (current) current.el.volume = settings.music; },
  /** Browsers block autoplay until the first user gesture. */
  unlock() {
    if (pendingResume) { const el = pendingResume; pendingResume = null; el.play().then(() => fade(el, settings.music, 1200)).catch(() => {}); }
  },
};

let ctx: AudioContext | null = null;
const ac = () => { if (!ctx) { const C = window.AudioContext || (window as any).webkitAudioContext; ctx = new C(); } if (ctx.state === 'suspended') void ctx.resume(); return ctx; };

const blip = (freq: number, end: number, dur: number, type: OscillatorType, vol: number) => {
  if (settings.sfx <= 0) return;
  const c = ac(); const o = c.createOscillator(); const g = c.createGain();
  const t0 = c.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(end, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * settings.sfx, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
};

export const sfx = {
  hover: () => blip(1200, 1500, 0.07, 'sine', 0.08),
  click: () => blip(640, 330, 0.12, 'triangle', 0.22),
  confirm: () => { blip(520, 780, 0.14, 'sine', 0.2); setTimeout(() => blip(780, 1040, 0.16, 'sine', 0.16), 90); },
  back: () => blip(480, 240, 0.14, 'triangle', 0.18),
  advance: () => blip(900, 700, 0.05, 'sine', 0.05),
};
