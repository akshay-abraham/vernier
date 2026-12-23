import { FrameClock } from './frame-clock';
// The simulation uses a floating point framebuffer when available, a stateless
// WebGL shader otherwise, and Canvas 2D on browsers without WebGL2.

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
 * Pure field-response sample helper retained for deterministic unit testing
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

// Visible vertical half-height matching PerspectiveCamera(40deg, z=3.1) / scale(5)
const VIEW_HALF_H = 0.2257;

/**
 * Bridson Poisson-disc blue-noise sampler directly in frustum world units
 * [-halfX, +halfX] x [-halfY, +halfY] with generous overscan so billowing
 * particles never expose bare edges as they swim across the viewport.
 */
function generatePoissonPoints(
  minDist: number,
  maxPoints: number,
  aspect: number
): Float32Array {
  const overscan = 1.32;
  const halfY = VIEW_HALF_H * overscan;
  const halfX = Math.max(0.45, aspect) * VIEW_HALF_H * overscan;
  const width = halfX * 2;
  const height = halfY * 2;
  const cellSize = minDist / Math.SQRT2;
  const cols = Math.max(1, Math.ceil(width / cellSize));
  const rows = Math.max(1, Math.ceil(height / cellSize));
  const grid = new Int32Array(cols * rows).fill(-1);

  const ptsX: number[] = [];
  const ptsY: number[] = [];
  const active: number[] = [];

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

  addPoint((rand() - 0.5) * halfX * 0.4, (rand() - 0.5) * halfY * 0.4);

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

const SIM_VS_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

// 1:1 Ping-Pong FBO Simulation in exact H = 0.2257 frustum space
// Channel layout: outState = vec4(finalPos.x, finalPos.y, scale, velocity)
const SIM_FS_SRC = `#version 300 es
precision highp float;

uniform sampler2D uPrevState;
uniform sampler2D uRefPos;
uniform vec2 uRingPos;
uniform float uTime;
uniform float uRingRadius;
uniform float uRingWidth;
uniform float uRingWidth2;
uniform float uRingDisplacement;
uniform vec2 uRipplePos;
uniform float uRippleRadius;
uniform float uRippleAlpha;
uniform int uFirstFrame;
uniform float uStep;

out vec4 outState;

${SIMPLEX_NOISE_GLSL}

void main() {
  ivec2 coord = ivec2(gl_FragCoord.xy);
  vec2 refPos = texelFetch(uRefPos, coord, 0).xy;
  vec4 pFrame = uFirstFrame == 1
    ? vec4(refPos, 0.0, 0.0)
    : texelFetch(uPrevState, coord, 0);

  float scale = pFrame.z;
  float velocity = pFrame.w;
  float time = uTime * 0.5;
  vec2 curentPos = refPos;

  // uStep is elapsed time in reference 60 Hz frames.
  float retention = pow(0.8, uStep);

  float dist = distance(curentPos, uRingPos);
  float noise0 = snoise(vec3(curentPos * 0.2 + vec2(18.4924, 72.9744), time * 0.5));
  float dist1 = distance(curentPos + (noise0 * 0.005), uRingPos);

  float t = smoothstep(uRingRadius - (uRingWidth * 2.0), uRingRadius, dist)
          - smoothstep(uRingRadius, uRingRadius + uRingWidth, dist1);
  float t2 = smoothstep(uRingRadius - (uRingWidth2 * 2.0), uRingRadius, dist)
           - smoothstep(uRingRadius, uRingRadius + uRingWidth2, dist1);
  float t3 = 1.0 - smoothstep(uRingRadius, uRingRadius + uRingWidth2, dist);

  t = pow(max(0.0, t), 2.0);
  t2 = pow(max(0.0, t2), 3.0);

  t += t2 * 3.0;
  t += t3 * 0.4;
  t += snoise(vec3(curentPos * 30.0 + vec2(11.4924, 12.9744), time * 0.5)) * t3 * 0.5;

  // Broad slow rolling ambient cloud across the whole viewport
  float nS = snoise(vec3(curentPos * 2.0 + vec2(18.4924, 72.9744), time * 0.5));
  t += pow(max(0.0, (nS + 1.32) * 0.5), 2.2) * 0.48;

  // Calm harmonic tap / game pulse ring (optional, never fires on UI buttons)
  float rDist = distance(curentPos, uRipplePos);
  float rBand = max(0.0, 1.0 - abs(rDist - uRippleRadius) / 0.045) * uRippleAlpha;
  t += rBand * 1.4;

  // Mid-scale billowing ocean flow (13%+ screen half-height travel!)
  float noise1 = snoise(vec3(curentPos * 4.0 + vec2(88.494, 32.4397), time * 0.35));
  float noise2 = snoise(vec3(curentPos * 4.0 + vec2(50.904, 120.947), time * 0.35));

  // Fine turbulent flutter
  float noise3 = snoise(vec3(curentPos * 20.0 + vec2(18.4924, 72.9744), time * 0.5));
  float noise4 = snoise(vec3(curentPos * 20.0 + vec2(50.904, 120.947), time * 0.5));

  // Stable depth lanes use the existing noise samples and no additional texture reads.
  float depth = floor(fract(dot(refPos, vec2(41.7, 73.1))) * 3.0) - 1.0;
  float phase = time * 0.72 + depth * 2.094;
  vec2 current = vec2(sin(refPos.y * 13.0 + phase), cos(refPos.x * 11.0 - phase));
  vec2 disp = vec2(noise1, noise2) * (0.03 + depth * 0.004);
  disp += current * (0.0035 + depth * 0.001);
  t *= 1.0 + depth * 0.075 + 0.045 * sin(phase + refPos.x * 7.0);
  disp += vec2(noise3, noise4) * 0.005;

  // Living sinusoidal cross-wave
  disp.x += sin((refPos.x * 20.0) + (time * 4.0)) * 0.02 * clamp(dist * 3.2, 0.0, 1.0);
  disp.y += cos((refPos.y * 20.0) + (time * 3.0)) * 0.02 * clamp(dist * 3.2, 0.0, 1.0);

  // A travelling wave nudges the capsules locally without shifting the whole orbit.
  disp += (refPos - uRipplePos) * (0.006 * rBand / max(0.025, rDist));

  // Viscous elastic radial surge along the sharp ring crest
  vec2 surge = (curentPos + disp - uRingPos) * pow(max(0.0, t2), 0.75) * uRingDisplacement;

  // Spring-lagged scale & velocity (creates hypnotic trailing wake)
  float scaleDiff = max(0.0, t) - scale;
  scale += scaleDiff * (1.0 - retention);

  // Preserve the original 60 Hz equilibrium: offset = disp + surge/4 + offset/5.
  // Elapsed time changes convergence only, never the target displacement.
  vec2 target = refPos + (disp + surge * 0.25) / 0.8;
  vec2 finalPos = mix(target, pFrame.xy, pow(0.2, uStep));

  velocity = mix(scale * 0.5, velocity, pow(0.5, uStep));

  outState = vec4(finalPos, scale, velocity);
}
`;

// FBO-driven point render vertex shader
const FBO_RENDER_VS_SRC = `#version 300 es
precision highp float;

uniform sampler2D uState;
uniform float uAspect;
uniform float uPixelRatio;
uniform float uParticleScale;

out vec2 vLocalPos;
out float vScale;
out float vVelocity;

void main() {
  ivec2 coord = ivec2(gl_VertexID & 127, gl_VertexID >> 7);
  vec4 st = texelFetch(uState, coord, 0);

  vLocalPos = st.xy;
  vScale = st.z;
  vVelocity = st.w;

  vec2 ndc = vec2(st.x / (${VIEW_HALF_H} * uAspect), st.y / ${VIEW_HALF_H});
  gl_Position = vec4(ndc, 0.0, 1.0);
  // Zero artificial floor: particles surge from invisible pinpricks to bold sweeping capsules!
  gl_PointSize = clamp(vScale * 7.2 * (uPixelRatio * 0.5) * uParticleScale, 0.0, 26.0 * uPixelRatio);
}
`;

// Stateless fallback WebGL2 vertex shader (used only when RGBA16F FBO is unavailable)
const DIRECT_VS_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aParticle;

uniform vec2 uRingPos;
uniform float uTime;
uniform float uAspect;
uniform float uPixelRatio;
uniform float uParticleScale;
uniform float uRingRadius;
uniform float uRingWidth;
uniform float uRingWidth2;
uniform float uRingDisplacement;

out vec2 vLocalPos;
out float vScale;
out float vVelocity;

${SIMPLEX_NOISE_GLSL}

void main() {
  vec2 refPos = aParticle.xy;
  float time = uTime * 0.5;
  float dist = distance(refPos, uRingPos);
  float noise0 = snoise(vec3(refPos * 0.2 + vec2(18.4924, 72.9744), time * 0.5));
  float dist1 = distance(refPos + (noise0 * 0.005), uRingPos);

  float t = smoothstep(uRingRadius - (uRingWidth * 2.0), uRingRadius, dist)
          - smoothstep(uRingRadius, uRingRadius + uRingWidth, dist1);
  float t2 = smoothstep(uRingRadius - (uRingWidth2 * 2.0), uRingRadius, dist)
           - smoothstep(uRingRadius, uRingRadius + uRingWidth2, dist1);
  float t3 = 1.0 - smoothstep(uRingRadius, uRingRadius + uRingWidth2, dist);

  t = pow(max(0.0, t), 2.0) + pow(max(0.0, t2), 3.0) * 3.0 + t3 * 0.4;
  float nS = snoise(vec3(refPos * 2.0 + vec2(18.4924, 72.9744), time * 0.5));
  t += pow(max(0.0, (nS + 1.32) * 0.5), 2.2) * 0.48;

  float noise1 = snoise(vec3(refPos * 4.0 + vec2(88.494, 32.4397), time * 0.35));
  float noise2 = snoise(vec3(refPos * 4.0 + vec2(50.904, 120.947), time * 0.35));
  // Stable depth lanes use the existing noise samples and no additional texture reads.
  float depth = floor(fract(dot(refPos, vec2(41.7, 73.1))) * 3.0) - 1.0;
  float phase = time * 0.72 + depth * 2.094;
  vec2 current = vec2(sin(refPos.y * 13.0 + phase), cos(refPos.x * 11.0 - phase));
  vec2 disp = vec2(noise1, noise2) * (0.03 + depth * 0.004);
  disp += current * (0.0035 + depth * 0.001);
  t *= 1.0 + depth * 0.075 + 0.045 * sin(phase + refPos.x * 7.0);
  disp.x += sin((refPos.x * 20.0) + (time * 4.0)) * 0.02 * clamp(dist * 3.2, 0.0, 1.0);
  disp.y += cos((refPos.y * 20.0) + (time * 3.0)) * 0.02 * clamp(dist * 3.2, 0.0, 1.0);
  disp -= (uRingPos - (refPos + disp)) * pow(max(0.0, t2), 0.75) * uRingDisplacement * 0.35;

  vec2 finalPos = refPos + disp;
  vLocalPos = finalPos;
  vScale = max(0.0, t);
  vVelocity = vScale * 0.5;

  vec2 ndc = vec2(finalPos.x / (${VIEW_HALF_H} * uAspect), finalPos.y / ${VIEW_HALF_H});
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = clamp(vScale * 7.2 * (uPixelRatio * 0.5) * uParticleScale, 0.0, 26.0 * uPixelRatio);
}
`;

// Razor-sharp Vernier capsule fragment shader with murmuration twist & vibrant depth
const CAPSULE_FS_SRC = `#version 300 es
precision highp float;

in vec2 vLocalPos;
in float vScale;
in float vVelocity;

uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec2 uRingPos;
uniform float uTime;
uniform float uAlpha;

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
  // Crisp threshold: quiet zones dissolve completely into archival paper!
  float vis = smoothstep(0.14, 0.28, vScale);
  if (vis < 0.01) discard;

  // High-frequency murmuration swirl + radial alignment from orbital ring
  float noiseAngle = snoise(vec3(vLocalPos * 10.0 + vec2(18.4924, 72.9744), uTime * 0.85));
  float noiseColor = snoise(vec3(vLocalPos * 2.2 + vec2(74.664, 91.556), uTime * 0.5));
  noiseColor = (noiseColor + 1.0) * 0.5;

  float angle = atan(vLocalPos.y - uRingPos.y, vLocalPos.x - uRingPos.x);

  vec2 uv = gl_PointCoord - vec2(0.5);
  uv.y = -uv.y;
  uv = rotate2d(uv, -angle + (noiseAngle * 0.5));

  float rounded = sdRoundBox(uv, vec2(0.46, 0.175), 0.175);
  rounded = 1.0 - smoothstep(0.0, 0.1, rounded);
  float a = uAlpha * rounded * vis;
  if (a < 0.01) discard;

  // Vivid 3-stop flowing chromatic wave: Signal Vermilion -> Solar Brass -> Pine Teal
  float h = 0.62;
  float progress = smoothstep(0.0, 0.78, pow(max(0.0, noiseColor), 1.55));
  vec3 col = progress < h
    ? mix(uColor1, uColor2, progress / h)
    : mix(uColor2, uColor3, (progress - h) / (1.0 - h));

  // Richer deeper chromatic tone when slow, electric vibrant brightness on the surging crest
  float velTone = clamp(0.58 + vVelocity * 0.52, 0.58, 1.08);
  col = clamp(col * velTone, 0.0, 1.0);

  outColor = vec4(col, clamp(a, 0.0, 0.94));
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

function linkProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="tab"], [data-no-field-tap]'
    )
  );
}

