// Keep the display deadline separate from the elapsed simulation time.
// A small tolerance absorbs fractional refresh intervals without losing a frame.
export class FrameClock {
  private last = 0;
  private deadline = 0;
  reset(now: number) {
    this.last = this.deadline = now;
  }
  step(now: number, fps: number): number {
    if (now < this.deadline - 0.5 || now <= this.last) return 0;
    const interval = 1000 / fps;
    this.deadline += interval;
    if (this.deadline <= now + 0.5) this.deadline = now + interval;
    const seconds = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    return seconds;
  }
}
