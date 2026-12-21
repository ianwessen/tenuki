<script lang="ts">
  import ForgotForm from './ForgotForm.svelte'
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  <h1 class="text-xl font-medium text-stone-800">Forgot your password?</h1>
  <ForgotForm />
  <a class="text-sm text-stone-700 underline" href="#/sign-in">Back to sign in</a>
</main>
