<script lang="ts">
  import { onMount } from 'svelte';
  import { collection, togglePet, type Pet as Name } from '@/lib/companion';
  import { getFoley } from '@/lib/foley';
  import { landing, speech, type Mood } from '@/lib/pet-scenes';
  import Pet from './Pet.svelte';
  let { name }: { name: Name } = $props();
  const ghost = $derived(name === 'Wisp');
  let dock: HTMLDivElement;
  let trigger: HTMLButtonElement;
  let menu = $state(false);
  let mood = $state<Mood>('sit');
  let line = $state('');
  let look = $state(0);
  let right = $state(false);
  let tucked = $state(false);
  let move = () => {};
  let tap = () => {};
  let close = () => {};
  function rest() {
    getFoley().companion('rest', ghost, right ? 0.6 : -0.6, true);
    togglePet(name);
  }

  onMount(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const foley = getFoley();
    const say = speech(name);
    let action: number | undefined,
      message: number | undefined,
      settle: number | undefined;
    let travel: Animation | undefined,
      trick: Animation | undefined,
      gesture: Animation | undefined;
    let point = { x: innerWidth / 2, y: innerHeight / 2 };
    let lastScroll = scrollY,
      distance = 0,
      lastPointer = -Infinity,
      lastTouch = -Infinity,
      lastNear = -Infinity;
    let lastInput = performance.now(),
      lastLine = -Infinity,
      lastPossession = -Infinity;
    let anchor: Element | undefined;
    let near = false;
    let lastGrid = -Infinity;
    let side = ghost;
    let actorSize = dock.offsetWidth;
    const size = () => actorSize;
    const clamp = (v: number, min: number, max: number) =>
      Math.max(min, Math.min(max, v));
    const base = () => ({
      x: side ? innerWidth - size() - 16 : 16,
      y: innerHeight - size() - (side ? 62 : 20),
    });
    let pos = base();
    function at(x: number, y: number) {
      return `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
    }
    function position(x: number, y: number) {
      pos = {
        x: clamp(x, 8, innerWidth - size() - 8),
        y: clamp(y, 78, innerHeight - size() - 12),
      };
      right = pos.x > innerWidth / 2 - size() / 2;
      dock.style.transform = at(pos.x, pos.y);
    }
    function stop() {
      clearTimeout(action);
      clearTimeout(message);
      travel?.cancel();
      trick?.cancel();
      gesture?.cancel();
      line = '';
    }
    function later(fn: () => void, ms: number) {
      clearTimeout(action);
      if (!document.hidden) action = window.setTimeout(fn, ms);
    }
    function blocked() {
      return (
        document.hidden ||
        menu ||
        !!document.querySelector(
          '#resonance[data-playing="true"], dialog[open], [aria-modal="true"]:not([aria-hidden="true"]), .vernier-shutter.is-active'
        )
      );
    }
    function express(next: Mood, tile?: Element, direct = false) {
      mood = next;
      const now = performance.now();
      if (
        next !== 'walk' &&
        next !== 'sit' &&
        (direct || !motion.matches) &&
        !document.querySelector('#resonance[data-playing="true"]')
      ) {
        foley.companion(next, ghost, (2 * pos.x) / innerWidth - 1, direct);
      }
      if (
        direct ||
        now - lastLine > 14000 ||
        (next === 'possess' && now - lastLine > 4000)
      ) {
        const phrase = say(next, tile);
        if (phrase) {
          lastLine = now;
          line = phrase;
          clearTimeout(message);
          message = window.setTimeout(() => (line = ''), 2600);
        }
      }
    }
    function plan() {
      later(explore, 4000 + Math.random() * 3700);
    }
    function settleHere() {
      mood = 'sit';
      plan();
    }
    function home() {
      stop();
      anchor = undefined;
      const b = base();
      position(b.x, b.y);
      mood = 'sit';
      tucked = false;
    }
    function possess(tile: Element) {
      if (
        blocked() ||
        motion.matches ||
        !tile.isConnected ||
        tile.matches(':hover,:focus-within')
      ) {
        settleHere();
        return;
      }
      // Only jiggle inner artwork. Never disturb the card hit area or shared transitions.
      const art = tile.querySelector('img');
      if (!art) {
        express('peek', tile);
        plan();
        return;
      }
      lastPossession = performance.now();
      express('possess', tile);
      trick = art.animate(
        [
          { rotate: '0deg' },
          { rotate: '-1.6deg' },
          { rotate: '1.2deg' },
          { rotate: '-.7deg' },
          { rotate: '0deg' },
        ],
        { duration: 650, easing: 'ease-in-out' }
      );
      gesture = trigger.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(14px) rotate(8deg)' },
          { transform: 'translateY(-5px)' },
          { transform: 'none' },
        ],
        { duration: 700 }
      );
      later(settleHere, 1350);
    }
    function peek(tile: Element) {
      if (blocked() || !tile.isConnected || motion.matches) {
        settleHere();
        return;
      }
      express('hide');
      gesture = trigger.animate(
        [
          { clipPath: 'inset(0 0 0 0)', translate: '0 0' },
          { clipPath: 'inset(0 0 100% 0)', translate: '0 100%', offset: 0.28 },
          { clipPath: 'inset(0 0 100% 0)', translate: '0 100%', offset: 0.72 },
          { clipPath: 'inset(0 0 0 0)', translate: '0 0' },
        ],
        { duration: 2100 }
      );
      later(() => {
        express('peek', tile);
        later(settleHere, 1250);
      }, 1750);
    }
    function travelTo(x: number, y: number, kind: Mood, tile?: Element) {
      const from = pos;
      position(x, y);
      const dx = pos.x - from.x,
        dy = pos.y - from.y;
      const end = at(pos.x, pos.y);
      const duration =
        kind === 'walk'
          ? clamp(Math.abs(dx) * 7, 480, 1700)
          : kind === 'climb'
            ? 900
            : ghost
              ? 1050
              : 540;
      const start = at(from.x, from.y);
      const arc = Math.max(68, Math.min(pos.y, from.y) - (ghost ? 40 : 65));
      const frames =
        kind === 'walk'
          ? [start, end]
          : kind === 'climb'
            ? [
                start,
                at(from.x, from.y - 12),
                at(from.x, pos.y + 22),
                at((from.x + pos.x) / 2, arc),
                end,
              ]
            : [
                start,
                at(from.x + dx * 0.26, from.y + dy * 0.26 - 28),
                at(from.x + dx * 0.58, arc),
                end,
              ];
      travel = dock.animate(
        frames.map((transform) => ({ transform })),
        { duration, easing: kind === 'walk' ? 'linear' : 'ease-in-out' }
      );
      express(kind, tile);
      later(() => {
        anchor = tile;
        if (ghost && tile && !blocked()) {
          if (
            tile.querySelector('img') &&
            performance.now() - lastPossession > 23000
          )
            possess(tile);
          else peek(tile);
        } else settleHere();
      }, duration);
    }
    function explore() {
      if (
        blocked() ||
        dock.contains(document.activeElement) ||
        near ||
        motion.matches
      ) {
        if (!motion.matches) plan();
        return;
      }
      const now = performance.now();
      if (now - lastInput > 45000) {
        if (mood !== 'sleep') express('sleep');
        later(explore, 12000);
        return;
      }
      const dest = landing(point.x, point.y);
      if (dest) {
        const { tile, r } = dest;
        // Reserve the right edge for Wisp even while the other actor is mid-jump.
        const catEnd = Math.max(
          r.left + 4,
          r.right -
            size() -
            8 -
            ($collection.active.length > 1 ? size() + 10 : 0)
        );
        const x = ghost
          ? r.right - size() - 6
          : clamp(point.x - size() / 2, r.left + 4, catEnd);
        const y = r.top - size() * 0.93;
        if (anchor === tile && Math.abs(pos.y - y) < 8) {
          if (ghost) {
            if (tile.querySelector('img') && now - lastPossession > 23000)
              possess(tile);
            else peek(tile);
          } else
            travelTo(
              Math.abs(x - pos.x) < 35
                ? pos.x < r.left + r.width / 2
                  ? catEnd
                  : r.left + 10
                : x,
              y,
              'walk',
              tile
            );
          return;
        }
        if (!ghost && pos.y - y > innerHeight * 0.43) {
          // Scale the nearest edge before jumping across to the ledge.
          const edge = x < innerWidth / 2 ? 8 : innerWidth - size() - 8;
          if (Math.abs(pos.x - edge) > 40) {
            travelTo(edge, pos.y, 'walk');
            later(() => {
              if (!blocked() && tile.isConnected) travelTo(x, y, 'climb', tile);
              else plan();
            }, 1750);
          } else travelTo(x, y, 'climb', tile);
        } else travelTo(x, y, ghost ? 'swoop' : 'leap', tile);
      } else {
        const b = base();
        const x = clamp(point.x - size() / 2, 12, innerWidth - size() - 120);
        travelTo(
          ghost ? b.x : x,
          ghost ? b.y - Math.random() * 58 : b.y,
          ghost ? 'swoop' : Math.abs(pos.y - b.y) > 16 ? 'leap' : 'walk'
        );
      }
    }
    function scroll() {
      const delta = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!delta || motion.matches) return;
      if (menu) close();
      lastInput = performance.now();
      distance += delta;
      if (!tucked) {
        stop();
        tucked = true;
      }
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        const fast = Math.abs(distance) > innerHeight * 0.85;
        const down = distance > 0;
        distance = 0;
        near = false;
        home();
        if (blocked()) {
          plan();
          return;
        }
        if (fast && !ghost) lastLine = -Infinity;
        if (fast) {
          const event = ghost ? 'swoop' : down ? 'fall' : 'tired';
          express(event);
          const poses = ghost
            ? ['translateX(-100px)', 'translateY(-28px)', 'none']
            : down
              ? [
                  'translateY(-145px) rotate(-22deg)',
                  'translateY(-116px)',
                  'translateY(0) scaleY(.7)',
                  'translateY(-12px)',
                  'none',
                ]
              : ['scaleY(.8)', 'scaleY(1)', 'scaleY(.84)', 'none'];
          gesture = trigger.animate(
            poses.map((transform) => ({ transform })),
            { duration: down ? 790 : 1200 }
          );
          later(settleHere, 2400);
        } else later(explore, ghost ? 1650 : 850);
      }, 230);
    }
    function watch(e: PointerEvent) {
      const now = performance.now();
      if (
        e.type === 'pointermove' &&
        (e.pointerType === 'touch' || now - lastPointer < 100)
      )
        return;
      lastPointer = lastInput = now;
      point = { x: e.clientX, y: e.clientY };
      if (menu || tucked || motion.matches) return;
      if (
        e.type === 'pointerdown' &&
        e.target instanceof Element &&
        e.target.closest('#resonance')
      ) {
        home();
        plan();
        return;
      }
      const dx = point.x - pos.x - size() / 2,
        dy = point.y - pos.y - size() / 2;
      look = clamp(Math.round(dx / 32), -4, 4);
      if (mood === 'sleep' || mood === 'arrive') settleHere();
      // Let the graph's own notes carry the gesture.
      if (
        now - lastGrid > 24000 &&
        mood === 'sit' &&
        e.target instanceof Element &&
        e.target.matches('.gh-cell') &&
        !blocked()
      ) {
        lastGrid = now;
        const phrase = say('sit', e.target.closest('.gh-chassis') ?? undefined);
        if (phrase && now - lastLine > 5000) {
          line = phrase;
          lastLine = now;
          clearTimeout(message);
          message = window.setTimeout(() => (line = ''), 2400);
        }
      }
      const closeBy = Math.hypot(dx, dy) < size() * 1.6;
      if (
        !near &&
        closeBy &&
        now - lastNear > 12500 &&
        mood === 'sit' &&
        !blocked()
      ) {
        lastNear = now;
        express('near');
        later(settleHere, 1200);
      }
      near = e.pointerType !== 'touch' && closeBy;
      if (e.type === 'pointerdown' && !dock.contains(e.target as Node)) {
        trick?.cancel();
        if (!near && mood === 'sit') later(explore, ghost ? 1700 : 930);
      }
    }
    function reset() {
      clearTimeout(settle);
      distance = 0;
      lastScroll = scrollY;
      actorSize = dock.offsetWidth;
      near = false;
      menu = false;
      lastInput = performance.now();
      home();
      if (document.hidden || motion.matches) return;
      later(
        () => {
          if (!blocked()) express('arrive');
          plan();
        },
        ghost ? 2450 : 480
      );
    }
    close = () => {
      menu = false;
      line = '';
      mood = 'sit';
      plan();
    };
    tap = () => {
      const now = performance.now();
      stop();
      menu = !menu;
      express(now - lastTouch < 2400 ? 'annoyed' : 'love', undefined, true);
      lastInput = lastTouch = now;
      if (!menu) later(settleHere, 1800);
    };
    move = () => {
      side = !side;
      home();
      foley.companion(ghost ? 'swoop' : 'leap', ghost, side ? 0.6 : -0.6, true);
      close();
      trigger.focus({ preventScroll: true });
    };
    window.addEventListener('pointermove', watch, { signal, passive: true });
    window.addEventListener('pointerdown', watch, { signal, passive: true });
    window.addEventListener('scroll', scroll, { signal, passive: true });
    let width = innerWidth;
    window.addEventListener(
      'resize',
      () => {
        // Mobile browser chrome changes height while scrolling. Keep the scroll response.
        if (innerWidth === width && tucked) return;
        width = innerWidth;
        reset();
      },
      { signal }
    );
    window.addEventListener(
      'vernier:encore',
      (e) => {
        if ((e as CustomEvent).detail === name) {
          home();
          express('play', undefined, true);
          plan();
        }
      },
      { signal }
    );
    document.addEventListener('astro:before-swap', stop, { signal });
    document.addEventListener('astro:page-load', reset, { signal });
    document.addEventListener('visibilitychange', reset, { signal });
    motion.addEventListener('change', reset, { signal });
    reset();
    return () => {
      controller.abort();
      clearTimeout(settle);
      stop();
    };
  });
</script>

<div
  class="dock"
  class:right
  class:tucked
  class:menu
  data-pet={name}
  data-state={mood}
  bind:this={dock}
  role="group"
  aria-label={name}
>
  <button
    class="pet"
    bind:this={trigger}
    aria-expanded={menu}
    aria-label={name + ' companion controls'}
    onclick={tap}
  >
    <span class:ghost class:walk={mood === 'walk'}>
      <Pet {name} {mood} {look} />
    </span>
  </button>
  {#if line}<span class="bubble">{line}</span>{/if}
  {#if menu}<div class="actions">
      <button onclick={move}>Move</button><button onclick={rest}>Rest</button>
    </div>{/if}
</div>
<svelte:window
  onkeydown={(e) => {
    if (menu && e.key === 'Escape') {
      close();
      trigger.focus({ preventScroll: true });
    }
  }}
  onpointerdown={(e) => {
    if (menu && !dock.contains(e.target as Node)) close();
  }}
/>

<style>
  .dock {
    position: fixed;
    inset: 0 auto auto 0;
    z-index: 97;
    width: 68px;
    pointer-events: none;
    contain: layout style;
  }
  .dock.menu {
    z-index: 99;
  }
  button {
    appearance: none;
    cursor: pointer;
    border: 0;
    background: none;
    padding: 0;
    min-height: 44px;
    color: inherit;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .pet,
  .pet span {
    display: block;
    width: 100%;
  }
  .bubble,
  .actions {
    position: absolute;
    left: 0;
    bottom: 100%;
    background: #25221e;
    color: #fff8e8;
    border-radius: 13px;
    padding: 8px 11px;
    font: 600 12px/1.3 var(--font-mono);
    width: max-content;
    max-width: min(174px, 47vw);
  }
  .bubble {
    border-bottom-left-radius: 3px;
  }
  .right .bubble,
  .right .actions {
    right: 0;
    left: auto;
  }
  .right .bubble {
    border-radius: 13px 13px 3px 13px;
  }
  .actions {
    display: flex;
    padding: 0 8px;
  }
  .actions button {
    padding: 0 8px;
  }
  .menu .bubble {
    bottom: calc(100% + 48px);
  }
  .tucked {
    visibility: hidden;
  }
  @media (max-width: 600px) {
    .dock {
      width: 54px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .ghost {
      animation: bob 2.7s ease-in-out alternate infinite;
    }
    .walk {
      animation: bob 0.18s ease-in-out alternate infinite;
    }
    @keyframes bob {
      to {
        transform: translateY(-5px);
      }
    }
  }
  @media print {
    .dock {
      display: none;
    }
  }
</style>
