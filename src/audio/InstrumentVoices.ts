import { midiToFrequency } from '../music/scoreUtils';
import type { InstrumentId, ScoreNote } from '../types/orchestra';

let sharedNoiseBuffer: AudioBuffer | null = null;

export function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = ctx.sampleRate * 1.5;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

/**
 * Generates a warm, velvet concert-hall impulse response (2.6s decay)
 * with realistic early reflections and high-frequency damping.
 */
export function createConcertHallImpulse(ctx: AudioContext, duration = 2.6, decay = 2.7): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    let lastOut = 0;
    // Early reflections taps (simulating stage shell, side balconies, canopy clouds)
    const earlyTaps = [0.012, 0.023, 0.031, 0.044, 0.059, 0.072];
    for (const tap of earlyTaps) {
      const idx = Math.floor(tap * rate + (ch === 1 ? 19 : 0));
      if (idx < length) {
        channelData[idx] += 0.34 * Math.pow(0.82, tap * 20);
      }
    }
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      // Smooth low-pass damping simulating wood/velvet acoustic absorption
      const damp = 0.25 + 0.55 * (1 - t);
      lastOut = lastOut * (1 - damp) + white * damp;
      const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.018)));
      channelData[i] += lastOut * env * 0.55;
    }
  }
  return impulse;
}

export function triggerInstrumentVoice(
  ctx: AudioContext,
  destination: AudioNode,
  note: ScoreNote,
  startTime: number,
  durationSec: number,
  gainScale: number,
) {
  const freq = midiToFrequency(note.midi);
  const vel = Math.max(0.05, Math.min(1, note.velocity));
  const amp = vel * gainScale;
  const id: InstrumentId = note.instrument;

  switch (id) {
    case 'violin1':
    case 'violin2':
    case 'viola':
    case 'cello':
    case 'bass':
      playBowedString(ctx, destination, id, freq, startTime, durationSec, amp);
      return;
    case 'flute':
      playFlute(ctx, destination, freq, startTime, durationSec, amp);
      return;
    case 'oboe':
      playOboe(ctx, destination, freq, startTime, durationSec, amp);
      return;
    case 'clarinet':
      playClarinet(ctx, destination, freq, startTime, durationSec, amp);
      return;
    case 'bassoon':
      playBassoon(ctx, destination, freq, startTime, durationSec, amp);
      return;
    case 'horn':
    case 'trumpet':
    case 'trombone':
    case 'tuba':
      playBrass(ctx, destination, id, freq, startTime, durationSec, amp, vel);
      return;
    case 'timpani':
      playTimpani(ctx, destination, freq, startTime, durationSec, amp);
      return;
    case 'bassDrum':
      playBassDrum(ctx, destination, startTime, amp);
      return;
    case 'snare':
      playSnare(ctx, destination, startTime, amp);
      return;
    case 'cymbals':
      playCymbals(ctx, destination, startTime, Math.max(1.2, durationSec), amp);
      return;
    case 'tubularBells':
      playTubularBell(ctx, destination, freq, startTime, amp);
      return;
    case 'triangle':
      playTriangle(ctx, destination, startTime, amp);
      return;
    case 'harp':
      playHarp(ctx, destination, freq, startTime, Math.max(0.9, durationSec), amp);
      return;
    case 'piano':
      playPiano(ctx, destination, freq, startTime, Math.max(0.45, durationSec), amp);
      return;
    case 'celesta':
      playCelesta(ctx, destination, freq, startTime, amp);
      return;
  }
}

