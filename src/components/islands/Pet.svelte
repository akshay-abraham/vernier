<script lang="ts">
  import type { Pet } from '@/lib/companion';
  let {
    name,
    awake = true,
    look = 0,
  }: { name: Pet; awake?: boolean; look?: number } = $props();
</script>

<svg
  class:awake
  viewBox="0 0 100 96"
  aria-hidden="true"
  stroke="#221e19"
  stroke-width="3"
  stroke-linejoin="round"
  stroke-linecap="round"
  fill="#fff4d7"
>
  {#if name === 'Pip'}
    <g class="tail">
      <path d="M64 77Q96 91 91 52" fill="none" stroke-width="13" />
      <path
        d="M64 77Q96 91 91 52"
        fill="none"
        stroke="#ff6946"
        stroke-width="7"
      />
    </g>
    <path d="M28 79Q24 41 48 39Q72 41 72 79Z" fill="#ff6946" />
    <path d="M36 77V65M59 77V65M25 81q4-13 18-6v6Zm27 0v-6q14-7 18 6Z" />
    <g class="head">
      <path
        d="M14 40L15 9L35 22Q46 19 59 22L79 9L80 41Q81 61 47 61T14 40Z"
        fill="#ff6946"
      />
      <path
        d="M22 28L21 19L29 26M65 26L73 19L72 28"
        fill="#221e19"
        stroke="none"
      />
      <path
        d="M41 53q3 4 6 0q3 4 6 0M20 45L7 43M20 50L8 53M74 45L87 43M74 50L86 53"
        fill="none"
      />
      <path d="M40 23v5m7-6v8m7-7v5" />
    </g>
  {:else if name === 'Wisp'}
    <g class="halo" fill="#ffc85a">
      <path d="M49 2L53 10L62 13L53 16L49 24L45 16L36 13L45 10Z" />
    </g>
    <path
      d="M14 76C24 57 9 21 48 21S73 62 90 77Q79 88 65 74Q51 94 39 75Q25 88 14 76Z"
      fill="#fff3d6"
    />
    <path
      d="M23 52Q12 46 9 57Q12 67 23 61M74 52Q86 46 89 57Q86 67 74 61"
      fill="#ff794d"
    />
    <ellipse cx="48" cy="58" rx="3" ry="4" fill="#221e19" />
  {:else}
    <path d="M50 53L9 76L38 73L52 85L67 53Z" fill="#e5ab49" />
    <path class="wing" d="M48 66L3 18L55 37L99 9L68 65Z" fill="#ff704a" />
    <path d="M27 46L48 17L73 46L50 71Z" />
    <path d="M42 52L48 61L55 52Z" fill="#e5ab49" />
    <path d="M29 58L49 70L16 49Z" fill="#e5ab49" />
  {/if}
  <g transform={`translate(${look} ${name === 'Wisp' ? 3 : 0})`} stroke="none">
    <rect x="25" y="33" width="46" height="18" rx="9" fill="#221e19" />
    {#each [35, 56] as x}
      <rect
        class="eye"
        {x}
        y={awake ? 37 : 42}
        width="5"
        height={awake ? 10 : 2}
        rx="2"
        fill="#fff8dd"
      />
    {/each}
  </g>
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }
  .eye,
  .tail,
  .wing,
  .halo {
    transform-box: fill-box;
    transform-origin: center;
  }
  @media (prefers-reduced-motion: no-preference) {
    .awake .eye {
      animation: blink 4.7s infinite;
    }
    .awake .tail {
      transform-origin: bottom left;
      animation: swish 2.4s ease-in-out infinite alternate;
    }
    .awake .halo {
      animation: glow 2s ease-in-out infinite alternate;
    }
    .awake .wing {
      transform-origin: bottom;
      animation: flap 1.6s ease-in-out infinite alternate;
    }
  }
  @keyframes blink {
    0%,
    92%,
    98%,
    100% {
      transform: scaleY(1);
    }
    95% {
      transform: scaleY(0.1);
    }
  }
  @keyframes swish {
    to {
      transform: rotate(-22deg);
    }
  }
  @keyframes glow {
    to {
      transform: translateY(-5px) rotate(32deg);
    }
  }
  @keyframes flap {
    to {
      transform: scaleY(0.62);
    }
  }
</style>
