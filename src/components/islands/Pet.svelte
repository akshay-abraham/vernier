<script lang="ts">
  import type { Pet } from '@/lib/companion';
  let {
    name,
    mood = 'sit',
    look = 0,
  }: { name: Pet; mood?: string; look?: number } = $props();
  const cat = $derived(name === 'Pip');
  const sleepy = $derived(['sleep', 'tired', 'love'].includes(mood));
  const reach = $derived(
    ['leap', 'climb', 'fall', 'possess', 'peek'].includes(mood)
  );
</script>

<svg
  viewBox="0 0 112 108"
  class:walking={mood === 'walk' || mood === 'climb'}
  class:reaching={reach}
  class:sleepy
  aria-hidden="true"
  fill="#fff6de"
  stroke="#36231e"
  stroke-width="3"
  stroke-linejoin="round"
  stroke-linecap="round"
>
  {#if cat}
    <g class="tail">
      <path d="M67 89Q101 95 99 66Q98 51 91 55" fill="none" stroke-width="16" />
      <path
        d="M67 89Q101 95 99 66Q98 51 91 55"
        fill="none"
        stroke="#ed7136"
        stroke-width="10"
      />
      <path d="M95 67l8 -2M92 78l8 3" stroke="#943e21" stroke-width="4" />
      <path d="M95 55l-4 0" stroke="#ffefcd" stroke-width="10" />
    </g>
    <path
      d="M27 60Q13 82 21 95Q22 103 63 101Q81 101 79 88L68 59Z"
      fill="#ed7136"
    />
    <path d="M65 77l10-3M69 84l8-1" stroke="#a24022" stroke-width="4" />
    <path d="M32 93Q29 61 48 65Q68 64 62 97Z" stroke="none" />
    {#each [0, 1] as i}
      <g class:back={i === 1} class="paw">
        <path
          d={i
            ? 'M53 84L53 99Q54 106 69 102Q75 97 67 93L66 84'
            : 'M29 83L27 94Q20 102 32 103Q44 105 43 98L43 84'}
        />
        <path d={i ? 'M64 99v3' : 'M33 99v3'} stroke-width="2" />
      </g>
    {/each}
    <g class="head">
      <path
        d="M13 39Q6 6 14 6Q21 5 35 19Q47 15 61 19Q76 3 82 6Q87 7 82 39Q93 58 77 67Q64 75 46 74Q3 74 9 48Z"
        fill="#fa8747"
      />
      <path
        d="M18 31L16 14L29 25M67 25L79 14L77 31"
        fill="#ec6b5b"
        stroke="#a4442d"
        stroke-width="2"
      />
      <path
        d="M15 57Q31 59 41 47Q48 38 54 47Q62 57 81 57Q77 72 47 72Q21 72 15 57"
        stroke="none"
      />
      <path
        d="M38 21l2 6M48 20v10M58 21l-2 6M12 44l7 2M84 44l-7 2"
        stroke="#aa4827"
        stroke-width="4"
      />
      <path
        d="M21 55L5 52M22 60L8 64M74 55L90 52M73 60L87 64"
        stroke-width="2"
      />
      <path d="M44 53h7l-3.5 4Z" fill="#633d35" stroke-width="2" />
      <path d="M39 59q4 5 9-2q4 7 9 2" fill="none" stroke-width="2" />
    </g>
  {:else}
    <g class="veil">
      <path
        d="M18 54C14 31 32 18 49 18Q62 16 58 5Q74 7 72 22Q94 30 91 59Q89 84 104 84Q95 100 78 91Q68 108 54 96Q38 107 31 92Q12 98 6 83Q20 83 18 54Z"
        fill="#fffdf1"
      />
      <path
        d="M10 84Q24 88 28 68Q40 95 55 78Q77 96 86 69Q91 86 100 85Q90 96 77 89Q68 105 54 94Q40 105 31 90Q17 95 10 84"
        fill="#94d7c4"
        stroke="none"
      />
      <path d="M36 30q6-6 16-6" stroke="#c7e7dc" stroke-width="5" fill="none" />
    </g>
    <g class="hands">
      <path
        d="M27 68Q14 55 9 63Q5 74 24 79M82 68Q96 53 102 63Q107 75 86 79"
        fill="#fffdf1"
      />
    </g>
    {#if mood === 'peek' || mood === 'possess'}<ellipse
        cx="55"
        cy="63"
        rx="6"
        ry="8"
        fill="#36231e"
      />
    {:else}<path
        d="M48 59Q55 70 63 59Q53 63 48 59"
        fill="#dc6452"
        stroke-width="2"
      />{/if}
  {/if}
  <g transform={`translate(${(cat ? 0 : 8) + look} ${cat ? 0 : 3})`}>
    {#each [31, 64] as x, i}
      <g transform={`translate(${x} 43)`}>
        <ellipse
          cx={i ? 5 : -5}
          cy="9"
          rx="6"
          ry="3"
          fill="#f08075"
          stroke="none"
        />
        {#if sleepy}<path
            d={mood === 'love' ? 'M-6 1q6-9 12 0' : 'M-6 0q6 5 12 0'}
            fill="none"
          />
        {:else}
          <g class="eyes">
            <ellipse
              rx={cat ? 5 : 6}
              ry={reach ? 9 : 7}
              fill="#30221e"
              stroke="none"
            />
            <circle cx="-1.6" cy="-3" r="2" fill="white" stroke="none" />
          </g>
        {/if}
        {#if mood === 'annoyed'}<path
            d={i ? 'M-6-5L6-10' : 'M-6-10L6-5'}
          />{/if}
        {#if mood === 'fall'}<path
            d="M0 6q-7 11 0 12q7-1 0-12"
            fill="#72c6e8"
            stroke-width="1.5"
          />{/if}
      </g>
    {/each}
  </g>
  {#if mood === 'love'}<path
      d="M85 11Q76-1 70 9T85 29Q109 10 97 5Q91 2 85 11"
      fill="#ff4f34"
      stroke-width="2"
    />
  {:else if mood === 'tired'}<path
      d="M83 14q-12 18 0 18q11-1 0-18"
      fill="#79bfd2"
      stroke-width="2"
    />{/if}
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }
  .tail,
  .eyes,
  .paw,
  .hands,
  .veil {
    transform-box: fill-box;
    transform-origin: center;
  }
  .tail {
    transform-origin: left bottom;
  }
  .reaching .hands {
    transform: translateY(-11px) scaleX(1.08);
  }
  .reaching .paw {
    transform: translateY(3px);
  }
  .sleepy .tail {
    transform: rotate(9deg);
  }
  @media (prefers-reduced-motion: no-preference) {
    .eyes {
      animation: blink 5.3s infinite;
    }
    .tail {
      animation: swish 2.1s ease-in-out infinite alternate;
    }
    .walking .paw {
      animation: step 0.36s infinite alternate ease-in-out;
    }
    .walking .back {
      animation-delay: -0.36s;
    }
    .hands {
      animation: wave 1.6s infinite alternate ease-in-out;
    }
    .veil {
      animation: float 2.8s infinite alternate ease-in-out;
    }
    @keyframes blink {
      0%,
      91%,
      97%,
      100% {
        transform: scaleY(1);
      }
      94% {
        transform: scaleY(0.08);
      }
    }
    @keyframes swish {
      to {
        transform: rotate(-18deg);
      }
    }
    @keyframes step {
      from {
        transform: translateX(-6px);
      }
      to {
        transform: translate(6px, -6px);
      }
    }
    @keyframes wave {
      to {
        rotate: 6deg;
      }
    }
    @keyframes float {
      to {
        transform: skewX(4deg) scaleY(0.95);
      }
    }
  }
</style>
