import { FrameClock } from './frame-clock';
/**
 * Interactive Stage 2 Magnetic Drafting Compass Field for Architectural Surfaces
 *
 * Faithful 1:1 to the beloved clean single-needle Stage 2 prototype:
 * - Pure hairline drafting needles (no cluttered circles/combo-sets)
 * - Gentle harmonic magnetic wave when idle; smoothly aligns toward cursor
 *   and flares into luminous Signal Vermilion when disturbed
 * - Single shared IntersectionObserver + single requestAnimationFrame loop:
 *   off-screen cards cost 0ms CPU; pauses completely when tab is hidden
 * - NEVER overrides CSS `position` on host elements, preserving `position: sticky`
 *   on cascading Flagship Dossier cards!
 */

type SurfaceTone = 'dark' | 'light' | 'linen' | 'pine';

interface PulseRing {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface CompassSurface {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tone: SurfaceTone;
  width: number;
  height: number;
  left: number;
  top: number;
  boundsDirty: boolean;
  dpr: number;
  visible: boolean;
  pulses: PulseRing[];
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="tab"]'
    )
  );
}

export class CompassSurfaceController {
  private surfaces = new Map<HTMLElement, CompassSurface>();
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private time = 0;
  private readonly clock = new FrameClock();
  private pointerX = -9999;
  private pointerY = -9999;
  private pointerActive = false;
  private reducedMotion = false;
  private desktopHover = true;

  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerLeave: () => void;
  private readonly onVisibility: () => void;
  private readonly onViewportShift: () => void;

