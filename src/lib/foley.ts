/**
 * Physically modeled Web Audio micro-foley engine.
 * Enabled by default (opt-out persisted in localStorage), routed through a
 * calibrated master compressor bus so tactile hardware sounds are crisp,
 * audible, and never clip.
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

class AtelierFoleyEngine {
  private enabled = true;
  private ac: AudioContext | null = null;
  private masterOut: AudioNode | null = null;
  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;
  private listeners = new Set<(enabled: boolean) => void>();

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

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage restrictions
      }
    }
    this.listeners.forEach((fn) => fn(this.enabled));
    if (next) this.detent(1.18);
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  private ensureContext(): { ac: AudioContext; out: AudioNode } | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ac) {
      this.ac = new AudioCtx();
      const master = this.ac.createGain();
      master.gain.value = 0.92;
      const comp = this.ac.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.002;
      comp.release.value = 0.08;
      master.connect(comp).connect(this.ac.destination);
      this.masterOut = master;
    }

    if (this.ac.state === 'suspended') {
      void this.ac.resume().catch(() => undefined);
    }
    return this.masterOut ? { ac: this.ac, out: this.masterOut } : null;
  }

  private getWhiteNoise(ac: AudioContext): AudioBuffer {
    if (this.whiteNoise) return this.whiteNoise;
    const length = Math.floor(ac.sampleRate * 0.12);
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
    const length = Math.floor(ac.sampleRate * 0.45);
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
   * Machined camera-dial / mechanical keycap detent:
   * crisp filtered snap + warm low-mid housing thud + tiny metallic ping.
   */
  public detent(pitchScale = 1): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    // 1. Tactile snap transient
    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 * pitchScale, now);
    bp.Q.setValueAtTime(1.8, now);
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);
    src.connect(bp).connect(nGain).connect(out);
    src.start(now);
    src.stop(now + 0.014);

    // 2. Machined housing thud
    const body = ac.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210 * pitchScale, now);
    body.frequency.exponentialRampToValueAtTime(84 * pitchScale, now + 0.032);
    const bGain = ac.createGain();
    bGain.gain.setValueAtTime(0.32, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    body.connect(bGain).connect(out);
    body.start(now);
    body.stop(now + 0.04);

    // 3. Subtle metallic micro-click overtone
    const ping = ac.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1680 * pitchScale, now);
    const pGain = ac.createGain();
    pGain.gain.setValueAtTime(0.11, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    ping.connect(pGain).connect(out);
    ping.start(now);
    ping.stop(now + 0.018);
  }

  /**
   * Audible yet crisp Vernier micro-tick for keyboard list navigation & detents.
   */
  public tick(): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, now);
    bp.Q.setValueAtTime(2.2, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.006);
    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.008);
  }

  /**
   * Heavy cotton drafting-sheet sweep + mechanical shutter latch on page transition.
   */
  public paperSweep(): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    // 1. Warm cotton-paper sweep
    const src = ac.createBufferSource();
    src.buffer = this.getPinkNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(2150, now + 0.11);
    bp.frequency.exponentialRampToValueAtTime(640, now + 0.26);
    bp.Q.setValueAtTime(1.1, now);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.075);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.3);

    // 2. Soft low shutter settle
    const settle = ac.createOscillator();
    settle.type = 'sine';
    settle.frequency.setValueAtTime(135, now + 0.02);
    settle.frequency.exponentialRampToValueAtTime(68, now + 0.09);
    const sGain = ac.createGain();
    sGain.gain.setValueAtTime(0.18, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    settle.connect(sGain).connect(out);
    settle.start(now + 0.02);
    settle.stop(now + 0.11);
  }

  /**
   * Dual-partial resonant glass harmonic chime for game captures & discoveries.
   */
  public harmonic(step = 0): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const freq =
      LYDIAN_SCALE_HZ[
        Math.max(0, Math.min(step, LYDIAN_SCALE_HZ.length - 1))
      ] ?? 440;

    const partials: [number, number, number][] = [
      [1.0, 0.28, 0.34],
      [2.008, 0.11, 0.22],
      [3.01, 0.04, 0.12],
    ];
    for (const [ratio, peak, dur] of partials) {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  /**
   * Mechanical terminal switch keystroke with subtle pitch micro-variance.
   */
  public keystroke(): void {
    const variance = 0.95 + Math.random() * 0.1;
    this.detent(1.25 * variance);
  }

  /**
   * Staggered four-note Lydian shimmer chord for completion moments.
   */
  public chord(): void {
    [3, 4, 5, 7].forEach((step, idx) => {
      setTimeout(() => this.harmonic(step), idx * 78);
    });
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
