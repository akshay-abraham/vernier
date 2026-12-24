<script lang="ts">
  import { onMount } from 'svelte';
  import { collection, togglePet, type Pet as Name } from '@/lib/companion';
  import { getFoley } from '@/lib/foley';
  import { catchUp, entryFrames, flight, shuffleCycle } from '@/lib/pet-motion';
  let effect = $state<'jet' | 'chute' | ''>('');
  import { landing, speech, type Mood } from '@/lib/pet-scenes';
  import { followLayout, leave, neighbor, reserve } from '@/lib/pet-stage';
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
  let scrolling = false;
  let hold: number | undefined;
  let held = false;
  let lastStart = { x: 0, y: 0 };
  function cancelHold() {
    clearTimeout(hold);
  }
  function context() {
    cancelHold();
    menu = true;
    line = '';
  }
  function press(e: PointerEvent) {
    held = false;
    cancelHold();
    if (e.pointerType === 'mouse') return;
    lastStart = { x: e.clientX, y: e.clientY };
    hold = window.setTimeout(() => {
      held = true;
      context();
    }, 540);
  }
  function drag(e: PointerEvent) {
    if (Math.hypot(e.clientX - lastStart.x, e.clientY - lastStart.y) > 10)
      cancelHold();
  }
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
      lastPointer = -Infinity,
      lastTouch = -Infinity,
      lastNear = -Infinity;
    let lastInput = performance.now(),
      lastPossession = -Infinity;
    let anchor: Element | undefined;
    let offset = 0;
    let lastScare = -Infinity;

    function follow() {
      if (motion.matches || document.hidden) return;
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        if (
          !anchor.isConnected ||
          rect.width < 40 ||
          rect.top < 72 + size() ||
          rect.top > innerHeight - 6
        ) {
          anchor = undefined;
          if (scrolling)
            dock.style.transform = at(
              pos.x,
              clamp(worldY - scrollY, -size() * 2, innerHeight + size())
            );
          if (!scrolling) later(explore, 350);
        } else {
          const x = clamp(
            rect.left + offset,
            rect.left + 4,
            rect.right - size() - 4
          );
          const y = rect.top - size() * 0.93;
          if (scrolling) worldY = y + scrollY;
          if (Math.abs(pos.y - y) > 1 || Math.abs(pos.x - x) > 1)
            position(x, y);
          return;
        }
      }
      if (pos.x + size() > innerWidth || pos.y + size() > innerHeight)
        position(pos.x, pos.y);
    }
    function interruptTravel() {
      if (travel?.playState !== 'running') return;
      const r = dock.getBoundingClientRect();
      const faded = ghost && Number(getComputedStyle(dock).opacity) < 0.8;
      travel.cancel();
      if (faded)
        dock.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360 });
      anchor = undefined;
      position(r.left, r.top);
    }
    function fright() {
      if (!ghost || motion.matches || blocked()) return;
      const other = neighbor(name);
      if (
        !other ||
        Math.hypot(pos.x - other.x, pos.y - other.y) > size() * 4 ||
        performance.now() - lastScare < 90000
      )
        return;
      lastScare = performance.now();
      window.dispatchEvent(new Event('vernier:boo'));
    }

    let near = false;
    let lastGrid = -Infinity;
    const side = ghost;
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
      pos = reserve(name, { x, y }, size(), innerWidth, innerHeight);
      right = pos.x > innerWidth / 2 - size() / 2;
      dock.style.transform = at(pos.x, pos.y);
    }
    function stop() {
      clearTimeout(settle);
      clearTimeout(action);
      effect = '';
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
          '#resonance[data-playing="true"], dialog[open], [aria-modal="true"]:not([aria-hidden="true"]), [data-vernier-boot], .vernier-shutter[data-state]'
        )
      );
    }
    function express(next: Mood, tile?: Element, direct = false) {
      mood = next;
      const cue =
        next === 'annoyed' ||
        next === 'love' ||
        next === 'possess' ||
        next === 'swoop' ||
        next === 'rest' ||
        next === 'play'
          ? next
          : null;
      if (
        cue &&
        (direct || cue === 'possess' || (cue === 'swoop' && rushing)) &&
        (direct || !motion.matches) &&
        !document.querySelector('#resonance[data-playing="true"]')
      ) {
        foley.companion(cue, ghost, (2 * pos.x) / innerWidth - 1, direct);
      }
      {
        const phrase = say(next, tile);
        if (phrase) {
          line = phrase;
          clearTimeout(message);
          message = window.setTimeout(() => (line = ''), 2600);
        }
      }
    }
    function plan() {
      later(
        explore,
        ghost ? 240 + Math.random() * 820 : 7800 + Math.random() * 9200
      );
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
      scrolling = false;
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
      fright();
      express('possess', tile);
      trick = art.animate(
        [
          { rotate: '0deg' },
          { rotate: '-4deg', translate: '-5px 1px' },
          { rotate: '3deg', translate: '6px -3px' },
          { rotate: '-3deg', translate: '-5px 0' },
          { rotate: '2deg', translate: '3px 0' },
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
        fright();
        express('peek', tile);
        gesture = trigger.animate(
          [
            { transform: 'translateY(12px) scale(.74)' },
            { transform: 'translateY(-14px) scale(1.25) rotate(-9deg)' },
            { transform: 'translateY(0) scale(1)' },
          ],
          { duration: 440 }
        );
        later(settleHere, 1250);
      }, 1750);
    }
    const roam = shuffleCycle([
      'drift',
      'rush',
      'vanish',
      'stalk',
      'watch',
    ] as const);
    let rushing = false,
      lastRush = -Infinity,
      lastPeek = -Infinity;
    function haunt(tile: Element) {
      const now = performance.now();
      if (
        now - lastPossession > 120000 &&
        tile.querySelector('img') &&
        Math.random() < 0.24
      )
        possess(tile);
      else if (now - lastPeek > 90000 && Math.random() < 0.22) {
        lastPeek = now;
        peek(tile);
      } else settleHere();
    }
    function travelTo(
      x: number,
      y: number,
      kind: Mood,
      tile?: Element,
      style: 'drift' | 'rush' | 'vanish' | 'stalk' = 'drift'
    ) {
      anchor = undefined;
      const from = pos;
      position(x, y);
      const dx = pos.x - from.x;
      const end = at(pos.x, pos.y);
      const duration =
        style === 'rush'
          ? clamp(Math.abs(dx) * 0.55, 510, 790)
          : style === 'vanish'
            ? 1750 + Math.random() * 1250
            : style === 'stalk'
              ? 3100
              : kind === 'walk'
                ? clamp(Math.abs(dx) * 7, 480, 1700)
                : kind === 'climb'
                  ? 900
                  : ghost
                    ? 1300 + Math.random() * 760
                    : 540;
      const start = at(from.x, from.y);
      const arc = Math.max(68, Math.min(pos.y, from.y) - (ghost ? 40 : 65));
      const frames =
        kind === 'walk'
          ? [start, end]
          : [
              start,
              at(from.x, from.y - 12),
              at(from.x, pos.y + 22),
              at((from.x + pos.x) / 2, arc),
              end,
            ];
      rushing = style === 'rush';
      travel = dock.animate(
        kind === 'walk' || kind === 'climb'
          ? frames.map((transform) => ({ transform }))
          : flight(
              from,
              pos,
              ghost ? (style === 'stalk' ? 'drift' : style) : 'jump'
            ),
        {
          duration,
          easing:
            kind === 'walk' || kind === 'fall' || kind === 'leap'
              ? 'linear'
              : 'ease-in-out',
        }
      );
      if (kind === 'climb') effect = 'jet';
      else effect = '';
      express(kind, tile);
      rushing = false;
      later(() => {
        effect = '';
        anchor = tile;
        if (tile) {
          offset = pos.x - tile.getBoundingClientRect().left;
          follow();
          if (!anchor) {
            later(explore, 400);
            return;
          }
        }
        if (ghost && tile && !blocked()) haunt(tile);
        else settleHere();
      }, duration);
    }
    function explore() {
      const now = performance.now();
      if (
        blocked() ||
        (dock.matches(':focus-within') && trigger.matches(':focus-visible')) ||
        (near && (!ghost || now - lastPointer < 1200)) ||
        motion.matches
      ) {
        if (!motion.matches) plan();
        return;
      }
      if (ghost) near = false;
      if (!ghost && now - lastInput > 45000) {
        if (mood !== 'sleep') express('sleep');
        later(explore, 12000);
        return;
      }
      if (ghost && Math.random() < 0.86) {
        let mode = roam();
        const friend = neighbor(name);
        if (mode === 'watch' && !friend) mode = 'vanish';
        if (mode === 'rush') {
          if (now - lastRush < 21500) mode = 'drift';
          else lastRush = now;
        }
        const target =
          mode === 'watch' ? friend : mode === 'stalk' ? point : undefined;
        if (mode === 'rush') {
          // Cross the room in one pass, banking away from the pointer.
          const edge = innerWidth * (0.05 + Math.random() * 0.13);
          const farX =
            pos.x < innerWidth / 2 ? innerWidth - size() - edge : edge;
          travelTo(
            farX,
            innerHeight * (point.y > innerHeight / 2 ? 0.27 : 0.69),
            'swoop',
            undefined,
            mode
          );
          return;
        }
        const x = target
          ? target.x + (target.x < innerWidth / 2 ? 1 : -1) * size() * 2
          : innerWidth * (0.08 + Math.random() * 0.8);
        const y = target
          ? target.y - size() * 1.6
          : innerHeight * (0.16 + Math.random() * 0.6);
        travelTo(x, y, 'swoop', undefined, mode === 'watch' ? 'drift' : mode);
        return;
      }
      const dest =
        landing(
          point.x,
          point.y,
          ghost && Math.random() < 0.43 ? anchor : undefined
        ) ?? landing(point.x, point.y);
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
            haunt(tile);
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
    let worldY = 0;
    const passes = shuffleCycle(['rush', 'vanish', 'drift'] as const);
    function returnToPage() {
      const h = innerHeight,
        w = innerWidth,
        n = size();
      const trip = catchUp(worldY, scrollY, h, n, ghost);
      const ledge = ghost ? undefined : landing(point.x, point.y);
      const side = pos.x < w / 2 ? 10 : w - n - 10;
      const x = ledge
        ? clamp(pos.x, ledge.r.left + 6, ledge.r.right - n - 6)
        : side;
      const y = ledge ? ledge.r.top - n * 0.93 : h - n - 20;
      const style = ghost
        ? passes()
        : trip.down
          ? trip.far
            ? 'chute'
            : 'drop'
          : 'jump';
      const start = { x: ghost ? w - pos.x - n : side, y: trip.entry };
      position(
        ghost ? w * (0.14 + Math.random() * 0.68) : x,
        ghost ? h * (0.22 + Math.random() * 0.46) : y
      );
      const path = entryFrames(start, pos, style, w);
      mood = ghost ? 'swoop' : trip.down ? 'fall' : 'climb';
      effect = ghost ? '' : trip.down ? (trip.far ? 'chute' : '') : 'jet';
      travel = dock.animate(path, {
        duration: trip.duration,
        delay: trip.delay,
        fill: 'backwards',
      });
      travel.onfinish = () => {
        effect = '';
        if (ledge && ledge.tile.isConnected) {
          anchor = ledge.tile;
          offset = pos.x - ledge.r.left;
          follow();
        }
        if (!ghost)
          gesture = trigger.animate(
            [
              { transform: 'scale(1.12,.82)' },
              { transform: 'scale(.97,1.04)' },
              { transform: 'none' },
            ],
            { duration: 270 }
          );
        settleHere();
      };
    }
    function scroll() {
      const delta = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!delta || motion.matches || document.hidden) return;
      lastInput = performance.now();
      if (!scrolling) {
        if (menu) close();
        if (blocked()) return;
        cancelHold();
        interruptTravel();
        stop();
        effect = '';
        mood = 'sit';
        scrolling = true;
        worldY = pos.y + scrollY - delta;
      }
      // Track the original platform until it leaves the visible page.
      if (!anchor) {
        const y = worldY - scrollY;
        dock.style.transform = at(
          pos.x,
          clamp(y, -size() * 2, innerHeight + size())
        );
      }
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        scrolling = false;
        near = false;
        follow();
        if (anchor) {
          settleHere();
          return;
        }
        const y = worldY - scrollY;
        if (blocked()) {
          home();
          plan();
          return;
        }
        if (y < 65 || y > innerHeight - size()) {
          returnToPage();
          return;
        }
        position(pos.x, y);
        if (ghost) later(explore, 180);
        else later(explore, 400);
      }, 180);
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
      if (menu || scrolling || motion.matches) return;
      if (
        e.type === 'pointerdown' &&
        e.target instanceof Element &&
        e.target.closest('#resonance')
      ) {
        if (!blocked()) {
          const b = base();
          travelTo(b.x, b.y, ghost ? 'swoop' : 'leap');
        }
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
        if (phrase) {
          line = phrase;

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
        if (!ghost && !near && mood === 'sit') later(explore, 930);
      }
    }
    function reset() {
      clearTimeout(settle);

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
      if (held) {
        held = false;
        return;
      }
      if (menu) {
        close();
        return;
      }
      interruptTravel();
      stop();
      express(now - lastTouch < 2400 ? 'annoyed' : 'love', undefined, true);
      lastInput = lastTouch = now;
      if (!menu) later(settleHere, 1800);
    };
    const unfollow = followLayout(follow);
    window.addEventListener(
      'vernier:boo',
      () => {
        if (
          ghost ||
          blocked() ||
          motion.matches ||
          scrolling ||
          near ||
          travel?.playState === 'running'
        )
          return;
        mood = 'annoyed';
        gesture = trigger.animate(
          [
            { transform: 'none' },
            { transform: 'translateY(-20px) rotate(7deg)' },
            { transform: 'none' },
          ],
          { duration: 450 }
        );
        later(settleHere, 1800);
      },
      { signal }
    );
    window.addEventListener('pointermove', watch, { signal, passive: true });
    window.addEventListener('pointerdown', watch, { signal, passive: true });
    window.addEventListener('scroll', scroll, { signal, passive: true });
    window.addEventListener(
      'resize',
      () => {
        actorSize = dock.offsetWidth;
        if (motion.matches) {
          const b = base();
          position(b.x, b.y);
        }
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
      unfollow();
      leave(name);
      cancelHold();
      clearTimeout(settle);
      stop();
    };
  });
