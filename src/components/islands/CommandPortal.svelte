<script lang="ts">
  import { onMount } from 'svelte';
  import { getFoley } from '@/lib/foley';

  export interface CommandEntry {
    id: string;
    label: string;
    meta: string;
    href?: string;
    action?: 'sfx' | 'pulse' | 'email' | 'terminal';
  }

  interface Props {
    items: CommandEntry[];
    email: string;
  }

  let { items, email }: Props = $props();

  let open = $state(false);
  let query = $state('');
  let selectedIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
    );
  });

  $effect(() => {
    if (selectedIndex >= filtered.length) {
      selectedIndex = 0;
    }
  });

  function openPortal() {
    getFoley().detent(1.05);
    query = '';
    selectedIndex = 0;
    open = true;
    requestAnimationFrame(() => inputEl?.focus());
  }

  function closePortal() {
    open = false;
  }

  function execute(item: CommandEntry) {
    const foley = getFoley();
    foley.detent();
    closePortal();

    if (item.href) {
      window.location.assign(item.href);
      return;
    }
    if (item.action === 'sfx') {
      const on = foley.toggle();
      window.__vernierToast?.(
        on ? 'Tactile foley enabled' : 'Tactile foley muted'
      );
    } else if (item.action === 'pulse') {
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: window.innerHeight * 0.4,
            strength: 1.4,
          },
        })
      );
      foley.harmonic(3);
    } else if (item.action === 'email') {
      navigator.clipboard?.writeText(email).catch(() => undefined);
      window.__vernierToast?.(`Copied ${email}`);
    } else if (item.action === 'terminal') {
      window.dispatchEvent(new CustomEvent('vernier:terminal-toggle'));
    }
  }

  function onKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (open) closePortal();
      else openPortal();
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closePortal();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        selectedIndex = (selectedIndex + 1) % filtered.length;
        getFoley().tick();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
        getFoley().tick();
      }
    } else if (e.key === 'Enter') {
      const target = filtered[selectedIndex];
      if (target) {
        e.preventDefault();
        execute(target);
      }
    }
  }

  onMount(() => {
    const handleOpen = () => openPortal();
    window.addEventListener('vernier:command-open', handleOpen);
    window.addEventListener('keydown', onKeydown);
    return () => {
      window.removeEventListener('vernier:command-open', handleOpen);
      window.removeEventListener('keydown', onKeydown);
    };
  });
</script>

{#if open}
  <div
    class="cmd-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Command portal"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) closePortal();
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') closePortal();
    }}
  >
    <div class="cmd-panel">
      <div class="cmd-head">
        <span class="cmd-glyph" aria-hidden="true">⌘</span>
        <input
          bind:this={inputEl}
          bind:value={query}
          type="text"
          placeholder="Jump to page, project, or action..."
          autocomplete="off"
          aria-label="Search commands"
        />
        <kbd>ESC</kbd>
      </div>
      <div class="cmd-list" role="listbox">
        {#if filtered.length === 0}
          <div class="cmd-empty">No matching command.</div>
        {:else}
          {#each filtered as item, idx (item.id)}
            <button
              type="button"
              role="option"
              aria-selected={idx === selectedIndex}
              class="cmd-item"
              class:is-selected={idx === selectedIndex}
              onmouseenter={() => {
                selectedIndex = idx;
              }}
              onclick={() => execute(item)}
            >
              <span>{item.label}</span>
              <small>{item.meta}</small>
            </button>
          {/each}
        {/if}
      </div>
      <div class="cmd-foot">
        <span>↑↓ Navigate</span>
        <span>↵ Open</span>
        <span>VERNIER PORTAL</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .cmd-backdrop {
    position: fixed;
    inset: 0;
    z-index: 420;
    background-color: rgba(22, 20, 18, 0.74);
    background-image: radial-gradient(
      rgba(246, 242, 233, 0.06) 1px,
      transparent 1px
    );
    background-size: 18px 18px;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: min(16vh, 130px) 16px 24px;
  }

  .cmd-panel {
    width: min(100%, 560px);
    border-radius: 22px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--hairline-strong);
    box-shadow: 0 32px 84px rgba(0, 0, 0, 0.42);
    overflow: hidden;
  }

  .cmd-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 15px 18px;
    border-bottom: 1px solid var(--hairline);
  }

  .cmd-glyph {
    font-family: var(--font-mono);
    font-size: 14px;
    color: var(--vermilion);
    font-weight: 700;
  }

  .cmd-head input {
    flex: 1;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-body);
    font-size: 15.5px;
  }

  .cmd-head kbd {
    font-family: var(--font-mono);
    font-size: 10px;
    padding: 3px 7px;
    border-radius: 6px;
    border: 1px solid var(--hairline-strong);
    color: var(--muted);
  }

  .cmd-list {
    max-height: 330px;
    overflow-y: auto;
    padding: 8px;
  }

  .cmd-empty {
    padding: 24px;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--muted);
  }

  .cmd-item {
    width: 100%;
    appearance: none;
    border: 0;
    background: transparent;
    padding: 10px 14px;
    border-radius: 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    cursor: pointer;
    text-align: left;
    color: var(--ink);
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 500;
    transition:
      background 120ms ease,
      color 120ms ease;
  }

  .cmd-item.is-selected {
    background: var(--vermilion-tint);
    color: var(--vermilion-deep);
    font-weight: 600;
  }

  .cmd-item small {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--muted);
  }

  .cmd-foot {
    display: flex;
    justify-content: space-between;
    padding: 9px 18px;
    border-top: 1px solid var(--hairline);
    background: var(--bg);
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
</style>
