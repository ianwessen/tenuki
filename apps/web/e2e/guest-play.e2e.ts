// Scenarios from /docs/specs/guest-play.spec.md
// They share one test server, which is emptied before each test, so every guest play scenario
// must stay in this file: Playwright runs the tests of one file in order, on one worker.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import {
  advanceClock,
  button,
  connectFrom,
  cookieOf,
  dialog,
  fillServerWithGames,
  newGuest,
  playAs,
  point,
  preview,
  resetServer,
  SERVER_URL,
  sendAsGuest,
  status,
  stone,
  stones,
  watchConnection,
} from './helpers.ts'

const seat = (page: Page) => page.getByTestId('seat')
const inviteLink = (page: Page) => page.getByTestId('invite-link')
const message = (page: Page) => page.getByTestId('message')
const captures = (page: Page, color: 'Black' | 'White') =>
  page.getByTestId(`captures-${color.toLowerCase()}`)
const startError = (page: Page) => page.getByTestId('start-error')
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const gameIdOf = (link: string) => link.split('/').pop()!

const open: BrowserContext[] = []

/** A guest in a browser of their own. */
async function guest(browser: Browser): Promise<Page> {
  const { context, page } = await newGuest(browser)
  open.push(context)
  return page
}

/** The guest starts a game and answers with its invite link. */
async function startGame(page: Page): Promise<string> {
  await page.goto('/')
  await button(page, 'Play a friend online').click()
  await expect(inviteLink(page)).toBeVisible()
  return inviteLink(page).inputValue()
}

/** Black has started a game and White has opened the invite link. */
async function gameInProgress(browser: Browser) {
  const black = await guest(browser)
  const link = await startGame(black)
  const white = await guest(browser)
  await white.goto(link)
  await expect(status(white)).toHaveText("Black's turn")
  return { black, white, link }
}

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

test.afterEach(async () => {
  await Promise.all(open.splice(0).map((context) => context.close()))
})

test('Starting a game', async ({ browser }) => {
  const page = await guest(browser)
  const link = await startGame(page)
  expect(link).toMatch(/^http:\/\/localhost:4173\/#\/game\/[A-Za-z0-9]{10}$/)
  await expect(status(page)).toHaveText('Waiting for an opponent')
  await expect(seat(page)).toHaveText('You are Black')
})

test('Joining by link', async ({ browser }) => {
  const black = await guest(browser)
  const link = await startGame(black)

  const white = await guest(browser)
  await white.goto(link)

  await expect(seat(white)).toHaveText('You are White')
  await expect(seat(black)).toHaveText('You are Black')
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(point(page, 0, 0)).toBeVisible()
      await expect(stones(page)).toHaveCount(0)
      await expect(status(page)).toHaveText("Black's turn")
    }),
  )
})

test('A third guest is turned away', async ({ browser }) => {
  const { link } = await gameInProgress(browser)
  const third = await guest(browser)
  await third.goto(link)
  await expect(third.getByText('This game is full')).toBeVisible()
  await expect(point(third, 0, 0)).toHaveCount(0)
})

test('Waiting for an opponent', async ({ browser }) => {
  const page = await guest(browser)
  await startGame(page)
  await expect(point(page, 4, 4)).toHaveAttribute('aria-disabled', 'true')
  // The point is marked disabled, which Playwright would wait on. Click it as a person could.
  await point(page, 4, 4).click({ force: true })
  await expect(stones(page)).toHaveCount(0)
  await expect(button(page, 'Pass')).toBeDisabled()
  await expect(button(page, 'Resign')).toBeDisabled()
})

test('A link to a game that does not exist', async ({ browser }) => {
  const page = await guest(browser)
  await page.goto('/#/game/does-not-exist')
  await expect(page.getByText('This game no longer exists')).toBeVisible()
})

test('Playing out of turn is refused', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await point(white, 4, 4).click()
  await expect(message(white)).toHaveText('It is not your turn')
  await expect(message(black)).toHaveText('')
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stones(page)).toHaveCount(0)
      await expect(status(page)).toHaveText("Black's turn")
    }),
  )
})

