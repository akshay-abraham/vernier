<script lang="ts">
  import { onDestroy } from 'svelte';
  import { getFoley } from '@/lib/foley';

  import Pet from './Pet.svelte';
  import { pets, companion, adopt, responseFor } from '@/lib/companion';

  const pads = pets;
  const instructions = [
    'Repeat the notes in order.',
    'Play the notes backwards.',
    'Swap left and right. Keep the middle.',
  ];
  const answer = $derived(responseFor(pets[chosen], pattern));
  let chosen = $state(0);
  let reward = $state(false);
  function choose(i: number) {
    if (phase === 'listen' || phase === 'echo') return;
    chosen = i;
    getFoley().harmonic(notes[i]);
    adopt(pets[i]);
  }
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
    if (phase === 'won') {
      pattern = [];
      reward = false;
    }
    if (!pattern.length || phase === 'next') {
      do {
        // Avoid long runs of the same note.
        const last = pattern.at(-1);
        const options = [0, 1, 2].filter(
          (n) => n !== last || n !== pattern.at(-2)
        );
        pattern.push(options[Math.floor(Math.random() * options.length)]);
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
      timer = window.setTimeout(
        () => {
          lit = -1;
          timer = window.setTimeout(beat, 200);
        },
        420 - (pattern.length - 3) * 30
      );
    }
    timer = window.setTimeout(beat, 320);
  }
  function hit(index: number) {
    if (phase !== 'echo') return;
    silence();
    play(index);
    timer = window.setTimeout(silence, 160);
    if (answer[count] !== index) {
      phase = 'miss';
      return;
    }
    count++;
    if (count === pattern.length) {
      phase = count === goal ? 'won' : 'next';
      if (phase === 'won') {
        adopt(pets[chosen]);
        reward = true;
        window.dispatchEvent(new Event('vernier:encore'));
      }
    }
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
      <p>{instructions[chosen]} Wake {pets[chosen]} at six notes.</p>
      <div class="choices" role="group" aria-label="Choose a companion">
        {#each pets as name, i (name)}
          <button
            aria-pressed={chosen === i}
            disabled={phase === 'listen' || phase === 'echo'}
            onclick={() => {
              if (chosen === i) return;
              silence();
              pattern = [];
              count = 0;
              reward = false;
              phase = 'idle';
              chosen = i;
            }}
          >
            {name}
          </button>
        {/each}
      </div>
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
      {#if phase !== 'listen' && phase !== 'echo' && $companion !== pets[chosen]}
        <button class="preview" onclick={() => choose(chosen)}>
          Meet {pets[chosen]} now
        </button>
      {/if}
    </div>
    <div>
      <div class="score" aria-hidden="true">
        {#each Array(goal) as _, i}
          <i class:filled={i < count} class:active={i < pattern.length}></i>
        {/each}
      </div>
      <div class="pads">
        {#each pads as label, i (label)}
          <button
            class:lit={lit === i}
            aria-disabled={phase !== 'echo'}
            onclick={() => hit(i)}
          >
            <span class="portrait">
              <Pet
                name={label}
                awake={lit === i || reward || $companion === label}
              />
            </span><b>{i + 1}</b>
            {label}
          </button>
        {/each}
      </div>
      <p role="status">
        {#if phase === 'listen'}Watch · {lit < 0 ? '…' : lit + 1}
        {:else if phase === 'echo'}Your turn · {count} / {pattern.length}
        {:else if phase === 'miss'}Try again · You got {count} right
        {:else if phase === 'won'}Six in tune. {pets[chosen]} is coming along!
        {:else if phase === 'next'}In tune · {count} / {goal}
        {:else}Tap the pads or press 1, 2, 3{/if}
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
    font: 700 12px var(--font-mono);
  }
  .portrait {
    display: block;
    margin: 0 auto 12px;
    width: 78%;
    max-width: 100px;
  }
  .choices,
  .score {
    display: flex;
    gap: 6px;
    margin: 18px 0 0;
  }
  .choices button,
  .preview {
    background: none;
    box-shadow: none;
    color: var(--bg);
    padding: 10px;
    min-height: 44px;
    cursor: pointer;
  }
  .choices button {
    border: 1px solid #716a61;
  }
  .choices button[aria-pressed='true'] {
    border-color: #ff805e;
    color: #ff997f;
  }
  .preview {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .score {
    margin: 0 0 18px;
  }
  .score i {
    flex: 1;
    height: 5px;
    border-radius: 3px;
    background: #47423d;
  }
  .score i.active {
    background: #978b7f;
  }
  .score i.filled {
    background: #ff805e;
  }
  @media (prefers-reduced-motion: no-preference) {
    .lit .portrait {
      transform: translateY(-8px) rotate(6deg);
    }
    .portrait {
      transition: transform 110ms ease-out;
    }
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
