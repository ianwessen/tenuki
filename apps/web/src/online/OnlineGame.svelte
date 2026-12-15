<script lang="ts">
  import type { Color } from '@tenuki/engine'
  import type { GameView } from '@tenuki/protocol'
  import Board from '../board/Board.svelte'
  import { gameLink } from '../route.ts'
  import { buttonStyle } from '../ui.ts'
  import { joinGame, watchGame, type Failure } from './client.ts'

  let { gameId }: { gameId: string } = $props()

  const names: Record<Color, string> = { black: 'Black', white: 'White' }
  const failures: Record<Failure, string> = {
    full: 'This game is full',
    gone: 'This game no longer exists',
    busy: 'Could not reach the game',
    forbidden: 'Could not reach the game',
    unreachable: 'Could not reach the game',
  }

  let failure = $state<Failure | null>(null)
  let seat = $state<Color | null>(null)
  let view = $state.raw<GameView | null>(null)

  // Take the seat, then follow the game. The server decides everything; this only shows it.
  $effect(() => {
    let cancelled = false
    let close = () => {}
    joinGame(gameId).then((joined) => {
      if (cancelled) return
      if (!joined.ok) {
        failure = joined.reason
        return
      }
      const watch = watchGame(gameId, {
        onSeated: (mine, current) => {
          seat = mine
          view = current
        },
        onView: (current) => (view = current),
        onRefused: () => (failure = 'gone'),
      })
      close = watch.close
    })
    return () => {
      cancelled = true
      close()
    }
  })

  const canAct = $derived(view?.phase === 'playing' && view.currentPlayer === seat)
  const status = $derived.by(() => {
    if (!view) return ''
    if (view.phase === 'waiting') return 'Waiting for an opponent'
    if (view.phase === 'playing') return `${names[view.currentPlayer]}'s turn`
    return 'Game over'
  })
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-100 p-4">
  {#if failure}
    <p class="text-lg font-medium text-stone-800" role="alert">{failures[failure]}</p>
  {:else if view && seat}
    <p class="text-lg font-medium text-stone-800" data-testid="status" aria-live="polite">
      {status}
    </p>
    <p class="text-sm text-stone-600" data-testid="seat">You are {names[seat]}</p>
    {#if view.phase === 'waiting'}
      <label class="flex w-full max-w-lg flex-col gap-1 text-sm text-stone-600">
        Send this link to your opponent
        <input
          class="rounded-md border border-stone-400 bg-white px-3 py-2 text-stone-800"
          data-testid="invite-link"
          readonly
          value={gameLink(location.origin, gameId)}
          onfocus={(event) => event.currentTarget.select()}
        />
      </label>
    {/if}
    <Board game={view} disabled={!canAct} onplay={() => {}} />
    <div class="flex gap-3">
      <button type="button" class={buttonStyle} disabled={!canAct}>Pass</button>
      <button type="button" class={buttonStyle} disabled={!canAct}>Resign</button>
    </div>
  {/if}
</main>
