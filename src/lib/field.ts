/**
 * Vernier Orbital Capsule Field (Zero-Dependency Raw WebGL2 + 2D Fallback)
 *
 * Inspired by organic Poisson-disc ring fields:
 * - Bridson blue-noise Poisson-disc particle placement (zero rigid grid artifacts)
 * - Soft breathing orbital halo that drifts autonomously when idle, tracks pointer
 *   smoothly on desktop, and responds to tap + radial shockwaves on mobile & desktop
 * - Sub-pixel anti-aliased rounded pill-capsules (sdRoundBox SDF) aligned radially
 * - 3-stop smooth spatial gradient in Vernier's archival palette:
 *   Signal Vermilion (#E63B1E) · Deep Pine (#164A41) · Warm Brass (#C98A1E)
 * - Near-zero CPU cost (single GPU drawArrays call), pauses when hidden/reduced-motion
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
 * Pure field-response sample function retained for deterministic unit testing
 * and interactive game coupling.
 */
export function sampleNeedleField(
  x: number,
  y: number,
  time: number,
  nodes: readonly FieldNode[],
  pointer: { x: number; y: number; active: boolean },
  pulses: readonly Shockwave[]
): NeedleSample {
  const baseAngle =
    Math.sin(x * 0.007 + time * 0.65) * 0.42 +
    Math.cos(y * 0.008 - time * 0.52) * 0.42;
  let vx = Math.cos(baseAngle) * 0.35;
  let vy = Math.sin(baseAngle) * 0.35;
  let energy = 0;
  let chargeSum = 0;

  const nodeRange = 180;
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
    vx += (dx / dist) * weight;
    vy += (dy / dist) * weight;
    energy += weight * 0.65;
    chargeSum += n.charge * weight;
  }

  if (pointer.active) {
    const dx = pointer.x - x;
    const dy = pointer.y - y;
    const distSq = dx * dx + dy * dy;
    const pRange = 220;
    if (distSq < pRange * pRange && distSq > 1) {
      const dist = Math.sqrt(distSq);
      const falloff = 1 - dist / pRange;
      const weight = falloff * falloff * 2.1;
      vx += (dx / dist) * weight;
      vy += (dy / dist) * weight;
      energy += weight * 0.8;
      chargeSum += weight * 0.9;
    }
  }

  for (let i = 0; i < pulses.length; i++) {
    const p = pulses[i];
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.hypot(dx, dy);
    const band = Math.abs(dist - p.radius);
    if (band < 50 && dist > 1) {
      const ring = (1 - band / 50) * p.alpha * p.strength;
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

/**
 * Fast Bridson Poisson-disc blue-noise sampler in aspect-true metric space
 * [-aspect * 1.04, aspect * 1.04] x [-1.04, 1.04].
 * Guarantees isotropic, clump-free particle placement on every screen ratio.
 */
function generatePoissonPoints(
  minDist: number,
  maxPoints: number,
  aspect: number
): Float32Array {
  const halfX = Math.max(0.45, aspect) * 1.05;
  const halfY = 1.05;
  const width = halfX * 2;
  const height = halfY * 2;
  const cellSize = minDist / Math.SQRT2;
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));
  const grid = new Int32Array(cols * rows).fill(-1);

  const ptsX: number[] = [];
  const ptsY: number[] = [];
  const active: number[] = [];

  // Deterministic LCG so spacing is silky and reproducible
  let seed = 42019;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const addPoint = (x: number, y: number) => {
    const idx = ptsX.length;
    ptsX.push(x);
    ptsY.push(y);
    active.push(idx);
    const gx = Math.min(
      cols - 1,
      Math.max(0, Math.floor((x + halfX) / cellSize))
    );
    const gy = Math.min(
      rows - 1,
      Math.max(0, Math.floor((y + halfY) / cellSize))
    );
    grid[gy * cols + gx] = idx;
  };

  addPoint((rand() - 0.5) * 0.35 * halfX, (rand() - 0.5) * 0.35);

  const minDistSq = minDist * minDist;
  const tries = 20;

  while (active.length > 0 && ptsX.length < maxPoints) {
    const pickIdx = Math.floor(rand() * active.length);
    const baseIdx = active[pickIdx];
    const bx = ptsX[baseIdx];
    const by = ptsY[baseIdx];
    let placed = false;

    for (let k = 0; k < tries; k++) {
      const ang = rand() * Math.PI * 2;
      const rad = minDist * (1 + rand());
      const nx = bx + Math.cos(ang) * rad;
      const ny = by + Math.sin(ang) * rad;
      if (nx < -halfX || nx > halfX || ny < -halfY || ny > halfY) continue;

      const gx = Math.floor((nx + halfX) / cellSize);
      const gy = Math.floor((ny + halfY) / cellSize);
      let ok = true;

      for (
        let iy = Math.max(0, gy - 2);
        iy <= Math.min(rows - 1, gy + 2) && ok;
        iy++
      ) {
        for (
          let ix = Math.max(0, gx - 2);
          ix <= Math.min(cols - 1, gx + 2);
          ix++
        ) {
          const other = grid[iy * cols + ix];
          if (other === -1) continue;
          const dx = nx - ptsX[other];
          const dy = ny - ptsY[other];
          if (dx * dx + dy * dy < minDistSq) {
            ok = false;
            break;
          }
        }
      }

      if (ok) {
        addPoint(nx, ny);
        placed = true;
        break;
      }
    }

    if (!placed) {
      active[pickIdx] = active[active.length - 1];
      active.pop();
    }
  }

  // Pack [metricX, metricY, seed1, seed2] per particle
  const packed = new Float32Array(ptsX.length * 4);
  for (let i = 0; i < ptsX.length; i++) {
    packed[i * 4 + 0] = ptsX[i];
    packed[i * 4 + 1] = ptsY[i];
    packed[i * 4 + 2] = rand();
    packed[i * 4 + 3] = rand();
  }
  return packed;
}

