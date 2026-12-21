<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { sendConfirmation } from './client.ts'
  import { CHECK_YOUR_EMAIL, resendMessage } from './messages.ts'

  // Asks for the address, because the page that offers this does not always know it.
  let { initialEmail = '' }: { initialEmail?: string } = $props()

  // Only read once: the person may change the address.
  // svelte-ignore state_referenced_locally
  let email = $state(initialEmail)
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
