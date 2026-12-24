<script lang="ts">
  import { navigate } from 'astro:transitions/client';
  import { onMount, tick } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { fade, scale } from 'svelte/transition';
  import { getFoley } from '@/lib/foley';
  import { containModalFocus } from '@/lib/modal-focus';
  import {
    executeTerminalCommand,
    getInlineGhostSuggestion,
    getTerminalCompletions,
    type TerminalLine,
    type TerminalSnapshot,
  } from '@/lib/terminal-engine';

  interface Props {
    fedoraIconPath: string;
  }

  let { fedoraIconPath }: Props = $props();
  let snapshot = $state.raw<TerminalSnapshot>();
  let pending: AbortController | undefined;

  interface HistoryEntry {
    id: number;
    command?: string;
    cwd?: string;
    exitCode?: 0 | 1;
    lines: TerminalLine[];
  }

  let isOpen = $state(false);
  let isExpanded = $state(false);
  let input = $state('');
  let cwd = $state('~/vernier');
  let cmdHistory = $state<string[]>([]);
  let historyCursor = $state(-1);
  let lastExitCode = $state<0 | 1>(0);
  let lastDurationMs = $state(11);
  let seq = 1;
  let hasLaunched = false;

  let entries = $state<HistoryEntry[]>([]);

  let inputEl = $state<HTMLInputElement | null>(null);
  let scrollEl = $state<HTMLDivElement | null>(null);

  const inlineSuggestion = $derived(
    snapshot ? getInlineGhostSuggestion(input, cmdHistory, snapshot, cwd) : ''
  );
  const ghostSuffix = $derived(
    inlineSuggestion && inlineSuggestion.length > input.length
      ? inlineSuggestion.slice(input.length)
      : ''
  );

  const MAX_ENTRIES = 120;

  function pushEntries(...next: HistoryEntry[]) {
    entries = [...entries, ...next].slice(-MAX_ENTRIES);
  }

  function hasBlockingOverlay(): boolean {
    if (typeof document === 'undefined') return false;
    const ds = document.documentElement.dataset;
    return ds.vernierModalOpen === 'true' || ds.vernierBoot === 'armed';
  }

  function trapTerminalFocus(node: HTMLElement) {
    const restore = containModalFocus(node, inputEl);
    return {
      destroy() {
        restore();
      },
    };
  }

  $effect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        if (document.documentElement.dataset.vernierModalOpen !== 'true') {
          document.body.style.overflow = '';
        }
      };
    }
  });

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

  async function openWindow() {
    if (!isDesktopCapable() || pending || hasBlockingOverlay()) return;
    if (!snapshot) {
      const controller = new AbortController();
      pending = controller;
      try {
        const response = await fetch('/terminal.json', {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Terminal data unavailable');
        const data: TerminalSnapshot = await response.json();
        if (controller.signal.aborted || !isDesktopCapable()) return;
        snapshot = data;
      } catch {
        if (!controller.signal.aborted)
          window.__vernierToast?.('Unable to load terminal. Try again.');
        return;
      } finally {
        if (pending === controller) pending = undefined;
      }
    }
    if (!hasLaunched) {
      hasLaunched = true;
      const bootFetch = executeTerminalCommand('fastfetch', snapshot, cwd);
      entries = [
        {
          id: seq++,
          command: 'fastfetch',
          cwd,
          exitCode: 0,
          lines: bootFetch.lines,
        },
        {
          id: seq++,
          lines: [
            {
              kind: 'muted',
              text: 'zsh · try `eza -la`, `cd projects`, `dnf repolist`, `kinfo`, or `help` · Ctrl+L clear · Ctrl+D close',
            },
          ],
        },
      ];
    }
    isOpen = true;
    getFoley().drawer(true);
    void focusAndScroll();
  }

  function closeWindow() {
    pending?.abort();
    pending = undefined;
    if (!isOpen) return;
    isOpen = false;
    getFoley().drawer(false);
  }

  function toggleWindow() {
    if (isOpen || pending) closeWindow();
    else openWindow();
  }

  function runCommand(raw: string) {
    if (!snapshot) return;
    const trimmed = raw.trim();
    if (!trimmed) return;

    const startMs = performance.now();
    const foley = getFoley();
    foley.keystroke('enter');

    cmdHistory = [trimmed, ...cmdHistory.filter((c) => c !== trimmed)].slice(
      0,
      40
    );
    historyCursor = -1;

    const prevCwd = cwd;
    const result = executeTerminalCommand(trimmed, snapshot, cwd);
    lastExitCode = result.exitCode;
    lastDurationMs = Math.max(2, Math.round(performance.now() - startMs) + 7);
    if (result.exitCode === 1) {
      foley.keystroke('error');
    }
    if (result.cwd) {
      cwd = result.cwd;
    }

    if (result.clear) {
      entries = [];
    } else {
      pushEntries({
        id: seq++,
        command: trimmed,
        cwd: prevCwd,
        exitCode: result.exitCode,
        lines: result.lines,
      });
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
      closeWindow();
    }

    if (result.navigate && typeof window !== 'undefined') {
      if (
        result.external ||
        /^https?:\/\//i.test(result.navigate) ||
        result.navigate.endsWith('.pdf')
      ) {
        window.open(result.navigate, '_blank', 'noopener,noreferrer');
      } else {
        void navigate(result.navigate);
      }
      return;
    }

    void focusAndScroll();
  }

  function acceptInlineGhost(): boolean {
    if (!ghostSuffix || !inlineSuggestion) return false;
    input = inlineSuggestion;
    getFoley().tick(1.18);
    return true;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (!snapshot) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(input);
    } else if (e.key === 'Backspace') {
      getFoley().keystroke('backspace');
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      getFoley().keystroke('char');
    } else if (e.ctrlKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      if (!input) {
        closeWindow();
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      entries = [];
      getFoley().tick();
      if (scrollEl) scrollEl.scrollTop = 0;
    } else if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      if (input) {
        input = '';
        getFoley().keystroke('backspace');
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      if (input) {
        pushEntries({
          id: seq++,
          command: `${input}^C`,
          exitCode: 1,
          lines: [],
        });
        input = '';
        void focusAndScroll();
      }
    } else if (e.key === 'ArrowRight' && ghostSuffix && inputEl) {
      const atEnd =
        inputEl.selectionStart === input.length &&
        inputEl.selectionEnd === input.length;
      if (atEnd) {
        e.preventDefault();
        acceptInlineGhost();
      }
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
      if (acceptInlineGhost()) return;
      const matches = getTerminalCompletions(input, snapshot, cwd);
      if (matches.length === 1) {
        input = matches[0];
        getFoley().tick();
      } else if (matches.length > 1) {
        pushEntries({
          id: seq++,
          lines: [
            {
              kind: 'muted',
              text: matches.slice(0, 12).join('   '),
            },
          ],
        });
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
    const onResize = () => {
      if ((isOpen || pending) && !isDesktopCapable()) {
        closeWindow();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !isDesktopCapable()) return;
      if (!isOpen && hasBlockingOverlay()) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleWindow();
        return;
      }
      if (isOpen && e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        entries = [];
        getFoley().tick();
        if (scrollEl) scrollEl.scrollTop = 0;
        return;
      }
      if (isOpen && e.ctrlKey && e.key.toLowerCase() === 'd' && !input) {
        e.preventDefault();
        closeWindow();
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
      } else if (e.key === 'Escape' && (isOpen || pending)) {
        e.preventDefault();
        closeWindow();
      }
    };

    window.addEventListener('vernier:terminal-toggle', onToggle);
    window.addEventListener('vernier:terminal-open', onOpen);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('astro:before-swap', closeWindow);

    return () => {
      pending?.abort();
      window.removeEventListener('vernier:terminal-toggle', onToggle);
      window.removeEventListener('vernier:terminal-open', onOpen);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('astro:before-swap', closeWindow);
    };
  });
</script>

{#if isOpen}
  <div
    class="kde-term-backdrop"
    role="presentation"
    transition:fade={{ duration: 160, easing: cubicOut }}
    onclick={closeWindow}
  ></div>

  <section
    use:trapTerminalFocus
    class="kde-term-window"
    class:is-expanded={isExpanded}
    role="dialog"
    aria-modal="true"
    aria-label="Vernier Terminal"
    transition:scale={{ duration: 200, start: 0.96, easing: cubicOut }}
  >
    <!-- Ultra-thin Modernized KDE Plasma Titlebar -->
    <header class="kde-titlebar">
      <div class="kde-title-left">
        <span class="kde-app-icon" aria-hidden="true">
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="2.5" y="4" width="19" height="16" rx="3" />
            <path d="m7.5 9.5 3 2.5-3 2.5" />
            <path d="M13 14.5h3.5" stroke="#E63B1E" />
          </svg>
        </span>
      </div>

      <span class="kde-title-text">zsh · akshay@fedora: {cwd}</span>

      <!-- Minimal KDE Plasma Breeze Window Controls -->
      <div class="kde-win-controls">
        <button
          type="button"
          class="kde-ctrl-btn"
          onclick={closeWindow}
          aria-label="Minimize window"
          title="Minimize"
        >
          <svg
            width="10"
            height="10"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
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
            width="10"
            height="10"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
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
            width="10"
            height="10"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          >
            <path d="m4.5 4.5 7 7m0-7-7 7" />
          </svg>
        </button>
      </div>
    </header>

    <!-- Vernier Carbon Terminal Viewport -->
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
          <div class="omp-transient-row">
            <span
              class="omp-chevron"
              class:is-err={entry.exitCode === 1}
              aria-hidden="true"
            >
              ❯
            </span>
            {#if entry.cwd && entry.cwd !== '~/vernier'}
              <span class="foot-cmd-cwd">{entry.cwd}</span>
            {/if}
            <span class="foot-cmd-text">{entry.command}</span>
          </div>
        {/if}

        {#if entry.lines.length > 0}
          <div class="foot-output-block">
            {#each entry.lines as line, idx (`${entry.id}-${idx}`)}
              {#if line.kind === 'link' && line.href}
                <a
                  href={line.href}
                  target={line.external ? '_blank' : undefined}
                  rel={line.external ? 'noopener noreferrer' : undefined}
                  class="foot-line is-link"
                  class:is-rich={Boolean(line.segments)}
                  onclick={() => {
                    if (!line.external) closeWindow();
                  }}
                >
                  {#if line.segments}
                    {#each line.segments as seg, sIdx (`${idx}-${sIdx}`)}<span
                        class={`term-seg is-${seg.tone}`}
                      >
                        {seg.text}
                      </span>{/each}
                  {:else}
                    {line.text}
                  {/if}
                </a>
              {:else}
                <p
                  class={`foot-line is-${line.kind}`}
                  class:is-rich={Boolean(line.segments)}
                >
                  {#if line.segments}
                    {#each line.segments as seg, sIdx (`${idx}-${sIdx}`)}<span
                        class={`term-seg is-${seg.tone}`}
                      >
                        {seg.text}
                      </span>{/each}
                  {:else}
                    {line.text}
                  {/if}
                </p>
              {/if}
            {/each}
          </div>
        {/if}
      {/each}

      <!-- Active 2-Line Oh My Posh Powerline Prompt (Vernier-native palette + Official Fedora mark) -->
      <div class="omp-prompt-wrap">
        <div class="omp-bar" aria-hidden="true">
          <span class="omp-seg is-os">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <path d={fedoraIconPath} />
            </svg>
          </span>
          <span class="omp-seg is-path">{cwd}</span>
          <span class="omp-seg is-git">⎇ main</span>
          <span class="omp-seg is-node">⬢ 24 LTS</span>
          <span class="omp-seg is-time">{lastDurationMs}ms</span>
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
          <div class="foot-input-stack">
            {#if ghostSuffix}
              <div class="foot-ghost-layer" aria-hidden="true">
                <span class="foot-ghost-typed">{input}</span><span
                  class="foot-ghost-rest"
                >
                  {ghostSuffix}
                </span>
              </div>
            {/if}
            <input
              id="foot-shell-input"
              bind:this={inputEl}
              type="text"
              class="foot-input"
              bind:value={input}
              onkeydown={handleKeydown}
              placeholder="eza -la · cd projects · dnf repolist · kinfo · help"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
{/if}