function playBowedString(
  ctx: AudioContext,
  dest: AudioNode,
  kind: 'violin1' | 'violin2' | 'viola' | 'cello' | 'bass',
  freq: number,
  t0: number,
  dur: number,
  amp: number,
) {
  const isLow = kind === 'cello' || kind === 'bass';
  const detunes = kind === 'bass' ? [-5, 5] : [-8, 0, 8];
  const attack = isLow ? Math.min(0.11, dur * 0.25) : Math.min(0.085, dur * 0.22);
  const release = Math.min(0.22, Math.max(0.09, dur * 0.35));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * (isLow ? 0.26 : 0.16), t0 + attack);
  env.gain.setValueAtTime(amp * (isLow ? 0.22 : 0.135), t0 + Math.max(attack + 0.01, dur - release * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);

  // Resonant string body lowpass filter
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value =
    kind === 'violin1' ? 3200 : kind === 'violin2' ? 2700 : kind === 'viola' ? 2100 : kind === 'cello' ? 1450 : 720;
  filter.Q.value = 1.4;

  // Warm wooden body formant peak
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = kind === 'bass' ? 120 : kind === 'cello' ? 240 : kind === 'viola' ? 360 : 520;
  body.gain.value = 3.5;
  body.Q.value = 1.6;

  // Vibrato LFO for expressive sustained notes
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = isLow ? 4.8 : 5.6;
  lfoGain.gain.setValueAtTime(0.0001, t0);
  lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, t0 + Math.min(0.25, dur * 0.5));
  lfo.connect(lfoGain);
  lfo.start(t0);
  lfo.stop(t0 + dur + release + 0.05);

  filter.connect(body);
  body.connect(env);
  env.connect(dest);

  detunes.forEach((d, idx) => {
    const osc = ctx.createOscillator();
    osc.type = idx === 1 && !isLow ? 'triangle' : 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = d;
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    osc.start(t0);
    osc.stop(t0 + dur + release + 0.05);
  });
}

function playFlute(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  const attack = Math.min(0.07, dur * 0.25);
  const release = 0.12;
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.24, t0 + attack);
  env.gain.setValueAtTime(amp * 0.19, t0 + Math.max(attack + 0.01, dur * 0.8));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.value = freq;

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.value = freq * 2;
  const g2 = ctx.createGain();
  g2.gain.value = 0.14;

  // Breathy air puff
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq * 1.5;
  bp.Q.value = 3.5;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(amp * 0.06, t0);
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.14, dur));

  osc1.connect(env);
  osc2.connect(g2);
  g2.connect(env);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(dest);
  env.connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  noise.start(t0);
  osc1.stop(t0 + dur + release + 0.05);
  osc2.stop(t0 + dur + release + 0.05);
  noise.stop(t0 + dur + 0.1);
}

function playOboe(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  const attack = Math.min(0.05, dur * 0.2);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.18, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.09);

  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = freq;

  const formant = ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.frequency.value = Math.min(2800, freq * 2.4);
  formant.Q.value = 2.6;

  osc.connect(formant);
  formant.connect(env);
  env.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.12);
}

function playClarinet(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.19, t0 + 0.05);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.12);

  const osc = ctx.createOscillator();
  osc.type = 'square'; // hollow odd harmonics
  osc.frequency.value = freq;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.Q.value = 0.9;

  osc.connect(lp);
  lp.connect(env);
  env.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.15);
}

function playBassoon(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.24, t0 + 0.06);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.14);

  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = freq;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 920;
  lp.Q.value = 2.1;

  osc.connect(lp);
  lp.connect(env);
  env.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.16);
}

function playBrass(
  ctx: AudioContext,
  dest: AudioNode,
  kind: 'horn' | 'trumpet' | 'trombone' | 'tuba',
  freq: number,
  t0: number,
  dur: number,
  amp: number,
  vel: number,
) {
  const env = ctx.createGain();
  const attack = kind === 'horn' ? 0.08 : kind === 'trumpet' ? 0.032 : 0.055;
  const release = kind === 'horn' ? 0.18 : 0.12;
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * (kind === 'tuba' ? 0.32 : 0.22), t0 + attack);
  env.gain.setValueAtTime(amp * (kind === 'tuba' ? 0.26 : 0.17), t0 + Math.max(attack + 0.01, dur * 0.8));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const maxCutoff =
    kind === 'trumpet'
      ? 1800 + vel * 2800
      : kind === 'trombone'
        ? 1100 + vel * 1600
        : kind === 'horn'
          ? 850 + vel * 1100
          : 460 + vel * 520;
  filter.frequency.setValueAtTime(Math.max(260, maxCutoff * 0.38), t0);
  filter.frequency.exponentialRampToValueAtTime(maxCutoff, t0 + attack * 1.4);
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, maxCutoff * 0.65), t0 + dur + release);
  filter.Q.value = kind === 'horn' ? 1.1 : 1.8;

  const osc1 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.value = freq;

  const osc2 = ctx.createOscillator();
  osc2.type = kind === 'tuba' ? 'triangle' : 'sawtooth';
  osc2.frequency.value = freq;
  osc2.detune.value = 4.5;

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(env);
  env.connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + release + 0.06);
  osc2.stop(t0 + dur + release + 0.06);
}