// Smooth value noise for organic autonomous wandering (identical role to Simple1DNoise)
function smoothWander1D(x: number): number {
  return (
    Math.sin(x * 0.73) * 0.52 +
    Math.sin(x * 1.41 + 1.3) * 0.31 +
    Math.cos(x * 0.39 + 2.7) * 0.17
  );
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
  const clock = new FrameClock();

  const isMobile = () => width < 768;
  let points: ReturnType<typeof generatePoissonPoints>;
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
      isMobile() ? 0.022 : 0.019,
      isMobile() ? 320 : 620,
      width / Math.max(1, height)
    );
    if (motionQuery.matches) draw(0);
  };

  const draw = (dt: number) => {
    time += dt;
    const aspect = width / Math.max(1, height);
    const wx = smoothWander1D(time * 0.55 + 9.4) * VIEW_HALF_H * aspect * 0.55;
    const wy = smoothWander1D(time * 0.62 + 2.1) * VIEW_HALF_H * 0.45;
    const goalX = pointerActive ? ring.tx * 0.72 + wx * 0.25 : wx;
    const goalY = pointerActive ? ring.ty * 0.72 + wy * 0.25 : wy;
    ring.x += (goalX - ring.x) * 0.03;
    ring.y += (goalY - ring.y) * 0.03;

    // Keep motion in sync while the opaque entrance shutter covers the field.
    if (
      document.documentElement.dataset.vernierBoot === 'armed' &&
      !motionQuery.matches
    )
      return;
    ctx.clearRect(0, 0, width, height);
    const ringRadius =
      0.175 + Math.sin(time) * 0.03 + Math.cos(time * 3) * 0.02;

    const count = points.length / 4;
    for (let i = 0; i < count; i++) {
      const rx = points[i * 4];
      const ry = points[i * 4 + 1];
      const dx = rx - ring.x;
      const dy = ry - ring.y;
      const dist = Math.hypot(dx, dy);
      const band = Math.max(0, 1 - Math.abs(dist - ringRadius) / 0.11);
      const strength = Math.pow(band, 1.6);
      if (strength < 0.14) continue;

      const px = ((rx / (VIEW_HALF_H * aspect)) * 0.5 + 0.5) * width;
      const py = (0.5 - (ry / VIEW_HALF_H) * 0.5) * height;
      const angle = Math.atan2(-dy, dx);
      const len = 3 + strength * 11;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.roundRect(-len / 2, -1.6, len, 3.2, 1.6);
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(230, 59, 30, ${(strength * 0.85).toFixed(3)})`
          : i % 3 === 1
            ? `rgba(217, 155, 38, ${(strength * 0.8).toFixed(3)})`
            : `rgba(22, 94, 81, ${(strength * 0.78).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    const dt = clock.step(now, 30);
    if (dt) draw(dt);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pointerActive = true;
    const aspect = width / Math.max(1, height);
    ring.tx = ((e.clientX / width) * 2 - 1) * VIEW_HALF_H * aspect;
    ring.ty = (1 - (e.clientY / height) * 2) * VIEW_HALF_H;
  };
  const onLeave = () => {
    pointerActive = false;
  };

  const syncMotion = () => {
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (motionQuery.matches) return draw(0);
    clock.reset(performance.now());
    rafId = requestAnimationFrame(loop);
  };
  resize();
  if (!motionQuery.matches) syncMotion();
  motionQuery.addEventListener('change', syncMotion);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerleave', onLeave, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    motionQuery.removeEventListener('change', syncMotion);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerleave', onLeave);
  };
}