test('A guest cannot act for the other colour', async ({ browser }) => {
  const { black, white, link } = await gameInProgress(browser)
  const forged = {
    gameId: gameIdOf(link),
    action: { type: 'play', point: { col: 4, row: 4 } },
    seat: 'black',
  }
  expect(await sendAsGuest(white.context(), 'action', forged)).toEqual({
    ok: false,
    reason: 'not-your-turn',
  })
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stone(page, 4, 4)).toHaveCount(0)
      await expect(status(page)).toHaveText("Black's turn")
    }),
  )
})

test('A move shows on both screens', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await point(black, 4, 4).click()
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stone(page, 4, 4)).toHaveAttribute('data-stone', 'black')
      await expect(status(page)).toHaveText("White's turn")
    }),
  )
})

test('A refused move stays private', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await playAs({ B: black, W: white }, 'B(8,8) W(1,0) B(8,7) W(0,1)')
  await point(black, 0, 0).click()
  await expect(message(black)).toHaveText('Suicide is not allowed')
  await expect(message(white)).toHaveText('')
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stone(page, 0, 0)).toHaveCount(0)
      await expect(stones(page)).toHaveCount(4)
      await expect(status(page)).toHaveText("Black's turn")
    }),
  )
})

test('Captures show on both screens', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await playAs({ B: black, W: white }, 'B(1,0) W(1,1) B(0,1) W(8,8) B(2,1) W(8,7) B(1,2)')
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stone(page, 1, 1)).toHaveCount(0)
      await expect(captures(page, 'Black')).toHaveText('Black has captured 1')
    }),
  )
})

test('Two passes end the game for both', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await button(black, 'Pass').click()
  await expect(status(white)).toHaveText("White's turn")
  await button(white, 'Pass').click()
  await Promise.all(
    [black, white].map(async (page) => {
      await expect(status(page)).toHaveText('Game over: both players passed')
      await expect(point(page, 4, 4)).toHaveAttribute('aria-disabled', 'true')
      await expect(button(page, 'Pass')).toBeDisabled()
      await expect(button(page, 'Resign')).toBeDisabled()
    }),
  )
})

test('Resigning ends the game for both', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await button(black, 'Resign').click()
  await expect(dialog(black)).toContainText('Black resigns and White wins')
  await dialog(black).getByRole('button', { name: 'Resign', exact: true }).click()
  await Promise.all(
    [black, white].map((page) =>
      expect(status(page)).toHaveText('Game over: White wins by resignation'),
    ),
  )
})

test('Refreshing keeps my seat', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)
  await point(black, 4, 4).click()
  await expect(stone(white, 4, 4)).toHaveAttribute('data-stone', 'black')

  await white.reload()
  await expect(seat(white)).toHaveText('You are White')
  await expect(stone(white, 4, 4)).toHaveAttribute('data-stone', 'black')
  await expect(status(white)).toHaveText("White's turn")
})

test('Reopening the link keeps my seat', async ({ browser }) => {
  const { black, white, link } = await gameInProgress(browser)
  await white.close()

  // The same browser: a new tab in the same context, so the same cookie.
  const reopened = await white.context().newPage()
  await reopened.goto(link)
  await expect(seat(reopened)).toHaveText('You are White')

  await point(black, 4, 4).click()
  await point(reopened, 0, 0).click()
  await expect(stone(reopened, 0, 0)).toHaveAttribute('data-stone', 'white')
  await expect(stone(black, 0, 0)).toHaveAttribute('data-stone', 'white')
})

test('Catching up after a disconnection', async ({ browser }) => {
  const black = await guest(browser)
  const link = await startGame(black)
  const white = await guest(browser)
  const connection = await watchConnection(white.context())
  await white.goto(link)
  await expect(status(white)).toHaveText("Black's turn")

  await connection.cut()
  await point(black, 4, 4).click()
  await expect(stone(black, 4, 4)).toBeVisible()
  await expect(stone(white, 4, 4)).toHaveCount(0) // White is cut off and cannot have heard

  await connection.restore()
  // The app reconnects by itself, which can take several seconds.
  await expect(stone(white, 4, 4)).toBeVisible({ timeout: 20_000 })
  await expect(status(white)).toHaveText("White's turn")
})

