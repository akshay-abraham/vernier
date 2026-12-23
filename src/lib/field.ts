/**
 * Unified Orchestrated Atelier Field:
 * Resonance Nodes carry vector momentum & dipole charge across the drafting canvas.
 * Architectural Drafting Compass Needles physically align to the combined vector
 * field of passing nodes, pointer proximity, and radial shockwaves.
 */

export interface FieldNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  charge: 1 | -1;
  radius: number;
  phase: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  strength: number;
}

export interface NeedleSample {
  angle: number;
  intensity: number;
  dominantCharge: 1 | -1 | 0;
}

/**
 * Pure vector-field calculation for a single compass needle at (x, y).
 * Exported for deterministic Vitest unit testing.
 */
export function sampleNeedleField(
  x: number,
  y: number,
  time: number,
  nodes: readonly FieldNode[],
  pointer: { x: number; y: number; active: boolean },
  pulses: readonly Shockwave[]
): NeedleSample {
  // Subtle ambient flow baseline
  const baseAngle =
    Math.sin(x * 0.0075 + time * 0.7) * 0.42 +
    Math.cos(y * 0.0085 - time * 0.55) * 0.42;
  let vx = Math.cos(baseAngle) * 0.35;
  let vy = Math.sin(baseAngle) * 0.35;
  let energy = 0;
  let chargeSum = 0;

  // 1. Magnetic dipole influence of nearby drifting Resonance Nodes
  const nodeRange = 175;
  const nodeRangeSq = nodeRange * nodeRange;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const dx = n.x - x;
    const dy = n.y - y;
    const distSq = dx * dx + dy * dy;
    if (distSq > nodeRangeSq || distSq < 1) continue;
    const dist = Math.sqrt(distSq);
    const falloff = 1 - dist / nodeRange;
    const weight = falloff * falloff * 1.45;
    vx += (dx / dist) * weight + n.vx * falloff * 0.6;
    vy += (dy / dist) * weight + n.vy * falloff * 0.6;
    energy += weight * 0.65;
    chargeSum += n.charge * weight;
  }

  // 2. Observer pointer influence
  if (pointer.active) {
    const dx = pointer.x - x;
    const dy = pointer.y - y;
    const distSq = dx * dx + dy * dy;
    const pRange = 210;
    if (distSq < pRange * pRange && distSq > 1) {
      const dist = Math.sqrt(distSq);
      const falloff = 1 - dist / pRange;
      const weight = falloff * falloff * 2.1;
      vx += (dx / dist) * weight;
      vy += (dy / dist) * weight;
      energy += weight * 0.75;
      chargeSum += weight * 0.8;
    }
  }

  // 3. Radial shockwave ring sweep
  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.hypot(dx, dy);
    const band = Math.abs(dist - p.radius);
    if (band < 48 && dist > 1) {
      const ring = (1 - band / 48) * p.alpha * p.strength;
      vx += (dx / dist) * ring * 2.4;
      vy += (dy / dist) * ring * 2.4;
      energy += ring * 0.95;
      chargeSum += ring;
    }
  }

  const dominantCharge: 1 | -1 | 0 =
    chargeSum > 0.14 ? 1 : chargeSum < -0.14 ? -1 : 0;
  return {
    angle: Math.atan2(vy, vx),
    intensity: Math.min(1, energy),
    dominantCharge,
  };
}

function hexToRgb(hex: string, fallback: [number, number, number]) {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6) return fallback;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return fallback;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255] as [
    number,
    number,
    number,
  ];
}

