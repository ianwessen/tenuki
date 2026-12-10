<script lang="ts">
  import { applyMove, createGame, passTurn, type Point } from '@tenuki/engine'
  import Board from './board/Board.svelte'

  let game = $state.raw(createGame())

  function play(point: Point) {
    game = applyMove(game, point)
  }

  function pass() {
    game = passTurn(game)
  }
</script>

<main class="flex min-h-screen flex-col items-center justify-center gap-4 bg-stone-100 p-4">
  <p class="text-lg font-medium text-stone-800" aria-live="polite">
    {game.currentPlayer === 'black' ? "Black's turn" : "White's turn"}
  </p>
  <Board {game} onplay={play} />
  <button
    type="button"
    class="cursor-pointer rounded-md border border-stone-400 bg-white px-5 py-2 font-medium text-stone-800 hover:bg-stone-200"
    onclick={pass}
  >
    Pass
  </button>
</main>
