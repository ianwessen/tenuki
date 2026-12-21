<script lang="ts">
  import type { Color, Point } from '@tenuki/engine'
  import type { Action, GameView, Reason } from '@tenuki/protocol'
  import Board from '../board/Board.svelte'
  import ConfirmDialog from '../ConfirmDialog.svelte'
  import { gameLink } from '../route.ts'
  import { names, opponent, resultText } from '../text.ts'
  import { buttonStyle } from '../ui.ts'
  import { joinGame, watchGame, type Failure, type Watch } from './client.ts'
  import { startOnlineGame } from './start.ts'

  let { gameId }: { gameId: string } = $props()

  const failures: Record<Failure, string> = {
    full: 'This game is full',
    gone: 'This game no longer exists',
    busy: 'Could not reach the game',
    forbidden: 'Could not reach the game',
    unreachable: 'Could not reach the game',
  }
  // Refusals without an entry here are silent.
  const explanations: Partial<Record<Reason, string>> = {
    'not-your-turn': 'It is not your turn',
    suicide: 'Suicide is not allowed',
    ko: 'Ko: you cannot retake yet',
  }

  let failure = $state<Failure | null>(null)
  let seat = $state<Color | null>(null)
  let view = $state.raw<GameView | null>(null)
  let watch = $state.raw<Watch | null>(null)
  let message = $state('')
  let confirmingResign = $state(false)
  let confirmingLeave = $state(false)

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
      const watching = watchGame(gameId, {
        onSeated: (mine, current) => {
          seat = mine
          view = current
        },
        // The message goes at the next accepted action, by either guest.
        onView: (current) => {
          view = current
          message = ''
        },
        onRefused: () => (failure = 'gone'),
      })
      watch = watching
      close = watching.close
    })
    return () => {
      cancelled = true
      close()
    }
  })

  /** Asks the server. Whatever it accepts arrives as a view; a refusal comes back here. */
  async function send(action: Action) {
    if (view?.phase !== 'playing') return
    const ack = await watch?.act(action)
    if (!ack || ack.ok) return
    if (ack.reason === 'gone') failure = 'gone'
    else message = explanations[ack.reason] ?? message
  }

  const play = (point: Point) => send({ type: 'play', point })

  function resignConfirmed() {
    confirmingResign = false
    void send({ type: 'resign' })
  }

  /** Goes to a new game. The old one stays where it is, for the other guest and for coming back. */
  async function startAnother() {
    confirmingLeave = false
    message = await startOnlineGame()
  }

  function newGame() {
    if (playing) confirmingLeave = true
    else void startAnother()
  }

  const playing = $derived(view?.phase === 'playing')
  // Only the guest whose turn it is can pass or resign. The server checks this again.
  const myTurn = $derived(playing && view?.currentPlayer === seat)
  const status = $derived.by(() => {
    if (!view) return ''
    if (view.result) return resultText(view.result)
    return view.phase === 'waiting'
      ? 'Waiting for an opponent'
      : `${names[view.currentPlayer]}'s turn`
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
    <!-- An empty seat has no name yet. -->
    <div class="flex gap-6 text-sm text-stone-600">
      {#each ['black', 'white'] as const as color (color)}
        <p data-testid="player-{color}">
          {names[color]}{view.players[color] ? `: ${view.players[color]}` : ''}
        </p>
      {/each}
    </div>
    <div class="flex gap-6 text-sm text-stone-600">
      <p data-testid="captures-black">Black has captured {view.captures.black}</p>
      <p data-testid="captures-white">White has captured {view.captures.white}</p>
    </div>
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
    <!-- Open while the game is in progress, so that a move out of turn reaches the server and is explained. -->
    <Board game={view} disabled={!playing} previewing={myTurn} onplay={play} />
    <!-- Keeps its height when empty, so the board does not move. -->
    <p class="h-5 text-sm text-red-700" data-testid="message" aria-live="polite">{message}</p>
    <div class="flex gap-3">
      <button
        type="button"
        class={buttonStyle}
        disabled={!myTurn}
        onclick={() => send({ type: 'pass' })}
      >
        Pass
      </button>
      <button
        type="button"
        class={buttonStyle}
        disabled={!myTurn}
        onclick={() => (confirmingResign = true)}
      >
        Resign
      </button>
      <button type="button" class={buttonStyle} onclick={newGame}>New game</button>
    </div>
  {/if}
</main>

<ConfirmDialog
  show={confirmingResign}
  title="Resign this game?"
  message="{seat ? names[seat] : ''} resigns and {seat
    ? names[opponent(seat)]
    : ''} wins. Are you sure?"
  confirmLabel="Resign"
  cancelLabel="Keep playing"
  onconfirm={resignConfirmed}
  oncancel={() => (confirmingResign = false)}
/>

<ConfirmDialog
  show={confirmingLeave}
  title="Leave this game?"
  message="The game is still in progress. You can come back to it with its link, and your opponent can keep playing."
  confirmLabel="Leave game"
  cancelLabel="Stay"
  onconfirm={startAnother}
  oncancel={() => (confirmingLeave = false)}
/>
