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
  220.0, // Level 0 (quiet wooden tap)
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
  private lastSeatAt = -Infinity;
  private lastCellAt = 0;
  private lastRippleAt = 0;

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
    if (next) this.confirm();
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

    if (!this.ac) {
      try {
        this.ac = new AudioCtx();
      } catch {
        // An unavailable audio output must never block navigation or a dialog.
        return null;
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.ac?.state === 'running') {
          void this.ac.suspend().catch(() => undefined);
        }
      });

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
  public tick(pitchScale = 1): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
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

  /**
   * Musical D-Lydian micro-chime mapped to GitHub contribution intensity (0..4).
   * Gliding across the 53-week matrix plays the shipping cadence softly.
   */
  public cell(level: number, intense = false): void {
    const nowMs = performance.now();
    if (!intense && nowMs - this.lastCellAt < 38) return;
    const engine = this.ensureContext(!intense);
    if (!engine) return;
    this.lastCellAt = nowMs;

    const { ac, out } = engine;
    const now = ac.currentTime;
    const clamped = Math.max(0, Math.min(4, Math.round(level)));
    const freq = GITHUB_LEVEL_HZ[clamped] ?? 293.66;

    if (clamped === 0) {
      // Quiet wooden detent for zero-commit days
      const tap = ac.createOscillator();
      tap.type = 'triangle';
      tap.frequency.setValueAtTime(230 * jitter(0.03), now);
      tap.frequency.exponentialRampToValueAtTime(125, now + 0.014);
      const g = ac.createGain();
      g.gain.setValueAtTime(intense ? 0.14 : 0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      tap.connect(g).connect(out);
      tap.start(now);
      tap.stop(now + 0.02);
      return;
    }

    const vol = (intense ? 0.19 : 0.095) * (0.76 + clamped * 0.08);
    const dur = intense ? 0.18 + clamped * 0.03 : 0.11 + clamped * 0.02;

    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.015);

    // Subtle glass harmonic shimmer on level 3 & 4 peak days
    if (clamped >= 3) {
      const over = ac.createOscillator();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 2.004, now);
      const og = ac.createGain();
      og.gain.setValueAtTime(0.001, now);
      og.gain.linearRampToValueAtTime(vol * 0.32, now + 0.006);
      og.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.72);
      over.connect(og).connect(out);
      over.start(now);
      over.stop(now + dur * 0.75);
    }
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
    this.tick(base);
    window.setTimeout(
      () => this.tick(base * (direction === 'out' ? 0.92 : 1.08)),
      32
    );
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

  /**
   * Authentic Leica rangefinder cloth shutter snap for Journey Viewfinder frames.
   */
  public shutterTick(index: number, passive: boolean): void {
    this.seat('frame', index, passive);
  }

  // A short friction transient followed by the lower, resonant stop.
  // Scroll and hover must never create or resume an AudioContext.
  public seat(
    material: 'frame' | 'paper' | 'edge',
    index: number,
    passive = true
  ): void {
    const nowMs = performance.now();
    if (passive && nowMs - this.lastSeatAt < 105) return;
    const engine = this.ensureContext(passive);
    if (!engine) return;
    this.lastSeatAt = nowMs;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const metal = material === 'frame';
    const edge = material === 'edge';
    const pitch = (1 + (index % 7) * 0.022) * jitter(0.008);
    const noise = ac.createBufferSource();
    noise.buffer = this.getWhiteNoise(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (metal ? 2450 : 1350) * pitch;
    filter.Q.value = metal ? 1.6 : 0.85;
    const envelope = ac.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(
      edge ? 0.055 : metal ? 0.16 : 0.105,
      now + 0.002
    );
    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      now + (metal ? 0.016 : 0.036)
    );
    noise.connect(filter).connect(envelope).connect(out);
    noise.start(now);
    noise.stop(now + 0.04);
    if (edge) return;

    const stop = ac.createOscillator();
    const body = ac.createGain();
    const contact = now + (metal ? 0.021 : 0.012);
    stop.type = 'triangle';
    stop.frequency.setValueAtTime((metal ? 740 : 290) * pitch, contact);
    stop.frequency.exponentialRampToValueAtTime(
      (metal ? 410 : 145) * pitch,
      contact + 0.024
    );
    body.gain.setValueAtTime(0, contact);
    body.gain.linearRampToValueAtTime(metal ? 0.085 : 0.06, contact + 0.0015);
    body.gain.exponentialRampToValueAtTime(0.0001, contact + 0.036);
    stop.connect(body).connect(out);
    stop.start(contact);
    stop.stop(contact + 0.04);
  }

  /**
   * Two-stage route transition split-shutter + drafting cotton paper sweep.
   */
  public paperSweep(phase: 'close' | 'open' = 'close'): void {
    const engine = this.ensureContext();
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
  public harmonic(stepOrFreq = 0): void {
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
      g.gain.linearRampToValueAtTime(peak, now + 0.007);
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
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;

    if (kind === 'error') {
      [230, 172].forEach((freq, idx) => {
        const start = now + idx * 0.068;
        const osc = ac.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.16, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.07);
        osc.connect(g).connect(out);
        osc.start(start);
        osc.stop(start + 0.075);
      });
      return;
    }

    if (kind === 'enter') {
      this.detent(0.84);
      return;
    }

    if (kind === 'backspace') {
      const src = ac.createBufferSource();
      src.buffer = this.getWhiteNoise(ac);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1680 * jitter(0.04), now);
      bp.Q.setValueAtTime(2.0, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.19, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.009);
      src.connect(bp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.011);
      return;
    }

    // Crisp low-profile mechanical keycap thock
    const p = jitter(0.065);
    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2850 * p, now);
    bp.Q.setValueAtTime(2.2, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.007);
    src.connect(bp).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.009);

    const thock = ac.createOscillator();
    thock.type = 'triangle';
    thock.frequency.setValueAtTime(165 * p, now);
    thock.frequency.exponentialRampToValueAtTime(76 * p, now + 0.02);
    const tg = ac.createGain();
    tg.gain.setValueAtTime(0.14, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    thock.connect(tg).connect(out);
    thock.start(now);
    thock.stop(now + 0.028);
  }

  /**
   * Staggered four-note Lydian shimmer chord for completion moments.
   */
  public chord(): void {
    [3, 4, 5, 7].forEach((step, idx) => {
      setTimeout(() => this.harmonic(step), idx * 74);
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
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const paper = ac.createBufferSource();
    paper.buffer = this.getWhiteNoise(ac);
    const fiber = ac.createBiquadFilter();
    fiber.type = 'bandpass';
    fiber.frequency.setValueAtTime(620 * pitch, now);
    fiber.frequency.exponentialRampToValueAtTime(1700 * pitch, now + 0.05);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    paper.connect(fiber).connect(gain).connect(out);
    paper.start(now);
    paper.stop(now + 0.07);
  }

  public cardSnap(pitch: number): void {
    const engine = this.ensureContext();
    if (!engine) return;
    const { ac, out } = engine;
    const now = ac.currentTime;
    const p = pitch * jitter(0.012);

    // Paper-edge crisp snap
    const src = ac.createBufferSource();
    src.buffer = this.getWhiteNoise(ac);
    const hp = ac.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3300 * p, now);
    hp.frequency.exponentialRampToValueAtTime(1250 * p, now + 0.018);
    hp.Q.setValueAtTime(1.8, now);
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0, now);
    ng.gain.linearRampToValueAtTime(0.18, now + 0.001);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    src.connect(hp).connect(ng).connect(out);
    src.start(now);
    src.stop(now + 0.024);

    // Warm cardstock resonance
    const body = ac.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(340 * p, now + 0.004);
    body.frequency.exponentialRampToValueAtTime(145 * p, now + 0.032);
    const bg = ac.createGain();
    bg.gain.setValueAtTime(0.085, now + 0.004);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    body.connect(bg).connect(out);
    body.start(now + 0.004);
    body.stop(now + 0.042);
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
