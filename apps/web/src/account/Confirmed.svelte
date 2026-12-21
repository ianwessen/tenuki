<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { sendConfirmation, type Account } from './client.ts'
  import { CHECK_YOUR_EMAIL, confirmedView, resendMessage } from './messages.ts'

  // Where the link in a confirmation email comes back to. `error` is what the link reported.
  let { error, account }: { error: string | null; account: Account | null | undefined } = $props()

  const view = $derived(confirmedView(error, account))

  let email = $state('')
  let message = $state('')
  let sent = $state(false)

  async function resend(event: SubmitEvent) {
    event.preventDefault()
    message = ''
    const outcome = await sendConfirmation(email)
    if (outcome.ok) sent = true
    else message = resendMessage(outcome.code)
  }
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
    {#if sent}
      <p class="max-w-sm text-center text-stone-800" role="status">{CHECK_YOUR_EMAIL}</p>
    {:else}
      <form class="flex w-full max-w-sm flex-col gap-3" novalidate onsubmit={resend}>
        <label class="flex flex-col gap-1 text-sm text-stone-700">
          Email address
          <input class={inputStyle} type="email" autocomplete="email" bind:value={email} />
        </label>
        <p class="min-h-5 text-sm text-red-700" role="alert">{message}</p>
        <button type="submit" class={buttonStyle}>Send a new confirmation email</button>
      </form>
    {/if}
  {/if}
</main>
