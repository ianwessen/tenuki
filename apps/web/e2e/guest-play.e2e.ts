// Scenarios from /docs/specs/guest-play.spec.md
// They share one test server, which is emptied before each test, so every guest play scenario
// must stay in this file: Playwright runs the tests of one file in order, on one worker.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { button, newGuest, point, resetServer, status, stones } from './helpers.ts'

const seat = (page: Page) => page.getByTestId('seat')
const inviteLink = (page: Page) => page.getByTestId('invite-link')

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
  expect(link).toMatch(/^http:\/\/localhost:4173\/#\/game\/[\w-]{20,}$/)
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