  constructor() {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = motion.matches;
    motion.addEventListener('change', () => {
      this.reducedMotion = motion.matches;
      if (!motion.matches) return this.onVisibility();
      this.stopLoop();
      for (const surface of this.surfaces.values()) {
        surface.pulses.length = 0;
        if (surface.visible) this.drawSurface(surface);
      }
    });
    this.desktopHover = window.matchMedia('(any-hover: hover)').matches;

    this.observer = new IntersectionObserver(
      (entries) => {
        let anyVisible = false;
        for (const entry of entries) {
          const surface = this.surfaces.get(entry.target as HTMLElement);
          if (surface) {
            surface.visible = entry.isIntersecting;
            if (surface.visible) {
              this.sizeSurface(surface);
              if (this.reducedMotion) this.drawSurface(surface);
            }
          }
        }
        for (const s of this.surfaces.values()) {
          if (s.visible) {
            anyVisible = true;
            break;
          }
        }
        if (anyVisible && !this.reducedMotion && !document.hidden) {
          this.startLoop();
        } else if (!anyVisible) {
          this.stopLoop();
        }
      },
      { rootMargin: '120px 0px' }
    );

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const surface = this.surfaces.get(entry.target as HTMLElement);
        if (surface?.visible) {
          this.sizeSurface(surface);
          if (this.reducedMotion) this.drawSurface(surface);
        }
      }
    });

    this.onPointerMove = (e: PointerEvent) => {
      if (!this.desktopHover || e.pointerType === 'touch') return;
      this.pointerActive = true;
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
    };

    this.onPointerDown = (e: PointerEvent) => {
      if (this.reducedMotion || isInteractiveControl(e.target)) return;
      for (const s of this.surfaces.values()) {
        if (!s.visible) continue;
        const rect = s.el.getBoundingClientRect();
        if (
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom
        ) {
          s.pulses.push({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            r: 6,
            alpha: 0.78,
          });
          if (s.pulses.length > 3) s.pulses.shift();
          break;
        }
      }
    };

    this.onPointerLeave = () => {
      this.pointerActive = false;
      this.pointerX = -9999;
      this.pointerY = -9999;
    };

    this.onVisibility = () => {
      if (document.hidden) this.stopLoop();
      else if (this.hasVisibleSurface() && !this.reducedMotion)
        this.startLoop();
    };

    this.onViewportShift = () => {
      for (const s of this.surfaces.values()) {
        s.boundsDirty = true;
      }
    };

    window.addEventListener('pointermove', this.onPointerMove, {
      passive: true,
    });
    window.addEventListener('pointerdown', this.onPointerDown, {
      passive: true,
    });
    window.addEventListener('pointerleave', this.onPointerLeave, {
      passive: true,
    });
    window.addEventListener('blur', this.onPointerLeave);
    window.addEventListener('scroll', this.onViewportShift, { passive: true });
    window.addEventListener('resize', this.onViewportShift, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  public sync(): void {
    // Prune disconnected surfaces from previous routes
    for (const [el, s] of this.surfaces) {
      if (!el.isConnected) {
        this.observer?.unobserve(el);
        this.resizeObserver?.unobserve(el);
        s.canvas.remove();
        this.surfaces.delete(el);
      }
    }

    const targets = document.querySelectorAll<HTMLElement>(
      '[data-compass-surface]'
    );
    for (const el of targets) {
      if (this.surfaces.has(el)) continue;

      const existing = el.querySelector<HTMLCanvasElement>(
        ':scope > canvas.compass-surface-canvas'
      );
      const canvas = existing ?? document.createElement('canvas');
      if (!existing) {
        canvas.className = 'compass-surface-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        el.prepend(canvas);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      const rawTone = el.dataset.compassSurface ?? 'dark';
      const tone: SurfaceTone =
        rawTone === 'light' || rawTone === 'linen' || rawTone === 'pine'
          ? rawTone
          : 'dark';

      const surface: CompassSurface = {
        el,
        canvas,
        ctx,
        tone,
        width: 0,
        height: 0,
        left: 0,
        top: 0,
        boundsDirty: true,
        dpr: 1,
        visible: false,
        pulses: [],
      };

      this.surfaces.set(el, surface);
      this.observer?.observe(el);
      this.resizeObserver?.observe(el);
    }

    if (this.hasVisibleSurface() && !this.reducedMotion && !document.hidden) {
      this.startLoop();
    } else {
      this.stopLoop();
    }
  }

  private hasVisibleSurface(): boolean {
    for (const s of this.surfaces.values()) {
      if (s.visible) return true;
    }
    return false;
  }

  private sizeSurface(s: CompassSurface): void {
    const rect = s.el.getBoundingClientRect();
    s.left = rect.left;
    s.top = rect.top;
    s.boundsDirty = false;
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (s.width === w && s.height === h && s.dpr === dpr) return;
    s.width = w;
    s.height = h;
    s.dpr = dpr;
    s.canvas.width = Math.round(w * dpr);
    s.canvas.height = Math.round(h * dpr);
    s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private startLoop(): void {
    if (this.rafId) return;
    this.clock.reset(performance.now());
    const step = (now: number) => {
      this.rafId = requestAnimationFrame(step);
      if (
        document.hidden ||
        document.documentElement.dataset.vernierBoot === 'armed'
      ) {
        this.clock.reset(now);
        return;
      }
      const isNarrow = window.innerWidth <= 768;
      const dt = this.clock.step(now, isNarrow ? 30 : 60);
      if (!dt) return;
      this.time += dt * 0.95;

      for (const s of this.surfaces.values()) {
        if (!s.visible) continue;
        if (s.width < 2 || s.height < 2) this.sizeSurface(s);
        this.drawSurface(s, dt);
      }
    };
    this.rafId = requestAnimationFrame(step);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private drawSurface(s: CompassSurface, dt = 0): void {
    const { ctx, width, height, tone, pulses } = s;
    ctx.clearRect(0, 0, width, height);

    if (this.pointerActive && !this.reducedMotion && s.boundsDirty) {
      const rect = s.el.getBoundingClientRect();
      s.left = rect.left;
      s.top = rect.top;
      s.boundsDirty = false;
    }
    const localMx =
      this.pointerActive && !this.reducedMotion
        ? this.pointerX - s.left
        : -9999;
    const localMy =
      this.pointerActive && !this.reducedMotion ? this.pointerY - s.top : -9999;
    const alignRadius = Math.max(460, Math.min(width * 0.72, 680));
    const colorRadius = 150;
    const cursorNear =
      this.pointerActive &&
      localMx > -alignRadius &&
      localMx < width + alignRadius &&
      localMy > -alignRadius &&
      localMy < height + alignRadius;

    // Update & render subtle expanding Vermilion pulse rings
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.r += 126 * dt;
      p.alpha *= Math.pow(0.935, dt * 30);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(230, 59, 30, ${(p.alpha * 0.58).toFixed(3)})`;
      ctx.lineWidth = 1.35;
      ctx.stroke();
      if (p.alpha < 0.025) pulses.splice(i, 1);
    }

    const spacing = width < 520 ? 32 : 28;
    const t = this.time;
    const hasPulses = pulses.length > 0;

    ctx.lineCap = 'round';

    // Calm, restrained resting needles batched in a single stroke pass
    const restingStroke =
      tone === 'dark'
        ? 'rgba(246, 242, 233, 0.085)'
        : tone === 'pine'
          ? 'rgba(230, 177, 67, 0.11)'
          : tone === 'linen'
            ? 'rgba(22, 74, 65, 0.1)'
            : 'rgba(22, 74, 65, 0.085)';

    ctx.beginPath();
    ctx.strokeStyle = restingStroke;
    ctx.lineWidth = 1.05;

    const activeNeedles: Array<{
      x: number;
      y: number;
      dx: number;
      dy: number;
      inf: number;
    }> = [];

    for (let x = spacing / 2; x < width; x += spacing) {
      for (let y = spacing / 2; y < height; y += spacing) {
        const baseAngle =
          Math.sin(x * 0.012 + t) * 0.42 + Math.cos(y * 0.014 - t * 0.8) * 0.42;

        // Decouple wide magnetic field alignment from tight Signal Vermilion color highlight
        let alignInf = 0;
        let colorInf = 0;
        let targetAngle = baseAngle;

        if (cursorNear) {
          const dx = localMx - x;
          const dy = localMy - y;
          const dist = Math.hypot(dx, dy);
          if (dist < alignRadius) {
            alignInf = Math.pow(1 - dist / alignRadius, 1.35);
            targetAngle = Math.atan2(dy, dx);
            if (dist < colorRadius) {
              colorInf = Math.pow(1 - dist / colorRadius, 1.15);
            }
          }
        }

        if (hasPulses) {
          for (let i = 0; i < pulses.length; i++) {
            const p = pulses[i];
            const pdx = x - p.x;
            const pdy = y - p.y;
            const pDist = Math.hypot(pdx, pdy);
            const band = Math.max(0, 1 - Math.abs(pDist - p.r) / 42) * p.alpha;
            if (band > alignInf) {
              alignInf = Math.min(1, band * 1.05);
              targetAngle = Math.atan2(pdy, pdx);
            }
            if (band > colorInf) {
              colorInf = Math.min(1, band * 1.1);
            }
          }
        }

        // Needles are symmetric. Turn along the shortest arc, never a full reversal.
        const delta = targetAngle - baseAngle;
        const angle =
          alignInf === 0
            ? baseAngle
            : baseAngle +
              (delta - Math.round(delta / Math.PI) * Math.PI) * alignInf;
        const halfLen = (5.0 + alignInf * 2.6 + colorInf * 6.0) * 0.5;
        const nx = Math.cos(angle) * halfLen;
        const ny = Math.sin(angle) * halfLen;

        if (colorInf > 0.14) {
          activeNeedles.push({ x, y, dx: nx, dy: ny, inf: colorInf });
        } else {
          ctx.moveTo(x - nx, y - ny);
          ctx.lineTo(x + nx, y + ny);
        }
      }
    }
    ctx.stroke();

    // Localized Signal Vermilion / Brass color highlight strictly near the cursor or pulse crest
    for (let i = 0; i < activeNeedles.length; i++) {
      const n = activeNeedles[i];
      ctx.beginPath();
      ctx.moveTo(n.x - n.dx, n.y - n.dy);
      ctx.lineTo(n.x + n.dx, n.y + n.dy);
      ctx.lineWidth = 1.15 + n.inf * 1.1;
      const alpha =
        tone === 'dark' || tone === 'pine'
          ? 0.28 + n.inf * 0.68
          : 0.24 + n.inf * 0.66;
      ctx.strokeStyle =
        tone === 'pine'
          ? `rgba(230, 177, 67, ${alpha.toFixed(3)})`
          : `rgba(230, 59, 30, ${alpha.toFixed(3)})`;
      ctx.stroke();
    }
  }
}

declare global {
  interface Window {
    __vernierCompassSurfaces?: CompassSurfaceController;
  }
}

export function syncCompassSurfaces(): void {
  if (typeof window === 'undefined') return;
  if (!window.__vernierCompassSurfaces) {
    window.__vernierCompassSurfaces = new CompassSurfaceController();
  }
  window.__vernierCompassSurfaces.sync();
}