test('An ended game is kept for one hour', async ({ browser, request }) => {
  const { black, white } = await gameInProgress(browser)
  await point(black, 4, 4).click()
  await expect(stone(white, 4, 4)).toBeVisible()
  await button(white, 'Resign').click()
  await dialog(white).getByRole('button', { name: 'Resign', exact: true }).click()
  await expect(status(black)).toHaveText('Game over: Black wins by resignation')

  await advanceClock(request, 59 * MINUTE)
  await black.reload()
  await expect(status(black)).toHaveText('Game over: Black wins by resignation')
  await expect(stone(black, 4, 4)).toBeVisible()

  await advanceClock(request, 2 * MINUTE)
  await black.reload()
  await expect(black.getByText('This game no longer exists')).toBeVisible()
})

test('An abandoned game is dropped after a day', async ({ browser, request }) => {
  const { black } = await gameInProgress(browser)
  await advanceClock(request, 24 * HOUR)
  await black.reload()
  await expect(black.getByText('This game no longer exists')).toBeVisible()
})

test('The server is busy', async ({ browser, request }) => {
  const first = await guest(browser)
  const link = await startGame(first)
  await fillServerWithGames(request, 99) // with the first game, 100 exist

  const late = await guest(browser)
  await late.goto('/')
  await button(late, 'Play a friend online').click()
  await expect(startError(late)).toHaveText('Too many games right now, try again later')

  // The games that exist carry on.
  const friend = await guest(browser)
  await friend.goto(link)
  await expect(status(friend)).toHaveText("Black's turn")
})

test('An action from another site is refused', async ({ browser, request }) => {
  const { black, white, link } = await gameInProgress(browser)
  const foreign = 'https://evil.test'

  // Black's real cookie, from a page on another site. The same cookie from the real site is fine.
  expect(await connectFrom(black.context(), foreign)).toBe('refused')
  expect(await connectFrom(black.context(), 'http://localhost:4173')).toBe('accepted')

  const response = await request.post(`${SERVER_URL}/games/${gameIdOf(link)}/join`, {
    headers: { origin: foreign, cookie: await cookieOf(black.context()) },
  })
  expect(response.status()).toBe(403)

  await Promise.all(
    [black, white].map(async (page) => {
      await expect(stones(page)).toHaveCount(0)
      await expect(status(page)).toHaveText("Black's turn")
    }),
  )
})

test('Leaving a game in progress', async ({ browser }) => {
  const { black, white, link } = await gameInProgress(browser)

  await button(black, 'New game').click()
  await expect(dialog(black)).toContainText('You can come back to it with its link')
  await dialog(black).getByRole('button', { name: 'Stay', exact: true }).click()
  await expect(dialog(black)).toHaveCount(0)
  await expect(status(black)).toHaveText("Black's turn")

  await button(black, 'New game').click()
  await dialog(black).getByRole('button', { name: 'Leave game', exact: true }).click()
  await expect(status(black)).toHaveText('Waiting for an opponent')
  await expect(seat(black)).toHaveText('You are Black')
  expect(await inviteLink(black).inputValue()).not.toBe(link)

  // The first game goes on for the other guest.
  await expect(status(white)).toHaveText("Black's turn")
  await expect(point(white, 4, 4)).toBeVisible()

  // And Black can come back to it by its link.
  await black.goto(link)
  await expect(seat(black)).toHaveText('You are Black')
  await expect(status(black)).toHaveText("Black's turn")
})

test('A preview only on my turn', async ({ browser }) => {
  const { black, white } = await gameInProgress(browser)

  await point(white, 4, 4).hover()
  await expect(preview(white)).toHaveCount(0)

  await point(black, 4, 4).hover()
  await expect(preview(black)).toHaveAttribute('data-preview', 'black')

  await point(black, 4, 4).click()
  await expect(stone(white, 4, 4)).toBeVisible()
  await point(white, 0, 0).hover()
  await expect(preview(white)).toHaveAttribute('data-preview', 'white')
})
