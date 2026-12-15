<script lang="ts">
  import { buttonStyle, dangerButtonStyle } from './ui.ts'

  let {
    show,
    title,
    message,
    confirmLabel,
    cancelLabel,
    onconfirm,
    oncancel,
  }: {
    show: boolean
    title: string
    message: string
    confirmLabel: string
    cancelLabel: string
    onconfirm: () => void
    oncancel: () => void
  } = $props()

  let dialog: HTMLDialogElement

  // The page decides when to show it; the browser's modal dialog does the focus and the Escape key.
  $effect(() => {
    if (show && !dialog.open) dialog.showModal()
    else if (!show && dialog.open) dialog.close()
  })
</script>

<!-- A click on the backdrop lands on the dialog itself, not on its content. -->
<dialog
  bind:this={dialog}
  aria-labelledby="confirm-title"
  aria-describedby="confirm-message"
  class="m-auto w-full max-w-sm rounded-lg bg-white p-0 shadow-xl backdrop:bg-stone-900/50"
  oncancel={(event) => {
    event.preventDefault() // so the page stays in charge of closing it
    oncancel()
  }}
  onclick={(event) => event.target === dialog && oncancel()}
>
  <div class="flex flex-col gap-4 p-6">
    <h2 id="confirm-title" class="text-lg font-semibold text-stone-900">{title}</h2>
    <p id="confirm-message" class="text-stone-600">{message}</p>
    <div class="flex justify-end gap-3">
      <!-- The safe answer has the focus, so a stray Enter does not resign. -->
      <!-- svelte-ignore a11y_autofocus -->
      <button type="button" class={buttonStyle} autofocus onclick={oncancel}>{cancelLabel}</button>
      <button type="button" class={dangerButtonStyle} onclick={onconfirm}>{confirmLabel}</button>
    </div>
  </div>
</dialog>
