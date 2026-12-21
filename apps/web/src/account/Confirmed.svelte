<script lang="ts">
  import { buttonStyle } from '../ui.ts'
  import type { Account } from './client.ts'
  import { confirmedView } from './messages.ts'
  import ResendConfirmation from './ResendConfirmation.svelte'

  // Where the link in a confirmation email comes back to. `error` is what the link reported.
  let { error, account }: { error: string | null; account: Account | null | undefined } = $props()

  const view = $derived(confirmedView(error, account))
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  {#if view === 'confirmed'}
    <p class="text-lg text-stone-800" role="status">Your email address is confirmed</p>
    <a class={buttonStyle} href="#/">Play</a>
  {:else if view === 'already-confirmed'}
    <p class="text-lg text-stone-800" role="status">Your email address is already confirmed</p>
    <a class={buttonStyle} href="#/sign-in">Sign in</a>
  {:else if view === 'expired' || view === 'invalid'}
    <p class="text-lg text-stone-800" role="status">
      {view === 'expired' ? 'This link has expired' : 'This link is not valid'}
    </p>
    <ResendConfirmation />
  {/if}
</main>
