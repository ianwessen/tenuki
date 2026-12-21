import { expect, test, type Page } from '@playwright/test'
import { advanceClock, emailsTo, linkIn, resetServer, SERVER_URL } from './helpers.ts'

// Spec: docs/specs/accounts.spec.md. One test for each scenario, with the scenario's name.

const HOUR = 60 * 60 * 1000
const GOOD = 'a good password'

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

type Details = { email?: string; username?: string; password?: string }

/** Fills in the create-account form and sends it. */
async function createAccount(page: Page, details: Details = {}) {
  const { email = 'ana@example.com', username = 'Ana_9', password = GOOD } = details
  await page.goto('/') // leaves any earlier form behind
  await page.goto('/#/create-account')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
}

/** The link in the newest email to this address. */
async function newestLink(page: Page, email = 'ana@example.com') {
  await expect.poll(async () => (await emailsTo(page.request, email)).length).toBeGreaterThan(0)
  return linkIn((await emailsTo(page.request, email)).at(-1)!)
}

/** Creates an account and opens the link in its confirmation email, which signs the browser in. */
async function confirmedAccount(page: Page, details: Details = {}) {
  await createAccount(page, details)
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()
  await page.goto(await newestLink(page, details.email))
}

const signedInAs = (page: Page, username: string) =>
  expect(page.getByTestId('account')).toHaveText(username)

const notSignedIn = async (page: Page) => {
  const header = page.getByRole('navigation', { name: 'Account' })
  await expect(header.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByTestId('account')).toHaveCount(0)
}

const signOut = (page: Page) => page.getByRole('button', { name: 'Sign out', exact: true }).click()

test('Creating an account', async ({ page }) => {
  await createAccount(page, { email: 'ana@example.com', username: 'Ana_9' })
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()
  await notSignedIn(page)
})

test('Confirming the email address', async ({ page }) => {
  await createAccount(page)
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()

  await page.goto(await newestLink(page))

  await signedInAs(page, 'Ana_9')
})

test('A confirmation link opened again', async ({ page }) => {
  await confirmedAccount(page)
  const link = await newestLink(page)
  await signOut(page)
  await notSignedIn(page)

  await page.goto(link)

  await expect(page.getByText('Your email address is already confirmed')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sign in', exact: true }).first()).toBeVisible()
  await expect(page.getByTestId('account')).toHaveCount(0)
})

test('An old confirmation link', async ({ page }) => {
  await createAccount(page)
  const link = await newestLink(page)

  await advanceClock(page.request, 25 * HOUR)
  await page.goto(link)

  await expect(page.getByText('This link has expired')).toBeVisible()
  // The page cannot know the address, so it asks for it.
  await page.getByLabel('Email address').fill('ana@example.com')
  await page.getByRole('button', { name: 'Send a new confirmation email' }).click()
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()
  await expect.poll(async () => (await emailsTo(page.request, 'ana@example.com')).length).toBe(2)

  await page.goto(await newestLink(page))
  await signedInAs(page, 'Ana_9')
})

test('Usernames are checked', async ({ page }) => {
  await createAccount(page, { username: 'ab' })
  await expect(page.getByText('Usernames are 3 to 20 letters, digits or underscores')).toBeVisible()

  await page.getByLabel('Username').fill('admin')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByText('That username is not available')).toBeVisible()
  await expect(page.getByText('Usernames are 3 to 20 letters')).toHaveCount(0)
  await notSignedIn(page)
})

test('A username that is taken, ignoring capitalization', async ({ page }) => {
  await createAccount(page, { email: 'ana@example.com', username: 'Ana_9' })
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()

  await createAccount(page, { email: 'other@example.com', username: 'ana_9' })

  await expect(page.getByText('That username is not available')).toBeVisible()
  expect(await emailsTo(page.request, 'other@example.com')).toEqual([])
})

test('A username is shown as typed', async ({ page }) => {
  await confirmedAccount(page, { username: 'Ana_9' })

  await expect(page.getByText('Ana_9', { exact: true })).toBeVisible()
  await signedInAs(page, 'Ana_9')
})

test('Passwords are checked', async ({ page }) => {
  await createAccount(page, { password: '1234567' })

  await expect(page.getByText('Passwords are at least 8 characters')).toBeVisible()
  await notSignedIn(page)
  expect(await emailsTo(page.request, 'ana@example.com')).toEqual([])
})

