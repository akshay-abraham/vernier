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
    getFoley().harmonic(keys[i].hz);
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
    <div class="info">
      <div class="badge"><i></i> Memory synth</div>
      <h2 id="gameTitle">Resonance<span>.</span></h2>
      <p>Echo five notes to meet a companion. Take as long as you like.</p>
      <div class="shelf">
        {#each pets as name (name)}
          {@const owned = $collection.owned.includes(name)}
          {@const active = $collection.active.includes(name)}
          <button
            class="friend"
            disabled={!owned}
            aria-pressed={active}
            onclick={() => {
              togglePet(name);
              if (active)
                getFoley().companion('rest', name === 'Wisp', 0, true);
            }}
          >
            <span><Pet {name} mood={owned ? 'sit' : 'sleep'} /></span>
            <strong>
              {name}<small>
                {!owned ? 'Asleep' : active ? 'Rest' : 'Call'}
              </small>
            </strong>
          </button>
        {/each}
      </div>
    </div>
    <div class="instrument">
      <div class="panel">
        <div class="screen">
          <div class="meter" aria-hidden="true">
            {#each Array(length) as _, i}
              <i
                style:background={i < count
                  ? keys[pattern[i]].color
                  : undefined}
              ></i>
            {/each}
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
        <div class="speaker" aria-hidden="true"></div>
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
            <img
              src={`/synth/${pad.label}.webp`}
              width="220"
              height="220"
              alt=""
              loading="lazy"
            />
            <kbd>{pad.key}</kbd><span>{pad.label}</span>
          </button>
        {/each}
      </div>
      <div class="controls">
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
            getFoley().detent();
          }}
        >
          <i></i> Slow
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
    display: grid;
    grid-template-columns: 4fr 5fr;
    align-items: center;
    gap: clamp(24px, 5vw, 76px);
    background: #efece2;
    color: #211f1d;
    border-radius: 26px;
    padding: clamp(18px, 4vw, 52px);
    box-shadow:
      inset 0 2px #fff,
      0 5px #bcb7ab,
      0 22px 40px -28px #30261988;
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
  button:focus-visible {
    outline: 3px solid var(--pine);
    outline-offset: 5px;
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
    margin-top: 26px;
    gap: 24px;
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
  .instrument {
    min-width: 0;
    background: #dedcd3;
    padding: clamp(14px, 2vw, 26px);
    border-radius: 20px;
    box-shadow:
      inset 0 2px 5px #342e2226,
      0 2px #fff;
  }
  .screen {
    flex: 1;
    background: #202421;
    color: #fffcdd;
    padding: 14px 16px;
    border-radius: 10px;
    box-shadow: inset 0 4px 8px #0005;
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
    width: 24%;
    height: 56px;
    background: radial-gradient(circle, #514e48 1.7px, transparent 2px) 0 0/8px
      8px;
  }
  .pads {
    grid-template-columns: repeat(4, 1fr);
    margin: 20px 0 26px;
  }
  .pads button {
    position: relative;
    background: linear-gradient(145deg, #eae8e2, #dad8d2);
    height: clamp(104px, 11vw, 155px);
    border-radius: 9px;
    box-shadow:
      inset 0 2px #fff9,
      0 5px #bab7b0,
      0 7px 7px #24160838;
    isolation: isolate;
  }
  .pads button::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: var(--pad);
    opacity: 0;
  }
  .pads img {
    display: block;
    width: 88%;
    height: calc(100% - 28px);
    margin: 4px auto 0;
    object-fit: contain;
    mask-image: radial-gradient(
      ellipse closest-side,
      black 85%,
      transparent 100%
    );
  }
  .pads button span {
    font-size: 10px;
  }
  kbd {
    position: absolute;
    top: 7px;
    right: 8px;
    font: inherit;
  }
  .pads button::before {
    content: '';
    position: absolute;
    top: 9px;
    left: 8px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--pad);
  }
  .pads .lit,
  .pads button[aria-disabled='false']:active,
  .pads .hint {
    box-shadow:
      0 2px var(--pad),
      0 0 16px var(--pad);
    transform: translateY(4px);
  }
  .pads .lit::after,
  .pads button[aria-disabled='false']:active::after,
  .pads .hint::after {
    opacity: 1;
  }
  .pads .lit img,
  .pads button[aria-disabled='false']:active img,
  .pads .hint img {
    mix-blend-mode: multiply;
  }
  .controls button {
    border-radius: 10px;
    padding: 0 18px;
    box-shadow: 0 3px #958e82;
  }
  .start {
    background: #c32f17;
    color: #fff;
    flex: 1;
    box-shadow: 0 4px #7f2414;
  }
  .controls button:active {
    transform: translateY(2px);
    box-shadow: 0 1px #958e82;
  }
  .speed {
    background: #f9f7ee;
  }
  .speed i {
    background: #a7a59c;
  }
  .speed[aria-pressed='true'] i {
    background: var(--vermilion);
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
      width: 15%;
    }
    .machine {
      padding: 16px;
    }
    .instrument {
      padding: 12px;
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
      padding: 0 10px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pads button {
      transform: none !important;
    }
  }
</style>
