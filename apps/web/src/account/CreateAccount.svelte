<script lang="ts">
  import { buttonStyle, inputStyle } from '../ui.ts'
  import { signUp } from './client.ts'
  import { CHECK_YOUR_EMAIL, signUpMessage } from './messages.ts'

  let email = $state('')
  let username = $state('')
  let password = $state('')
  let message = $state('')
  let sent = $state(false)
  let busy = $state(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    message = ''
    const outcome = await signUp({ email, username, password })
    busy = false
    if (outcome.ok) sent = true
    else message = signUpMessage(outcome.code, username)
  }
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  {#if sent}
    <p class="max-w-sm text-center text-lg text-stone-800" role="status">{CHECK_YOUR_EMAIL}</p>
    <a class="text-stone-700 underline" href="#/">Back to the game</a>
  {:else}
    <h1 class="text-xl font-medium text-stone-800">Create account</h1>
    <!-- novalidate: the server decides what is allowed, so every refusal is worded the same way. -->
    <form class="flex w-full max-w-sm flex-col gap-3" novalidate onsubmit={submit}>
      <label class="flex flex-col gap-1 text-sm text-stone-700">
        Email address
        <input class={inputStyle} type="email" autocomplete="email" bind:value={email} />
      </label>
      <label class="flex flex-col gap-1 text-sm text-stone-700">
        Username
        <input class={inputStyle} type="text" autocomplete="username" bind:value={username} />
      </label>
      <label class="flex flex-col gap-1 text-sm text-stone-700">
        Password
        <input
          class={inputStyle}
          type="password"
          autocomplete="new-password"
          bind:value={password}
        />
      </label>
      <p class="min-h-5 text-sm text-red-700" role="alert">{message}</p>
      <button type="submit" class={buttonStyle} disabled={busy}>Create account</button>
    </form>
    <a class="text-sm text-stone-700 underline" href="#/">Back to the game</a>
  {/if}
</main>
