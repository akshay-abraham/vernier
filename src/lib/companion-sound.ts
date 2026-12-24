// Layers are connected to the existing SFX bus. The fast pass pans toward the destination.
export type Cue =
  | 'fall'
  | 'climb'
  | 'leap'
  | 'tired'
  | 'annoyed'
  | 'love'
  | 'near'
  | 'sleep'
  | 'possess'
  | 'peek'
  | 'hide'
  | 'swoop'
  | 'arrive'
  | 'rest'
  | 'play';
export function voice(
  ac: AudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  cue: Cue,
  ghost: boolean,
  pan: number
) {
  const bus = ac.createGain();
  const stereo = ac.createStereoPanner();
  stereo.pan.value = Math.max(-0.72, Math.min(0.72, pan));
  bus.connect(stereo).connect(out);
  const t = ac.currentTime + 0.006;
  const pitch = (ghost ? 1.26 : 1) * (0.955 + Math.random() * 0.09);
  const sources: AudioScheduledSourceNode[] = [];
  function layer(
    delay: number,
    start: number,
    end: number,
    length: number,
    gain: number,
    air = false,
    attack = 0.014
  ) {
    const time = t + delay;
    const env = ac.createGain();
    const node = air ? ac.createBufferSource() : ac.createOscillator();
    const filter = ac.createBiquadFilter();
    if ('buffer' in node) {
      node.buffer = noise;
      node.loop = true;
      filter.type = 'bandpass';
      filter.Q.value = 1.3;
      node.connect(filter).connect(env);
    } else {
      node.type = ghost ? 'sine' : 'triangle';
      node.connect(env);
    }
    const freq = 'frequency' in node ? node.frequency : filter.frequency;
    freq.setValueAtTime(start * pitch, time);
    freq.exponentialRampToValueAtTime(end * pitch, time + length * 0.82);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(gain, time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + length);
    env.connect(bus);
    node.start(time);
    node.stop(time + length + 0.01);
    sources.push(node);
  }
  switch (cue) {
    case 'possess':
      layer(0, 300, 1900, 0.39, 0.28, true, 0.28);
      layer(0.04, 163, 388, 0.56, 0.045, false, 0.25);
      layer(0.07, 168, 397, 0.61, 0.035, false, 0.28);
      for (let i = 0; i < 3; i++)
        layer(0.32 + i * 0.091, 700, 240, 0.12, 0.17, true);
      layer(0.59, 306, 149, 0.38, 0.034);
      break;
    case 'fall':
      layer(0, 660, 143, 0.47, 0.054, false, 0.075);
      layer(0.41, 165, 61, 0.22, 0.095);
      layer(0.42, 800, 160, 0.23, 0.24, true);
      break;
    case 'tired':
    case 'sleep':
      for (const d of [0, 0.31])
        layer(d, 900, 300, 0.32, cue === 'sleep' ? 0.09 : 0.2, true, 0.065);
      layer(0.29, 240, 146, 0.35, 0.026, false, 0.05);
      break;
    case 'love': {
      if (ghost) {
        layer(0, 273, 381, 0.39, 0.042, false, 0.055);
        layer(0.12, 423, 544, 0.45, 0.028, false, 0.085);
        break;
      }
      // One breath, with a soft break at the change of direction. Modulate
      // filtered pink noise so the throat pulses share a continuous texture.
      const breath = ac.createBufferSource();
      breath.buffer = noise;
      breath.loop = true;
      const throat = ac.createBiquadFilter();
      throat.type = 'bandpass';
      throat.frequency.setValueAtTime(156 * pitch, t);
      throat.frequency.linearRampToValueAtTime(213 * pitch, t + 0.59);
      throat.frequency.linearRampToValueAtTime(145 * pitch, t + 1.28);
      throat.Q.value = 1.6;
      const chest = ac.createBiquadFilter();
      chest.type = 'lowpass';
      chest.frequency.value = 520;
      const flutter = ac.createGain();
      const curve = new Float32Array(768);
      let cycle = 0;
      for (let i = 0; i < curve.length; i++) {
        const u = i / (curve.length - 1);
        cycle +=
          (((u < 0.49 ? 25 : 22) * 1.32) / curve.length) *
          (1 + 0.034 * Math.sin(u * 20) + 0.045 * (Math.random() - 0.5));
        const pulse = 0.5 + 0.5 * Math.cos(cycle * 2 * Math.PI);
        const envelope =
          Math.sin(Math.PI * u) ** 0.55 *
          (0.24 + 0.76 * Math.abs(Math.sin(2 * Math.PI * u)));
        curve[i] = envelope * (0.08 + 0.46 * pulse ** 2);
      }
      flutter.gain.setValueCurveAtTime(curve, t, 1.32);
      breath.connect(throat).connect(chest).connect(flutter).connect(bus);
      breath.start(t);
      breath.stop(t + 1.33);
      sources.push(breath);
      break;
    }
    case 'annoyed':
      layer(0, 399, 630, 0.1, 0.055);
      layer(0.095, 490, 211, 0.17, 0.059);
      layer(0.04, 1700, 630, 0.16, 0.11, true);
      break;
    case 'climb':
    case 'leap':
      layer(0, 190, 365, 0.18, 0.04);
      for (const d of cue === 'climb' ? [0.12, 0.23, 0.34] : [0.42])
        layer(d, 640, 155, 0.13, 0.2, true);
      break;
    case 'swoop': {
      const end = stereo.pan.value;
      stereo.pan.setValueAtTime(-end, t);
      stereo.pan.linearRampToValueAtTime(end, t + 0.57);
      // A breath gathers, passes close, then trails away below the rush.
      layer(0, 235, 1320, 0.4, 0.19, true, 0.245);
      layer(0.19, 1200, 155, 0.55, 0.235, true, 0.105);
      layer(0.13, 175, 81, 0.52, 0.026, false, 0.15);
      break;
    }
    case 'hide':
    case 'rest':
      layer(0, 1400, 230, 0.38, 0.23, true, 0.09);
      layer(0.02, 340, 132, 0.33, 0.034);
      break;
    case 'peek':
    case 'near':
      layer(0, 270, 475, 0.21, 0.043, false, 0.036);
      if (ghost) layer(0.08, 582, 670, 0.22, 0.021);
      break;
    case 'arrive':
    case 'play':
      layer(0, 294, 330, 0.25, 0.05);
      layer(0.105, 441, 493, 0.34, 0.041);
      break;
  }
  return () => {
    const now = ac.currentTime;
    bus.gain.setTargetAtTime(0, now, 0.006);
    for (const node of sources) node.stop(now + 0.04);
  };
}
