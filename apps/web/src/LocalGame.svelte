<script lang="ts">
  import {
    applyMove,
    createGame,
    passTurn,
    resign,
    type Color,
    type Point,
    type Refusal,
  } from '@tenuki/engine'
  import Board from './board/Board.svelte'
  import ConfirmDialog from './ConfirmDialog.svelte'
  import { createGame as createOnlineGame } from './online/client.ts'
  import { buttonStyle } from './ui.ts'

  const names: Record<Color, string> = { black: 'Black', white: 'White' }
  const opponent = (color: Color): Color => (color === 'black' ? 'white' : 'black')
  // Refusals without an entry here are silent.
  const explanations: Partial<Record<Refusal, string>> = {
    suicide: 'Suicide is not allowed',
    ko: 'Ko: you cannot retake yet',
  }

  let game = $state.raw(createGame())
  let message = $state('')

  const over = $derived(game.result !== null)
  const status = $derived.by(() => {
    if (!game.result) return `${names[game.currentPlayer]}'s turn`
    if (game.result.by === 'passes') return 'Game over: both players passed'
    return `Game over: ${names[game.result.winner]} wins by resignation`
  })

  function update(next: typeof game) {
    game = next
    message = ''
  }

  function play(point: Point) {
    const outcome = applyMove(game, point)
    if (outcome.ok) update(outcome.state)
    else message = explanations[outcome.reason] ?? message
  }

  let confirmingResign = $state(false)

  function resignConfirmed() {
    confirmingResign = false
    update(resign(game))
  }

  let startError = $state('')

  async function playOnline() {
    const created = await createOnlineGame()
    if (created.ok) location.hash = `#/game/${created.gameId}`
    else startError = 'Could not start a game'
  }

  let confirmingNewGame = $state(false)

  function newGame() {
    const inProgress = !over && game.moveCount > 0
    if (inProgress) confirmingNewGame = true
    else update(createGame())
  }

  function newGameConfirmed() {
    confirmingNewGame = false
    update(createGame())
  }
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-100 p-4">
  <p class="text-lg font-medium text-stone-800" data-testid="status" aria-live="polite">{status}</p>
  <div class="flex gap-6 text-sm text-stone-600">
    <p data-testid="captures-black">Black has captured {game.captures.black}</p>
    <p data-testid="captures-white">White has captured {game.captures.white}</p>
  </div>
  <Board {game} disabled={over} onplay={play} />
  <!-- Keeps its height when empty, so the board does not move. -->
  <p class="h-5 text-sm text-red-700" data-testid="message" aria-live="polite">{message}</p>
  <div class="flex gap-3">
    <button
      type="button"
      class={buttonStyle}
      disabled={over}
      onclick={() => update(passTurn(game))}
    >
      Pass
    </button>
    <button
      type="button"
      class={buttonStyle}
      disabled={over}
      onclick={() => (confirmingResign = true)}
    >
      Resign
    </button>
    <button type="button" class={buttonStyle} onclick={newGame}>New game</button>
  </div>
  <button type="button" class={buttonStyle} onclick={playOnline}>Play a friend online</button>
  <p class="h-5 text-sm text-red-700" data-testid="start-error" aria-live="polite">{startError}</p>
</main>

<ConfirmDialog
  show={confirmingResign}
  title="Resign this game?"
  message="{names[game.currentPlayer]} resigns and {names[
    opponent(game.currentPlayer)
  ]} wins. Are you sure?"
  confirmLabel="Resign"
  cancelLabel="Keep playing"
  onconfirm={resignConfirmed}
  oncancel={() => (confirmingResign = false)}
/>

<ConfirmDialog
  show={confirmingNewGame}
  title="Start a new game?"
  message="This game is still in progress. Starting a new one abandons it."
  confirmLabel="Abandon game"
  cancelLabel="Keep playing"
  onconfirm={newGameConfirmed}
  oncancel={() => (confirmingNewGame = false)}
/>
