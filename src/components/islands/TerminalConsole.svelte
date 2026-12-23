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
  }

  let { snapshot }: Props = $props();

  interface HistoryEntry {
    id: number;
    command?: string;
    exitCode?: 0 | 1;
    lines: TerminalLine[];
  }

  let isOpen = $state(false);
  let isExpanded = $state(false);
  let input = $state('');
  let cmdHistory = $state<string[]>([]);
  let historyCursor = $state(-1);
  let lastExitCode = $state<0 | 1>(0);
  let lastDurationMs = $state(12);
  let seq = 1;

  let entries = $state<HistoryEntry[]>([
    {
      id: seq++,
      lines: [
        {
          kind: 'muted',
          text: 'foot 1.28.0 · zsh · oh-my-posh (akshay.omp.json) · type `help`, `fastfetch`, `kinfo`, or `lyra`',
        },
      ],
    },
  ]);

  let inputEl = $state<HTMLInputElement | null>(null);
  let scrollEl = $state<HTMLDivElement | null>(null);

  const quickCommands = [
    'fastfetch',
    'kinfo',
    'lyra',
    'projects',
    'awards',
    'dnf repolist',
    'systemctl --user status blab',
    'help',
  ];

  function isDesktopCapable(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth > 900 && !window.matchMedia('(pointer: coarse)').matches
    );
  }

  async function focusAndScroll() {
    await tick();
    if (scrollEl) {
      scrollEl.scrollTop = scrollEl.scrollHeight;
    }
    inputEl?.focus();
  }

  function openWindow() {
    if (!isDesktopCapable()) return;
    isOpen = true;
    getFoley().detent(1.04);
    void focusAndScroll();
  }

  function closeWindow() {
    if (!isOpen) return;
    isOpen = false;
    getFoley().tick();
  }

  function toggleWindow() {
    if (isOpen) closeWindow();
    else openWindow();
  }

  function runCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const startMs = performance.now();
    const foley = getFoley();
    foley.tick();

    cmdHistory = [trimmed, ...cmdHistory.filter((c) => c !== trimmed)].slice(
      0,
      40
    );
    historyCursor = -1;

    const result = executeTerminalCommand(trimmed, snapshot);
    lastExitCode = result.exitCode;
    lastDurationMs = Math.max(2, Math.round(performance.now() - startMs) + 7);

    if (result.clear) {
      entries = [];
    } else {
      entries = [
        ...entries,
        {
          id: seq++,
          command: trimmed,
          exitCode: result.exitCode,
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

    if (result.close) {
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
                text: matches.slice(0, 12).join('   '),
              },
            ],
          },
        ];
        void focusAndScroll();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeWindow();
    }
  }

  onMount(() => {
    const onToggle = () => toggleWindow();
    const onOpen = () => openWindow();
    const onKey = (e: KeyboardEvent) => {
      if (!isDesktopCapable()) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleWindow();
        return;
      }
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
        toggleWindow();
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        closeWindow();
      }
    };

    window.addEventListener('vernier:terminal-toggle', onToggle);
    window.addEventListener('vernier:terminal-open', onOpen);
    window.addEventListener('keydown', onKey);
    document.addEventListener('astro:before-preparation', closeWindow);

    return () => {
      window.removeEventListener('vernier:terminal-toggle', onToggle);
      window.removeEventListener('vernier:terminal-open', onOpen);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('astro:before-preparation', closeWindow);
    };
  });
</script>

