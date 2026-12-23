/**
 * Vernier Full-Viewport Orbital Capsule Field (Raw WebGL2 Ping-Pong FBO)
 *
 * Engineered directly from blue-noise FBO particle principles with zero
 * third-party WebGL dependencies (no Three.js):
 * - High-density Bridson Poisson-disc blue-noise placement spanning the full viewport
 * - True WebGL2 RGBA16F ping-pong FBO spring-inertia simulation (viscous liquid
 *   wake & organic breath), with automatic stateless WebGL2 and 2D fallbacks
 * - Expansive full-screen breathing orbital halo (~80%+ viewport span) layered
 *   with continuous ambient flowing currents so the entire page feels alive
 * - Vibrant jewel-bright Vernier 3-stop palette (Signal Vermilion, Solar Brass,
 *   Luminous Pine Teal; zero muddy ink desaturation, zero purple)
 * - Calm harmonic tracking that ignores interactive UI clicks (zero button glitches)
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

/**
 * Fast Bridson Poisson-disc blue-noise sampler in aspect-true metric space
 * [-aspect * 1.12, aspect * 1.12] x [-1.12, 1.12].
 * Guarantees uniform, clump-free organic spacing across every screen ratio.
 */
function generatePoissonPoints(
  minDist: number,
  maxPoints: number,
  aspect: number
): Float32Array {
  const halfX = Math.max(0.45, aspect) * 1.12;
  const halfY = 1.12;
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

// Fullscreen triangle vertex shader for FBO simulation pass
const SIM_VS_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

// Ping-pong FBO simulation fragment shader: viscous spring-lagged orbital wave + full-viewport ambient currents
const SIM_FS_SRC = `#version 300 es
precision highp float;

uniform sampler2D uPrevState;
uniform sampler2D uRefPos;
uniform float uTime;
uniform float uAspect;
uniform vec2 uRingPos;
uniform float uRingRadius;
uniform float uRingSwell;
uniform vec2 uRipplePos;
uniform float uRippleRadius;
uniform float uRippleAlpha;
uniform int uFirstFrame;

out vec4 outState;

${SIMPLEX_NOISE_GLSL}

void main() {
  ivec2 coord = ivec2(gl_FragCoord.xy);
  vec4 refData = texelFetch(uRefPos, coord, 0);
  vec2 refPos = refData.xy;
  vec4 prev = uFirstFrame == 1 ? vec4(0.0, 0.0, 0.2, 0.2) : texelFetch(uPrevState, coord, 0);

  vec2 ringA = vec2(uRingPos.x * uAspect, uRingPos.y);
  vec2 rippleA = vec2(uRipplePos.x * uAspect, uRipplePos.y);
  float t = uTime * 0.46;

  // Organic edge wobble around the expansive full-viewport ring
  float nEdge = snoise(vec3(refPos * 0.48 + vec2(18.4924, 72.9744), t * 0.5));
  float dist = distance(refPos, ringA);
  float distW = distance(refPos + nEdge * 0.055, ringA);

  float w1 = 0.54 + uRingSwell * 0.16;
  float w2 = 0.17 + uRingSwell * 0.06;

  float halo = smoothstep(uRingRadius - w1 * 1.85, uRingRadius, dist)
             - smoothstep(uRingRadius, uRingRadius + w1, distW);
  float crest = smoothstep(uRingRadius - w2 * 1.85, uRingRadius, dist)
              - smoothstep(uRingRadius, uRingRadius + w2, distW);
  float inner = smoothstep(uRingRadius + w2, uRingRadius * 0.18, dist);

  float targetScale = pow(max(0.0, halo), 1.75) * 0.95
                    + pow(max(0.0, crest), 2.55) * 2.15
                    + inner * 0.36;

  // Fine interior shimmer inside the giant halo
  float nSpark = snoise(vec3(refPos * 6.8 + vec2(11.4924, 12.9744), t * 0.52));
  targetScale += max(0.0, nSpark) * inner * 0.48;

  // Full-viewport flowing ambient currents (keeps the ENTIRE page alive & breathing!)
  float nFlow = snoise(vec3(refPos * 0.95 + vec2(18.4924, 72.9744), t * 0.42));
  float nFlow2 = snoise(vec3(refPos * 1.85 + vec2(62.13, 27.41), -t * 0.34));
  targetScale += pow(clamp((nFlow + 1.38) * 0.5, 0.0, 1.0), 2.0) * 0.68;
  targetScale += pow(clamp((nFlow2 + 1.15) * 0.5, 0.0, 1.0), 2.4) * 0.34;

  // Gentle breathing swell from calm background tap or harmonic pulse (never violent!)
  float rDist = distance(refPos, rippleA);
  float rBand = max(0.0, 1.0 - abs(rDist - uRippleRadius) / 0.26) * uRippleAlpha;
  targetScale += rBand * 0.72;

  // Multi-octave fluid flow displacement
  float n1 = snoise(vec3(refPos * 1.45 + vec2(88.494, 32.4397), t * 0.34));
  float n2 = snoise(vec3(refPos * 1.45 + vec2(50.904, 120.947), t * 0.34));
  float n3 = snoise(vec3(refPos * 5.8 + vec2(18.4924, 72.9744), t * 0.5));
  float n4 = snoise(vec3(refPos * 5.8 + vec2(50.904, 120.947), t * 0.5));

  vec2 flowDisp = vec2(n1, n2) * 0.048 + vec2(n3, n4) * 0.01;
  flowDisp.x += sin(refPos.x * 5.2 + t * 2.9) * 0.022 * clamp(dist * 0.8, 0.0, 1.0);
  flowDisp.y += cos(refPos.y * 5.2 + t * 2.3) * 0.022 * clamp(dist * 0.8, 0.0, 1.0);

  // Viscous spring-lagged radial wake trailing the ring crest
  vec2 lagDisp = prev.xy * 0.82;
  vec2 dirFromRing = dist > 0.001 ? ((refPos + flowDisp) - ringA) / dist : vec2(0.0);
  lagDisp += dirFromRing * (pow(max(0.0, crest), 0.75) * 0.16);

  vec2 totalDisp = flowDisp + lagDisp * 0.34;

  // Viscous spring-lagged scale & velocity (silky breath inertia!)
  float scale = prev.z + (clamp(targetScale, 0.0, 2.35) - prev.z) * 0.17;
  float velocity = prev.w * 0.54 + scale * 0.32;

  outState = vec4(totalDisp, scale, velocity);
}
`;

// FBO-driven point render vertex shader
const FBO_RENDER_VS_SRC = `#version 300 es
precision highp float;

uniform sampler2D uState;
uniform sampler2D uRefPos;
uniform float uAspect;
uniform float uPixelRatio;
uniform float uPointBase;

out vec2 vWorldPos;
out float vScale;
out float vVelocity;

void main() {
  ivec2 coord = ivec2(gl_VertexID & 127, gl_VertexID >> 7);
  vec4 refData = texelFetch(uRefPos, coord, 0);
  vec4 st = texelFetch(uState, coord, 0);

  vec2 finalPos = refData.xy + st.xy;
  vec2 ndc = vec2(finalPos.x / uAspect, finalPos.y);

  vWorldPos = finalPos;
  vScale = st.z;
  vVelocity = st.w;

  gl_Position = vec4(ndc, 0.0, 1.0);
  float sizePx = (0.3 + vScale * 0.82) * uPointBase * uPixelRatio;
  gl_PointSize = clamp(sizePx, 2.0, 24.0 * uPixelRatio);
}
`;

// Stateless fallback WebGL2 vertex shader (used only if RGBA16F FBO is unavailable)
const DIRECT_VS_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aParticle;

uniform float uTime;
uniform float uAspect;
uniform float uPixelRatio;
uniform float uPointBase;
uniform vec2 uRingPos;
uniform float uRingRadius;
uniform float uRingSwell;
uniform vec2 uRipplePos;
uniform float uRippleRadius;
uniform float uRippleAlpha;

out vec2 vWorldPos;
out float vScale;
out float vVelocity;

${SIMPLEX_NOISE_GLSL}

void main() {
  vec2 refPos = aParticle.xy;
  vec2 ringA = vec2(uRingPos.x * uAspect, uRingPos.y);
  vec2 rippleA = vec2(uRipplePos.x * uAspect, uRipplePos.y);
  float t = uTime * 0.46;

  float nEdge = snoise(vec3(refPos * 0.48 + vec2(18.4924, 72.9744), t * 0.5));
  float dist = distance(refPos, ringA);
  float distW = distance(refPos + nEdge * 0.055, ringA);

  float w1 = 0.54 + uRingSwell * 0.16;
  float w2 = 0.17 + uRingSwell * 0.06;

  float halo = smoothstep(uRingRadius - w1 * 1.85, uRingRadius, dist)
             - smoothstep(uRingRadius, uRingRadius + w1, distW);
  float crest = smoothstep(uRingRadius - w2 * 1.85, uRingRadius, dist)
              - smoothstep(uRingRadius, uRingRadius + w2, distW);
  float inner = smoothstep(uRingRadius + w2, uRingRadius * 0.18, dist);

  float scale = pow(max(0.0, halo), 1.75) * 0.95
              + pow(max(0.0, crest), 2.55) * 2.15
              + inner * 0.36;

  float nFlow = snoise(vec3(refPos * 0.95 + vec2(18.4924, 72.9744), t * 0.42));
  scale += pow(clamp((nFlow + 1.38) * 0.5, 0.0, 1.0), 2.0) * 0.68;

  float rDist = distance(refPos, rippleA);
  float rBand = max(0.0, 1.0 - abs(rDist - uRippleRadius) / 0.26) * uRippleAlpha;
  scale += rBand * 0.72;

  float n1 = snoise(vec3(refPos * 1.45 + vec2(88.494, 32.4397), t * 0.34));
  float n2 = snoise(vec3(refPos * 1.45 + vec2(50.904, 120.947), t * 0.34));
  vec2 disp = vec2(n1, n2) * 0.048;
  disp.x += sin(refPos.x * 5.2 + t * 2.9) * 0.02;
  disp.y += cos(refPos.y * 5.2 + t * 2.3) * 0.02;

  vec2 finalPos = refPos + disp;
  vec2 ndc = vec2(finalPos.x / uAspect, finalPos.y);

  vWorldPos = finalPos;
  vScale = clamp(scale, 0.0, 2.35);
  vVelocity = clamp(scale * 0.7, 0.0, 1.4);

  gl_Position = vec4(ndc, 0.0, 1.0);
  float sizePx = (0.3 + vScale * 0.82) * uPointBase * uPixelRatio;
  gl_PointSize = clamp(sizePx, 2.0, 24.0 * uPixelRatio);
}
`;

// Shared jewel-bright Vernier capsule fragment shader (zero muddy ink, zero purple!)
const CAPSULE_FS_SRC = `#version 300 es
precision highp float;

in vec2 vWorldPos;
in float vScale;
in float vVelocity;

uniform float uTime;
uniform float uAspect;
uniform vec2 uRingPos;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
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
  float vis = smoothstep(0.14, 0.42, vScale);
  if (vis < 0.01) discard;

  vec2 ringA = vec2(uRingPos.x * uAspect, uRingPos.y);
  float noiseAng = snoise(vec3(vWorldPos * 2.6 + vec2(18.4924, 72.9744), uTime * 0.55));
  float radialAngle = atan(vWorldPos.y - ringA.y, vWorldPos.x - ringA.x);

  vec2 uv = gl_PointCoord - vec2(0.5);
  uv.y = -uv.y;
  uv = rotate2d(uv, -radialAngle + noiseAng * 0.52);

  // Crisp sub-pixel anti-aliased pill-capsule
  float d = sdRoundBox(uv, vec2(0.44, 0.132), 0.132);
  float capsule = smoothstep(0.085, -0.02, d);
  if (capsule < 0.01) discard;

  // Vivid 3-stop flowing chromatic wave: Signal Vermilion -> Solar Brass -> Pine Teal
  float nCol = snoise(vec3(vWorldPos * 0.72 + vec2(74.664, 91.556), uTime * 0.34));
  float nColNorm = (nCol + 1.0) * 0.5;
  float progress = smoothstep(0.04, 0.88, pow(nColNorm, 1.45));
  float split = 0.52;
  vec3 col = progress < split
    ? mix(uColor1, uColor2, progress / split)
    : mix(uColor2, uColor3, (progress - split) / (1.0 - split));

  // Subtle luminous depth without muddy gray desaturation
  float depth = mix(0.84, 1.06, clamp(vVelocity * 0.75, 0.0, 1.0));
  col = clamp(col * depth, 0.0, 1.0);

  float alpha = capsule * vis * (0.44 + clamp(vVelocity * 0.38, 0.0, 0.42)) * uOpacityScale;
  outColor = vec4(col, clamp(alpha, 0.0, 0.86));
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
    isMobile() ? 0.11 : 0.095,
    isMobile() ? 320 : 640,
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
      isMobile() ? 0.11 : 0.095,
      isMobile() ? 320 : 640,
      width / Math.max(1, height)
    );
    if (motionQuery.matches) draw(0);
  };

  const draw = (dt: number) => {
    time += dt;
    const wanderX = Math.sin(time * 0.31) * 0.24;
    const wanderY = Math.cos(time * 0.25) * 0.18;
    const goalX = pointerActive ? ring.tx * 0.26 + wanderX * 0.5 : wanderX;
    const goalY = pointerActive ? ring.ty * 0.26 + wanderY * 0.5 : wanderY;
    ring.x += (goalX - ring.x) * 0.025;
    ring.y += (goalY - ring.y) * 0.025;

    ctx.clearRect(0, 0, width, height);
    const aspect = width / Math.max(1, height);
    const rx = (ring.x * 0.5 + 0.5) * width;
    const ry = (0.5 - ring.y * 0.5) * height;
    const radius =
      Math.max(width, height) * (0.36 + Math.sin(time * 0.8) * 0.03);

    const count = points.length / 4;
    for (let i = 0; i < count; i++) {
      const px = ((points[i * 4] / aspect) * 0.5 + 0.5) * width;
      const py = (0.5 - points[i * 4 + 1] * 0.5) * height;
      const dx = px - rx;
      const dy = py - ry;
      const dist = Math.hypot(dx, dy);
      const band = Math.max(0, 1 - Math.abs(dist - radius) / (radius * 0.72));
      const wave = 0.24 + 0.22 * Math.sin(px * 0.008 + py * 0.006 + time * 1.1);
      const strength = Math.min(1, band * 0.95 + wave);
      if (strength < 0.2) continue;

      const angle = Math.atan2(dy, dx);
      const len = 4 + strength * 7.5;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.roundRect(-len / 2, -1.35, len, 2.7, 1.35);
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(248, 56, 24, ${(strength * 0.62).toFixed(3)})`
          : i % 3 === 1
            ? `rgba(245, 168, 22, ${(strength * 0.58).toFixed(3)})`
            : `rgba(14, 146, 122, ${(strength * 0.54).toFixed(3)})`;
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
  window.addEventListener('pointerleave', onLeave, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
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

  // Texture grid for up to 128 * 64 = 8,192 particles in RGBA16F ping-pong FBO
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

  // FBO resources (created when useFbo is true)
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
          uTime: gl.getUniformLocation(simProgram, 'uTime'),
          uAspect: gl.getUniformLocation(simProgram, 'uAspect'),
          uRingPos: gl.getUniformLocation(simProgram, 'uRingPos'),
          uRingRadius: gl.getUniformLocation(simProgram, 'uRingRadius'),
          uRingSwell: gl.getUniformLocation(simProgram, 'uRingSwell'),
          uRipplePos: gl.getUniformLocation(simProgram, 'uRipplePos'),
          uRippleRadius: gl.getUniformLocation(simProgram, 'uRippleRadius'),
          uRippleAlpha: gl.getUniformLocation(simProgram, 'uRippleAlpha'),
          uFirstFrame: gl.getUniformLocation(simProgram, 'uFirstFrame'),
        }
      : null;

  const renProg = fboReady ? fboRenderProgram! : activeDirectProgram!;
  const renLoc = {
    uState: gl.getUniformLocation(renProg, 'uState'),
    uRefPos: gl.getUniformLocation(renProg, 'uRefPos'),
    uTime: gl.getUniformLocation(renProg, 'uTime'),
    uAspect: gl.getUniformLocation(renProg, 'uAspect'),
    uPixelRatio: gl.getUniformLocation(renProg, 'uPixelRatio'),
    uPointBase: gl.getUniformLocation(renProg, 'uPointBase'),
    uRingPos: gl.getUniformLocation(renProg, 'uRingPos'),
    uRingRadius: gl.getUniformLocation(renProg, 'uRingRadius'),
    uRingSwell: gl.getUniformLocation(renProg, 'uRingSwell'),
    uRipplePos: gl.getUniformLocation(renProg, 'uRipplePos'),
    uRippleRadius: gl.getUniformLocation(renProg, 'uRippleRadius'),
    uRippleAlpha: gl.getUniformLocation(renProg, 'uRippleAlpha'),
    uColor1: gl.getUniformLocation(renProg, 'uColor1'),
    uColor2: gl.getUniformLocation(renProg, 'uColor2'),
    uColor3: gl.getUniformLocation(renProg, 'uColor3'),
    uOpacityScale: gl.getUniformLocation(renProg, 'uOpacityScale'),
  };

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopHover = window.matchMedia('(any-hover: hover)');

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = 1;
  let particleCount = 0;
  let rafId = 0;
  let time = 0;
  let lastFrame = 0;
  let ping = 0;
  let firstFrame = 1;

  // Calm centered harmonic orbit (never snaps or runs away when clicking buttons!)
  const ringPos = { x: 0.06, y: 0.02 };
  const cursorNdc = { x: 0, y: 0 };
  const tapBias = { x: 0, y: 0 };
  let pointerActive = false;
  let tapBiasWeight = 0;
  let ringSwell = 0;

  const ripple = { x: 0, y: 0, radius: 0, alpha: 0 };

  const rebuildGeometry = () => {
    const mobile = width <= 768;
    const aspect = width / Math.max(1, height);
    // Intricate high-density blue-noise field covering the full viewport
    const minDist = mobile ? 0.036 : 0.035;
    const maxPts = Math.min(MAX_SLOTS, mobile ? 2100 : 5400);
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

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const mobile = width <= 768;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    rebuildGeometry();
    if (motionQuery.matches) render(0.016);
  };

  const triggerCalmRipple = (
    clientX: number,
    clientY: number,
    strength = 0.85
  ) => {
    ripple.x = (clientX / Math.max(1, width)) * 2 - 1;
    ripple.y = 1 - (clientY / Math.max(1, height)) * 2;
    ripple.radius = 0.08;
    ripple.alpha = Math.min(1.0, 0.78 * strength);
    ringSwell = Math.min(1.0, ringSwell + 0.52 * strength);
  };

  const render = (dt: number) => {
    time += dt;

    // Continuous alive harmonic drift (sweeps grandly across the whole screen!)
    const wanderX =
      Math.sin(time * 0.29 + 0.4) * 0.26 + Math.cos(time * 0.17) * 0.12;
    const wanderY = Math.cos(time * 0.24) * 0.2 + Math.sin(time * 0.37) * 0.08;

    let goalX = wanderX;
    let goalY = wanderY;
    if (pointerActive) {
      // Gentle Google-style lazy coupling: follows cursor subtly without ever flying off-screen
      goalX = cursorNdc.x * 0.28 + wanderX * 0.45;
      goalY = cursorNdc.y * 0.24 + wanderY * 0.45;
    } else if (tapBiasWeight > 0.005) {
      goalX =
        tapBias.x * 0.3 * tapBiasWeight + wanderX * (1 - tapBiasWeight * 0.5);
      goalY =
        tapBias.y * 0.26 * tapBiasWeight + wanderY * (1 - tapBiasWeight * 0.5);
      tapBiasWeight *= Math.pow(0.42, dt);
    }

    const follow = pointerActive ? 0.024 : 0.014;
    ringPos.x += (goalX - ringPos.x) * follow;
    ringPos.y += (goalY - ringPos.y) * follow;

    if (ringSwell > 0.002) {
      ringSwell *= Math.pow(0.18, dt);
    } else {
      ringSwell = 0;
    }

    if (ripple.alpha > 0.004) {
      ripple.radius += dt * 1.15;
      ripple.alpha *= Math.pow(0.28, dt);
    } else {
      ripple.alpha = 0;
    }

    const aspect = width / Math.max(1, height);
    const mobile = width <= 768;
    // Expansive full-screen breathing halo (~78% to 92% of viewport height!)
    const baseRadius = mobile
      ? Math.max(0.56, aspect * 1.18)
      : Math.min(0.92, Math.max(0.76, aspect * 0.54));
    const ringRadius =
      baseRadius +
      Math.sin(time * 0.72) * 0.085 +
      Math.cos(time * 1.48) * 0.042 +
      ringSwell * 0.07;

    // Pass 1: Update Ping-Pong FBO particle physics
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
      gl.uniform1i(simLoc.uPrevState, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, refTex);
      gl.uniform1i(simLoc.uRefPos, 1);

      gl.uniform1f(simLoc.uTime, time);
      gl.uniform1f(simLoc.uAspect, aspect);
      gl.uniform2f(simLoc.uRingPos, ringPos.x, ringPos.y);
      gl.uniform1f(simLoc.uRingRadius, ringRadius);
      gl.uniform1f(simLoc.uRingSwell, ringSwell);
      gl.uniform2f(simLoc.uRipplePos, ripple.x, ripple.y);
      gl.uniform1f(simLoc.uRippleRadius, ripple.radius);
      gl.uniform1f(simLoc.uRippleAlpha, ripple.alpha);
      gl.uniform1i(simLoc.uFirstFrame, firstFrame);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      firstFrame = 0;
      ping = 1 - ping;
    }

    // Pass 2: Render crisp luminous Vernier pill-capsules to screen
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(renProg);
    if (fboReady && stateTexA && stateTexB && refTex) {
      const latestTex = ping === 0 ? stateTexA : stateTexB;
      gl.bindVertexArray(emptyVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, latestTex);
      gl.uniform1i(renLoc.uState, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, refTex);
      gl.uniform1i(renLoc.uRefPos, 1);
    } else {
      gl.bindVertexArray(directVao);
      gl.uniform1f(renLoc.uRingRadius, ringRadius);
      gl.uniform1f(renLoc.uRingSwell, ringSwell);
      gl.uniform2f(renLoc.uRipplePos, ripple.x, ripple.y);
      gl.uniform1f(renLoc.uRippleRadius, ripple.radius);
      gl.uniform1f(renLoc.uRippleAlpha, ripple.alpha);
    }

    gl.uniform1f(renLoc.uTime, time);
    gl.uniform1f(renLoc.uAspect, aspect);
    gl.uniform1f(renLoc.uPixelRatio, dpr);
    gl.uniform1f(renLoc.uPointBase, mobile ? 8.8 : 10.6);
    gl.uniform2f(renLoc.uRingPos, ringPos.x, ringPos.y);

    // Vivid Vernier 3-stop palette: Signal Vermilion -> Solar Brass -> Pine Teal (zero muddy ink, zero purple)
    gl.uniform3f(renLoc.uColor1, 248 / 255, 56 / 255, 24 / 255);
    gl.uniform3f(renLoc.uColor2, 245 / 255, 168 / 255, 22 / 255);
    gl.uniform3f(renLoc.uColor3, 14 / 255, 146 / 255, 122 / 255);
    gl.uniform1f(renLoc.uOpacityScale, mobile ? 0.68 : 0.94);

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
      // Run 3 warm-up frames so FBO settles cleanly for reduced-motion snapshot
      for (let i = 0; i < 4; i++) render(0.016);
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
    cursorNdc.x = (e.clientX / Math.max(1, width)) * 2 - 1;
    cursorNdc.y = 1 - (e.clientY / Math.max(1, height)) * 2;
  };

  const onPointerDown = (e: PointerEvent) => {
    // Never hijack or glitch the field when user clicks UI controls, filters, or links!
    if (isInteractiveTarget(e.target)) return;

    if (e.pointerType === 'touch') {
      tapBias.x = (e.clientX / Math.max(1, width)) * 2 - 1;
      tapBias.y = 1 - (e.clientY / Math.max(1, height)) * 2;
      tapBiasWeight = 1;
    }
    triggerCalmRipple(e.clientX, e.clientY, 0.85);
  };

  const onPointerLeave = () => {
    pointerActive = false;
  };

  const onPulseEvent = (e: Event) => {
    const detail = (
      e as CustomEvent<{ x?: number; y?: number; strength?: number }>
    ).detail;
    const px = detail?.x ?? width * 0.5;
    const py = detail?.y ?? height * 0.45;
    // Calm breathing swell on route/game/terminal pulse without yanking ring position away
    triggerCalmRipple(px, py, Math.min(1.0, detail?.strength ?? 0.85));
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
