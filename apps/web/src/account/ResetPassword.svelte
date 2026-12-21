<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { resetPassword } from './client.ts'
  import ForgotForm from './ForgotForm.svelte'
  import { LINK_USED, resetPasswordMessage, resetView } from './messages.ts'

  // Where the link in a reset email comes back to.
  let { token, error }: { token: string | null; error: string | null } = $props()

  let password = $state('')
  let message = $state('')
  let done = $state(false)
  // A token the server refused is no use again, so the page then offers a new reset.
  let refused = $state(false)

  const view = $derived(resetView(token, error))

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    message = ''
    const outcome = await resetPassword(token ?? '', password)
    if (outcome.ok) done = true
    else if (outcome.code === 'INVALID_TOKEN') refused = true
    else message = resetPasswordMessage(outcome.code)
  }
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  {#if done}
    <p class="text-lg text-stone-800" role="status">Your password has been changed</p>
    <a class={buttonStyle} href="#/sign-in">Sign in</a>
  {:else if view === 'unusable' || refused}
    <p class="text-lg text-stone-800" role="status">{LINK_USED}</p>
    <ForgotForm />
  {:else}
    <h1 class="text-xl font-medium text-stone-800">Choose a new password</h1>
    <form class="flex w-full max-w-sm flex-col gap-3" novalidate onsubmit={submit}>
      <label class="flex flex-col gap-1 text-sm text-stone-700">
        New password
        <input
          class={inputStyle}
          type="password"
          autocomplete="new-password"
          bind:value={password}
        />
      </label>
      <p class="min-h-5 text-sm text-red-700" role="alert">{message}</p>
      <button type="submit" class={buttonStyle}>Choose new password</button>
    </form>
  {/if}
</main>
