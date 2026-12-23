<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { getFoley } from '@/lib/foley';
  import {
    executeTerminalCommand,
    getTerminalCompletions,
    type TerminalLine,
    type TerminalSnapshot,
  } from '@/lib/terminal-engine';

  interface Props {
    snapshot: TerminalSnapshot;
    mode?: 'drawer' | 'page';
  }

  let { snapshot, mode = 'drawer' }: Props = $props();

  interface HistoryEntry {
    id: number;
    command?: string;
    lines: TerminalLine[];
  }

  let isOpen = $state(false);
  let input = $state('');
  let cmdHistory = $state<string[]>([]);
  let historyCursor = $state(-1);
  let seq = 1;

  const welcomeEntries = (): HistoryEntry[] => [
    {
      id: seq++,
      lines: [
        {
          kind: 'accent',
          text: `VERNIER TTY-01 // ${snapshot.name.toUpperCase()} (${snapshot.location.toUpperCase()})`,
        },
        {
          kind: 'muted',
          text: 'Type `help` for commands, `lyra` or `blab` for dossiers, `watch featured` for cinema, or click any quick chip below.',
        },
      ],
    },
  ];

  let entries = $state<HistoryEntry[]>(welcomeEntries());
  let inputEl = $state<HTMLInputElement | null>(null);
  let scrollEl = $state<HTMLDivElement | null>(null);

  const quickChips = [
    'whoami',
    'lyra',
    'projects',
    'awards',
    'watch featured',
    'github',
    'neofetch',
    'help',
  ];

  async function focusAndScroll() {
    await tick();
    if (scrollEl) {
      scrollEl.scrollTop = scrollEl.scrollHeight;
    }
    inputEl?.focus();
  }

  function openDrawer() {
    if (mode !== 'drawer') return;
    isOpen = true;
    getFoley().detent(1.04);
    void focusAndScroll();
  }

  function closeDrawer() {
    if (mode !== 'drawer' || !isOpen) return;
    isOpen = false;
    getFoley().tick();
  }

  function toggleDrawer() {
    if (isOpen) closeDrawer();
    else openDrawer();
  }

  function runCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const foley = getFoley();
    foley.tick();

    cmdHistory = [trimmed, ...cmdHistory.filter((c) => c !== trimmed)].slice(
      0,
      40
    );
    historyCursor = -1;

    const result = executeTerminalCommand(trimmed, snapshot);

    if (result.clear) {
      entries = [];
    } else {
      entries = [
        ...entries,
        {
          id: seq++,
          command: trimmed,
          lines: result.lines,
        },
      ];
    }

    input = '';

    if (result.sfx) {
      if (result.sfx === 'on') foley.setEnabled(true);
      else if (result.sfx === 'off') foley.setEnabled(false);
      else foley.toggle();
    }

    if (result.pulse && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('atelier:pulse', {
          detail: {
            x: window.innerWidth * 0.5,
            y: window.innerHeight * 0.5,
            strength: 1.2,
          },
        })
      );
    }

    if (result.companion && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('vernier:companion-set', {
          detail: { mode: result.companion },
        })
      );
    }

    if (result.close && mode === 'drawer') {
      isOpen = false;
    }

    if (result.navigate && typeof window !== 'undefined') {
      window.location.href = result.navigate;
      return;
    }

    void focusAndScroll();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(input);
    } else if (e.key === 'ArrowUp') {
      if (cmdHistory.length === 0) return;
      e.preventDefault();
      const nextIdx = Math.min(historyCursor + 1, cmdHistory.length - 1);
      historyCursor = nextIdx;
      input = cmdHistory[nextIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor <= 0) {
        historyCursor = -1;
        input = '';
      } else {
        historyCursor -= 1;
        input = cmdHistory[historyCursor];
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const matches = getTerminalCompletions(input, snapshot);
      if (matches.length === 1) {
        input = matches[0];
        getFoley().tick();
      } else if (matches.length > 1) {
        entries = [
          ...entries,
          {
            id: seq++,
            lines: [
              {
                kind: 'muted',
                text: `Matches: ${matches.slice(0, 12).join('  ')}`,
              },
            ],
          },
        ];
        void focusAndScroll();
      }
    } else if (e.key === 'Escape' && mode === 'drawer') {
      e.preventDefault();
      closeDrawer();
    }
  }

  onMount(() => {
    if (mode === 'page') {
      void focusAndScroll();
      return;
    }

    const onToggle = () => toggleDrawer();
    const onOpen = () => openDrawer();
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (
        e.key === '`' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditable
      ) {
        e.preventDefault();
        toggleDrawer();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        closeDrawer();
      }
    };

    window.addEventListener('vernier:terminal-toggle', onToggle);
    window.addEventListener('vernier:terminal-open', onOpen);
    window.addEventListener('keydown', onKey);
    document.addEventListener('astro:before-preparation', closeDrawer);

    return () => {
      window.removeEventListener('vernier:terminal-toggle', onToggle);
      window.removeEventListener('vernier:terminal-open', onOpen);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('astro:before-preparation', closeDrawer);
    };
  });
