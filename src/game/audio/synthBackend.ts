// GDD §11 — the renderer. Every sound in the slice is synthesised here from the
// cue recipes in `audioCues.ts`; there are no audio files, so §11.4 has nothing
// to attribute. A browser without Web Audio gets `NullBackend` and an honest
// "silent browser" note in Settings, never a mute-looking dummy control.
import { CUES, type CueId } from './audioCues';
import type { QueuedCue } from './audioBus';
import type { BedId, MusicId } from './audioPlan';
import { BUSES, type Bus } from './mixerMath';

export interface AudioBackend {
  readonly name: string;
  setBusGains(gains: Record<Bus, number>, rampSec: number): void;
  playCue(cue: CueId, options: QueuedCue): void;
  setBed(bed: BedId | null, fadeSec: number): void;
  setMusic(music: MusicId | null, fadeInSec: number, fadeOutSec: number): void;
  suspend(): void;
  resume(): Promise<void>;
  dispose(): void;
}

/** Silent backend: tests, unsupported browsers, and the "sound off" fallback. */
export class NullBackend implements AudioBackend {
  readonly name = 'silent';
  cues: Array<{ cue: CueId; options: QueuedCue }> = [];
  bed: BedId | null = null;
  music: MusicId | null = null;
  gains: Record<Bus, number> | null = null;
  gainSets = 0;
  bedSets = 0;
  musicSets = 0;
  suspended = false;
  resumeCalls = 0;

  setBusGains(gains: Record<Bus, number>): void {
    this.gains = { ...gains };
    this.gainSets += 1;
  }
  playCue(cue: CueId, options: QueuedCue): void {
    this.cues.push({ cue, options });
  }
  setBed(bed: BedId | null): void {
    this.bed = bed;
    this.bedSets += 1;
  }
  setMusic(music: MusicId | null): void {
    this.music = music;
    this.musicSets += 1;
  }
  suspend(): void {
    this.suspended = true;
  }
  async resume(): Promise<void> {
    this.suspended = false;
    this.resumeCalls += 1;
  }
  dispose(): void {}
}

interface Loop {
  gain: GainNode;
  stop: () => void;
}

interface MusicLoop extends Loop {
  id: MusicId;
}

const PENTATONIC = [0, 2, 4, 7, 9];

export class WebAudioBackend implements AudioBackend {
  readonly name = 'webaudio';
  private ctx: AudioContext;
  private master: GainNode;
  private buses: Record<Bus, GainNode>;
  private noise: AudioBuffer;
  private bedLoop: Loop | null = null;
  private bedId: BedId | null = null;
  private musicLoop: MusicLoop | null = null;
  private disposed = false;

  constructor() {
    const Ctor: typeof AudioContext =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.ctx.destination);

