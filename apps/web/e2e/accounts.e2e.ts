import { expect, test, type Page } from '@playwright/test'
import { advanceClock, emailsTo, linkIn, resetServer } from './helpers.ts'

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
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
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