</script>

{#if mode === 'page' || isOpen}
  {#if mode === 'drawer'}
    <div class="term-backdrop" role="presentation" onclick={closeDrawer}></div>
  {/if}

  <section
    class="term-chassis"
    class:is-drawer={mode === 'drawer'}
    class:is-page={mode === 'page'}
    role={mode === 'drawer' ? 'dialog' : 'region'}
    aria-modal={mode === 'drawer' ? 'true' : undefined}
    aria-label="Vernier Interactive Terminal"
  >
    <header class="term-chrome">
      <div class="term-chrome-left">
        <span class="term-led" aria-hidden="true"></span>
        <span class="term-title">VERNIER // TTY-01 · akshay@vernier:~</span>
      </div>
      <div class="term-chrome-right">
        {#if mode === 'drawer'}
          <a href="/terminal" class="term-btn" onclick={closeDrawer}>
            FULL PAGE ↗
          </a>
          <button type="button" class="term-btn is-close" onclick={closeDrawer}>
            ESC ×
          </button>
        {:else}
          <button
            type="button"
            class="term-btn"
            onclick={() => runCommand('clear')}
          >
            CLEAR
          </button>
        {/if}
      </div>
    </header>

    <div
      class="term-output"
      bind:this={scrollEl}
      role="log"
      aria-live="polite"
      onclick={() => inputEl?.focus()}
      onkeydown={() => {}}
      tabindex="-1"
    >
      {#each entries as entry (entry.id)}
        {#if entry.command}
          <div class="term-prompt-echo">
            <span class="term-ps1">akshay@vernier:~$</span>
            <span class="term-cmd-text">{entry.command}</span>
          </div>
        {/if}
        <div class="term-block">
          {#each entry.lines as line, idx (`${entry.id}-${idx}`)}
            {#if line.kind === 'link' && line.href}
              <a
                href={line.href}
                target={line.external ? '_blank' : undefined}
                rel={line.external ? 'noopener noreferrer' : undefined}
                class="term-line is-link"
                onclick={() => {
                  if (!line.external && mode === 'drawer') closeDrawer();
                }}
              >
                {line.text}
              </a>
            {:else}
              <p class={`term-line is-${line.kind}`}>{line.text}</p>
            {/if}
          {/each}
        </div>
      {/each}

      <!-- Live Command Input Line -->
      <div class="term-input-row">
        <label for={`term-input-${mode}`} class="term-ps1">
          akshay@vernier:~$
        </label>
        <input
          id={`term-input-${mode}`}
          bind:this={inputEl}
          type="text"
          class="term-input"
          bind:value={input}
          onkeydown={handleKeydown}
          placeholder="type `help`, `lyra`, `projects`, `watch featured`..."
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
        />
      </div>
    </div>

    <!-- Quick Tactile Command Chips -->
    <footer class="term-chips-bar" aria-label="Quick terminal commands">
      {#each quickChips as chip (chip)}
        <button
          type="button"
          class="term-chip"
          onclick={() => runCommand(chip)}
        >
          {chip}
        </button>
      {/each}
    </footer>
  </section>
{/if}
