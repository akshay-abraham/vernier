<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { getFoley } from '@/lib/foley';
  import {
    pets,
    collection,
    togglePet,
    reward,
    nextNote,
    type Pet as Name,
  } from '@/lib/companion';
  import SynthVolume from './SynthVolume.svelte';
  import Pet from './Pet.svelte';

  const keys = [
    { key: 'A', label: 'Sun', color: '#ff6537', hz: 261.63 },
    { key: 'S', label: 'Wave', color: '#6bcab8', hz: 329.63 },
    { key: 'D', label: 'Spark', color: '#f6c650', hz: 392 },
    { key: 'F', label: 'Orbit', color: '#96bce7', hz: 523.25 },
  ];
  const length = 5;
  let phase = $state<'idle' | 'demo' | 'echo' | 'miss' | 'won' | 'paused'>(
    'idle'
  );
  let pattern = $state<number[]>([]);
  let count = $state(0);
  let lit = $state(-1);
  let level = $state(80);
  let slow = $state(false);
  let winner = $state<Name | null>(null);
  let timer: number | undefined;
  let board: HTMLElement;
  let lastHit = -Infinity;
  function clear() {
    clearTimeout(timer);
    lit = -1;
  }
  let visible = $state(true);
  onMount(() => {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pause();
    });
    observer.observe(board);
    return () => observer.disconnect();
  });
  onDestroy(clear);
  function pause() {
    if (phase === 'demo') {
      clear();
      phase = 'paused';
    }
  }
  function sound(i: number) {
    lit = i;
    getFoley().harmonic(keys[i].hz, level / 100);
  }
  function play() {
    if (phase === 'demo') return;
    getFoley().unlock();
    clear();
    if (!pattern.length || phase === 'won') {
      pattern = [];
      winner = null;
      while (pattern.length < length) pattern.push(nextNote(pattern));
    }
    count = 0;
    phase = 'demo';
    // Give the last note a clear release. Echo has no deadline.
    let cursor = 0;
    function beat() {
      sound(pattern[cursor++]);
      timer = window.setTimeout(
        () => {
          lit = -1;
          if (cursor === length) {
            phase = 'echo';
            return;
          }
          timer = window.setTimeout(beat, slow ? 430 : 270);
        },
        slow ? 850 : 560
      );
    }
    timer = window.setTimeout(beat, 450);
  }
  function hit(i: number) {
    if (phase === 'demo' || phase === 'won' || phase === 'paused') return;
    const now = performance.now();
    if (now - lastHit < 85) return;
    lastHit = now;
    clear();
    sound(i);
    timer = window.setTimeout(clear, 240);
    if (phase === 'idle') return;
    if (pattern[count] !== i) {
      phase = 'miss';
      return;
    }
    phase = 'echo';
    count++;
    if (count === length) {
      winner = reward();
      phase = 'won';
      window.dispatchEvent(
        new CustomEvent('vernier:encore', { detail: winner })
      );
    }
  }
  function key(e: KeyboardEvent) {
    if (
      e.repeat ||
      e.isComposing ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !visible ||
      !board?.contains(document.activeElement)
    )
      return;
    const i = keys.findIndex(
      (k, i) => e.key.toUpperCase() === k.key || e.key === String(i + 1)
    );
    if (i >= 0) {
      e.preventDefault();
      hit(i);
    }
  }
  function start() {
    board.focus({ preventScroll: true });
    play();
  }
</script>

<svelte:window onkeydown={key} onblur={pause} />
<svelte:document
  onvisibilitychange={() => {
    if (document.hidden) pause();
  }}
/>
<section
  bind:this={board}
  tabindex="-1"
  id="resonance"
  data-playing={visible &&
    (phase === 'demo' || phase === 'echo' || phase === 'miss')}
  class="atelier-shell"
  data-chapter="07 · RESONANCE"
  aria-labelledby="gameTitle"
