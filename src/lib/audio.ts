export type SfxName =
  | 'tap'
  | 'click'
  | 'page'
  | 'flip'
  | 'match'
  | 'wrong'
  | 'select'
  | 'place'
  | 'clear'
  | 'combo'
  | 'jump'
  | 'collect'
  | 'hit'
  | 'star'
  | 'step'
  | 'win'
  | 'lose'
  | 'drop'
  | 'thud'
  | 'pocket'
  | 'swing'
  | 'move'
  | 'capture'
  | 'check'
  | 'tick'
  | 'toast';

interface Tone {
  f: number;
  to?: number;
  /** offset in seconds */
  t?: number;
  d?: number;
  type?: OscillatorType;
  gain?: number;
}

interface Recipe {
  tones: Tone[];
  noise?: { d: number; gain?: number; freq?: number; delay?: number };
}

const RECIPES: Record<SfxName, Recipe> = {
  tap: { tones: [{ f: 540, to: 450, d: 0.045, type: 'triangle', gain: 0.16 }], noise: { d: 0.03, gain: 0.08, freq: 2200 } },
  click: { tones: [{ f: 720, to: 640, d: 0.04, type: 'triangle', gain: 0.12 }] },
  page: { tones: [{ f: 320, to: 520, d: 0.07, type: 'sine', gain: 0.05 }], noise: { d: 0.11, gain: 0.07, freq: 1600 } },
  flip: { tones: [{ f: 400, to: 660, d: 0.1, type: 'triangle', gain: 0.14 }], noise: { d: 0.08, gain: 0.09, freq: 1900 } },
  match: {
    tones: [
      { f: 523.25, t: 0, d: 0.13, gain: 0.14 },
      { f: 659.25, t: 0.07, d: 0.14, gain: 0.13 },
      { f: 783.99, t: 0.14, d: 0.2, gain: 0.13 },
      { f: 1046.5, t: 0.21, d: 0.24, gain: 0.09 },
    ],
    noise: { d: 0.05, gain: 0.06, freq: 2400 },
  },
  wrong: {
    tones: [
      { f: 240, to: 185, d: 0.13, type: 'triangle', gain: 0.13 },
      { f: 185, to: 140, t: 0.11, d: 0.16, type: 'triangle', gain: 0.1 },
    ],
  },
  select: { tones: [{ f: 660, to: 720, d: 0.045, gain: 0.11 }] },
  place: {
    tones: [{ f: 170, to: 120, d: 0.09, type: 'triangle', gain: 0.16 }],
    noise: { d: 0.06, gain: 0.09, freq: 1200 },
  },
  clear: {
    tones: [
      { f: 392, t: 0, d: 0.12, gain: 0.12 },
      { f: 523.25, t: 0.06, d: 0.12, gain: 0.12 },
      { f: 659.25, t: 0.12, d: 0.14, gain: 0.12 },
      { f: 783.99, t: 0.18, d: 0.22, gain: 0.11 },
    ],
    noise: { d: 0.16, gain: 0.07, freq: 2600 },
  },
  combo: {
    tones: [
      { f: 523.25, t: 0, d: 0.1, gain: 0.12 },
      { f: 659.25, t: 0.05, d: 0.1, gain: 0.12 },
      { f: 783.99, t: 0.1, d: 0.1, gain: 0.12 },
      { f: 1046.5, t: 0.15, d: 0.16, gain: 0.11 },
      { f: 1318.5, t: 0.2, d: 0.22, gain: 0.09 },
    ],
  },
  jump: { tones: [{ f: 330, to: 660, d: 0.16, type: 'triangle', gain: 0.14 }], noise: { d: 0.05, gain: 0.05, freq: 2600 } },
  collect: { tones: [{ f: 880, to: 1320, d: 0.11, gain: 0.11 }, { f: 1318.5, t: 0.08, d: 0.14, gain: 0.08 }] },
  hit: {
    tones: [{ f: 190, to: 65, d: 0.3, type: 'sawtooth', gain: 0.1 }],
    noise: { d: 0.26, gain: 0.16, freq: 700 },
  },
  star: {
    tones: [
      { f: 1046.5, t: 0, d: 0.09, gain: 0.09 },
      { f: 1318.5, t: 0.06, d: 0.16, gain: 0.07 },
    ],
  },
  step: { tones: [{ f: 150, to: 120, d: 0.035, gain: 0.05 }], noise: { d: 0.025, gain: 0.04, freq: 1800 } },
  win: {
    tones: [
      { f: 523.25, t: 0, d: 0.16, gain: 0.13 },
      { f: 659.25, t: 0.11, d: 0.16, gain: 0.13 },
      { f: 783.99, t: 0.22, d: 0.18, gain: 0.13 },
      { f: 1046.5, t: 0.34, d: 0.3, gain: 0.13 },
      { f: 1318.5, t: 0.46, d: 0.42, gain: 0.09 },
    ],
  },
  lose: {
    tones: [
      { f: 392, t: 0, d: 0.22, type: 'triangle', gain: 0.12 },
      { f: 329.63, t: 0.18, d: 0.24, type: 'triangle', gain: 0.11 },
      { f: 261.63, t: 0.36, d: 0.42, type: 'triangle', gain: 0.1 },
    ],
  },
  drop: { tones: [{ f: 620, to: 260, d: 0.18, type: 'triangle', gain: 0.11 }], noise: { d: 0.05, gain: 0.05, freq: 1400 } },
  thud: {
    tones: [{ f: 100, to: 48, d: 0.2, type: 'triangle', gain: 0.24 }],
    noise: { d: 0.1, gain: 0.12, freq: 480 },
  },
  pocket: {
    tones: [{ f: 700, to: 1100, d: 0.07, gain: 0.12 }, { f: 180, to: 120, t: 0.12, d: 0.08, gain: 0.16 }],
  },
  swing: { tones: [{ f: 220, to: 380, d: 0.08, type: 'triangle', gain: 0.08 }], noise: { d: 0.07, gain: 0.06, freq: 1200 } },
  move: { tones: [{ f: 300, to: 360, d: 0.055, type: 'triangle', gain: 0.12 }], noise: { d: 0.04, gain: 0.06, freq: 1700 } },
  capture: {
    tones: [{ f: 430, to: 180, d: 0.14, type: 'triangle', gain: 0.15 }],
    noise: { d: 0.1, gain: 0.09, freq: 1400 },
  },
  check: {
    tones: [
      { f: 440, t: 0, d: 0.11, gain: 0.12 },
      { f: 554.37, t: 0.09, d: 0.18, gain: 0.12 },
    ],
  },
  tick: { tones: [{ f: 900, to: 800, d: 0.03, gain: 0.07 }] },
  toast: {
    tones: [
      { f: 783.99, t: 0, d: 0.12, gain: 0.08 },
      { f: 1046.5, t: 0.1, d: 0.24, gain: 0.08 },
    ],
  },
};

