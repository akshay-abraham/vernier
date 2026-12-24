import { voice, type Cue } from './companion-sound';
import { motorLoop, startMotor } from './projector';
/**
 * Vernier Tactile Foley 2.0 (Physically Modeled Web Audio Engine)
 *
 * Designed like a Teenage Engineering / Braun / Leica studio hardware instrument:
 * - Zero external audio files, zero network fetches, zero latency
 * - Routed through a warm dual-tap studio micro-room (11ms + 19ms damped early
 *   reflections) + soft dynamics compressor so every transient sits in real space
 * - Organic micro-pitch jitter keeps repeated clicks alive instead of robotic
 * - Directed voice palette mapped to physical UI mechanics:
 *   hover (desktop-only satin whisper), detent, tick, cell (GitHub Lydian scrub),
 *   verdict (3-tier cinema signatures), drawer (modals/dropdowns/terminal),
 *   zoom (lens ratchet), patch (3.5mm TRS jack), keystroke (tactile switches),
 *   ripple (orbital canvas tap), confirm (archival bell), paperSweep (2-stage
 *   split-shutter), shutterTick (viewfinder), harmonic & chord.
 */

const STORAGE_KEY = 'atelier:sfx';

const LYDIAN_SCALE_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
];

const GITHUB_LEVEL_HZ = [
  220.0, // Quiet days anchor the chord at A3
  293.66, // Level 1 (D4)
  369.99, // Level 2 (F#4)
  440.0, // Level 3 (A4)
  587.33, // Level 4 (D5)
];

function jitter(amount = 0.025): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