export function mountAtelierField(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const styles = getComputedStyle(document.documentElement);
  const vermilion = hexToRgb(
    styles.getPropertyValue('--vermilion'),
    [230, 59, 30]
  );
  const pine = hexToRgb(styles.getPropertyValue('--pine'), [22, 74, 65]);
  const ink = hexToRgb(styles.getPropertyValue('--ink'), [22, 20, 18]);

  const rgba = (rgb: [number, number, number], a: number) =>
    `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId = 0;
  let time = 0;
  let lastFrame = 0;

  const pointer = { x: -999, y: -999, active: false };
  const pulses: Shockwave[] = [];
  const nodes: FieldNode[] = [];

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopHover = window.matchMedia('(any-hover: hover)');

  const desiredNodeCount = () => {
    const area = width * height;
    const base = Math.round(12 + (area / (1920 * 1080)) * 18);
    return Math.max(10, Math.min(28, base));
  };

  const seedNodes = () => {
    const target = desiredNodeCount();
    while (nodes.length < target) {
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        charge: nodes.length % 2 === 0 ? 1 : -1,
        radius: 1.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
    if (nodes.length > target) nodes.length = target;
  };

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedNodes();
    for (const n of nodes) {
      n.x = Math.min(width - 10, Math.max(10, n.x));
      n.y = Math.min(height - 10, Math.max(10, n.y));
    }
    if (motionQuery.matches) renderFrame(0.016, false);
  };

  const emitPulse = (x: number, y: number, strength = 1) => {
    pulses.push({ x, y, radius: 10, alpha: 0.65, strength });
    for (const n of nodes) {
      const dx = n.x - x;
      const dy = n.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 220 && d > 1) {
        const push = (1 - d / 220) * 1.6 * strength;
        n.vx += (dx / d) * push;
        n.vy += (dy / d) * push;
      }
    }
  };

  const stepPhysics = (dtScale: number) => {
    time += 0.014 * dtScale;

    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.radius += 5.4 * dtScale;
      p.alpha *= Math.pow(0.945, dtScale);
      if (p.alpha < 0.018 || p.radius > Math.max(width, height) * 0.7) {
        pulses.splice(i, 1);
      }
    }

    const forceRadiusSq = 185 * 185;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      let ax = 0;
      let ay = 0;

      for (let j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > forceRadiusSq || distSq < 1) continue;
        const dist = Math.sqrt(distSq);
        const f = (a.charge * b.charge * 18) / (distSq + 620);
        ax -= (dx / dist) * f;
        ay -= (dy / dist) * f;
      }

      if (pointer.active) {
        const dx = a.x - pointer.x;
        const dy = a.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 170 * 170 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const push = (1 - dist / 170) * 0.095;
          ax += (dx / dist) * push;
          ay += (dy / dist) * push;
        }
      }

      // Gentle coherent drift + damping
      const targetVx = Math.sin(a.y * 0.004 + time + a.charge) * 0.34;
      const targetVy = Math.cos(a.x * 0.004 + time * 0.85) * 0.34;
      a.vx = (a.vx + ax * dtScale + (targetVx - a.vx) * 0.02 * dtScale) * 0.988;
      a.vy = (a.vy + ay * dtScale + (targetVy - a.vy) * 0.02 * dtScale) * 0.988;

      const speed = Math.hypot(a.vx, a.vy);
      if (speed > 1.7) {
        a.vx = (a.vx / speed) * 1.7;
        a.vy = (a.vy / speed) * 1.7;
      }

      a.x += a.vx * dtScale;
      a.y += a.vy * dtScale;
      a.phase += 0.03 * dtScale;

      if (a.x < 10) {
        a.x = 10;
        a.vx = Math.abs(a.vx) * 0.85;
      } else if (a.x > width - 10) {
        a.x = width - 10;
        a.vx = -Math.abs(a.vx) * 0.85;
      }
      if (a.y < 10) {
        a.y = 10;
        a.vy = Math.abs(a.vy) * 0.85;
      } else if (a.y > height - 10) {
        a.y = height - 10;
        a.vy = -Math.abs(a.vy) * 0.85;
      }
    }
  };

  const renderFrame = (dtScale: number, advance = true) => {
    if (advance) stepPhysics(dtScale);
    ctx.clearRect(0, 0, width, height);

    // 1. Calibrated Drafting Compass Needles responding to Nodes + Pointer + Shockwaves
    const spacing = width < 768 ? 64 : 54;
    for (let x = spacing * 0.5; x < width; x += spacing) {
      for (let y = spacing * 0.5; y < height; y += spacing) {
        const sample = sampleNeedleField(x, y, time, nodes, pointer, pulses);
        const half = (4.5 + sample.intensity * 6.5) * 0.5;
        const cos = Math.cos(sample.angle);
        const sin = Math.sin(sample.angle);

        ctx.beginPath();
        ctx.moveTo(x - cos * half, y - sin * half);
        ctx.lineTo(x + cos * half, y + sin * half);
        ctx.lineWidth = 0.85 + sample.intensity * 0.95;

        if (sample.dominantCharge === 1) {
          ctx.strokeStyle = rgba(vermilion, 0.14 + sample.intensity * 0.42);
        } else if (sample.dominantCharge === -1) {
          ctx.strokeStyle = rgba(pine, 0.14 + sample.intensity * 0.36);
        } else {
          ctx.strokeStyle = rgba(ink, 0.085 + sample.intensity * 0.14);
        }
        ctx.stroke();
      }
    }

    // 2. Delicate harmonic arcs between proximate Resonance Nodes
    const linkDist = width < 768 ? 115 : 145;
    const linkDistSq = linkDist * linkDist;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > linkDistSq) continue;
        const t = 1 - Math.sqrt(distSq) / linkDist;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineWidth = 0.8;
        ctx.strokeStyle =
          a.charge !== b.charge
            ? rgba(vermilion, t * t * 0.24)
            : rgba(pine, t * t * 0.16);
        ctx.stroke();
      }
    }

    // 3. Resonance Nodes with crisp technical ring
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const pulse = 0.72 + Math.sin(n.phase) * 0.28;
      const rgb = n.charge > 0 ? vermilion : pine;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.radius * 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(rgb, 0.14 * pulse);
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
      ctx.fillStyle = rgba(rgb, 0.5 * pulse);
      ctx.fill();
    }

    // 4. Radial shockwave rings
    for (const p of pulses) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(vermilion, p.alpha * 0.55);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    const minInterval = width < 768 ? 1000 / 36 : 1000 / 60;
    const elapsed = now - lastFrame;
    if (elapsed < minInterval) return;
    lastFrame = now;
    const dtScale = Math.min(2, elapsed / (1000 / 60));
    renderFrame(dtScale, true);
  };

  const start = () => {
    if (motionQuery.matches) {
      renderFrame(1, false);
      return;
    }
    if (!rafId) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!desktopHover.matches && e.pointerType === 'touch') return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  };
  const onPointerLeave = () => {
    pointer.active = false;
  };
  const onPulseEvent = (e: Event) => {
    const detail = (
      e as CustomEvent<{ x?: number; y?: number; strength?: number }>
    ).detail;
    emitPulse(
      detail?.x ?? width * 0.5,
      detail?.y ?? height * 0.35,
      detail?.strength ?? 1
    );
  };
  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };
  const onMotionChange = () => {
    stop();
    start();
  };

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 140);
  };

  resize();
  start();

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave);
  window.addEventListener('atelier:pulse', onPulseEvent);
  document.addEventListener('visibilitychange', onVisibility);
  motionQuery.addEventListener('change', onMotionChange);

  return () => {
    stop();
    clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
    window.removeEventListener('atelier:pulse', onPulseEvent);
    document.removeEventListener('visibilitychange', onVisibility);
    motionQuery.removeEventListener('change', onMotionChange);
  };
}
