'use client';

let ctx: AudioContext | null = null;

export function primeAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function ensure(): AudioContext | null {
  primeAudio();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', gain = 0.18) {
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  g.gain.setValueAtTime(0.0001, ac.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ac.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.05);
}

/** 경기 종료 부저 */
export function playBuzzer() {
  tone(180, 0, 0.55, 'square', 0.22);
  tone(182, 0.02, 0.5, 'sawtooth', 0.12);
}

/** 득점 휘슬 느낌의 짧은 소리 */
export function playScore() {
  tone(880, 0, 0.08, 'sine', 0.14);
  tone(1320, 0.07, 0.1, 'sine', 0.12);
}

/** 카메라 자동 득점 */
export function playBucket() {
  tone(660, 0, 0.09, 'triangle', 0.18);
  tone(990, 0.08, 0.12, 'triangle', 0.16);
  tone(1320, 0.18, 0.14, 'triangle', 0.14);
}

export function playTap() {
  tone(520, 0, 0.03, 'sine', 0.08);
}

export function playWhistle() {
  tone(1800, 0, 0.12, 'sine', 0.1);
  tone(2100, 0.1, 0.16, 'sine', 0.08);
}
