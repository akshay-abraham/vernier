<script lang="ts">
  import { getFoley } from '@/lib/foley';

  export interface SelectOption {
    value: string;
    label: string;
    meta?: string;
  }

  interface Props {
    id: string;
    ariaLabel: string;
    value: string;
    options: SelectOption[];
    isOpen: boolean;
    align?: 'left' | 'right';
    defaultValue?: string;
    onToggle: (id: string) => void;
    onSelect: (value: string) => void;
  }

  let {
    id,
    ariaLabel,
    value,
    options,
    isOpen,
    align = 'left',
    defaultValue = 'all',
    onToggle,
    onSelect,
  }: Props = $props();

  let rootEl = $state<HTMLDivElement | null>(null);

  const selectedOption = $derived(
    options.find((opt) => opt.value === value) ?? options[0]
  );
  const isFiltered = $derived(value !== defaultValue);

  function handleSelect(nextVal: string) {
    getFoley().tick(1.1);
    onSelect(nextVal);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        getFoley().drawer(true);
        onToggle(id);
      }
      return;
    }

    const currentIdx = Math.max(
      0,
      options.findIndex((o) => o.value === value)
    );

    if (e.key === 'Escape') {
      e.preventDefault();
      getFoley().drawer(false);
      onToggle('');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      getFoley().tick(1.05);
      const next = options[(currentIdx + 1) % options.length];
      if (next) onSelect(next.value);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      getFoley().tick(0.95);
      const prev = options[(currentIdx - 1 + options.length) % options.length];
      if (prev) onSelect(prev.value);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      getFoley().drawer(false);
      onToggle('');
    }
  }
</script>

<div
  class="vs-wrap"
  class:is-open={isOpen}
  class:is-filtered={isFiltered}
  bind:this={rootEl}
  data-vernier-select={id}
>
  <button
    type="button"
    class="vs-trigger"
    aria-label={ariaLabel}
    aria-haspopup="listbox"
    aria-expanded={isOpen}
    onclick={(e) => {
      e.stopPropagation();
      getFoley().drawer(!isOpen);
      onToggle(isOpen ? '' : id);
    }}
    onkeydown={handleKeydown}
  >
    {#if isFiltered}
      <span class="vs-active-dot" aria-hidden="true"></span>
    {/if}
    <span class="vs-trigger-label">{selectedOption?.label ?? ''}</span>
    <svg
      class="vs-chevron"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </button>

  {#if isOpen}
    <div
      class="vs-menu"
      class:align-right={align === 'right'}
      role="listbox"
      aria-label={ariaLabel}
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      onkeydown={handleKeydown}
    >
      {#each options as opt (opt.value)}
        {@const active = opt.value === value}
        <button
          type="button"
          role="option"
          class="vs-option"
          class:is-selected={active}
          aria-selected={active}
          onclick={() => handleSelect(opt.value)}
        >
          <span class="vs-option-main">
            <span class="vs-option-label">{opt.label}</span>
            {#if opt.meta}
              <span class="vs-option-meta">{opt.meta}</span>
            {/if}
          </span>
          {#if active}
            <svg
              class="vs-check"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
