<script lang="ts">
  import { onDestroy } from 'svelte';
  import { getFoley } from '@/lib/foley';

  const pads = ['Low', 'Middle', 'High'];
  const notes = [293.66, 369.99, 440];
  const goal = 6;
  let pattern = $state<number[]>([]);
  let phase = $state<'idle' | 'listen' | 'echo' | 'miss' | 'next' | 'won'>(
    'idle'
  );
  let lit = $state(-1);
  let count = $state(0);
  let timer: number | undefined;
  let board: HTMLElement;

  function silence() {
    clearTimeout(timer);
    lit = -1;
  }
  onDestroy(silence);

  function pause() {
    if (phase !== 'listen') return;
    silence();
    phase = 'idle';
  }
  function play(index: number) {
    lit = index;
    getFoley().harmonic(notes[index]);
  }
  function listen() {
    if (phase === 'listen') return;
    silence();
    getFoley().unlock();
    if (phase === 'won') pattern = [];
    if (!pattern.length || phase === 'next') {
      do {
        pattern.push(Math.floor(Math.random() * pads.length));
      } while (pattern.length < 3);
    }
    phase = 'listen';
    count = 0;
    let cursor = 0;
    function beat() {
      if (cursor === pattern.length) {
        phase = 'echo';
        return;
      }
      play(pattern[cursor++]);
      timer = window.setTimeout(() => {
        lit = -1;
        timer = window.setTimeout(beat, 200);
      }, 420);
    }
    timer = window.setTimeout(beat, 320);
  }
  function hit(index: number) {
    if (phase !== 'echo') return;
    silence();
    play(index);
    timer = window.setTimeout(silence, 160);
    if (pattern[count] !== index) {
      phase = 'miss';
      return;
    }
    count++;
    if (count === pattern.length) phase = count === goal ? 'won' : 'next';
  }
  function key(event: KeyboardEvent) {
    if (
      !board?.contains(document.activeElement) ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (/^[123]$/.test(event.key)) hit(Number(event.key) - 1);
  }
</script>

<svelte:window onkeydown={key} onblur={pause} />
<svelte:document
  onvisibilitychange={() => {
    if (document.hidden) pause();
  }}
/>
<section
  id="resonance"
  bind:this={board}
  class="atelier-shell"
  aria-labelledby="resonance-title"
  data-chapter="07 · RESONANCE"
>
  <div class="deck">
    <div>
      <h2 id="resonance-title">Resonance</h2>
      <p>
        Watch the pads, then repeat the notes. Tap or use keys 1 to 3. Reach six
        notes to win.
      </p>
      <button class="start" onclick={listen} aria-disabled={phase === 'listen'}>
        {phase === 'listen'
          ? 'Playing…'
          : phase === 'won'
            ? 'Play again'
            : phase === 'next'
              ? 'Next round'
              : pattern.length
                ? 'Replay sequence'
                : 'Play'}
      </button>
    </div>
    <div>
      <div class="pads">
        {#each pads as label, i (label)}
          <button
            class:lit={lit === i}
            aria-disabled={phase !== 'echo'}
            onclick={() => hit(i)}
          >
            <b>{i + 1}</b>{label}
          </button>
        {/each}
      </div>
      <p role="status">
        {#if phase === 'listen'}Watch · {lit < 0 ? '…' : lit + 1}
        {:else if phase === 'echo'}Your turn · {count} / {pattern.length}
        {:else if phase === 'miss'}Try again · You got {count} right
        {:else if phase === 'won'}Six in tune. You win!
        {:else if phase === 'next'}In tune · {count} / {goal}
        {:else}Sound optional{/if}
      </p>
    </div>
  </div>
</section>

<style>
  section {
    padding-block: clamp(24px, 4vw, 56px);
  }
  .deck {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: clamp(24px, 5vw, 74px);
    background: var(--ink);
    color: var(--bg);
    padding: clamp(20px, 4vw, 48px);
    border-radius: 18px;
  }
  h2 {
    font: italic clamp(38px, 4vw, 58px)/1 var(--font-serif);
    margin: 0;
  }
  p {
    margin: 12px 0 0;
    max-width: 42ch;
    line-height: 1.5;
  }
  .pads {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  button {
    background: var(--bg);
    color: var(--ink);
    border: 0;
    border-radius: 9px;
    padding: 16px 2px;
    font: 600 12px var(--font-mono);
    box-shadow: 0 4px #aca69d;
    touch-action: manipulation;
  }
  button[aria-disabled='false'] {
    cursor: pointer;
  }
  button:focus-visible {
    outline: 3px solid var(--brass);
    outline-offset: 6px;
  }
  b {
    display: block;
    font: 700 30px var(--font-display);
    margin-bottom: 8px;
  }
  .start {
    margin-top: 18px;
    padding: 14px 18px;
    box-shadow: none;
  }
  .lit {
    color: var(--ink);
    background: #ff805e;
    box-shadow: 0 1px #c74a27;
  }
  @media (prefers-reduced-motion: no-preference) {
    .lit,
    .start:active {
      transform: translateY(3px);
    }
  }
  [role='status'] {
    text-align: center;
    max-width: none;
    font: 12px var(--font-mono);
    margin-top: 20px;
  }
  @media (max-width: 740px) {
    .deck {
      grid-template-columns: 1fr;
    }
  }
</style>
