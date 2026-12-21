<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { signIn } from './client.ts'
  import { isEmailAddress, signInMessage } from './messages.ts'
  import ResendConfirmation from './ResendConfirmation.svelte'

  let { onsignedin }: { onsignedin: () => void } = $props()

  let identifier = $state('')
  let password = $state('')
  let message = $state('')
  let unconfirmed = $state(false)
  let busy = $state(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    message = ''
    unconfirmed = false
    const outcome = await signIn(identifier.trim(), password)
    busy = false
    if (outcome.ok) return onsignedin()
    message = signInMessage(outcome.code)
    unconfirmed = outcome.code === 'EMAIL_NOT_VERIFIED'
  }
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  <h1 class="text-xl font-medium text-stone-800">Sign in</h1>
  <form class="flex w-full max-w-sm flex-col gap-3" novalidate onsubmit={submit}>
    <label class="flex flex-col gap-1 text-sm text-stone-700">
      Email address or username
      <input class={inputStyle} type="text" autocomplete="username" bind:value={identifier} />
    </label>
    <label class="flex flex-col gap-1 text-sm text-stone-700">
      Password
      <input
        class={inputStyle}
        type="password"
        autocomplete="current-password"
        bind:value={password}
      />
    </label>
    <p class="min-h-5 text-sm text-red-700" role="alert">{message}</p>
    <button type="submit" class={buttonStyle} disabled={busy}>Sign in</button>
  </form>
  {#if unconfirmed}
    <ResendConfirmation initialEmail={isEmailAddress(identifier) ? identifier.trim() : ''} />
  {/if}
  <a class="text-sm text-stone-700 underline" href="#/forgot-password">Forgot your password?</a>
  <a class="text-sm text-stone-700 underline" href="#/create-account">Create account</a>
  <a class="text-sm text-stone-700 underline" href="#/">Back to the game</a>
</main>