const MUSIC_STEPS = [
  293.66, 0, 369.99, 440, 0, 587.33, 493.88, 0,
  329.63, 440, 0, 369.99, 293.66, 0, 246.94, 0,
  293.66, 0, 369.99, 440, 0, 739.99, 587.33, 0,
  329.63, 293.66, 0, 440, 0, 369.99, 0, 246.94,
];
const MUSIC_PAD_ROOTS = [146.83, 123.47, 146.83, 110.0];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private primed = false;
  private hidden = false;

  setEnabled(sound: boolean, music: boolean): void {
    this.soundEnabled = sound;
    this.musicEnabled = music;
    if (!music) this.stopMusic();
    else if (this.primed) this.startMusic();
  }

  prime(): void {
    if (typeof window === 'undefined') return;
    this.primed = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.musicEnabled) this.startMusic();
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (hidden) this.stopMusic();
    else if (this.musicEnabled && this.primed) this.startMusic();
  }

  playSfx(name: SfxName): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const recipe = RECIPES[name];
    if (!recipe) return;
    const start = ctx.currentTime + 0.008;
    for (const tone of recipe.tones) this.playTone(tone, start, this.sfxBus);
    if (recipe.noise) this.playNoise(recipe.noise, start, this.sfxBus);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const Ctor =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.9;
      sfxBus.connect(ctx.destination);
      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.55;
      musicBus.connect(ctx.destination);
      this.ctx = ctx;
      this.sfxBus = sfxBus;
      this.musicBus = musicBus;
      return ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.55 + last * 2.4;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(tone: Tone, baseTime: number, destination: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = baseTime + (tone.t ?? 0);
    const dur = tone.d ?? 0.12;
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(30, tone.f), t0);
    if (tone.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, tone.to), t0 + dur);
    const peak = Math.max(0.0002, tone.gain ?? 0.1);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  private playNoise(
    noise: { d: number; gain?: number; freq?: number; delay?: number },
    baseTime: number,
    destination: AudioNode,
    offset = 0,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = noise.freq ?? 1600;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    const t0 = baseTime + (noise.delay ?? 0);
    const dur = noise.d;
    const peak = Math.max(0.0002, noise.gain ?? 0.07);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    src.start(t0, offset % 0.2, dur + 0.05);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private startMusic(): void {
    if (this.musicTimer !== null || !this.musicEnabled || this.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;
    if (ctx.state === 'suspended') void ctx.resume();
    this.musicStep = 0;
    this.musicTick();
    this.musicTimer = window.setInterval(() => this.musicTick(), 1150);
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private musicTick(): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || !this.musicEnabled || this.hidden) return;
    if (ctx.state !== 'running') return;
    const step = this.musicStep % MUSIC_STEPS.length;
    const now = ctx.currentTime + 0.04;

    const freq = MUSIC_STEPS[step];
    if (freq > 0) {
      // Soft plucked paper harp: sine with a quiet octave ghost.
      this.playTone({ f: freq, d: 1.9, type: 'sine', gain: 0.038 }, now, bus);
      this.playTone({ f: freq * 2, d: 1.1, type: 'triangle', gain: 0.011 }, now + 0.02, bus);
    }
    if (step % 8 === 0) {
      const root = MUSIC_PAD_ROOTS[(step / 8) % MUSIC_PAD_ROOTS.length];
      this.playTone({ f: root, d: 4.6, type: 'sine', gain: 0.032 }, now, bus);
      this.playTone({ f: root * 1.5, d: 4.2, type: 'sine', gain: 0.02 }, now + 0.35, bus);
      this.playTone({ f: root * 2.0, d: 3.8, type: 'triangle', gain: 0.012 }, now + 0.7, bus);
    }
    if (step % 4 === 2) {
      this.playNoise({ d: 0.35, gain: 0.008, freq: 3200 }, now, bus);
    }
    this.musicStep += 1;
  }
}

export const audioEngine = new AudioEngine();
