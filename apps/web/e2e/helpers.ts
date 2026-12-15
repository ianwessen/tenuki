import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test'

export const point = (page: Page, col: number, row: number) =>
  page.getByRole('button', { name: `Intersection ${col}, ${row}`, exact: true })

export const stone = (page: Page, col: number, row: number) =>
  page.locator(`[data-at="${col},${row}"]`)

export const stones = (page: Page) => page.locator('[data-stone]')
export const preview = (page: Page) => page.locator('[data-preview]')
export const status = (page: Page) => page.getByTestId('status')
export const dialog = (page: Page) => page.getByRole('dialog')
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

// Guest play. The two seats are two browser contexts, so each has its own cookie.

export const WEB_URL = 'http://localhost:4173'
export const SERVER_URL = 'http://localhost:3001'

// The server only answers requests that come from the web app's own origin.
const fromWeb = { headers: { origin: WEB_URL } }

/** Empties the server and puts its clock back. */
export const resetServer = (request: APIRequestContext) =>
  request.post(`${SERVER_URL}/__test/reset`, fromWeb)

/** Moves the server's clock forward. */
export const advanceClock = (request: APIRequestContext, ms: number) =>
  request.post(`${SERVER_URL}/__test/advance?ms=${ms}`, fromWeb)

/** A guest: a browser of their own, with their own cookies. */
export async function newGuest(browser: Browser) {
  const context = await browser.newContext()
  return { context, page: await context.newPage() }
}
