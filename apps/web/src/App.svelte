<script lang="ts">
  import LocalGame from './LocalGame.svelte'
  import OnlineGame from './online/OnlineGame.svelte'
  import { parseRoute } from './route.ts'

  let hash = $state(location.hash)
  const route = $derived(parseRoute(hash))
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

{#if route.screen === 'game'}
  {#key route.gameId}
    <OnlineGame gameId={route.gameId} />
  {/key}
{:else}
  <LocalGame />
{/if}