>
  <div class="machine" data-sound-bound>
    <div class="fasteners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="info">
      <div class="badge"><i></i> Vernier <span>RS–05</span></div>
      <h2 id="gameTitle">Resonance<span>.</span></h2>
      <p>Play back five notes to wake a companion. There’s no time limit.</p>
      <div class="shelf">
        {#each pets as name (name)}
          {@const owned = $collection.owned.includes(name)}
          {@const active = $collection.active.includes(name)}
          <button
            class="friend"
            disabled={!owned || active}
            aria-pressed={active}
            onclick={() => {
              togglePet(name);
            }}
          >
            <span><Pet {name} mood={owned ? 'sit' : 'sleep'} /></span>
            <strong>
              {name}<small>
                {!owned ? 'Asleep' : active ? 'Awake' : 'Call'}
              </small>
            </strong>
          </button>
        {/each}
        <div class="levels" aria-hidden="true">
          {#each keys as pad, i (pad.key)}
            <div style:--led={pad.color}>
              {#each Array(8) as _, n}
                <i class:on={lit === i && n < Math.ceil(level * 0.08)}></i>
              {/each}
            </div>
          {/each}
        </div>
      </div>
    </div>
    <div class="instrument">
      <div class="panel">
        <div class="screen">
          <div class="meter" aria-hidden="true">
            {#each Array(length) as _, i}
              <i
                style:--glow={i < count ? keys[pattern[i]].color : undefined}
                style:background={i < count
                  ? keys[pattern[i]].color
                  : undefined}
              ></i>
            {/each}
          </div>
          <div class="legend" aria-hidden="true">
            <span>SEQ / 05</span><span>{slow ? 'SLOW' : 'STD'} · {level}%</span>
          </div>
          <output aria-live="polite">
            {#if phase === 'idle'}Ready to play
            {:else if phase === 'demo'}{lit === -1
                ? 'Listen…'
                : keys[lit].label}
            {:else if phase === 'paused'}Paused · Replay
            {:else if phase === 'miss'}Try {keys[pattern[count]].label} again
            {:else if phase === 'won'}{winner} is awake!
            {:else}Your turn · {count} / {length}{/if}
          </output>
        </div>
        <div class="speaker" aria-hidden="true">
          {#each Array(8) as _}<div>
              {#each Array(17) as _}<i></i>{/each}
            </div>{/each}
        </div>
      </div>
      <div class="pads">
        {#each keys as pad, i (pad.key)}
          <button
            style:--pad={pad.color}
            class:lit={lit === i}
            class:hint={phase === 'miss' && i === pattern[count]}
            aria-label={pad.label + ' · ' + pad.key}
            aria-keyshortcuts={pad.key}
            aria-disabled={phase === 'demo' ||
              phase === 'paused' ||
              phase === 'won'}
            onclick={() => hit(i)}
          >
            <span class="face">
              <img
                src={`/synth/${pad.label}.webp`}
                width="220"
                height="220"
                alt=""
                loading="lazy"
              />
              <kbd>{pad.key}</kbd><span>{pad.label}</span>
            </span>
          </button>
        {/each}
      </div>
      <div class="controls">
        <SynthVolume bind:level />
        <button class="start" aria-disabled={phase === 'demo'} onclick={start}>
          {phase === 'demo'
            ? 'Playing…'
            : phase === 'idle'
              ? '▶ Play'
              : phase === 'won'
                ? 'Play again'
                : '↻ Replay'}
        </button>
        <button
          class="speed"
          aria-pressed={slow}
          disabled={phase === 'demo'}
          onclick={() => {
            slow = !slow;
            getFoley().tick(slow ? 0.76 : 0.89);
          }}
        >
          <i aria-hidden="true"></i><span>Slow</span>
        </button>
      </div>
      <small class="tip">
        <span>Keyboard recommended · A S D F</span><span>
          Tap the shapes in order
        </span>
      </small>
    </div>
  </div>
</section>

<style>
  section {
    padding-block: clamp(26px, 5vw, 64px);
    scroll-margin-top: 84px;
  }
  .machine {
    position: relative;
    perspective: 1100px;
    display: grid;
    grid-template-columns: 4fr 5fr;
    align-items: center;
    gap: clamp(24px, 5vw, 76px);
    background:
      repeating-linear-gradient(92deg, #ffffff06 0 1px, transparent 1px 3px),
      linear-gradient(148deg, #f6f4ed 0%, #dfded6 62%, #d5d4cb 100%);
    color: #211f1d;
    border-radius: 18px;
    padding: clamp(28px, 4vw, 52px);
    box-shadow:
      inset 1px 2px 2px #fff,
      inset -2px -3px 3px #aaa99e,
      0 3px #9e9c92,
      0 5px #514e45,
      0 10px #858076,
      0 12px #444139,
      0 19px 14px -9px #211c1680,
      0 38px 44px -21px #30261960;
  }
  .fasteners {
    position: absolute;
    inset: 12px;
    pointer-events: none;
    display: grid;
    grid-template-columns: 1fr auto;
    align-content: space-between;
  }
  .fasteners i {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background:
      linear-gradient(
        134deg,
        transparent 41%,
        #58544a 42% 55%,
        transparent 56%
      ),
      linear-gradient(#eee, #aca99f);
    box-shadow:
      0 1px #fff,
      0 -1px 2px #46443d,
      inset 0 0 2px #342a22;
  }
  .fasteners i:nth-child(even) {
    transform: rotate(70deg);
  }
  .info {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    justify-content: center;
    position: relative;
  }
  .badge span {
    background: #292922;
    color: #f7f5ee;
    padding: 4px 7px;
    border-radius: 3px;
  }
  .badge i,
  .speed i {
    box-shadow:
      inset 0 2px 3px #54261077,
      0 1px white;
  }
  .badge,
  .tip,
  button,
  output {
    font: 600 12px var(--font-mono);
  }
  .badge {
    display: flex;
    align-items: center;
    gap: 9px;
    letter-spacing: 0.11em;
    text-transform: uppercase;
  }
  .badge i,
  .speed i {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--vermilion);
  }
  h2 {
    font: 800 clamp(37px, 5vw, 72px)/1.03 var(--font-display);
    letter-spacing: -0.06em;
    margin: 14px 0;
  }
  h2 span {
    color: var(--vermilion);
  }
  p {
    margin: 0;
    max-width: 34ch;
    line-height: 1.5;
  }
  button {
    cursor: pointer;
    color: inherit;
    border: 0;
    min-height: 44px;
    background: none;
    touch-action: manipulation;
    padding: 0;
  }
  button:disabled,
  button[aria-disabled='true'] {
    cursor: default;
  }
  section:focus,
  button:focus-visible {
    outline: none;
  }
  button:focus-visible {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .friend:focus-visible,
  .speed:focus-visible {
    color: #9e240e;
  }
  .shelf,
  .friend,
  .controls,
  .panel {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .shelf {
    margin-top: 28px;
    gap: 18px;
    border-top: 1px solid #ada99e;
    box-shadow: inset 0 1px #fffc;
    padding-top: 18px;
  }
  .friend {
    gap: 6px;
    text-align: left;
  }
  .friend span {
    width: clamp(44px, 5vw, 64px);
  }
  .friend small {
    display: block;
    margin-top: 3px;
    font-size: 11px;
  }
  .friend[aria-pressed='true'] small {
    color: var(--pine);
  }
  .levels {
    display: flex;
    gap: 3px;
    margin-left: auto;
    padding: 7px 9px;
    background: #383632;
    border-radius: 5px;
    box-shadow:
      inset 0 2px 3px #171513,
      0 1px #fff;
  }
  .levels div {
    display: flex;
    gap: 2px;
    flex-direction: column-reverse;
  }
  .levels i {
    width: 8px;
    height: 3px;
    background: #54544c;
    border-radius: 1px;
    transition: background 0.3s;
  }
  .levels i.on {
    background: var(--led);
    box-shadow: 0 0 4px var(--led);
    transition: none;
  }
  .instrument {
    min-width: 0;
  }
  .screen {
    flex: 1;
    min-width: 0;
    background:
      repeating-linear-gradient(0deg, #0002 0 1px, transparent 1px 3px),
      linear-gradient(165deg, #302d29, #171614 52%, #24211f);
    color: #ff764e;
    text-shadow: 0 0 7px #ff613785;
    padding: 16px 18px;
    border-radius: 7px;
    box-shadow:
      0 1px 1px #fff,
      0 -2px 1px #686459,
      inset 0 4px 7px #000a,
      inset 0 0 0 3px #252320;
  }
  output {
    font-size: clamp(13px, 1.45vw, 18px);
  }
  .meter,
  .pads {
    display: grid;
    gap: clamp(6px, 1vw, 12px);
  }
  .meter {
    grid-template-columns: repeat(5, 1fr);
    margin-bottom: 12px;
  }
  .meter i {
    height: 5px;
    background: #54564b;
    border-radius: 2px;
  }
  .speaker {
    width: 29%;
    padding: 6px;
    display: grid;
    gap: 4px;
    border-radius: 5px;
    background: linear-gradient(125deg, #dad8ce, #c9c6bd);
    box-shadow:
      inset 0 1px 2px #332f2766,
      0 1px #fff;
  }
  .speaker div {
    display: flex;
    justify-content: space-between;
    gap: 1px;
  }
  .speaker i {
    width: clamp(4px, 0.38vw, 6px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: #262520;
    box-shadow:
      inset 0 1.5px 1px #070707,
      0 -1px 0.5px #87847a,
      0 1px 1px #fff;
  }
  .levels,
  .screen {
    position: relative;
    isolation: isolate;
    background: linear-gradient(165deg, #353431, #121310 46%, #23231e);
    box-shadow:
      inset 0 0 0 2px #37352e,
      inset 0 5px 8px #000,
      0 -1px #888579,
      0 1px 1px #fff;
  }
  .levels::after,
  .screen::after {
    content: '';
    pointer-events: none;
    position: absolute;
    inset: 2px;
    border-radius: inherit;
    background:
      linear-gradient(
        119deg,
        #ffffff1c,
        #ffffff08 34%,
        #fff0 34.5%,
        #fff0 72%,
        #ffffff0d 72.5%,
        #ffffff19 82%,
        #ffffff05 83%
      ),
      repeating-linear-gradient(0deg, #0002 0 1px, transparent 1px 3px);
    box-shadow:
      inset 0 1px #ffffff45,
      inset 0 -1px #ffffff21;
  }
  .levels i.on {
    box-shadow:
      0 0 4px var(--led),
      0 0 9px var(--led);
  }
  .screen {
    padding: 12px 16px;
    color: #ff8655;
    text-shadow:
      0 0 3px #ff4915a8,
      0 0 10px #ff490099;
  }
  .legend {
    font: 10px var(--font-mono);
    letter-spacing: 0.07em;
    color: #f5a06d;
    display: flex;
    justify-content: space-between;
    margin: 8px 0 2px;
  }
  .screen output {
    text-transform: uppercase;
    letter-spacing: 0.035em;
  }
  .meter {
    margin: 0;
  }
  .meter i {
    box-shadow: 0 0 4px var(--glow, transparent);
  }
  .pads {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: clamp(5px, 0.75vw, 11px);
    margin: 22px 0 14px;
  }
  .pads button {
    height: clamp(106px, 11vw, 152px);
    position: relative;
    border-radius: 8px;
    background: #99968e;
    box-shadow:
      inset 0 2px 4px #524e4766,
      0 1px 1px #fff;
  }
  .face {
    display: block;
    position: absolute;
    inset: 2px 2px 8px;
    pointer-events: none;
    border-radius: 6px;
    background: linear-gradient(155deg, #f0eee7, #ddd9d1);
    box-shadow:
      inset 0 2px 1px #fff9,
      inset -1px -1px 1px #93918777,
      0 2px #c6c3ba,
      0 5px #a39f95,
      0 7px 6px #3a352d55;
    transition:
      transform 70ms,
      box-shadow 70ms;
  }
  .face img {
    display: block;
    width: 86%;
    height: calc(100% - 29px);
    object-fit: contain;
    margin: 6px auto 0;
    mask-image: radial-gradient(closest-side, #000 83%, transparent 100%);
  }
  .face span {
    font: 600 10px var(--font-mono);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .face kbd {
    position: absolute;
    top: 7px;
    right: 8px;
    font: inherit;
  }
  .face::before {
    content: '';
    position: absolute;
    left: 7px;
    top: 7px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--pad);
    box-shadow:
      inset 0 1px 1px #0003,
      0 1px #fff;
  }
  .pads button:focus-visible .face span {
    text-decoration: underline 2px;
    text-underline-offset: 3px;
  }
  .pads button:focus-visible .face::before,
  .pads .hint .face::before {
    box-shadow: 0 0 7px 3px var(--pad);
  }
  .pads .hint .face {
    background: color-mix(in srgb, var(--pad) 44%, #f5f1e6);
  }
  .pads .lit .face,
  .pads button[aria-disabled='false']:active .face {
    transform: translateY(4px);
    background: linear-gradient(155deg, #fff5, transparent 60%), var(--pad);
    box-shadow:
      inset 0 2px 2px #fff6,
      inset 0 -1px 2px #0002,
      0 2px #928c80,
      0 2px 4px #352f2533;
  }
  .pads :is(.lit, .hint, [aria-disabled='false']:active) img {
    mix-blend-mode: multiply;
  }
  .pads :is(.lit, [aria-disabled='false']:active) .face::before {
    background: #fff8df;
    box-shadow: 0 0 5px #fff8df;
  }
  @media (max-width: 1100px) {
    .speaker i:nth-child(n + 13) {
      display: none;
    }
  }
  @media (max-width: 540px) {
    .speaker i:nth-child(n + 8) {
      display: none;
    }
    .speaker div {
      gap: 2px;
    }
    .speaker i {
      width: 3px;
    }
    .screen output {
      font-size: 12px;
    }
    .legend {
      font-size: 9px;
    }
  }
  .controls {
    gap: clamp(8px, 1.2vw, 16px);
  }
  .controls button {
    border-radius: 6px;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    padding: 0 18px;
    box-shadow: 0 3px #958e82;
  }
  .start {
    background: linear-gradient(#ec4d25, #c53211);
    color: #fff;
    flex: 1;
    box-shadow:
      inset 0 2px 2px #ff916f,
      0 4px #802b14,
      0 6px 5px #33231755;
  }
  .controls button:not(.speed):active {
    transform: translateY(2px);
    box-shadow: 0 1px #958e82;
  }
  .controls .speed {
    background: none;
    display: flex;
    gap: 6px;
    align-items: center;
    box-shadow: none;
    padding: 0 4px;
  }
  .speed i {
    display: block;
    width: 40px;
    height: 20px;
    background: #68665f;
    position: relative;
    border-radius: 4px;
    box-shadow:
      inset 1px 3px 4px #161613b3,
      0 1px 1px #fff;
  }
  .speed i::after {
    content: '';
    position: absolute;
    inset: 0 auto 2px 2px;
    width: 19px;
    border-radius: 3px;
    background:
      repeating-linear-gradient(90deg, #e9e7de 0 2px, #aba79d 2px 3px)
        center/11px 10px no-repeat,
      linear-gradient(#fffdf5, #ccc9c0);
    box-shadow:
      0 2px #aaa599,
      1px 3px 3px #0006;
    transition: transform 0.14s;
  }
  .speed[aria-pressed='true'] i {
    background: #e45123;
  }
  .speed[aria-pressed='true'] i::after {
    transform: translateX(17px);
  }
  .tip {
    display: block;
    margin-top: 18px;
    text-align: center;
    font-size: 11px;
    color: #575249;
  }
  .tip span + span {
    display: none;
  }
  @media (max-width: 830px) {
    .machine {
      grid-template-columns: 1fr;
    }
    .shelf {
      margin-top: 14px;
      padding-top: 10px;
    }
    .friend span {
      width: 52px;
    }
    .pads button {
      font-size: 11px;
    }
  }
  @media (pointer: coarse), (max-width: 540px) {
    kbd,
    .tip span:first-child {
      display: none;
    }
    .tip span + span {
      display: inline;
    }

    .speaker {
      width: 20%;
    }
    .machine {
      padding: 28px 16px 23px;
    }
    .instrument {
      padding: 0;
    }
    .shelf {
      justify-content: space-around;
    }
    .panel {
      gap: 8px;
    }
    .screen {
      padding: 12px;
    }
    .controls button {
      padding: 0 7px;
      letter-spacing: 0.02em;
    }
  }
  @media (max-width: 980px) {
    .levels {
      padding: 6px;
    }
    .levels i {
      width: 5px;
    }
    .shelf {
      gap: 10px;
    }
  }
  @media (max-width: 830px) {
    .machine {
      gap: 17px;
    }
    .info {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
    }
    .info p,
    .info .shelf {
      grid-column: 1/-1;
    }
    .info h2 {
      grid-area: 1/1;
    }
    .info .badge {
      grid-area: 1/2;
    }
    .shelf {
      justify-content: flex-start;
    }
  }
  @media (max-width: 540px) {
    .badge {
      flex-direction: column-reverse;
      gap: 4px;
    }
    .badge i {
      display: none;
    }
    .friend {
      gap: 3px;
    }
    .friend span {
      width: 44px;
    }
    .levels {
      margin-left: auto;
    }
    .controls {
      gap: 9px;
    }
    .info h2 {
      font-size: clamp(29px, 9vw, 42px);
    }
    .shelf {
      margin-top: 11px;
    }
  }
  @media (max-width: 420px) {
    .controls .speed {
      flex-direction: column;
      font-size: 9px;
      gap: 4px;
      justify-content: center;
    }
    .speaker {
      width: 22%;
    }
  }
  @media (max-width: 360px) {
    .levels {
      display: none;
    }
    .shelf {
      justify-content: space-around;
    }
  }
  @media (max-width: 540px) {
    .fasteners {
      inset: 9px;
    }
    .fasteners i {
      width: 7px;
      height: 7px;
    }
    .pads {
      margin: 14px 0;
      gap: 4px;
      padding: 4px 4px 9px;
    }
    .badge {
      font-size: 10px;
    }
    h2 {
      margin: 8px 0;
    }
    p {
      font-size: 14px;
    }
    .tip {
      font-size: 10px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .face,
    .speed i::after {
      transition: none;
    }
  }
</style>