const SIMPLEX_NOISE_GLSL = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aParticle;

uniform float uTime;
uniform float uAspect;
uniform float uPixelRatio;
uniform float uPointBase;
uniform vec2 uRingPos;
uniform float uRingRadius;
uniform vec2 uPulsePos;
uniform float uPulseRadius;
uniform float uPulseAlpha;

out vec2 vWorldPos;
out float vScale;
out float vEnergy;
out vec2 vSeed;

${SIMPLEX_NOISE_GLSL}

void main() {
  // aParticle.xy is already in isotropic aspect-corrected metric space
  vec2 posA = aParticle.xy;
  vSeed = aParticle.zw;

  vec2 ringA = vec2(uRingPos.x * uAspect, uRingPos.y);
  vec2 pulseA = vec2(uPulsePos.x * uAspect, uPulsePos.y);

  float t = uTime * 0.42;

  // Organic edge wobble around the ring radius
  float nEdge = snoise(vec3(posA * 0.85 + vec2(18.4, 72.9), t * 0.55));
  float dist = distance(posA, ringA);
  float distWobbled = distance(posA + nEdge * 0.032, ringA);

  float ringW1 = 0.24;
  float ringW2 = 0.085;

  // Wide glowing outer orbital envelope + sharp inner crest + calm interior bloom
  float halo = smoothstep(uRingRadius - ringW1 * 1.9, uRingRadius, dist)
             - smoothstep(uRingRadius, uRingRadius + ringW1, distWobbled);
  float crest = smoothstep(uRingRadius - ringW2 * 1.9, uRingRadius, dist)
              - smoothstep(uRingRadius, uRingRadius + ringW2, distWobbled);
  float inner = smoothstep(uRingRadius + ringW2, uRingRadius * 0.35, dist);

  float intensity = pow(max(0.0, halo), 1.65) * 0.95
                  + pow(max(0.0, crest), 2.4) * 1.65
                  + inner * 0.28;

  // Soft ambient noise clouds so distant edges breathe subtly without cluttering copy
  float nCloud = snoise(vec3(posA * 1.35 + vec2(11.2, 43.7), t * 0.32));
  intensity += pow(clamp((nCloud + 0.55) * 0.52, 0.0, 1.0), 2.3) * 0.48;

  // Radial click / tap / game shockwave pulse
  float pDist = distance(posA, pulseA);
  float pBand = max(0.0, 1.0 - abs(pDist - uPulseRadius) / 0.16) * uPulseAlpha;
  intensity += pBand * 1.45;

  // Multi-octave organic flow displacement
  float n1 = snoise(vec3(posA * 2.1 + vec2(88.4, 32.4), t * 0.3));
  float n2 = snoise(vec3(posA * 2.1 + vec2(50.9, 120.9), t * 0.3));
  float n3 = snoise(vec3(posA * 7.5 + vec2(18.4, 72.9), t * 0.48));
  float n4 = snoise(vec3(posA * 7.5 + vec2(50.9, 120.9), t * 0.48));

  vec2 disp = vec2(n1, n2) * 0.032 + vec2(n3, n4) * 0.008;

  // Gentle breathing wave
  disp.x += sin(posA.x * 7.0 + t * 2.6) * 0.01 * clamp(dist, 0.0, 1.0);
  disp.y += cos(posA.y * 7.0 + t * 2.1) * 0.01 * clamp(dist, 0.0, 1.0);

  // Subtle outward radial displacement along ring crest & shockwave
  vec2 dirFromRing = dist > 0.001 ? (posA - ringA) / dist : vec2(0.0);
  disp += dirFromRing * (pow(max(0.0, crest), 0.85) * 0.045);

  vec2 dirFromPulse = pDist > 0.001 ? (posA - pulseA) / pDist : vec2(0.0);
  disp += dirFromPulse * (pBand * 0.055);

  vec2 finalA = posA + disp;
  vec2 ndc = vec2(finalA.x / uAspect, finalA.y);

  vWorldPos = finalA;
  vScale = clamp(intensity, 0.0, 1.85);
  vEnergy = clamp(crest * 1.2 + pBand + halo * 0.5, 0.0, 1.0);

  gl_Position = vec4(ndc, 0.0, 1.0);
  float sizePx = (0.35 + vScale * 0.92) * uPointBase * uPixelRatio;
  gl_PointSize = clamp(sizePx, 2.0, 26.0 * uPixelRatio);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 vWorldPos;
in float vScale;
in float vEnergy;
in vec2 vSeed;

uniform float uTime;
uniform float uAspect;
uniform vec2 uRingPos;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uInkColor;
uniform float uOpacityScale;

out vec4 outColor;

${SIMPLEX_NOISE_GLSL}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec2 rotate2d(vec2 v, float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, s, -s, c) * v;
}

