<script lang="ts">
  import { onMount } from 'svelte';
  import { companion, pets, adopt, restorePet } from '@/lib/companion';
  import { getFoley } from '@/lib/foley';
  import Pet from './Pet.svelte';

  let menu = $state(false);
  let tucked = $state(false);
  let look = $state(0);
  let right = $state(false);
  let dock: HTMLDivElement;
  let trigger: HTMLButtonElement;
  onMount(restorePet);

  function greet() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const leap = $companion === 'Fold' ? -44 : $companion === 'Pip' ? -22 : -12;
    trigger?.animate(
      [
        { transform: 'translateY(0)' },
        { transform: `translateY(${leap}px) rotate(-9deg)` },
        { transform: 'translateY(0)' },
      ],
      { duration: 520, easing: 'ease-in-out' }
    );
  }
  function move() {
    dock.style.removeProperty('--x');
    dock.style.removeProperty('--y');
    right = !right;
    close();
  }
  function close() {
    menu = false;
    trigger?.focus({ preventScroll: true });
  }
  $effect(() => {
    const name = $companion;
    if (!name || menu) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;

    let settle: number | undefined;
    const narrow = matchMedia('(max-width: 600px)');
    function tuck() {
      if (
        !narrow.matches ||
        motion.matches ||
        dock?.contains(document.activeElement)
      )
        return;
      tucked = true;
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        tucked = false;
      }, 800);
    }
    window.addEventListener('scroll', tuck, { signal, passive: true });
    let lastTime = 0;
    let cursor: number | undefined;
    let hidden = false;
    function roam() {
      clearTimeout(timer);
      if (document.hidden || motion.matches) {
        look = 0;
        dock?.style.removeProperty('--x');
        dock?.style.removeProperty('--y');
        return;
      }
      if (!dock?.contains(document.activeElement) && !dock?.matches(':hover')) {
        const distance =
          innerWidth < 600 ? 18 : Math.min(innerWidth * 0.19, 240);
        // Pip stalks the pointer along the bottom margin. Wisp ducks below it.
        const edge = right ? -1 : 1;
        const follow = name === 'Pip' && innerWidth > 740 ? cursor : undefined;
        const x =
          edge *
          (follow !== undefined
            ? Math.min(
                distance,
                Math.max(0, (right ? innerWidth - follow : follow) - 48)
              )
            : Math.random() * distance);
        hidden = name === 'Wisp' && !hidden && Math.random() < 0.32;
        const y = hidden
          ? 24
          : name === 'Pip'
            ? 0
            : -Math.random() * (name === 'Fold' ? 85 : 48);
        dock?.style.setProperty('--x', x + 'px');
        dock?.style.setProperty('--y', y + 'px');
      }
      timer = window.setTimeout(roam, 3500 + Math.random() * 4000);
    }
    window.addEventListener(
      'pointermove',
      (event) => {
        if (
          motion.matches ||
          event.pointerType === 'touch' ||
          event.timeStamp - lastTime < 90
        )
          return;
        lastTime = event.timeStamp;
        cursor = event.clientX;
        const target = event.clientX - dock.getBoundingClientRect().left - 32;
        look = Math.max(-4, Math.min(4, Math.round(target / 36)));
      },
      { signal, passive: true }
    );
    if (name === 'Fold') {
      window.addEventListener(
        'scrollend',
        () => {
          if (!narrow.matches && !document.hidden && !dock?.matches(':hover'))
            greet();
        },
        { signal }
      );
    }
    document.addEventListener('astro:page-load', greet, { signal });
    window.addEventListener('vernier:encore', greet, { signal });
    window.addEventListener('resize', roam, { signal });
    document.addEventListener('visibilitychange', roam, { signal });
    motion.addEventListener('change', roam, { signal });
    greet();
    roam();
    return () => {
      controller.abort();
      clearTimeout(settle);
      tucked = false;
      clearTimeout(timer);
    };
  });
</script>

{#if $companion}
  <div
    class="dock"
    class:right
    class:tucked
    bind:this={dock}
    onfocusout={(e) => {
      if (e.relatedTarget && !dock.contains(e.relatedTarget as Node))
        menu = false;
    }}
    role="group"
    aria-label="Companion"
  >
    <button
      class="pet"
      bind:this={trigger}
      aria-expanded={menu}
      aria-label={`${$companion}, companion controls`}
      onclick={() => {
        menu = !menu;
        greet();
        getFoley().harmonic(pets.indexOf($companion!));
      }}
    >
      <span class:float={$companion !== 'Pip'}>
        <Pet name={$companion} {look} />
      </span>
    </button>
    {#if menu}
      <div class="actions">
        <strong>{$companion}</strong>
        <button
          onclick={() => {
            adopt(pets[(pets.indexOf($companion!) + 1) % pets.length]);
            close();
          }}
        >
          Switch
        </button>
        <button onclick={move}> Move </button>
        <button
          onclick={() => {
            menu = false;
            adopt(null);
          }}
        >
          Rest
        </button>
      </div>
    {/if}
  </div>
{/if}
<svelte:window
  onkeydown={(e) => {
    if (menu && e.key === 'Escape') close();
  }}
  onpointerdown={(e) => {
    if (menu && !dock.contains(e.target as Node)) menu = false;
  }}
/>

<style>
  .dock {
    position: fixed;
    bottom: max(14px, env(safe-area-inset-bottom));
    left: 16px;
    z-index: 98;
    transform: translate(var(--x, 0), var(--y, 0));
  }
  .right {
    left: auto;
    right: 16px;
    bottom: calc(50px + env(safe-area-inset-bottom));
  }
  button {
    cursor: pointer;
    color: inherit;
    min-height: 44px;
  }
  .pet {
    width: 66px;
    background: none;
    border: 0;
    padding: 0;
    display: block;
  }
  .pet span {
    display: block;
  }
  .actions {
    position: absolute;
    bottom: 100%;
    left: 0;
    background: var(--ink);
    color: var(--bg);
    padding: 4px 10px;
    display: flex;
    align-items: center;
    gap: 4px;
    border-radius: 12px;
    font: 12px var(--font-mono);
  }
  .right .actions {
    left: auto;
    right: 0;
  }
  .actions button {
    padding: 0 7px;
    background: none;
    border: 0;
  }
  .actions strong {
    color: #ff9578;
  }
  @media (max-width: 600px) {
    .pet {
      width: 54px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .dock {
      transition: transform 1.7s cubic-bezier(0.35, 0, 0.2, 1);
    }
    .pet span {
      animation: breathe 3s infinite alternate ease-in-out;
      transform-origin: bottom;
    }
    .pet .float {
      animation: drift 2s ease-in-out infinite alternate;
    }
  }
  @keyframes breathe {
    to {
      transform: scale(1.025, 0.955);
    }
  }
  @keyframes drift {
    to {
      transform: translateY(-10px) rotate(5deg);
    }
  }
  @media (max-width: 600px) and (prefers-reduced-motion: no-preference) {
    .dock.tucked {
      transform: translate(-38px, 18px) scale(0.76);
      transition-duration: 180ms;
      pointer-events: none;
    }
    .dock.right.tucked {
      transform: translate(38px, 0) scale(0.76);
    }
    .dock:not(.tucked) {
      transition-duration: 550ms;
    }
  }
  @media print {
    .dock {
      display: none;
    }
  }
</style>