/** Fills in the sign-in form and sends it. */
async function signIn(page: Page, identifier: string, password = GOOD) {
  await page.goto('/') // leaves any earlier form behind
  await page.goto('/#/sign-in')
  await page.getByLabel('Email address or username').fill(identifier)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

/** A confirmed account that nobody is signed in to. */
async function confirmedAccountSignedOut(page: Page, details: Details = {}) {
  await confirmedAccount(page, details)
  await signOut(page)
  await notSignedIn(page)
}

const WRONG = 'Wrong username, email address or password'

test('Signing in before confirming', async ({ page }) => {
  await createAccount(page)
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()

  await signIn(page, 'ana@example.com')

  await expect(page.getByText('Confirm your email address first')).toBeVisible()
  await notSignedIn(page)
  // Another email is offered, whether the person typed the address or a username.
  await page.getByLabel('Email address', { exact: true }).fill('ana@example.com')
  await page.getByRole('button', { name: 'Send a new confirmation email' }).click()
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()
  await expect.poll(async () => (await emailsTo(page.request, 'ana@example.com')).length).toBe(2)
})

test('Signing in with an email address', async ({ page }) => {
  await confirmedAccountSignedOut(page, { email: 'ana@example.com', username: 'Ana_9' })

  await signIn(page, 'ana@example.com')

  await signedInAs(page, 'Ana_9')
})

test('Signing in with a username', async ({ page }) => {
  await confirmedAccountSignedOut(page, { email: 'ana@example.com', username: 'Ana_9' })

  await signIn(page, 'Ana_9')

  await signedInAs(page, 'Ana_9')
})

test('Wrong details', async ({ page }) => {
  await confirmedAccountSignedOut(page)

  await signIn(page, 'Ana_9', 'a wrong password')
  await expect(page.getByText(WRONG)).toBeVisible()
  await notSignedIn(page)

  await signIn(page, 'nobody_here', 'any password at all')
  await expect(page.getByText(WRONG)).toBeVisible()

  await signIn(page, 'nobody@example.com', 'any password at all')
  await expect(page.getByText(WRONG)).toBeVisible()
  await notSignedIn(page)
})

test('Staying signed in', async ({ page, browser }) => {
  await confirmedAccount(page)
  await signedInAs(page, 'Ana_9')

  await page.reload()
  await signedInAs(page, 'Ana_9')

  // Closing the browser keeps what the browser keeps: its stored cookies, not its open session.
  const stored = await page.context().storageState()
  await page.context().close()
  const reopened = await browser.newContext({ storageState: stored })
  const again = await reopened.newPage()
  await again.goto('/')
  await signedInAs(again, 'Ana_9')
  await reopened.close()
})

test('Signing out', async ({ page }) => {
  await confirmedAccount(page)
  await signedInAs(page, 'Ana_9')

  await signOut(page)

  await notSignedIn(page)
  await page.reload()
  await notSignedIn(page)
})

const RESET_SENT = 'If that address has an account, we have sent an email'
const LINK_USED = 'This link has expired or has already been used'

/** Asks for a password reset on the forgot-password page. */
async function askForReset(page: Page, email = 'ana@example.com') {
  await page.goto('/') // leaves any earlier form behind
  await page.goto('/#/forgot-password')
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Send reset email', exact: true }).click()
}

/** On the page a reset link opens, chooses a new password. */
async function chooseNewPassword(page: Page, password: string) {
  await page.getByLabel('New password').fill(password)
  await page.getByRole('button', { name: 'Choose new password', exact: true }).click()
}

test('Resetting a password', async ({ page }) => {
  await confirmedAccountSignedOut(page)

  await askForReset(page)
  await expect(page.getByText(RESET_SENT)).toBeVisible()

  await page.goto(await newestLink(page))
  await chooseNewPassword(page, 'a brand new password')
  await expect(page.getByText('Your password has been changed')).toBeVisible()

  await signIn(page, 'Ana_9', 'a brand new password')
  await signedInAs(page, 'Ana_9')
  await signOut(page)
  await signIn(page, 'Ana_9', GOOD)
  await expect(page.getByText(WRONG)).toBeVisible()
  await notSignedIn(page)
})

test('A reset signs out every browser', async ({ page, browser }) => {
  await confirmedAccount(page)
  await signedInAs(page, 'Ana_9')
  const other = await browser.newContext()
  const second = await other.newPage()
  await signIn(second, 'Ana_9')
  await signedInAs(second, 'Ana_9')

  await askForReset(second)
  await second.goto(await newestLink(second))
  await chooseNewPassword(second, 'a brand new password')
  await expect(second.getByText('Your password has been changed')).toBeVisible()

  await page.reload()
  await notSignedIn(page)
  await second.reload()
  await notSignedIn(second)
  await other.close()
})

test('A reset link works once and for an hour', async ({ page }) => {
  await confirmedAccountSignedOut(page)
  await askForReset(page)
  const link = await newestLink(page)
  await page.goto(link)
  await chooseNewPassword(page, 'a brand new password')
  await expect(page.getByText('Your password has been changed')).toBeVisible()

  await page.goto(link)
  await expect(page.getByText(LINK_USED)).toBeVisible()
  // A new reset email is offered.
  await page.getByLabel('Email address').fill('ana@example.com')
  await page.getByRole('button', { name: 'Send reset email', exact: true }).click()
  await expect(page.getByText(RESET_SENT)).toBeVisible()
  await expect.poll(async () => (await emailsTo(page.request, 'ana@example.com')).length).toBe(3)

  const later = await newestLink(page)
  await advanceClock(page.request, 61 * 60 * 1000)
  await page.goto(later)
  await expect(page.getByText(LINK_USED)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send reset email', exact: true })).toBeVisible()
})

const TOO_MANY = 'Too many attempts, try again later'

test('Too many failed attempts', async ({ page }) => {
  await confirmedAccountSignedOut(page)
  // Each attempt waits for its answer, so the five are counted in order.
  for (const attempt of [1, 2, 3, 4, 5]) {
    await signIn(page, 'Ana_9', `a wrong password ${attempt}`)
    await expect(page.getByText(WRONG)).toBeVisible()
  }

  await signIn(page, 'Ana_9')
  await expect(page.getByText(TOO_MANY)).toBeVisible()
  await notSignedIn(page)

  await advanceClock(page.request, 16 * 60 * 1000)
  await signIn(page, 'Ana_9')
  await signedInAs(page, 'Ana_9')
})

test('Too many reset requests', async ({ page }) => {
  for (const request of [1, 2, 3]) {
    await askForReset(page, 'nobody@example.com')
    await expect(page.getByText(RESET_SENT), `request ${request}`).toBeVisible()
  }

  await askForReset(page, 'nobody@example.com')

  await expect(page.getByText(TOO_MANY)).toBeVisible()
  await expect(page.getByText(RESET_SENT)).toHaveCount(0)
})

test('Nothing is given away', async ({ page }) => {
  await confirmedAccountSignedOut(page, { email: 'ana@example.com', username: 'Ana_9' })

  await askForReset(page, 'ana@example.com')
  const known = await page.getByRole('status').innerText()
  await askForReset(page, 'nobody@example.com')
  await expect(page.getByText(RESET_SENT)).toBeVisible()
  expect(await page.getByRole('status').innerText()).toBe(known)
  expect(await emailsTo(page.request, 'nobody@example.com')).toEqual([])

  await createAccount(page, { email: 'ana@example.com', username: 'someone_else' })
  await expect(page.getByText('Check your email to confirm your account')).toBeVisible()
  await expect
    .poll(async () => (await emailsTo(page.request, 'ana@example.com')).map((m) => m.subject))
    .toContain('Someone tried to create a Tenuki account with your address')
})

test('An account action from another site is refused', async ({ page }) => {
  await confirmedAccountSignedOut(page)
  // A page on another site asks to sign in as the account. A browser would also stop such a call
  // by itself, so this sends it as that page's script would, with that site as the origin, and
  // checks that the server refuses it on its own.
  const attempt = await page.request.post(`${SERVER_URL}/api/auth/sign-in/email`, {
    headers: { origin: 'http://evil.example' },
    data: { email: 'ana@example.com', password: GOOD },
  })

  expect(attempt.status()).toBe(403)
  expect(attempt.headers()['set-cookie']).toBeUndefined()
  await page.goto('/')
  await notSignedIn(page)
})