</script>

<div
  class="dock"
  class:right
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
    oncontextmenu={(e) => {
      e.preventDefault();
      context();
    }}
    onpointerdown={press}
    onpointermove={drag}
    onpointerup={cancelHold}
    onpointercancel={cancelHold}
    onkeydown={(e) => {
      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        context();
      }
    }}
  >
    <span class:ghost class:walk={mood === 'walk'}>
      {#if effect === 'jet'}<span class="jet" aria-hidden="true">
          <i></i><i></i>
        </span>{:else if effect === 'chute'}<b aria-hidden="true" class="chute"
        ></b>{/if}
      <Pet {name} {mood} {look} />
    </span>
  </button>
  {#if line}<span class="bubble">{line}</span>{/if}
  {#if menu}<div class="actions">
      <button onclick={rest}>Rest</button>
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
  .jet,
  .chute {
    position: absolute;
    pointer-events: none;
  }
  .pet .jet {
    display: flex;
    justify-content: space-between;
    inset: 47% -4% auto;
    width: 108%;
    height: 36%;
  }
  .jet i {
    position: relative;
    width: 21%;
    border: 1.5px solid #402410;
    border-radius: 44% 44% 18% 18%;
    background: linear-gradient(
      90deg,
      #9a311b,
      #ffac64 32%,
      #ea5526 65%,
      #9a311b
    );
    box-shadow:
      inset 0 -5px #433f36,
      inset 0 -7px #ffe9b9;
  }
  .jet i:before,
  .jet i:after {
    content: '';
    position: absolute;
    top: 100%;
    inset-inline: 8%;
    height: 155%;
    border-radius: 45% 45% 75% 75%;
    background: linear-gradient(
      #fffce3 12%,
      #ffd148 35%,
      #ff5829 65%,
      transparent
    );
    transform-origin: top;
  }
  .jet i:after {
    background: radial-gradient(ellipse, #ff8b32aa, transparent 69%);
    inset-inline: -90%;
    height: 210%;
  }
  @media (prefers-reduced-motion: no-preference) {
    .jet i:before,
    .jet i:after {
      animation: burn 0.12s alternate infinite;
    }
    .jet i:after {
      animation-duration: 0.21s;
    }
    .jet i:last-child:before {
      animation-delay: -0.08s;
    }
  }
  @keyframes burn {
    to {
      transform: scale(0.82, 0.64) rotate(6deg);
    }
  }
  .chute {
    top: -65%;
    left: -10%;
    width: 120%;
    height: 55%;
    border-radius: 100% 100% 0 0;
    background: linear-gradient(
      90deg,
      #e63b1e 30%,
      #ffe3ae 30% 70%,
      #e63b1e 70%
    );
  }
  .chute:after {
    content: '';
    position: absolute;
    inset: 100% 14% -85%;
    border-inline: 1px solid #47331c;
    transform: perspective(20px) rotateX(-25deg);
  }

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
    left: 86%;
    top: 52%;
    transform: translateY(-50%);
    background: #25221e;
    color: #fff8e8;
    border-radius: 13px;
    padding: 8px 11px;
    font: 600 12px/1.3 var(--font-mono);
    width: max-content;
    max-width: min(164px, calc(50vw - 46px));
  }
  .bubble {
    border-radius: 12px;
  }
  .right .bubble,
  .right .actions {
    right: 86%;
    left: auto;
  }
  .bubble::before {
    content: '';
    position: absolute;
    left: -7px;
    top: calc(50% - 5px);
    border-block: 5px solid transparent;
    border-right: 8px solid #25221e;
  }
  .right .bubble::before {
    left: auto;
    right: -7px;
    transform: rotate(180deg);
  }
  .pet {
    user-select: none;
    -webkit-touch-callout: none;
  }
  .actions {
    display: flex;
    padding: 0 8px;
  }
  .actions button {
    padding: 0 8px;
  }
  @media (max-width: 600px) {
    .dock {
      width: 54px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    @keyframes hoverFlight {
      0% {
        transform: translate(0, -3px) rotate(-3deg);
      }
      50% {
        transform: translate(5px, -10px) rotate(4deg);
      }
      100% {
        transform: translate(-5px, 1px) rotate(-4deg);
      }
    }
    .ghost {
      animation: hoverFlight 3.4s ease-in-out alternate infinite;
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
