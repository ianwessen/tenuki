<script lang="ts">
  import { BOARD_SIZE, type GameState, type Point } from '@tenuki/engine'

  let {
    game,
    disabled = false,
    previewing = true,
    onplay,
  }: {
    // Only what the board draws, so an online game's view can feed it too.
    game: Pick<GameState, 'board' | 'currentPlayer'>
    disabled?: boolean
    // Whether to show a stone under the pointer. Off when the guest cannot play yet.
    previewing?: boolean
    onplay: (point: Point) => void
  } = $props()

  let hovered = $state<Point | null>(null)

  // The points on the third line from the edges nearest each corner, and the centre.
  const starPoints: Point[] = [
    ...[2, BOARD_SIZE - 3].flatMap((col) => [2, BOARD_SIZE - 3].map((row) => ({ col, row }))),
    { col: (BOARD_SIZE - 1) / 2, row: (BOARD_SIZE - 1) / 2 },
  ]

  const indexes = Array.from({ length: BOARD_SIZE }, (_, i) => i)
  // The centre of a cell: lines run through these, so there is a half-cell margin all round.
  const at = (index: number) => index + 0.5

  const preview = $derived(
    !disabled && previewing && hovered && game.board[hovered.row]?.[hovered.col] === 'empty'
      ? hovered
      : null,
  )

  function onkeydown(event: KeyboardEvent, point: Point) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onplay(point)
  }
</script>

<svg
  class="w-full max-w-lg rounded-md bg-amber-200 shadow-md select-none"
  viewBox="0 0 {BOARD_SIZE} {BOARD_SIZE}"
>
  {#each indexes as i (i)}
    <line
      class="stroke-stone-700"
      stroke-width="0.03"
      x1={at(0)}
      x2={at(BOARD_SIZE - 1)}
      y1={at(i)}
      y2={at(i)}
    />
    <line
      class="stroke-stone-700"
      stroke-width="0.03"
      y1={at(0)}
      y2={at(BOARD_SIZE - 1)}
      x1={at(i)}
      x2={at(i)}
    />
  {/each}

  <!-- A point with a stone on it shows the stone alone. -->
  {#each starPoints as star (`${star.col},${star.row}`)}
    {#if game.board[star.row]?.[star.col] === 'empty'}
      <circle
        data-star="{star.col},{star.row}"
        class="fill-stone-700"
        cx={at(star.col)}
        cy={at(star.row)}
        r="0.08"
      />
    {/if}
  {/each}

  {#each game.board as line, row (row)}
    {#each line as point, col (col)}
      {#if point !== 'empty'}
        <circle
          data-stone={point}
          data-at="{col},{row}"
          class={point === 'black' ? 'fill-stone-900' : 'fill-white stroke-stone-500'}
          stroke-width="0.03"
          cx={at(col)}
          cy={at(row)}
          r="0.45"
        />
      {/if}
    {/each}
  {/each}

  {#if preview}
    <circle
      data-preview={game.currentPlayer}
      class={game.currentPlayer === 'black' ? 'fill-stone-900' : 'fill-white'}
      opacity="0.45"
      cx={at(preview.col)}
      cy={at(preview.row)}
      r="0.45"
    />
  {/if}

  <!-- Drawn last so that they receive the pointer. -->
  {#each indexes as row (row)}
    {#each indexes as col (col)}
      <rect
        class="{disabled
          ? ''
          : 'cursor-pointer'} fill-transparent outline-none focus-visible:stroke-sky-600"
        stroke-width="0.06"
        x={col}
        y={row}
        width="1"
        height="1"
        role="button"
        tabindex="0"
        aria-label="Intersection {col}, {row}"
        aria-disabled={disabled}
        onclick={() => onplay({ col, row })}
        onkeydown={(event) => onkeydown(event, { col, row })}
        onpointerenter={() => (hovered = { col, row })}
        onpointerleave={() => (hovered = null)}
      />
    {/each}
  {/each}
</svg>