function playTimpani(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const safeFreq = Math.max(58, Math.min(200, freq));
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.62, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(1.1, dur + 0.8));

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(safeFreq * 1.18, t0);
  osc.frequency.exponentialRampToValueAtTime(safeFreq, t0 + 0.1);

  const overtone = ctx.createOscillator();
  overtone.type = 'triangle';
  overtone.frequency.value = safeFreq * 1.504; // classic kettle membrane mode
  const og = ctx.createGain();
  og.gain.setValueAtTime(amp * 0.18, t0);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);

  osc.connect(env);
  overtone.connect(og);
  og.connect(dest);
  env.connect(dest);

  osc.start(t0);
  overtone.start(t0);
  osc.stop(t0 + 2.2);
  overtone.stop(t0 + 0.7);
}

function playBassDrum(ctx: AudioContext, dest: AudioNode, t0: number, amp: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.72, t0 + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(92, t0);
  osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.25);

  osc.connect(env);
  env.connect(dest);
  osc.start(t0);
  osc.stop(t0 + 0.8);
}

function playSnare(ctx: AudioContext, dest: AudioNode, t0: number, amp: number) {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1800;

  const env = ctx.createGain();
  env.gain.setValueAtTime(amp * 0.36, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, t0);
  body.frequency.exponentialRampToValueAtTime(140, t0 + 0.07);
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(amp * 0.26, t0);
  bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);

  noise.connect(hp);
  hp.connect(env);
  env.connect(dest);
  body.connect(bg);
  bg.connect(dest);

  noise.start(t0);
  noise.stop(t0 + 0.22);
  body.start(t0);
  body.stop(t0 + 0.12);
}

function playCymbals(ctx: AudioContext, dest: AudioNode, t0: number, dur: number, amp: number) {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 6200;
  bp.Q.value = 0.7;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3400;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.28, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(3.2, dur));

  noise.connect(bp);
  bp.connect(hp);
  hp.connect(env);
  env.connect(dest);
  noise.start(t0);
  noise.stop(t0 + Math.min(3.3, dur + 0.1));
}

function playTubularBell(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, amp: number) {
  const partials = [1, 2.0, 2.756, 4.07];
  partials.forEach((ratio, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp * (0.28 / (idx + 1)), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8 / (idx * 0.4 + 1));
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 3.0);
  });
}

function playTriangle(ctx: AudioContext, dest: AudioNode, t0: number, amp: number) {
  [3600, 5420, 7180].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp * (0.14 / (idx + 1)), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3 - idx * 0.2);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 1.4);
  });
}

function playHarp(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.3, t0 + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(1.2, dur));

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(5500, freq * 8), t0);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.2), t0 + 0.65);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.value = freq;
  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = freq * 2;
  const g2 = ctx.createGain();
  g2.gain.value = 0.22;

  osc1.connect(lp);
  osc2.connect(g2);
  g2.connect(lp);
  lp.connect(env);
  env.connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + Math.max(1.3, dur + 0.1));
  osc2.stop(t0 + Math.max(1.3, dur + 0.1));
}

function playPiano(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, dur: number, amp: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(amp * 0.26, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(amp * 0.12, t0 + Math.min(0.28, dur * 0.45));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.85, dur + 0.45));

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(4800, freq * 7), t0);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 2.4), t0 + 0.7);

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.value = freq;

  const osc2 = ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.value = freq;
  osc2.detune.value = 2.5;
  const g2 = ctx.createGain();
  g2.gain.value = 0.18;

  osc1.connect(lp);
  osc2.connect(g2);
  g2.connect(lp);
  lp.connect(env);
  env.connect(dest);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + Math.max(0.95, dur + 0.55));
  osc2.stop(t0 + Math.max(0.95, dur + 0.55));
}

function playCelesta(ctx: AudioContext, dest: AudioNode, freq: number, t0: number, amp: number) {
  [1, 3.01, 4.95].forEach((ratio, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp * (0.24 / (idx * 2 + 1)), t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (idx === 0 ? 1.45 : 0.45));
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 1.5);
  });
}

export function playMetronomeClick(ctx: AudioContext, dest: AudioNode, time: number, isDownbeat: boolean) {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = isDownbeat ? 1180 : 820;
  const env = ctx.createGain();
  env.gain.setValueAtTime(isDownbeat ? 0.22 : 0.13, time);
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
  osc.connect(env);
  env.connect(dest);
  osc.start(time);
  osc.stop(time + 0.055);
}