class AtelierFoleyEngine {
  private enabled = true;
  private ac: AudioContext | null = null;
  private masterOut: AudioNode | null = null;
  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;
  private listeners = new Set<(enabled: boolean) => void>();
  private lastHoverAt = 0;
  private motor?: ReturnType<typeof startMotor>;
  private motorBuffer?: AudioBuffer;
  private transportLevel = 0;
  private lastHoleAt = -Infinity;
  private lastSeatAt = -Infinity;
  private lastKeyAt = -Infinity;
  private lastCellAt = -Infinity;
  private noteEnds: number[] = [];
  private lastRippleAt = 0;
  private visibilityBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        this.enabled = stored !== 'off';
      } catch {
        this.enabled = true;
      }
    }
  }

  private lastPetAt = -Infinity;
  private previousCue?: Cue;
  private stopCue?: () => void;
  public companion(cue: Cue, ghost: boolean, pan: number, direct = false) {
    const stamp = performance.now();
    // Give story beats priority over travel. Never let a swoop mask possession.
    const accent = ['possess', 'annoyed', 'love', 'play'].includes(cue);
    const gap = direct ? 165 : accent ? 450 : 3200;
    if (
      stamp - this.lastPetAt < gap &&
      !(accent && this.previousCue === 'swoop')
    )
      return;
    const engine = this.ensureContext(!direct);
    if (!engine) return;
    this.lastPetAt = stamp;
    this.previousCue = cue;
    this.stopCue?.();
    this.stopCue = undefined;
    this.stopCue = voice(
      engine.ac,
      engine.out,
      this.getPinkNoise(engine.ac),
      cue,
      ghost,
      pan
    );
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public subscribe(fn: (enabled: boolean) => void): () => void {
    this.listeners.add(fn);
    fn(this.enabled);
    return () => this.listeners.delete(fn);
  }

  public unlock(): void {
    if (!this.enabled) return;
    this.ensureContext();
  }

  public setEnabled(next: boolean, options?: { silent?: boolean }): boolean {
    this.enabled = next;
    if (!next) {
      this.stopCue?.();
      this.stopCue = undefined;
      this.setTransport(0);
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage restrictions
      }
    }
    this.listeners.forEach((fn) => fn(this.enabled));
    if (next && !options?.silent) this.confirm();
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  private ensureContext(
    requireRunning = false
  ): { ac: AudioContext; out: AudioNode } | null {
    if (!this.enabled || typeof window === 'undefined' || document.hidden)
      return null;

    if (requireRunning) {
      if (!this.ac || this.ac.state !== 'running' || !this.masterOut) {
        return null;
      }
      return { ac: this.ac, out: this.masterOut };
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (this.ac?.state === 'closed') {
      this.ac = null;
      this.masterOut = null;
      this.whiteNoise = null;
      this.pinkNoise = null;
      this.motor = undefined;
      this.motorBuffer = undefined;
    }

    if (!this.ac) {
      try {
        this.ac = new AudioCtx();
      } catch {
        // An unavailable audio output must never block navigation or a dialog.
        return null;
      }
      this.ac.addEventListener('statechange', () => {
        if (this.ac?.state === 'running')
          this.setTransport(this.transportLevel);
      });
      if (!this.visibilityBound) {
        this.visibilityBound = true;
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.stopCue?.();
            this.stopCue = undefined;
            this.motor?.stop(false);
            this.motor = undefined;
            if (this.ac?.state === 'running') {
              void this.ac.suspend().catch(() => undefined);
            }
          } else if (this.enabled && this.ac?.state === 'suspended') {
            void this.ac.resume().catch(() => undefined);
          }
        });
      }

      const bus = this.ac.createGain();
      bus.gain.value = 0.96;

      // Subtle dual-tap warm studio micro-enclosure (11ms + 19ms damped reflections)
      const dry = this.ac.createGain();
      dry.gain.value = 0.88;

      const roomLp = this.ac.createBiquadFilter();
      roomLp.type = 'lowpass';
      roomLp.frequency.value = 2700;

      const tapA = this.ac.createDelay(0.05);
      tapA.delayTime.value = 0.011;
      const tapAGain = this.ac.createGain();
      tapAGain.gain.value = 0.1;

      const tapB = this.ac.createDelay(0.05);
      tapB.delayTime.value = 0.019;
      const tapBGain = this.ac.createGain();
      tapBGain.gain.value = 0.065;

      const comp = this.ac.createDynamicsCompressor();
      comp.threshold.value = -11;
      comp.knee.value = 14;
      comp.ratio.value = 3.8;
      comp.attack.value = 0.002;
      comp.release.value = 0.085;

      bus.connect(dry).connect(comp);
      bus.connect(roomLp);
      roomLp.connect(tapA).connect(tapAGain).connect(comp);
      roomLp.connect(tapB).connect(tapBGain).connect(comp);
      comp.connect(this.ac.destination);

      this.masterOut = bus;
    }

    if (
      this.ac.state !== 'running' &&
      this.ac.state !== 'closed' &&
      !document.hidden
    ) {
      void this.ac.resume().catch(() => undefined);
    }
    return this.masterOut ? { ac: this.ac, out: this.masterOut } : null;
  }

  private getWhiteNoise(ac: AudioContext): AudioBuffer {
    if (this.whiteNoise) return this.whiteNoise;
    const length = Math.floor(ac.sampleRate * 0.14);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoise = buffer;
    return buffer;
  }

  private getPinkNoise(ac: AudioContext): AudioBuffer {
    if (this.pinkNoise) return this.pinkNoise;
    const length = Math.floor(ac.sampleRate * 0.48);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
      b6 = white * 0.115926;
    }
    this.pinkNoise = buffer;
    return buffer;
  }

  /**
   * Whisper-quiet satin brush for desktop fine-pointer hover.
   * Strictly no-op until AudioContext is unlocked; throttled so rapid sweeps stay silky.
   */
  public hover(pitchScale = 1): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 64) return;
    const engine = this.ensureContext(true);
    if (!engine) return;
    this.lastHoverAt = nowMs;

    const { ac, out } = engine;
    const now = ac.currentTime;
    const p = pitchScale * jitter(0.03);

    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3850 * p, now);
    bp.Q.setValueAtTime(3.2, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.005);
    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.007);

    const tone = ac.createOscillator();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(2180 * p, now);
    const tGain = ac.createGain();
    tGain.gain.setValueAtTime(0.022, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);
    tone.connect(tGain).connect(out);
    tone.start(now);
    tone.stop(now + 0.013);
  }

  /**
   * Machined camera-dial / hardware switch detent:
   * filtered snap + damped anodized chassis thud + faint brass micro-ping.
   */
  public detent(pitchScale = 1): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const p = pitchScale * jitter(0.025);

    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2550 * p, now);
    bp.Q.setValueAtTime(1.9, now);
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.46, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);
    src.connect(bp).connect(nGain).connect(out);
    src.start(now);
    src.stop(now + 0.014);

    const body = ac.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(205 * p, now);
    body.frequency.exponentialRampToValueAtTime(78 * p, now + 0.032);
    const bGain = ac.createGain();
    bGain.gain.setValueAtTime(0.32, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    body.connect(bGain).connect(out);
    body.start(now);
    body.stop(now + 0.042);

    const ping = ac.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1740 * p, now);
    const pGain = ac.createGain();
    pGain.gain.setValueAtTime(0.095, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    ping.connect(pGain).connect(out);
    ping.start(now);
    ping.stop(now + 0.02);
  }

  /**
   * Crisp optical vernier encoder tick for fine stepping and list navigation.
   */
  public tick(pitchScale = 1, offsetSec = 0): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime + offsetSec;
    const p = pitchScale * jitter(0.022);

    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3450 * p, now);
    bp.Q.setValueAtTime(2.5, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.007);
    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.009);

    const wood = ac.createOscillator();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(640 * p, now);
    wood.frequency.exponentialRampToValueAtTime(340 * p, now + 0.012);
    const wGain = ac.createGain();
    wGain.gain.setValueAtTime(0.085, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    wood.connect(wGain).connect(out);
    wood.start(now);
    wood.stop(now + 0.016);
  }

  // A3, D4, F#4, A4 and D5 form one chord even during fast diagonal sweeps.
  // A bright tine decays before the body, leaving space for the next note.
  public cell(level: number, intense = false): void {
    const stamp = performance.now();
    if (stamp - this.lastCellAt < (intense ? 36 : 52)) return;
    const engine = this.ensureContext(!intense);
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    this.noteEnds = this.noteEnds.filter((end) => end > now);
    if (this.noteEnds.length >= 6) return;
    this.lastCellAt = stamp;
    const step = Math.max(0, Math.min(4, Math.round(level))) || 0;
    const hz = GITHUB_LEVEL_HZ[step];
    const duration = step === 0 ? 0.105 : intense ? 0.34 : 0.24;
    const levelGain = step === 0 ? 0.45 : 0.8 + step * 0.05;
    const gain =
      ((intense ? 0.12 : 0.085) * levelGain) /
      Math.sqrt(1 + this.noteEnds.length * 0.4);
    this.noteEnds.push(now + duration);
    const tone = (
      ratio: number,
      strength: number,
      length: number,
      attack: number
    ) => {
      const osc = ac.createOscillator();
      const env = ac.createGain();
      osc.frequency.value = hz * ratio;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(gain * strength, now + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, now + length);
      osc.connect(env).connect(out);
      osc.start(now);
      osc.stop(now + length + 0.002);
    };
    tone(1, 1, duration, 0.006);
    tone(2.003, 0.17 + step * 0.028, duration * 0.6, 0.004);
    if (step >= 2) tone(3.01, 0.075, 0.075, 0.003);
  }

  /**
   * 3-Tier Personal Cinema Verdict audio signatures for the Screening Room.
   */
  public verdict(
    tier: 'all' | 'standout' | 'worth' | 'pass' | 'reviewed' | 'tv'
  ): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    if (tier === 'standout') {
      // Bright ascending Lydian sparkle (A4 -> D5)
      this.detent(1.12);
      [440.0, 587.33].forEach((freq, i) => {
        const start = now + i * 0.055;
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(g).connect(out);
        osc.start(start);
        osc.stop(start + 0.24);
      });
      return;
    }

    if (tier === 'worth') {
      // Warm assured fifth (D4 -> A4)
      this.detent(1.0);
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(293.66, now);
      osc.frequency.setValueAtTime(440.0, now + 0.045);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }

    if (tier === 'pass') {
      // Dry low damped woodblock knock
      const knock = ac.createOscillator();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(152, now);
      knock.frequency.exponentialRampToValueAtTime(84, now + 0.055);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      knock.connect(g).connect(out);
      knock.start(now);
      knock.stop(now + 0.072);
      return;
    }

    const scale = tier === 'all' ? 0.96 : tier === 'reviewed' ? 1.08 : 1.03;
    this.detent(scale);
  }

  /**
   * Machined slide & seat for dropdown menus, terminal window, modals, and mobile pill.
   */
  public drawer(open: boolean): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    // 1. Short precision air slide
    const src = ac.createBufferSource();
    src.buffer = this.getPinkNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(open ? 620 : 1750, now);
    bp.frequency.exponentialRampToValueAtTime(open ? 1900 : 540, now + 0.055);
    bp.Q.setValueAtTime(1.5, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.075);

    // 2. Crisp directional latch detent
    const latch = ac.createOscillator();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(open ? 240 : 190, now + 0.012);
    latch.frequency.exponentialRampToValueAtTime(open ? 360 : 112, now + 0.052);
    const lg = ac.createGain();
    lg.gain.setValueAtTime(0.16, now + 0.012);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    latch.connect(lg).connect(out);
    latch.start(now + 0.012);
    latch.stop(now + 0.065);
  }

  /**
   * Optical camera lens barrel micro-ratchet for Photo Lightbox zoom.
   */
  public zoom(direction: 'in' | 'out' | 'reset'): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const base = direction === 'in' ? 1.15 : direction === 'out' ? 0.86 : 1.0;
    this.tick(base, 0);
    this.tick(base * (direction === 'out' ? 0.92 : 1.08), 0.032);
  }

  /**
   * Modular 3.5mm TRS patchbay jack sound for Skills Patchbay cable routing.
   */
  public patch(kind: 'connect' | 'disconnect' | 'bank'): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    if (kind === 'bank') {
      this.detent(1.1);
      return;
    }

    this.detent(kind === 'connect' ? 1.14 : 0.88);
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'connect' ? 370 : 520, now + 0.008);
    osc.frequency.exponentialRampToValueAtTime(
      kind === 'connect' ? 587.33 : 245,
      now + 0.062
    );
    const g = ac.createGain();
    g.gain.setValueAtTime(0.14, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(out);
    osc.start(now + 0.008);
    osc.stop(now + 0.082);
  }

  // Each gesture has one envelope per physical contact. Pink noise gives the
  // paper a grain; a low-pass after the resonator removes the brittle top end.
  private material(
    kind:
      | 'brush'
      | 'lift'
      | 'settle'
      | 'folder'
      | 'frame'
      | 'rewind'
      | 'unstack'
      | 'key'
      | 'return'
      | 'erase'
      | 'film'
      | 'hole'
      | 'sheet'
      | 'tab',
    pitch: number,
    passive: boolean,
    volume = 1
  ): void {
    const stamp = performance.now();
    const hole = kind === 'hole';
    if (
      passive &&
      (hole ? stamp - this.lastHoleAt < 85 : stamp - this.lastSeatAt < 120)
    )
      return;
    const engine = this.ensureContext(passive);
    if (!engine) return;
    if (hole) this.lastHoleAt = stamp;
    else this.lastSeatAt = stamp;
    const { ac, out } = engine;
    const start = ac.currentTime;
    const p = pitch * jitter(0.018);
    const grain = this.getPinkNoise(ac);
    const rub = (
      delay: number,
      from: number,
      to: number,
      attack: number,
      length: number,
      level: number
    ) => {
      const t = start + delay;
      const noise = ac.createBufferSource();
      noise.buffer = grain;
      const band = ac.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 0.85;
      band.frequency.setValueAtTime(from * p, t);
      band.frequency.exponentialRampToValueAtTime(to * p, t + length);
      const soft = ac.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = Math.max(from, to) * 1.25;
      const env = ac.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level * volume, t + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t + length);
      noise.connect(band).connect(soft).connect(env).connect(out);
      noise.start(t, Math.random() * (grain.duration - length - 0.01));
      noise.stop(t + length);
    };
    const contact = (
      delay: number,
      frequency: number,
      length: number,
      level: number
    ) => {
      const t = start + delay;
      const body = ac.createOscillator();
      body.frequency.setValueAtTime(frequency * p, t);
      body.frequency.exponentialRampToValueAtTime(
        frequency * p * 0.63,
        t + length * 0.7
      );
      const env = ac.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level * volume, t + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, t + length);
      body.connect(env).connect(out);
      body.start(t);
      body.stop(t + length);
    };
    switch (kind) {
      case 'brush':
        rub(0, 720, 1100, 0.014, 0.089, 0.085);
        break;
      case 'lift':
        rub(0, 460, 1380, 0.023, 0.126, 0.18);
        rub(0.026, 850, 620, 0.012, 0.076, 0.085);
        break;
      case 'settle':
        rub(0, 1340, 540, 0.009, 0.098, 0.21);
        rub(0.022, 880, 420, 0.013, 0.085, 0.13);
        break;
      case 'folder':
        rub(0, 620, 320, 0.026, 0.17, 0.24);
        contact(0.031, 174, 0.103, 0.047);
        rub(0.055, 760, 380, 0.012, 0.094, 0.12);
        break;
      case 'sheet':
        rub(0, 540, 1320, 0.038, 0.19, 0.18);
        rub(0.057, 1150, 430, 0.026, 0.154, 0.17);
        break;
      case 'hole':
        rub(0, 1650, 980, 0.002, 0.022, 0.089);
        contact(0.007, 460, 0.021, 0.009);
        break;
      case 'film':
        // The strip bows, snaps over the guide, then springs back against it.
        rub(0, 630, 1680, 0.009, 0.04, 0.14);
        rub(0.011, 1940, 810, 0.002, 0.038, 0.23);
        contact(0.012, 490, 0.034, 0.031);
        rub(0.045, 1300, 650, 0.003, 0.036, 0.15);
        contact(0.046, 330, 0.028, 0.017);
        break;
      case 'unstack':
        rub(0, 330, 790, 0.033, 0.16, 0.23);
        rub(0.039, 580, 1030, 0.016, 0.088, 0.12);
        break;
      case 'key':
        rub(0, 1380, 770, 0.003, 0.027, 0.14);
        contact(0.003, 238, 0.038, 0.044);
        break;
      case 'return':
        rub(0, 1180, 580, 0.004, 0.042, 0.19);
        contact(0.004, 180, 0.068, 0.073);
        rub(0.041, 850, 1040, 0.006, 0.04, 0.115);
        break;
      case 'erase':
        rub(0, 630, 1250, 0.005, 0.039, 0.15);
        contact(0.002, 290, 0.032, 0.032);
        break;
      case 'rewind':
      case 'frame':
        if (kind === 'rewind') rub(0, 1350, 510, 0.01, 0.056, 0.15);
        else rub(0, 510, 1350, 0.012, 0.056, 0.15);
        rub(0.024, 1720, 950, 0.004, 0.042, 0.2);
        contact(0.043, kind === 'rewind' ? 470 : 565, 0.048, 0.052);
        break;
      case 'tab':
        rub(0, 950, 610, 0.008, 0.067, 0.16);
        contact(0.009, 315, 0.049, 0.029);
        break;
    }
  }

  public shutterTick(index: number, passive: boolean, reverse: boolean): void {
    this.material(
      reverse ? 'rewind' : 'frame',
      1 + (index % 7) * 0.018,
      passive
    );
  }

  public folderSeat(index: number, lifting: boolean): void {
    this.material(
      lifting ? 'unstack' : 'folder',
      1 - (index % 5) * 0.035,
      true
    );
  }

  public brush(pitch = 1): void {
    this.material('brush', pitch, true);
  }
  public setTransport(amount: number, brake = false): void {
    this.transportLevel = amount;
    const engine = amount > 0 ? this.ensureContext(true) : null;
    if (!engine) {
      this.motor?.stop(brake);
      this.motor = undefined;
      return;
    }
    if (!this.motor) {
      this.motorBuffer ??= motorLoop(engine.ac);
      this.motor = startMotor(engine.ac, engine.out, this.motorBuffer);
    }
    this.motor.level(amount);
  }

  public transportStep(hole: boolean): void {
    if (!this.motor || this.transportLevel < 0.08) return;
    this.material(
      hole ? 'hole' : 'film',
      0.94,
      true,
      this.transportLevel * (hole ? 0.76 : 0.62)
    );
  }

  public filmAdvance(passive = true): void {
    this.material('film', passive ? 0.94 : 1.08, passive);
  }
  public sheetTurn(): void {
    this.material('sheet', 1, false);
  }
  public tabPress(): void {
    this.material('tab', 1, false);
  }

  /**
   * Two-stage route transition split-shutter + drafting cotton paper sweep.
   */
  public paperSweep(phase: 'close' | 'open' = 'close'): void {
    const engine = this.ensureContext(phase === 'open');
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    if (phase === 'open') {
      // Smooth blade release + gentle warm arrival breath
      const src = ac.createBufferSource();
      src.buffer = this.getPinkNoise(ac);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1500, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.16);
      bp.Q.setValueAtTime(1.2, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(bp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.2);

      const bloom = ac.createOscillator();
      bloom.type = 'sine';
      bloom.frequency.setValueAtTime(440, now + 0.01);
      const bg = ac.createGain();
      bg.gain.setValueAtTime(0.001, now + 0.01);
      bg.gain.linearRampToValueAtTime(0.075, now + 0.03);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      bloom.connect(bg).connect(out);
      bloom.start(now + 0.01);
      bloom.stop(now + 0.24);
      return;
    }

    // Phase 1 (close): heavy cotton paper sweep + damped shutter latch
    const src = ac.createBufferSource();
    src.buffer = this.getPinkNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(2150, now + 0.1);
    bp.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    bp.Q.setValueAtTime(1.15, now);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.48, now + 0.065);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.25);

    const settle = ac.createOscillator();
    settle.type = 'sine';
    settle.frequency.setValueAtTime(138, now + 0.02);
    settle.frequency.exponentialRampToValueAtTime(68, now + 0.088);
    const sGain = ac.createGain();
    sGain.gain.setValueAtTime(0.18, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.098);
    settle.connect(sGain).connect(out);
    settle.start(now + 0.02);
    settle.stop(now + 0.11);
  }

  /**
   * Subtle liquid-glass drop coupled to open-canvas orbital WebGL2 ripples.
   */
  public ripple(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastRippleAt < 180) return;
    const engine = this.ensureContext();
    if (!engine) return;
    this.lastRippleAt = nowMs;

    const { ac, out } = engine;
    const now = ac.currentTime;
    const base = 329.63 * jitter(0.04);

    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.09);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /**
   * Crisp two-note archival brass confirmation bell (copy email, reset, SFX on).
   */
  public confirm(): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    [587.33, 739.99].forEach((freq, idx) => {
      const start = now + idx * 0.052;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(g).connect(out);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  /**
   * Multi-partial resonant glass harmonic chime.
   * Accepts either a Lydian scale index (0..7) OR a direct frequency in Hz (>= 60).
   */
  public harmonic(stepOrFreq = 0, level = 1): void {
    if (level <= 0) return;
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const freq =
      stepOrFreq >= 60
        ? Math.min(1800, stepOrFreq)
        : (LYDIAN_SCALE_HZ[
            Math.max(0, Math.min(stepOrFreq, LYDIAN_SCALE_HZ.length - 1))
          ] ?? 440);

    const partials: [number, number, number][] = [
      [1.0, 0.24, 0.38],
      [2.005, 0.095, 0.24],
      [3.01, 0.035, 0.13],
    ];
    for (const [ratio, peak, dur] of partials) {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak * Math.min(1, level), now + 0.007);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  /**
   * Low-profile mechanical keyboard switches for the Floating KDE Terminal.
   */
  public keystroke(
    kind: 'char' | 'enter' | 'backspace' | 'error' = 'char'
  ): void {
    if (kind !== 'error') {
      const stamp = performance.now();
      if (kind !== 'enter' && stamp - this.lastKeyAt < 28) return;
      this.lastKeyAt = stamp;
      this.material(
        kind === 'enter' ? 'return' : kind === 'backspace' ? 'erase' : 'key',
        jitter(0.046),
        false
      );
      return;
    }
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime + 0.075;

    [230, 172].forEach((freq, idx) => {
      const start = now + idx * 0.068;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.16, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.07);
      osc.connect(g).connect(out);
      osc.start(start);
      osc.stop(start + 0.075);
    });
  }

  /**
   * Signature tactile ignition when clicking the opening shutter to enter with sound:
   * crisp mechanical latch unclip + ascending studio D-Lydian bloom.
   */
  public bootOpen(): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    // 1. Machined shutter unlatch transient
    this.detent(1.06);

    // 2. Smooth parting silk breath
    const src = ac.createBufferSource();
    src.buffer = this.getPinkNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now + 0.02);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.26);
    bp.Q.setValueAtTime(1.1, now + 0.02);
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.001, now + 0.02);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.06);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(bp).connect(ng).connect(out);
    src.start(now + 0.02);
    src.stop(now + 0.3);

    // 3. Warm ascending D-Lydian studio calibration triad (D4 -> A4 -> D5)
    [293.66, 440.0, 587.33].forEach((freq, i) => {
      const t = now + 0.03 + i * 0.055;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13 - i * 0.015, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public cardLift(pitch: number): void {
    this.material('lift', pitch, false);
  }
  public cardSettle(pitch: number): void {
    this.material('settle', pitch, false);
  }
}

declare global {
  interface Window {
    __atelierFoley?: AtelierFoleyEngine;
  }
}

export function getFoley(): AtelierFoleyEngine {
  if (typeof window === 'undefined') {
    return new AtelierFoleyEngine();
  }
  if (!window.__atelierFoley) {
    window.__atelierFoley = new AtelierFoleyEngine();
  }
  return window.__atelierFoley;
}