    this.buses = {} as Record<Bus, GainNode>;
    for (const bus of BUSES) {
      const node = this.ctx.createGain();
      node.gain.value = bus === 'master' ? 0.8 : 0.7;
      if (bus === 'master') node.connect(this.master);
      else node.connect(this.master);
      this.buses[bus] = node;
    }
    this.noise = this.buildNoise();
  }

  get contextState(): AudioContextState {
    return this.ctx.state;
  }

  setBusGains(gains: Record<Bus, number>, rampSec: number): void {
    for (const bus of BUSES) {
      const value = Math.max(0, Math.min(1, gains[bus]));
      const param = this.buses[bus].gain;
      const now = this.ctx.currentTime;
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, Math.max(0.02, rampSec / 3));
    }
  }

  // ------------------------------------------------------------- one-shots --
  playCue(cue: CueId, options: QueuedCue): void {
    if (this.disposed) return;
    const spec = CUES[cue];
    const bus = this.buses[spec.category === 'music' ? 'music' : spec.category === 'ui' ? 'ui' : spec.category === 'ambience' ? 'ambience' : 'sfx'];
    const jitter = 1 + (Math.random() * 2 - 1) * spec.pitchJitter;
    const freq = spec.frequency * jitter * (options.surface === 'wood' ? 1.18 : options.surface === 'dirt' ? 0.86 : 1);
    const gain = this.ctx.createGain();
    const level = Math.max(0.0001, 10 ** ((spec.baseDb + (options.gainDb ?? 0)) / 20));
    gain.gain.value = level;
    gain.connect(bus);

    const t0 = this.ctx.currentTime + 0.005;
    const dur = spec.durationSec;
    try {
      switch (spec.kind) {
        case 'tone':
          this.renderTone(freq, spec.wave, dur, gain, t0);
          break;
        case 'thud':
          this.renderTone(freq, 'sine', dur * 0.8, gain, t0, 2.4);
          this.renderNoise(dur * 0.5, 220, 0.8, gain, t0, 0.9);
          break;
        case 'noise':
          this.renderNoise(dur, spec.filterHz, spec.q, gain, t0, 1);
          break;
        case 'whoosh':
          this.renderWhoosh(dur, spec.filterHz, gain, t0);
          break;
        case 'ping':
          this.renderTone(freq, 'sine', dur, gain, t0);
          this.renderTone(freq * 2.76, 'sine', dur * 0.6, gain, t0, 0.35);
          break;
        case 'bell':
          this.renderTone(freq, 'sine', dur, gain, t0);
          this.renderTone(freq * 2.01, 'sine', dur * 0.7, gain, t0, 0.3);
          this.renderTone(freq * 2.98, 'sine', dur * 0.5, gain, t0, 0.18);
          break;
        case 'chime':
          this.renderTone(freq, 'triangle', dur, gain, t0);
          this.renderTone(freq * 1.5, 'sine', dur * 0.8, gain, t0, 0.5);
          break;
      }
    } catch {
      // A graph error must never break gameplay.
    }
  }

  private renderTone(
    freq: number,
    wave: OscillatorType,
    dur: number,
    dest: AudioNode,
    t0: number,
    level = 1,
    pitchDrop = 0,
  ): void {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    if (pitchDrop) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq / pitchDrop), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(level, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private renderNoise(dur: number, filterHz: number, q: number, dest: AudioNode, t0: number, level = 1): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(level, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  private renderWhoosh(dur: number, filterHz: number, dest: AudioNode, t0: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(filterHz * 0.4, t0);
    filter.frequency.exponentialRampToValueAtTime(filterHz * 1.6, t0 + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(filterHz * 0.5, t0 + dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(1, t0 + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  private buildNoise(): AudioBuffer {
    const seconds = 2;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Slightly brown noise reads more like water/cloth than pure white.
      last = (last + Math.random() * 2 - 1) * 0.5;
      data[i] = last;
    }
    return buffer;
  }

  // ------------------------------------------------------------- ambience --
  setBed(bed: BedId | null, fadeSec: number): void {
    if (this.disposed || bed === this.bedId) return;
    this.bedId = bed;
    const now = this.ctx.currentTime;
    if (this.bedLoop) {
      const old = this.bedLoop;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + fadeSec);
      window.setTimeout(() => old.stop(), (fadeSec + 0.2) * 1000);
      this.bedLoop = null;
    }
    if (!bed) return;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.buses.ambience);
    const stops: Array<() => void> = [];

    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    const second = this.ctx.createBiquadFilter();
    second.type = 'peaking';
    if (bed === 'river') {
      filter.type = 'lowpass';
      filter.frequency.value = 760;
      second.frequency.value = 1800;
      second.gain.value = 6;
    } else if (bed === 'market') {
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.7;
      second.frequency.value = 2400;
      second.gain.value = 3;
    } else {
      filter.type = 'highpass';
      filter.frequency.value = 420;
      second.frequency.value = 1200;
      second.gain.value = -4;
    }
    src.connect(filter).connect(second).connect(gain);
    src.start();
    stops.push(() => src.stop());

    // Slow movement so a bed never sounds like a static noise loop.
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = bed === 'market' ? 0.13 : 0.07;
    lfoGain.gain.value = bed === 'river' ? 180 : 90;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    stops.push(() => lfo.stop());

    const level = bed === 'river' ? 0.22 : bed === 'market' ? 0.16 : 0.18;
    gain.gain.linearRampToValueAtTime(level, now + fadeSec);
    this.bedLoop = { gain, stop: () => stops.forEach((stop) => stop()) };
  }

  // --------------------------------------------------------------- music ---
  setMusic(music: MusicId | null, fadeInSec: number, fadeOutSec: number): void {
    if (this.disposed || music === this.musicLoop?.id) return;
    const now = this.ctx.currentTime;
    const previous = this.musicLoop;
    if (previous) {
      previous.gain.gain.cancelScheduledValues(now);
      previous.gain.gain.setValueAtTime(previous.gain.gain.value, now);
      previous.gain.gain.linearRampToValueAtTime(0, now + fadeOutSec);
      window.setTimeout(() => previous.stop(), (fadeOutSec + 0.3) * 1000);
      this.musicLoop = null;
    }
    if (!music) return;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.buses.music);
    gain.gain.linearRampToValueAtTime(0.3, now + fadeInSec);

    const stops: Array<() => void> = [];
    const drone = this.makeDrone(music, gain);
    drone.forEach((stop) => stops.push(stop));

    const pattern = this.makePattern(music, gain);
    stops.push(pattern);
    this.musicLoop = { id: music, gain, stop: () => stops.forEach((stop) => stop()) };
  }

  private makeDrone(music: MusicId, dest: GainNode): Array<() => void> {
    const root = music === 'tension' ? 73.42 : music === 'town' ? 98 : music === 'dawn' ? 146.83 : 110;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = root;
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    gain.gain.value = music === 'tension' ? 0.22 : 0.16;
    const second = this.ctx.createOscillator();
    second.type = 'sine';
    second.frequency.value = root * (music === 'tension' ? 1.414 : 1.5);
    const secondGain = this.ctx.createGain();
    secondGain.gain.value = 0.4;
    osc.connect(filter).connect(gain).connect(dest);
    second.connect(secondGain).connect(filter);
    osc.start();
    second.start();
    return [
      () => osc.stop(),
      () => second.stop(),
      () => gain.disconnect(),
      () => secondGain.disconnect(),
    ];
  }

  /** Schedules plucks/pulses with a lookahead timer; returns a stop function. */
  private makePattern(music: MusicId, gain: GainNode): () => void {
    const scaleRoot = music === 'town' ? 196 : music === 'tension' ? 146.83 : 293.66;
    const interval = music === 'tension' ? 0.4 : music === 'menu' ? 1.4 : 0.8;
    let step = 0;
    let timer = 0;
    const tick = () => {
      if (this.disposed) return;
      const t = this.ctx.currentTime + 0.08;
      if (music === 'tension') {
        this.renderTone(73.42, 'sine', 0.3, gain, t, 0.5, 1.6);
        this.renderNoise(0.09, 1800, 1.2, gain, t, 0.25);
      } else {
        const degree = PENTATONIC[step % PENTATONIC.length];
        const freq = scaleRoot * 2 ** (degree / 12);
        this.renderTone(freq, 'triangle', 1.1, gain, t, 0.22);
        if (step % 8 === 0) this.renderTone(scaleRoot / 2, 'sine', 1.6, gain, t, 0.18);
      }
      step += 1;
    };
    tick();
    timer = window.setInterval(tick, interval * 1000);
    return () => window.clearInterval(timer);
  }

  suspend(): void {
    void this.ctx.suspend();
  }

  async resume(): Promise<void> {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.bedLoop?.stop();
    this.bedLoop = null;
    this.musicLoop?.stop();
    this.musicLoop = null;
    void this.ctx.close();
  }
}

export function createBackend(): AudioBackend {
  if (typeof window === 'undefined') return new NullBackend();
  const hasCtor = Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
  if (!hasCtor) return new NullBackend();
  try {
    return new WebAudioBackend();
  } catch {
    return new NullBackend();
  }
}
