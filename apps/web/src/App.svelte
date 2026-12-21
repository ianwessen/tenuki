<script lang="ts">
  import { onMount } from 'svelte'
  import AccountBar from './account/AccountBar.svelte'
  import { currentAccount, signOut, type Account } from './account/client.ts'
  import Confirmed from './account/Confirmed.svelte'
  import CreateAccount from './account/CreateAccount.svelte'
  import ForgotPassword from './account/ForgotPassword.svelte'
  import ResetPassword from './account/ResetPassword.svelte'
  import SignIn from './account/SignIn.svelte'
  import LocalGame from './LocalGame.svelte'
  import OnlineGame from './online/OnlineGame.svelte'
  import { parseRoute } from './route.ts'

  let hash = $state(location.hash)
  // The query is before the `#`, and a link from the server puts its result there.
  const route = $derived(parseRoute(hash, location.search))

  // Who is signed in: undefined until the server has been asked.
  let account = $state<Account | null | undefined>(undefined)
  onMount(async () => (account = await currentAccount()))

  async function signedIn() {
    account = await currentAccount()
    location.hash = '#/'
  }

  async function signOutNow() {
    await signOut()
    account = await currentAccount()
    // Back to the start, so a page that was about being signed in does not stay up.
    location.hash = '#/'
  }
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<AccountBar {account} onsignout={signOutNow} />

{#if route.screen === 'game'}
  {#key route.gameId}
    <OnlineGame gameId={route.gameId} />
  {/key}
{:else if route.screen === 'create-account'}
  <CreateAccount />
{:else if route.screen === 'sign-in'}
  <SignIn onsignedin={signedIn} />
{:else if route.screen === 'forgot-password'}
  <ForgotPassword />
{:else if route.screen === 'reset-password'}
  <ResetPassword token={route.token} error={route.error} />
{:else if route.screen === 'confirmed'}
  <Confirmed error={route.error} {account} />
{:else}
  <LocalGame />
{/if}
