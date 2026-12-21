<script lang="ts">
  import type { Account } from './client.ts'

  // `undefined` while it is not known who is signed in: nothing is shown, so a signed-in person does
  // not see "Sign in" flash up first.
  let { account, onsignout }: { account: Account | null | undefined; onsignout: () => void } =
    $props()

  const linkStyle = 'text-stone-700 underline hover:text-stone-900'
</script>

{#if account !== undefined}
  <nav class="absolute top-0 right-0 flex items-center gap-4 p-3 text-sm" aria-label="Account">
    {#if account}
      <span class="font-medium text-stone-800" data-testid="account">{account.username}</span>
      <button type="button" class={linkStyle + ' cursor-pointer'} onclick={onsignout}>
        Sign out
      </button>
    {:else}
      <a class={linkStyle} href="#/sign-in">Sign in</a>
      <a class={linkStyle} href="#/create-account">Create account</a>
    {/if}
  </nav>
{/if}
