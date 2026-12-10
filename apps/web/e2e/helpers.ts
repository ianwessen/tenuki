import { expect, type Page } from '@playwright/test'

export const point = (page: Page, col: number, row: number) =>
  page.getByRole('button', { name: `Intersection ${col}, ${row}`, exact: true })

export const stone = (page: Page, col: number, row: number) =>
  page.locator(`[data-at="${col},${row}"]`)

export const stones = (page: Page) => page.locator('[data-stone]')
export const preview = (page: Page) => page.locator('[data-preview]')
export const status = (page: Page) => page.getByTestId('status')
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Plays moves written as in the specs, for example "B(1,0) W(1,1)". */
export async function play(page: Page, moves: string) {
  for (const text of moves.split(' ')) {
    const [, color, col, row] = /^([BW])\((\d),(\d)\)$/.exec(text)!
    await expect(status(page)).toHaveText(color === 'B' ? "Black's turn" : "White's turn")
    await point(page, Number(col), Number(row)).click()
    await expect(stone(page, Number(col), Number(row))).toBeVisible()
  }
}