export function mountAtelierField(canvas: HTMLCanvasElement): () => void {
  let dispose = createField(canvas);
  const onLost = (event: Event) => {
    event.preventDefault();
    dispose();
    dispose = () => {};
  };
  const onRestored = () => {
    dispose = createField(canvas);
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  return () => {
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    dispose();
  };
}

function createField(canvas: HTMLCanvasElement): () => void {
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

  const TEX_W = 128;
  const TEX_H = 64;
  const MAX_SLOTS = TEX_W * TEX_H;

  const hasFloatFbo = Boolean(
    gl.getExtension('EXT_color_buffer_float') ||
    gl.getExtension('EXT_color_buffer_half_float')
  );

  const simProgram = hasFloatFbo
    ? linkProgram(gl, SIM_VS_SRC, SIM_FS_SRC)
    : null;
  const fboRenderProgram = simProgram
    ? linkProgram(gl, FBO_RENDER_VS_SRC, CAPSULE_FS_SRC)
    : null;
  const useFbo = Boolean(simProgram && fboRenderProgram);
  const directProgram = useFbo
    ? null
    : linkProgram(gl, DIRECT_VS_SRC, CAPSULE_FS_SRC);

  if (!useFbo && !directProgram) {
    return mountFallback2D(canvas);
  }

  const createStateTex = (): WebGLTexture | null => {
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      TEX_W,
      TEX_H,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null
    );
    return tex;
  };

  let refTex: WebGLTexture | null = null;
  let stateTexA: WebGLTexture | null = null;
  let stateTexB: WebGLTexture | null = null;
  let fbA: WebGLFramebuffer | null = null;
  let fbB: WebGLFramebuffer | null = null;
  let emptyVao: WebGLVertexArrayObject | null = null;
  let directVao: WebGLVertexArrayObject | null = null;
  let directVbo: WebGLBuffer | null = null;
  let fboReady = false;

  if (useFbo) {
    refTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, refTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      TEX_W,
      TEX_H,
      0,
      gl.RGBA,
      gl.FLOAT,
      new Float32Array(MAX_SLOTS * 4)
    );

    stateTexA = createStateTex();
    stateTexB = createStateTex();
    fbA = gl.createFramebuffer();
    fbB = gl.createFramebuffer();
    emptyVao = gl.createVertexArray();

    if (fbA && stateTexA && fbB && stateTexB) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbA);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        stateTexA,
        0
      );
      const statusA = gl.checkFramebufferStatus(gl.FRAMEBUFFER);

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbB);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        stateTexB,
        0
      );
      const statusB = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      fboReady =
        statusA === gl.FRAMEBUFFER_COMPLETE &&
        statusB === gl.FRAMEBUFFER_COMPLETE;
    }
  }

  const activeDirectProgram = fboReady
    ? null
    : (directProgram ?? linkProgram(gl, DIRECT_VS_SRC, CAPSULE_FS_SRC));

  if (!fboReady) {
    if (!activeDirectProgram) return mountFallback2D(canvas);
    directVao = gl.createVertexArray();
    directVbo = gl.createBuffer();
    gl.bindVertexArray(directVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, directVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  }

  const simLoc =
    fboReady && simProgram
      ? {
          uPrevState: gl.getUniformLocation(simProgram, 'uPrevState'),
          uRefPos: gl.getUniformLocation(simProgram, 'uRefPos'),
          uRingPos: gl.getUniformLocation(simProgram, 'uRingPos'),
          uTime: gl.getUniformLocation(simProgram, 'uTime'),
          uRingRadius: gl.getUniformLocation(simProgram, 'uRingRadius'),
          uRingWidth: gl.getUniformLocation(simProgram, 'uRingWidth'),
          uRingWidth2: gl.getUniformLocation(simProgram, 'uRingWidth2'),
          uRingDisplacement: gl.getUniformLocation(
            simProgram,
            'uRingDisplacement'
          ),
          uRipplePos: gl.getUniformLocation(simProgram, 'uRipplePos'),
          uRippleRadius: gl.getUniformLocation(simProgram, 'uRippleRadius'),
          uRippleAlpha: gl.getUniformLocation(simProgram, 'uRippleAlpha'),
          uFirstFrame: gl.getUniformLocation(simProgram, 'uFirstFrame'),
          uStep: gl.getUniformLocation(simProgram, 'uStep'),
        }
      : null;

  const renProg = fboReady ? fboRenderProgram! : activeDirectProgram!;
  const renLoc = {
    uState: gl.getUniformLocation(renProg, 'uState'),
    uTime: gl.getUniformLocation(renProg, 'uTime'),
    uAspect: gl.getUniformLocation(renProg, 'uAspect'),
    uPixelRatio: gl.getUniformLocation(renProg, 'uPixelRatio'),
    uParticleScale: gl.getUniformLocation(renProg, 'uParticleScale'),
    uRingPos: gl.getUniformLocation(renProg, 'uRingPos'),
    uRingRadius: gl.getUniformLocation(renProg, 'uRingRadius'),
    uRingWidth: gl.getUniformLocation(renProg, 'uRingWidth'),
    uRingWidth2: gl.getUniformLocation(renProg, 'uRingWidth2'),
    uRingDisplacement: gl.getUniformLocation(renProg, 'uRingDisplacement'),
    uColor1: gl.getUniformLocation(renProg, 'uColor1'),
    uColor2: gl.getUniformLocation(renProg, 'uColor2'),
    uColor3: gl.getUniformLocation(renProg, 'uColor3'),
    uAlpha: gl.getUniformLocation(renProg, 'uAlpha'),
  };

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopHover = window.matchMedia('(any-hover: hover)');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = 1;
  let particleCount = 0;
  let rafId = 0;
  let time = 0;
  const clock = new FrameClock();
  let ping = 0;
  let firstFrame = 1;

  // Ring & pointer coordinates directly in H = 0.2257 frustum space
  const ringPos = { x: 0.02, y: 0.01 };
  const cursorWorld = { x: 0, y: 0 };
  const tapWorld = { x: 0, y: 0 };
  let pointerActive = false;
  let tapWeight = 0;

  const ripple = { x: 0, y: 0, radius: 0, alpha: 0 };

  // Program uniforms persist across draws until the context is recreated.
  if (fboReady && simProgram && simLoc) {
    gl.useProgram(simProgram);
    gl.uniform1i(simLoc.uPrevState, 0);
    gl.uniform1i(simLoc.uRefPos, 1);
  }
  gl.useProgram(renProg);
  if (fboReady) gl.uniform1i(renLoc.uState, 0);
  // Authentic Vernier 3-stop brand pigments: Signal Vermilion (#E63B1E) -> Warm Brass (#D99B26) -> Deep Pine (#165E51)
  gl.uniform3f(renLoc.uColor1, 230 / 255, 59 / 255, 30 / 255);
  gl.uniform3f(renLoc.uColor2, 217 / 255, 155 / 255, 38 / 255);
  gl.uniform3f(renLoc.uColor3, 22 / 255, 94 / 255, 81 / 255);

  const rebuildGeometry = () => {
    const mobile = width <= 768;
    const aspect = width / Math.max(1, height);
    // High-density intricate blue-noise packing in exact frustum units
    const minDist = mobile ? 0.0102 : 0.0094;
    const maxPts = Math.min(MAX_SLOTS, mobile ? 2000 : 5200);
    const data = generatePoissonPoints(minDist, maxPts, aspect);
    particleCount = data.length / 4;

    if (fboReady && refTex) {
      const padded = new Float32Array(MAX_SLOTS * 4);
      padded.set(data);
      gl.bindTexture(gl.TEXTURE_2D, refTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        TEX_W,
        TEX_H,
        gl.RGBA,
        gl.FLOAT,
        padded
      );
      firstFrame = 1;
    } else if (directVbo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, directVbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    }
  };

  const render = (dt: number, present = true) => {
    time += dt;

    const aspect = width / Math.max(1, height);
    const mobile = width <= 768;

    // Lively autonomous sweeping wander across the screen even when untouched
    const nX = smoothWander1D(time * 0.66 + 9.4234);
    const nY = smoothWander1D(time * 0.75 + 2.1028);
    const wanderX = nX * (mobile ? 0.12 : 0.2);
    const wanderY = nY * 0.11;

    let goalX = wanderX;
    let goalY = wanderY;
    if (pointerActive) {
      // Smooth full-screen cursor following with organic floating wander layered in
      goalX = cursorWorld.x * 0.85 + nX * 0.06;
      goalY = cursorWorld.y * 0.85 + nY * 0.05;
    } else if (tapWeight > 0.004) {
      goalX = tapWorld.x * tapWeight + wanderX * (1 - tapWeight * 0.65);
      goalY = tapWorld.y * tapWeight + wanderY * (1 - tapWeight * 0.65);
      tapWeight *= Math.pow(0.46, dt);
    }

    const follow = 1 - Math.pow(1 - (pointerActive ? 0.032 : 0.016), dt * 60);
    ringPos.x += (goalX - ringPos.x) * follow;
    ringPos.y += (goalY - ringPos.y) * follow;

    if (ripple.alpha > 0.004) {
      ripple.radius += dt * 0.28;
      ripple.alpha *= Math.pow(0.22, dt);
    } else {
      ripple.alpha = 0;
    }

    // Exact double-harmonic living heartbeat radius (pulsing dramatically from 55% to 100% of half-height!)
    const ringRadius =
      (mobile ? 0.135 : 0.178) +
      Math.sin(time * 1.0) * 0.032 +
      Math.cos(time * 3.0) * 0.022;
    const ringWidth = mobile ? 0.088 : 0.112;
    const ringWidth2 = mobile ? 0.04 : 0.05;
    const ringDisplacement = 0.155;

    // Pass 1: Viscous Ping-Pong FBO physics step
    if (
      fboReady &&
      simProgram &&
      simLoc &&
      stateTexA &&
      stateTexB &&
      fbA &&
      fbB &&
      refTex
    ) {
      const readTex = ping === 0 ? stateTexA : stateTexB;
      const writeFb = ping === 0 ? fbB : fbA;

      gl.bindFramebuffer(gl.FRAMEBUFFER, writeFb);
      gl.viewport(0, 0, TEX_W, TEX_H);
      gl.disable(gl.BLEND);
      gl.useProgram(simProgram);
      gl.bindVertexArray(emptyVao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readTex);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, refTex);

      gl.uniform2f(simLoc.uRingPos, ringPos.x, ringPos.y);
      gl.uniform1f(simLoc.uTime, time);
      gl.uniform1f(simLoc.uRingRadius, ringRadius);
      gl.uniform1f(simLoc.uRingWidth, ringWidth);
      gl.uniform1f(simLoc.uRingWidth2, ringWidth2);
      gl.uniform1f(simLoc.uRingDisplacement, ringDisplacement);
      gl.uniform2f(simLoc.uRipplePos, ripple.x, ripple.y);
      gl.uniform1f(simLoc.uRippleRadius, ripple.radius);
      gl.uniform1f(simLoc.uRippleAlpha, ripple.alpha);
      gl.uniform1i(simLoc.uFirstFrame, firstFrame);
      gl.uniform1f(simLoc.uStep, dt * 60);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      firstFrame = 0;
      ping = 1 - ping;
    }

    if (!present) return;

    // Pass 2: Render crisp razor-sharp pill-capsules to screen
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(renProg);
    if (fboReady && stateTexA && stateTexB) {
      const latestTex = ping === 0 ? stateTexA : stateTexB;
      gl.bindVertexArray(emptyVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, latestTex);
    } else {
      gl.bindVertexArray(directVao);
      gl.uniform1f(renLoc.uRingRadius, ringRadius);
      gl.uniform1f(renLoc.uRingWidth, ringWidth);
      gl.uniform1f(renLoc.uRingWidth2, ringWidth2);
      gl.uniform1f(renLoc.uRingDisplacement, ringDisplacement);
    }

    const particleScale = Math.max(
      0.72,
      (width / 1440) * (mobile ? 1.15 : 0.92)
    );

    gl.uniform1f(renLoc.uTime, time);
    gl.uniform1f(renLoc.uAspect, aspect);
    gl.uniform1f(renLoc.uPixelRatio, dpr);
    gl.uniform1f(renLoc.uParticleScale, particleScale);
    gl.uniform2f(renLoc.uRingPos, ringPos.x, ringPos.y);

    gl.uniform1f(renLoc.uAlpha, mobile ? 0.76 : 0.9);

    gl.drawArrays(gl.POINTS, 0, particleCount);
  };

  const warmup = (steps = 8) => {
    for (let i = 0; i < steps; i++) {
      render(0.016, i === steps - 1);
    }
  };

  // Lower resolution only after sustained pressure. Keep particle positions
  // intact, and reset the quality budget when the viewport changes materially.
  let quality = 1;
  let slowFrames = 0;
  const sizeBuffer = () => {
    const cap = width <= 768 ? 1.5 : 2;
    dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, cap) * quality);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
  };

  let geometryAspect = 0;
  let geometryMobile = false;
  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    const aspect = width / height;
    const mobile = width <= 768;
    const rebuild =
      mobile !== geometryMobile ||
      Math.abs(geometryAspect - aspect) > 0.05 * geometryAspect;
    if (rebuild) {
      geometryAspect = aspect;
      geometryMobile = mobile;
      quality = 1;
      slowFrames = 0;
      rebuildGeometry();
    }
    sizeBuffer();
    if (rebuild) warmup(motionQuery.matches ? 10 : 6);
    else render(0);
  };

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    const fps = width <= 768 ? 30 : 60;
    const dt = clock.step(now, fps);
    if (!dt) return;
    if (quality > 0.65 && dpr > 0.75) {
      slowFrames =
        dt > 1.45 / fps ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= fps * 2) {
        slowFrames = 0;
        quality = Math.max(0.65, quality * 0.8);
        sizeBuffer();
      }
    }
    // Advance physics, but skip painting frames hidden by the entrance shutter.
    render(dt, document.documentElement.dataset.vernierBoot !== 'armed');
  };

  const start = () => {
    if (motionQuery.matches) {
      render(0);
      return;
    }
    if (!rafId) {
      clock.reset(performance.now());
      rafId = requestAnimationFrame(loop);
    }
  };

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const clientToWorld = (clientX: number, clientY: number) => {
    const aspect = width / Math.max(1, height);
    return {
      x: ((clientX / Math.max(1, width)) * 2 - 1) * VIEW_HALF_H * aspect,
      y: (1 - (clientY / Math.max(1, height)) * 2) * VIEW_HALF_H,
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!desktopHover.matches || e.pointerType === 'touch') return;
    pointerActive = true;
    const w = clientToWorld(e.clientX, e.clientY);
    cursorWorld.x = w.x;
    cursorWorld.y = w.y;
  };

  const onPointerDown = (e: PointerEvent) => {
    // Strictly ignore UI controls so clicking filters, buttons, or links never glitches the field
    if (isInteractiveTarget(e.target)) return;
    const w = clientToWorld(e.clientX, e.clientY);
    if (e.pointerType === 'touch') {
      tapWorld.x = w.x;
      tapWorld.y = w.y;
      tapWeight = 1;
    }
    ripple.x = w.x;
    ripple.y = w.y;
    ripple.radius = 0.015;
    ripple.alpha = 0.85;
  };

  const onPointerLeave = () => {
    pointerActive = false;
  };

  const onPulseEvent = (e: Event) => {
    const detail = (
      e as CustomEvent<{ x?: number; y?: number; strength?: number }>
    ).detail;
    const w = clientToWorld(
      detail?.x ?? width * 0.5,
      detail?.y ?? height * 0.45
    );
    ripple.x = w.x;
    ripple.y = w.y;
    ripple.radius = 0.015;
    ripple.alpha = Math.min(1.0, detail?.strength ?? 0.9);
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
    if (refTex) gl.deleteTexture(refTex);
    if (stateTexA) gl.deleteTexture(stateTexA);
    if (stateTexB) gl.deleteTexture(stateTexB);
    if (fbA) gl.deleteFramebuffer(fbA);
    if (fbB) gl.deleteFramebuffer(fbB);
    if (emptyVao) gl.deleteVertexArray(emptyVao);
    if (directVbo) gl.deleteBuffer(directVbo);
    if (directVao) gl.deleteVertexArray(directVao);
    if (simProgram) gl.deleteProgram(simProgram);
    if (fboRenderProgram) gl.deleteProgram(fboRenderProgram);
    if (activeDirectProgram) gl.deleteProgram(activeDirectProgram);
  };
}
