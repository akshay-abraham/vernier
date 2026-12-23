<script lang="ts">
  import { onMount } from 'svelte';
  import { collection, restorePet, setCompanion } from '@/lib/companion';
  import CompanionActor from './CompanionActor.svelte';
  onMount(() => {
    restorePet();
    function summon(e: Event) {
      setCompanion((e as CustomEvent).detail?.mode);
    }
    window.addEventListener('vernier:companion-set', summon);
    return () => window.removeEventListener('vernier:companion-set', summon);
  });
</script>

{#each $collection.active as name (name)}
  <CompanionActor {name} />
{/each}
