<script lang="ts">
  import { getFoley } from '@/lib/foley';

  export interface PatchSkill {
    name: string;
    iconPath: string;
    iconViewBox: string;
    projects: string[];
  }

  export interface PatchBank {
    id: string;
    index: string;
    title: string;
    subtitle: string;
    skills: PatchSkill[];
  }

  export interface PatchProject {
    id: string;
    name: string;
    tagline: string;
    discipline: string;
    category: string;
    status: string;
    href: string;
  }

  interface Props {
    banks: PatchBank[];
    projects: PatchProject[];
  }

  let { banks, projects }: Props = $props();

  let activeProjectId = $state<string | null>(null);
  let activeSkillName = $state<string | null>(null);
  let activeBankId = $state<string>('all');
  let query = $state('');

  const allSkills = $derived(banks.flatMap((bank) => bank.skills));
  const totalSkills = $derived(allSkills.length);

  const projectMap = $derived(
    new Map(projects.map((project) => [project.id, project]))
  );

  const activeProject = $derived(
    activeProjectId ? (projectMap.get(activeProjectId) ?? null) : null
  );

  const activeSkill = $derived(
    activeSkillName
      ? (allSkills.find((skill) => skill.name === activeSkillName) ?? null)
      : null
  );

  const activeProjectSkillSet = $derived(
    activeProjectId
      ? new Set(
          allSkills
            .filter((skill) => skill.projects.includes(activeProjectId!))
            .map((skill) => skill.name)
        )
      : null
  );

  const activeSkillProjectSet = $derived(
    activeSkill ? new Set(activeSkill.projects) : null
  );

  const normalizedQuery = $derived(query.trim().toLowerCase());

  const visibleBanks = $derived(
    banks
      .filter((bank) => activeBankId === 'all' || bank.id === activeBankId)
      .map((bank) => ({
        ...bank,
        skills: normalizedQuery
          ? bank.skills.filter(
              (skill) =>
                skill.name.toLowerCase().includes(normalizedQuery) ||
                skill.projects.some((pid) => {
                  const p = projectMap.get(pid);
                  return (
                    pid.includes(normalizedQuery) ||
                    p?.name.toLowerCase().includes(normalizedQuery)
                  );
                })
            )
          : bank.skills,
      }))
      .filter((bank) => bank.skills.length > 0)
  );

  const visibleSkillCount = $derived(
    visibleBanks.reduce((acc, bank) => acc + bank.skills.length, 0)
  );

  const hasFilterOrPatch = $derived(
    Boolean(
      activeProjectId || activeSkillName || activeBankId !== 'all' || query
    )
  );

  const readoutText = $derived.by(() => {
    if (activeProject && activeProjectSkillSet) {
      return `PROJECT PATCH // ${activeProject.name.toUpperCase()} -> ${String(activeProjectSkillSet.size).padStart(2, '0')} TOOLS LIT`;
    }
    if (activeSkill) {
      return `TOOL PATCH // ${activeSkill.name.toUpperCase()} -> ${String(activeSkill.projects.length).padStart(2, '0')} BUILDS ROUTED`;
    }
    if (normalizedQuery) {
      return `QUERY // "${query.trim().toUpperCase()}" -> ${String(visibleSkillCount).padStart(2, '0')} MATCHES`;
    }
    return `PATCHBAY READY // ${totalSkills} INSTRUMENTS · ${String(banks.length).padStart(2, '0')} BANKS · ${projects.length} BUILDS`;
  });

  function emitPulse(clientX?: number, clientY?: number) {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('atelier:pulse', {
        detail: {
          x: clientX ?? window.innerWidth * 0.5,
          y: clientY ?? window.innerHeight * 0.36,
          strength: 0.72,
        },
      })
    );
  }

  function toggleProject(projectId: string, event: MouseEvent) {
    const foley = getFoley();
    if (activeProjectId === projectId) {
      activeProjectId = null;
      foley.patch('disconnect');
      return;
    }
    activeProjectId = projectId;
    activeSkillName = null;
    foley.patch('connect');
    emitPulse(event.clientX, event.clientY);
  }

  function toggleSkill(skillName: string, event: MouseEvent) {
    const foley = getFoley();
    if (activeSkillName === skillName) {
      activeSkillName = null;
      foley.patch('disconnect');
      return;
    }
    activeSkillName = skillName;
    activeProjectId = null;
    foley.patch('connect');
    emitPulse(event.clientX, event.clientY);
  }

  function selectBank(bankId: string) {
    getFoley().patch('bank');
    activeBankId = bankId;
  }

  function resetPatch() {
    getFoley().confirm();
    activeProjectId = null;
    activeSkillName = null;
    activeBankId = 'all';
    query = '';
  }

  function isSkillLit(skill: PatchSkill): boolean {
    if (activeSkillName) return skill.name === activeSkillName;
    if (activeProjectSkillSet) return activeProjectSkillSet.has(skill.name);
    return false;
  }

  function isSkillDimmed(skill: PatchSkill): boolean {
    if (activeSkillName) return skill.name !== activeSkillName;
    if (activeProjectSkillSet) return !activeProjectSkillSet.has(skill.name);
    return false;
  }

  function isProjectLit(projectId: string): boolean {
    if (activeProjectId) return activeProjectId === projectId;
    if (activeSkillProjectSet) return activeSkillProjectSet.has(projectId);
    return false;
  }

  function isProjectDimmed(projectId: string): boolean {
    if (activeProjectId) return activeProjectId !== projectId;
    if (activeSkillProjectSet) return !activeSkillProjectSet.has(projectId);
    return false;
  }