{#if isOpen}
  <div
    class="kde-term-backdrop"
    role="presentation"
    onclick={closeWindow}
  ></div>

  <section
    class="kde-term-window"
    class:is-expanded={isExpanded}
    role="dialog"
    aria-modal="true"
    aria-label="Foot Terminal (KDE Plasma)"
  >
    <!-- Modernized KDE Plasma Breeze Dark Titlebar -->
    <header class="kde-titlebar">
      <div class="kde-title-left">
        <span class="kde-app-icon" aria-hidden="true">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="2.5" y="4" width="19" height="16" rx="3" />
            <path d="m7 9.5 3 2.5-3 2.5" />
            <path d="M12.5 14.5h4.5" />
          </svg>
        </span>
      </div>

      <span class="kde-title-text">zsh · akshay@fedora: ~/vernier</span>

      <!-- Authentic KDE Plasma Minimal Window Controls -->
      <div class="kde-win-controls">
        <button
          type="button"
          class="kde-ctrl-btn"
          onclick={closeWindow}
          aria-label="Minimize window"
          title="Minimize"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m4 6.5 4 4 4-4" />
          </svg>
        </button>
        <button
          type="button"
          class="kde-ctrl-btn"
          onclick={() => {
            getFoley().tick();
            isExpanded = !isExpanded;
          }}
          aria-label={isExpanded ? 'Restore window size' : 'Expand window'}
          title={isExpanded ? 'Restore' : 'Maximize'}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            {#if isExpanded}
              <path d="M5 3.5 8 6.5 11 3.5M5 12.5 8 9.5 11 12.5" />
            {:else}
              <path d="m4 9.5 4-4 4 4" />
            {/if}
          </svg>
        </button>
        <button
          type="button"
          class="kde-ctrl-btn is-close"
          onclick={closeWindow}
          aria-label="Close terminal"
          title="Close (Esc)"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          >
            <path d="m4.5 4.5 7 7m0-7-7 7" />
          </svg>
        </button>
      </div>
    </header>

    <!-- Foot 1.28.0 Body (Pure #0d1117 GitHub Dark Base, Zero Compass Pattern) -->
    <div
      class="foot-viewport"
      bind:this={scrollEl}
      role="log"
      aria-live="polite"
      onclick={() => inputEl?.focus()}
      onkeydown={() => {}}
      tabindex="-1"
    >
      {#each entries as entry (entry.id)}
        {#if entry.command}
          <!-- Transient Prompt (Exact Recreation from akshay.omp.json) -->
          <div class="omp-transient-row">
            <span
              class="omp-chevron"
              class:is-err={entry.exitCode === 1}
              aria-hidden="true"
            >
              ❯
            </span>
            <span class="foot-cmd-text">{entry.command}</span>
          </div>
        {/if}

        <div class="foot-output-block">
          {#each entry.lines as line, idx (`${entry.id}-${idx}`)}
            {#if line.kind === 'link' && line.href}
              <a
                href={line.href}
                target={line.external ? '_blank' : undefined}
                rel={line.external ? 'noopener noreferrer' : undefined}
                class="foot-line is-link"
                onclick={() => {
                  if (!line.external) closeWindow();
                }}
              >
                {line.text}
              </a>
            {:else}
              <p class={`foot-line is-${line.kind}`}>{line.text}</p>
            {/if}
          {/each}
        </div>
      {/each}

      <!-- Active 2-Line Oh My Posh Powerline Prompt (Recreated from akshay.omp.json) -->
      <div class="omp-prompt-wrap">
        <div class="omp-bar" aria-hidden="true">
          <span class="omp-seg is-os">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.067 6.462a3.31 3.31 0 0 1 3.31 3.31c0 1.825-1.485 3.309-3.31 3.309h-2.164v2.164a3.31 3.31 0 0 1-3.31 3.31 3.31 3.31 0 0 1-3.31-3.31c0-1.825 1.485-3.309 3.31-3.309h2.164V9.772a3.31 3.31 0 0 1 3.31-3.31zm-5.474 7.624a1.158 1.158 0 0 0-1.158 1.159 1.159 1.159 0 0 0 2.317 0v-1.159zm5.474-5.474a1.159 1.159 0 0 0-1.158 1.159v1.159h1.158a1.159 1.159 0 0 0 0-2.318z"
              />
            </svg>
          </span>
          <span class="omp-seg is-path">~ / vernier</span>
          <span class="omp-seg is-git">⎇ main</span>
          <span class="omp-seg is-node">⬢ 24.19</span>
          <span class="omp-seg is-time">⏱ {lastDurationMs}ms</span>
          <span class="omp-seg is-status" class:is-err={lastExitCode === 1}>
            {lastExitCode === 1 ? '✕' : '✓'}
          </span>
        </div>

        <div class="omp-input-line">
          <label
            for="foot-shell-input"
            class="omp-chevron"
            class:is-err={lastExitCode === 1}
          >
            ❯
          </label>
          <input
            id="foot-shell-input"
            bind:this={inputEl}
            type="text"
            class="foot-input"
            bind:value={input}
            onkeydown={handleKeydown}
            placeholder="fastfetch, kinfo, lyra, projects, help..."
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
          />
        </div>
      </div>
    </div>

    <!-- Subtle Foot Quick-Command Strip -->
    <footer class="foot-quick-bar" aria-label="Quick terminal commands">
      {#each quickCommands as cmd (cmd)}
        <button
          type="button"
          class="foot-quick-btn"
          onclick={() => runCommand(cmd)}
        >
          {cmd}
        </button>
      {/each}
    </footer>
  </section>
{/if}
