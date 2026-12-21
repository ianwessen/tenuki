<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { requestReset } from './client.ts'
  import { forgotMessage, RESET_SENT } from './messages.ts'

  let email = $state('')
  let message = $state('')
  let sent = $state(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    message = ''
    const outcome = await requestReset(email.trim())
    // Whatever the server answered, except a refusal, the person is told the same thing.
    const text = forgotMessage(outcome.ok ? undefined : outcome.code)
    if (text === RESET_SENT) sent = true
    else message = text
  }
</script>

{#if sent}
  <p class="max-w-sm text-center text-stone-800" role="status">{RESET_SENT}</p>
{:else}
  <form class="flex w-full max-w-sm flex-col gap-3" novalidate onsubmit={submit}>
    <label class="flex flex-col gap-1 text-sm text-stone-700">
      Email address
      <input class={inputStyle} type="email" autocomplete="email" bind:value={email} />
    </label>
    <p class="min-h-5 text-sm text-red-700" role="alert">{message}</p>
    <button type="submit" class={buttonStyle}>Send reset email</button>
  </form>
{/if}
