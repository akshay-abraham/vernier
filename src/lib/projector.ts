// Belt, pulley and bearing noise. The periodic components complete whole
// cycles in two seconds, and the grain fades at the loop seam.
export function motorLoop(ac: AudioContext) {
  const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let low = 0,
    high = 0;
  for (let i = 0; i < data.length; i++) {
    const phase = (2 * Math.PI * i) / ac.sampleRate;
    const white = Math.random() * 2 - 1;
    high += (white - high) * 0.095;
    low += (white - low) * 0.019;
    const seam = Math.min(1, i / 512, (data.length - i - 1) / 512);
    const belt = Math.sin(phase * 91 + 0.13 * Math.sin(phase * 3));
    const pulley = Math.sin(phase * 182 + 0.24 * Math.sin(phase * 6));
    data[i] =
      (0.12 * belt + 0.046 * pulley + (high - low) * seam * 0.43) *
      (0.88 + 0.12 * Math.sin(phase * 12));
  }
  return buffer;
}

export function startMotor(
  ac: AudioContext,
  out: AudioNode,
  buffer: AudioBuffer
) {
  const motor = ac.createBufferSource();
  const gain = ac.createGain();
  motor.buffer = buffer;
  motor.loop = true;
  motor.playbackRate.value = 0.56;
  motor.playbackRate.setTargetAtTime(1, ac.currentTime, 0.067);
  gain.gain.value = 0;
  motor.connect(gain).connect(out);
  motor.start();
  return {
    level(amount: number) {
      gain.gain.setTargetAtTime(0.044 * amount, ac.currentTime, 0.075);
    },
    stop(brake: boolean) {
      const t = ac.currentTime;
      motor.playbackRate.setTargetAtTime(0.38, t, 0.052);
      gain.gain.setTargetAtTime(0, t, brake ? 0.042 : 0.008);
      motor.stop(t + (brake ? 0.24 : 0.05));
      motor.onended = () => {
        motor.disconnect();
        gain.disconnect();
      };
    },
  };
}

export function reelLevel(top: number, height: number, viewport: number) {
  if (height <= 0 || viewport <= 0) return 0;
  const visible = Math.max(
    0,
    Math.min(top + height, viewport) - Math.max(0, top)
  );
  const fraction = visible / Math.min(height, viewport);
  const proximity = Math.max(
    0,
    1 - Math.abs(top + height / 2 - viewport / 2) / (viewport / 2)
  );
  return Math.max(0, (fraction - 0.2) / 0.8) * (0.25 + 0.75 * proximity);
}