</script>

<div class="patchbay-root">
  <!-- Anodized Carbon Master Patch Console -->
  <section
    class="patch-console"
    data-compass-surface="dark"
    aria-label="Interactive signal patchbay console"
  >
    <div class="patch-console-top">
      <div class="patch-readout" role="status" aria-live="polite">
        <span
          class="patch-led"
          class:is-live={Boolean(activeProjectId || activeSkillName)}
          aria-hidden="true"
        ></span>
        <span>{readoutText}</span>
      </div>

      <div class="patch-controls">
        <label class="patch-search-wrap">
          <span class="sr-only">Filter tools or projects</span>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.8-3.8" />
          </svg>
          <input
            type="search"
            class="patch-search-input"
            placeholder="Filter tool or build..."
            bind:value={query}
          />
        </label>

        {#if hasFilterOrPatch}
          <button type="button" class="patch-reset-btn" onclick={resetPatch}>
            RESET PATCH
          </button>
        {/if}
      </div>
    </div>

    <!-- 10-Channel Project Routing Rail -->
    <div class="patch-rail-block">
      <div class="patch-rail-label">
        <span>ROUTE BY BUILD (CLICK ANY PROJECT TO ILLUMINATE ITS STACK)</span>
        <span>{projects.length} CHANNELS</span>
      </div>

      <div
        class="project-switch-rail"
        role="group"
        aria-label="Filter by project"
      >
        {#each projects as project, idx (project.id)}
          <button
            type="button"
            class="project-switch"
            class:is-lit={isProjectLit(project.id)}
            class:is-selected={activeProjectId === project.id}
            class:is-dimmed={isProjectDimmed(project.id)}
            aria-pressed={activeProjectId === project.id}
            onclick={(e) => toggleProject(project.id, e)}
          >
            <span class="switch-idx">{String(idx + 1).padStart(2, '0')}</span>
            <span class="switch-name">{project.name}</span>
            <span class="switch-led" aria-hidden="true"></span>
          </button>
        {/each}
      </div>
    </div>

    <!-- Live Bidirectional Signal Inspector Strip -->
    {#if activeProject && activeProjectSkillSet}
      <div class="signal-inspector">
        <div class="inspector-main">
          <span class="inspector-kicker">
            ACTIVE BUILD // {activeProject.category.toUpperCase()} · {activeProject.status.toUpperCase()}
          </span>
          <h2 class="inspector-title">{activeProject.name}</h2>
          <p class="inspector-desc">{activeProject.tagline}</p>
        </div>
        <div class="inspector-actions">
          <span class="inspector-stat">
            {activeProjectSkillSet.size} PATCHED TOOLS
          </span>
          <a
            href={activeProject.href}
            class="inspector-cta"
            data-foley="detent"
          >
            <span>OPEN DOSSIER</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    {:else if activeSkill}
      <div class="signal-inspector">
        <div class="inspector-main">
          <span class="inspector-kicker">
            ACTIVE INSTRUMENT // USED IN {activeSkill.projects.length}
            {activeSkill.projects.length === 1 ? 'BUILD' : 'BUILDS'}
          </span>
          <div class="inspector-skill-head">
            <span class="inspector-skill-icon" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox={activeSkill.iconViewBox}
                fill="currentColor"
              >
                <path d={activeSkill.iconPath} />
              </svg>
            </span>
            <h2 class="inspector-title">{activeSkill.name}</h2>
          </div>
          <div class="inspector-build-links">
            {#each activeSkill.projects as pid (pid)}
              {@const proj = projectMap.get(pid)}
              {#if proj}
                <a
                  href={proj.href}
                  class="inspector-build-chip"
                  data-foley="tick"
                >
                  <span>{proj.name}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              {/if}
            {/each}
          </div>
        </div>
        <div class="inspector-actions">
          <button type="button" class="patch-reset-btn" onclick={resetPatch}>
            CLEAR SIGNAL
          </button>
        </div>
      </div>
    {/if}

    <!-- Discipline Bank Switcher -->
    <div
      class="bank-tabs"
      role="tablist"
      aria-label="Filter by discipline bank"
    >
      <button
        type="button"
        role="tab"
        class="bank-tab"
        class:is-active={activeBankId === 'all'}
        aria-selected={activeBankId === 'all'}
        onclick={() => selectBank('all')}
      >
        <span>ALL BANKS</span>
        <em>{totalSkills}</em>
      </button>
      {#each banks as bank (bank.id)}
        <button
          type="button"
          role="tab"
          class="bank-tab"
          class:is-active={activeBankId === bank.id}
          aria-selected={activeBankId === bank.id}
          onclick={() => selectBank(bank.id)}
        >
          <span>{bank.index} · {bank.title}</span>
          <em>{bank.skills.length}</em>
        </button>
      {/each}
    </div>
  </section>

  <!-- 5 Discipline Banks of Tactile Machined Keycaps -->
  {#if visibleBanks.length === 0}
    <div class="patch-empty">
      <p>No instruments matched "{query}".</p>
      <button
        type="button"
        class="patch-reset-btn is-light"
        onclick={resetPatch}
      >
        RESET FILTER
      </button>
    </div>
  {:else}
    <div class="patch-banks-stack">
      {#each visibleBanks as bank (bank.id)}
        {@const litInBank = bank.skills.filter((s) => isSkillLit(s)).length}
        <section class="patch-bank-rack" aria-labelledby={`bank-${bank.id}`}>
          <header class="bank-rack-head">
            <div>
              <span class="bank-rack-code">
                BANK {bank.index} // {String(bank.skills.length).padStart(
                  2,
                  '0'
                )} KEYS
                {#if litInBank > 0}
                  <strong class="bank-lit-badge">· {litInBank} LIT</strong>
                {/if}
              </span>
              <h2 id={`bank-${bank.id}`} class="bank-rack-title">
                {bank.title}
              </h2>
            </div>
            <p class="bank-rack-sub">{bank.subtitle}</p>
          </header>

          <div class="patch-key-grid">
            {#each bank.skills as skill (skill.name)}
              {@const lit = isSkillLit(skill)}
              {@const dimmed = isSkillDimmed(skill)}
              <button
                type="button"
                class="patch-key"
                class:is-lit={lit}
                class:is-selected={activeSkillName === skill.name}
                class:is-dimmed={dimmed}
                aria-pressed={activeSkillName === skill.name}
                onclick={(e) => toggleSkill(skill.name, e)}
              >
                <span class="key-top-row">
                  <span class="key-icon-well" aria-hidden="true">
                    <svg
                      width="19"
                      height="19"
                      viewBox={skill.iconViewBox}
                      fill="currentColor"
                    >
                      <path d={skill.iconPath} />
                    </svg>
                  </span>
                  <span class="key-led" aria-hidden="true"></span>
                </span>

                <span class="key-body">
                  <span class="key-name">{skill.name}</span>
                  <span class="key-meta">
                    {String(skill.projects.length).padStart(2, '0')}
                    {skill.projects.length === 1 ? 'BUILD' : 'BUILDS'}
                  </span>
                </span>
              </button>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div>
