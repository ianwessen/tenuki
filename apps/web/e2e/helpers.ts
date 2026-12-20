import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
  type WebSocketRoute,
} from '@playwright/test'
import { io } from 'socket.io-client'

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

/** One email the server was asked to send. */
export type Email = { to: string; subject: string; text: string }

/** The emails sent to an address, oldest first. The test server keeps them instead of sending. */
export async function emailsTo(request: APIRequestContext, address: string): Promise<Email[]> {
  const response = await request.get(
    `${SERVER_URL}/__test/emails?to=${encodeURIComponent(address)}`,
  )
  return (await response.json()) as Email[]
}

/** The link in an email. */
export const linkIn = (email: Email): string => /https?:\/\/\S+/.exec(email.text)![0]

/** A guest: a browser of their own, with their own cookies. */
export async function newGuest(browser: Browser) {
  const context = await browser.newContext()
  return { context, page: await context.newPage() }
}

/** Plays moves written as in the specs, each by the guest of that colour, for example "B(1,0) W(1,1)". */
export async function playAs(pages: { B: Page; W: Page }, moves: string) {
  const both = [pages.B, pages.W]
  for (const text of moves.split(' ')) {
    const [, color, col, row] = /^([BW])\((\d),(\d)\)$/.exec(text)!
    await Promise.all(
      both.map((page) =>
        expect(status(page)).toHaveText(color === 'B' ? "Black's turn" : "White's turn"),
      ),
    )
    await point(pages[color as 'B' | 'W'], Number(col), Number(row)).click()
    await Promise.all(
      both.map((page) => expect(stone(page, Number(col), Number(row))).toBeVisible()),
    )
  }
}

/** The `Cookie` header this guest's browser sends to the server. */
export async function cookieOf(context: BrowserContext): Promise<string> {
  return (await context.cookies(SERVER_URL)).map((c) => `${c.name}=${c.value}`).join('; ')
}

/**
 * Tries to open a live connection as this guest, with their real cookie, from a page on `origin`.
 * Answers whether the server accepted it.
 */
export async function connectFrom(
  context: BrowserContext,
  origin: string,
): Promise<'accepted' | 'refused'> {
  const socket = io(SERVER_URL, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { origin, cookie: await cookieOf(context) },
  })
  try {
    return await new Promise((resolve) => {
      socket.once('connect', () => resolve('accepted'))
      socket.once('connect_error', () => resolve('refused'))
    })
  } finally {
    socket.close()
  }
}

/** Starts this many games on the server, as one guest. */
export async function fillServerWithGames(request: APIRequestContext, count: number) {
  const responses = await Promise.all(
    Array.from({ length: count }, () => request.post(`${SERVER_URL}/games`, fromWeb)),
  )
  responses.forEach((response) => expect(response.status()).toBe(201))
}

/**
 * Sends a message to the server as this guest, as a script could: with their real cookie, but not
 * through the app. Answers with what the server acknowledges.
 */
export async function sendAsGuest(context: BrowserContext, event: string, payload: unknown) {
  const socket = io(SERVER_URL, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { origin: WEB_URL, cookie: await cookieOf(context) },
  })
  try {
    return await socket.timeout(5000).emitWithAck(event, payload)
  } finally {
    socket.close()
  }
}

/**
 * Lets a test cut a guest's live connection and later let it back, so the app has to reconnect.
 * Install it before the guest opens the game. Going offline would not do: Chromium holds the
 * messages and delivers them on the way back, and nothing is reconnected.
 *
 * The connection starts on HTTP polling and then upgrades to a WebSocket. Cutting before the
 * upgrade finishes leaves the polling in place, and a request already in flight still delivers.
 * So `cut` waits for the page to announce the upgrade (the packet "5") first.
 */
export async function watchConnection(context: BrowserContext) {
  const live: WebSocketRoute[] = []
  let upgraded = false
  await context.routeWebSocket(/socket\.io/, (page) => {
    const server = page.connectToServer()
    page.onMessage((message) => {
      server.send(message)
      if (message === '5') upgraded = true
    })
    server.onMessage((message) => page.send(message))
    live.push(page, server)
  })
  return {
    /** Closes the live connection, and refuses the polling that would replace it. */
    cut: async () => {
      await expect.poll(() => upgraded).toBe(true)
      await context.route(/socket\.io/, (route) => route.abort())
      await Promise.all(live.splice(0).map((socket) => socket.close()))
    },
    /** Lets the app reach the server again. It reconnects on its own schedule. */
    restore: () => context.unroute(/socket\.io/),
  }
}
