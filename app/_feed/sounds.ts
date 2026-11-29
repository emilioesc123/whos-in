"use client";

// Small UI sounds made with the Web Audio API (no audio files).
// Quiet by design, off when the user turns them off in Me > Sounds, and only
// after the first tap (browsers block audio before that).

export type SoundName = "pop" | "swoosh" | "chime" | "match" | "tick" | "plop" | "error";

const KEY = "whosin.sound";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function soundsOn() {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}
export function setSoundsOn(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22; // overall volume: subtle
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", peak = 0.6, toFreq?: number) {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(master!);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noise(start: number, dur: number, from: number, to: number, peak = 0.35) {
  const c = ctx!;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(g).connect(master!);
  src.start(start);
  src.stop(start + dur);
}

export function play(name: SoundName) {
  if (!soundsOn()) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case "pop": // joined / swipe right
      tone(520, t, 0.12, "sine", 0.7, 980);
      tone(1320, t + 0.05, 0.1, "triangle", 0.25);
      break;
    case "swoosh": // skip / swipe left
      noise(t, 0.22, 2400, 500, 0.3);
      break;
    case "chime": // celebration
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.08, 0.5, "triangle", 0.35));
      break;
    case "match": // friends!
      [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((f, i) => tone(f, t + i * 0.07, 0.6, "sine", 0.32));
      tone(196, t, 0.5, "triangle", 0.18);
      break;
    case "tick": // message sent
      tone(1800, t, 0.05, "sine", 0.25, 2400);
      break;
    case "plop": // reaction
      tone(300, t, 0.14, "sine", 0.5, 700);
      break;
    case "error":
      tone(220, t, 0.12, "triangle", 0.3);
      tone(196, t + 0.13, 0.16, "triangle", 0.3);
      break;
  }
}
