<script lang="ts">
  import { getFoley } from '@/lib/foley';
  let { level = $bindable(80) }: { level: number } = $props();
  let drag = $state.raw<{
    x: number;
    y: number;
    start: number;
    axis?: 'x' | 'y';
    id: number;
  } | null>(null);
  let lastTick = 0;
  function set(value: number) {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    if (
      Math.floor(next / 10) !== Math.floor(level / 10) &&
      performance.now() - lastTick > 95
    ) {
      lastTick = performance.now();
      if (next > 0) getFoley().detent(0.8 + next * 0.004);
    }
    level = next;
  }
  function start(e: PointerEvent & { currentTarget: HTMLInputElement }) {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, start: level, id: e.pointerId };
  }
  function change(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = drag.y - e.clientY;
    // Lock the axis after the initial gesture. Integrate from the last
    // sample so reversing at either limit or pressing Shift never jumps.
    if (!drag.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 3) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const delta = drag.axis === 'x' ? dx : dy;
    drag.start = Math.max(
      0,
      Math.min(100, drag.start + delta * (e.shiftKey ? 0.1 : 0.55))
    );
    drag.x = e.clientX;
    drag.y = e.clientY;
    set(drag.start);
  }
</script>

<label
  class="volume"
  class:dragging={!!drag}
  style:--turn={`${level * 2.7 - 135}deg`}
  title="Drag up or right to increase volume. Shift for fine control."
>
  <input
    type="range"
    min="0"
    max="100"
    aria-label="Synth volume"
    aria-valuetext={level + ' percent'}
    value={level}
    oninput={(e) => {
      if (!drag) set(e.currentTarget.valueAsNumber);
    }}
    onpointerdown={start}
    onpointermove={change}
    onpointerup={() => (drag = null)}
    onlostpointercapture={() => (drag = null)}
    onpointercancel={() => (drag = null)}
    onmousedown={(e) => e.preventDefault()}
  />
  <span class="scale" aria-hidden="true">
    {#each Array(31) as _, i}<i
        class:major={i % 5 === 0}
        style:transform={`rotate(${i * 9 - 135}deg)`}
      ></i>{/each}
    <span class="knob"><span class="cap"></span></span>
  </span>
  <span class="readout">VOL <b>{level}</b></span>
</label>

<style>
  .volume {
    display: flex;
    align-items: center;
    gap: 8px;
    position: relative;
    font: 600 10px var(--font-mono);
    user-select: none;
    touch-action: none;
  }
  input {
    appearance: none;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: ns-resize;
    touch-action: none;
    z-index: 2;
    margin: 0;
  }
  .scale {
    position: relative;
    width: 70px;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
  }
  i {
    position: absolute;
    left: calc(50% - 0.5px);
    top: 0;
    width: 1px;
    height: 100%;
    background: linear-gradient(#737067 4px, transparent 4px);
  }
  i.major {
    background: linear-gradient(#292723 7px, transparent 7px);
    width: 2px;
  }
  .knob {
    width: 75%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(145deg, #141413, #63615c);
    box-shadow:
      0 1px 1px white,
      inset 0 2px 4px #000,
      2px 5px 6px #211a1550;
    display: grid;
    place-items: center;
  }
  .cap {
    width: 89%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: repeating-conic-gradient(#151514 0deg 3deg, #595855 4deg 6deg);
    box-shadow:
      0 3px 0 #191817,
      0 5px 6px #19181799;
    position: relative;
    transform: translateY(-4px);
  }
  .cap::before,
  .cap::after {
    content: '';
    position: absolute;
  }
  .cap::before {
    inset: 3px;
    border-radius: 50%;
    background: linear-gradient(150deg, #63625f, #302f2d 65%, #252523);
    box-shadow:
      inset 1px 1px 1px #ffffff70,
      0 1px 2px #000;
  }
  .cap::after {
    inset: 0;
    background: linear-gradient(#ff6332, #ff6332) center 3px / 3px 35% no-repeat;
    transform: rotate(var(--turn));
  }
  .dragging .cap {
    transform: translateY(-2px);
  }
  .readout {
    letter-spacing: 0.08em;
    display: grid;
    text-align: center;
    gap: 3px;
  }
  b {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  input:focus-visible ~ .readout,
  .dragging .readout {
    color: #ac260e;
    text-decoration: underline;
  }
  @media (max-width: 540px) {
    .scale {
      width: 58px;
    }
    .volume {
      gap: 2px;
    }
    .readout {
      font-size: 9px;
    }
    b {
      font-size: 11px;
    }
  }
</style>