void main() {
  // Smooth visibility threshold so far-away capsules vanish cleanly over copy
  float vis = smoothstep(0.16, 0.56, vScale);
  if (vis < 0.01) discard;

  vec2 ringA = vec2(uRingPos.x * uAspect, uRingPos.y);
  float noiseAng = snoise(vec3(vWorldPos * 3.4 + vec2(18.4, 72.9), uTime * 0.35));
  float radialAngle = atan(vWorldPos.y - ringA.y, vWorldPos.x - ringA.x);

  vec2 uv = gl_PointCoord - vec2(0.5);
  uv.y = -uv.y;
  uv = rotate2d(uv, -radialAngle + noiseAng * 0.45);

  // Sub-pixel anti-aliased slender pill-capsule geometry
  float d = sdRoundBox(uv, vec2(0.42, 0.112), 0.112);
  float capsule = smoothstep(0.08, -0.025, d);
  if (capsule < 0.01) discard;

  // Smooth 3-stop spatial color wave: Signal Vermilion -> Deep Pine -> Warm Brass
  float nCol = snoise(vec3(vWorldPos * 1.15 + vec2(74.6, 91.5), uTime * 0.2));
  float p = smoothstep(0.06, 0.94, (nCol + 1.0) * 0.5);
  float split = 0.58;
  vec3 brandCol = p < split
    ? mix(uColor1, uColor2, p / split)
    : mix(uColor2, uColor3, (p - split) / (1.0 - split));

  // Blend quietly from archival ink at low energy to vibrant Vernier accents in the halo
  vec3 col = mix(uInkColor, brandCol, smoothstep(0.06, 0.58, vEnergy + p * 0.28));

  float alpha = capsule * vis * (0.2 + vEnergy * 0.48) * uOpacityScale;
  outColor = vec4(col, clamp(alpha, 0.0, 0.72));
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function mountFallback2D(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let rafId = 0;
  let time = 0;
  let lastFrame = 0;

  const isMobile = () => width < 768;
  let points = generatePoissonPoints(
    isMobile() ? 0.13 : 0.11,
    isMobile() ? 240 : 480,
    width / Math.max(1, height)
  );
  const ring = { x: 0, y: 0, tx: 0, ty: 0 };
  let pointerActive = false;

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    points = generatePoissonPoints(
      isMobile() ? 0.13 : 0.11,
      isMobile() ? 240 : 480,
      width / Math.max(1, height)
    );
    if (motionQuery.matches) draw(0);
  };

  const draw = (dt: number) => {
    time += dt;
    if (!pointerActive) {
      ring.tx = Math.sin(time * 0.36) * 0.42;
      ring.ty = Math.cos(time * 0.29) * 0.28;
    }
    ring.x += (ring.tx - ring.x) * 0.04;
    ring.y += (ring.ty - ring.y) * 0.04;

    ctx.clearRect(0, 0, width, height);
    const aspect = width / Math.max(1, height);
    const rx = (ring.x * 0.5 + 0.5) * width;
    const ry = (0.5 - ring.y * 0.5) * height;
    const radius =
      Math.min(width, height) * (0.24 + Math.sin(time * 0.9) * 0.03);

    const count = points.length / 4;
    for (let i = 0; i < count; i++) {
      const px = ((points[i * 4] / aspect) * 0.5 + 0.5) * width;
      const py = (0.5 - points[i * 4 + 1] * 0.5) * height;
      const dx = px - rx;
      const dy = py - ry;
      const dist = Math.hypot(dx, dy);
      const band = Math.max(0, 1 - Math.abs(dist - radius) / (radius * 0.85));
      if (band < 0.08) continue;

      const angle = Math.atan2(dy, dx);
      const len = 4 + band * 7;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.roundRect(-len / 2, -1.3, len, 2.6, 1.3);
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(230, 59, 30, ${(band * 0.52).toFixed(3)})`
          : i % 3 === 1
            ? `rgba(22, 74, 65, ${(band * 0.44).toFixed(3)})`
            : `rgba(201, 138, 30, ${(band * 0.42).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    const elapsed = now - lastFrame;
    if (elapsed < 28) return;
    lastFrame = now;
    draw(Math.min(0.05, elapsed / 1000));
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointerActive = true;
    ring.tx = (e.clientX / width) * 2 - 1;
    ring.ty = 1 - (e.clientY / height) * 2;
  };
  const onDown = (e: PointerEvent) => {
    ring.tx = (e.clientX / width) * 2 - 1;
    ring.ty = 1 - (e.clientY / height) * 2;
  };
  const onLeave = () => {
    pointerActive = false;
  };

  resize();
  if (!motionQuery.matches) {
    lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerleave', onLeave, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerleave', onLeave);
  };
}

export function mountAtelierField(canvas: HTMLCanvasElement): () => void {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });

  if (!gl) {
    return mountFallback2D(canvas);
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    return mountFallback2D(canvas);
  }

  const program = gl.createProgram();
  if (!program) return mountFallback2D(canvas);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return mountFallback2D(canvas);
  }

  const uTime = gl.getUniformLocation(program, 'uTime');
  const uAspect = gl.getUniformLocation(program, 'uAspect');
  const uPixelRatio = gl.getUniformLocation(program, 'uPixelRatio');
  const uPointBase = gl.getUniformLocation(program, 'uPointBase');
  const uRingPos = gl.getUniformLocation(program, 'uRingPos');
  const uRingRadius = gl.getUniformLocation(program, 'uRingRadius');
  const uPulsePos = gl.getUniformLocation(program, 'uPulsePos');
  const uPulseRadius = gl.getUniformLocation(program, 'uPulseRadius');
  const uPulseAlpha = gl.getUniformLocation(program, 'uPulseAlpha');
  const uColor1 = gl.getUniformLocation(program, 'uColor1');
  const uColor2 = gl.getUniformLocation(program, 'uColor2');
  const uColor3 = gl.getUniformLocation(program, 'uColor3');
  const uInkColor = gl.getUniformLocation(program, 'uInkColor');
  const uOpacityScale = gl.getUniformLocation(program, 'uOpacityScale');

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopHover = window.matchMedia('(any-hover: hover)');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = 1;
  let particleCount = 0;
  let rafId = 0;
  let time = 0;
  let lastFrame = 0;

  const ringPos = { x: 0.14, y: 0.08 };
  const targetPos = { x: 0.14, y: 0.08 };
  let pointerActive = false;
  let touchHoldUntil = 0;

  const pulse = { x: 0, y: 0, radius: 0, alpha: 0 };

  const rebuildGeometry = () => {
    const mobile = width <= 768;
    const aspect = width / Math.max(1, height);
    const minDist = mobile ? 0.04 : 0.039;
    const maxPts = mobile ? 1500 : 4200;
    const data = generatePoissonPoints(minDist, maxPts, aspect);
    particleCount = data.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const mobile = width <= 768;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    rebuildGeometry();
    if (motionQuery.matches) render(0);
  };

  const triggerPulse = (clientX: number, clientY: number, strength = 1) => {
    const nx = (clientX / Math.max(1, width)) * 2 - 1;
    const ny = 1 - (clientY / Math.max(1, height)) * 2;
    pulse.x = nx;
    pulse.y = ny;
    pulse.radius = 0.04;
    pulse.alpha = Math.min(1.2, 0.85 * strength);
  };

  const render = (dt: number) => {
    time += dt;
    const now = performance.now();

    if (!pointerActive && now > touchHoldUntil) {
      // Calm organic figure-8 drift when idle (keeps mobile alive without hover!)
      targetPos.x =
        Math.sin(time * 0.34 + 0.6) * 0.44 + Math.cos(time * 0.19) * 0.14;
      targetPos.y = Math.cos(time * 0.27) * 0.32 + Math.sin(time * 0.41) * 0.1;
    }

    const follow = pointerActive ? 0.045 : now <= touchHoldUntil ? 0.07 : 0.018;
    ringPos.x += (targetPos.x - ringPos.x) * follow;
    ringPos.y += (targetPos.y - ringPos.y) * follow;

    if (pulse.alpha > 0.005) {
      pulse.radius += dt * 1.15;
      pulse.alpha *= Math.pow(0.24, dt);
    } else {
      pulse.alpha = 0;
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(program);
    gl.bindVertexArray(vao);

    const aspect = width / Math.max(1, height);
    const mobile = width <= 768;
    const baseRadius = Math.min(mobile ? 0.34 : 0.44, aspect * 0.72);
    const ringRadius =
      baseRadius +
      Math.sin(time * 0.85) * 0.045 +
      Math.cos(time * 1.65) * 0.022;

    gl.uniform1f(uTime, time);
    gl.uniform1f(uAspect, aspect);
    gl.uniform1f(uPixelRatio, dpr);
    gl.uniform1f(uPointBase, mobile ? 9.0 : 10.2);
    gl.uniform2f(uRingPos, ringPos.x, ringPos.y);
    gl.uniform1f(uRingRadius, ringRadius);
    gl.uniform2f(uPulsePos, pulse.x, pulse.y);
    gl.uniform1f(uPulseRadius, pulse.radius);
    gl.uniform1f(uPulseAlpha, pulse.alpha);

    // Vernier 3-stop palette: Signal Vermilion, Deep Pine, Warm Brass + Archival Ink
    gl.uniform3f(uColor1, 230 / 255, 59 / 255, 30 / 255);
    gl.uniform3f(uColor2, 22 / 255, 74 / 255, 65 / 255);
    gl.uniform3f(uColor3, 201 / 255, 138 / 255, 30 / 255);
    gl.uniform3f(uInkColor, 22 / 255, 20 / 255, 18 / 255);
    gl.uniform1f(uOpacityScale, mobile ? 0.62 : 1.0);

    gl.drawArrays(gl.POINTS, 0, particleCount);
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    const minInterval = width <= 768 ? 1000 / 38 : 1000 / 60;
    const elapsed = now - lastFrame;
    if (elapsed < minInterval) return;
    lastFrame = now;
    render(Math.min(0.05, elapsed / 1000));
  };

  const start = () => {
    if (motionQuery.matches) {
      render(0);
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
    if (!desktopHover.matches || e.pointerType === 'touch') return;
    pointerActive = true;
    targetPos.x = (e.clientX / Math.max(1, width)) * 2 - 1;
    targetPos.y = 1 - (e.clientY / Math.max(1, height)) * 2;
  };

  const onPointerDown = (e: PointerEvent) => {
    // Tactile tap response on mobile & desktop clicks
    targetPos.x = (e.clientX / Math.max(1, width)) * 2 - 1;
    targetPos.y = 1 - (e.clientY / Math.max(1, height)) * 2;
    if (e.pointerType === 'touch') {
      touchHoldUntil = performance.now() + 2600;
    }
    triggerPulse(e.clientX, e.clientY, 0.9);
  };

  const onPointerLeave = () => {
    pointerActive = false;
  };

  const onPulseEvent = (e: Event) => {
    const detail = (
      e as CustomEvent<{ x?: number; y?: number; strength?: number }>
    ).detail;
    const px = detail?.x ?? width * 0.5;
    const py = detail?.y ?? height * 0.4;
    targetPos.x = (px / Math.max(1, width)) * 2 - 1;
    targetPos.y = 1 - (py / Math.max(1, height)) * 2;
    touchHoldUntil = performance.now() + 1800;
    triggerPulse(px, py, detail?.strength ?? 1.1);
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
    resizeTimer = setTimeout(resize, 150);
  };

  resize();
  start();

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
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
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
    window.removeEventListener('atelier:pulse', onPulseEvent);
    document.removeEventListener('visibilitychange', onVisibility);
    motionQuery.removeEventListener('change', onMotionChange);
    gl.deleteBuffer(vbo);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
  };
}
