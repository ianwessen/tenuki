import { expect, test } from '@playwright/test'
import { advanceClock, emailsTo, linkIn, resetServer, SERVER_URL, WEB_URL } from './helpers.ts'

// These check the test server itself: the way the account tests read emails and move the clock. They
// are not scenarios from a spec.

const HOUR = 60 * 60 * 1000
const fromWeb = { headers: { origin: WEB_URL } }

const signUp = (request: Parameters<typeof resetServer>[0], email: string, username: string) =>
  request.post(`${SERVER_URL}/api/auth/sign-up/email`, {
    ...fromWeb,
    data: {
      email,
      password: 'a good password',
      name: username,
      username,
      callbackURL: `${WEB_URL}/#/confirmed`,
    },
  })

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

test('the test server keeps the emails it is asked to send, for each address', async ({
  request,
}) => {
  expect(await emailsTo(request, 'ana@example.com')).toEqual([])
  expect((await signUp(request, 'ana@example.com', 'ana_9')).status()).toBe(200)
  await signUp(request, 'bo@example.com', 'bob')

  const ana = await emailsTo(request, 'ana@example.com')
  expect(ana).toHaveLength(1)
  expect(ana[0]?.subject).toMatch(/confirm/i)
  expect(linkIn(ana[0]!)).toContain('/api/auth/verify-email?token=')
  expect(await emailsTo(request, 'bo@example.com')).toHaveLength(1)
})

test('moving the clock makes a confirmation link expire after 24 hours', async ({ request }) => {
  await signUp(request, 'ana@example.com', 'ana_9')
  await signUp(request, 'bo@example.com', 'bob')
  const [anaLink, boLink] = [
    linkIn((await emailsTo(request, 'ana@example.com'))[0]!),
    linkIn((await emailsTo(request, 'bo@example.com'))[0]!),
  ]

  await advanceClock(request, 23 * HOUR)
  const fresh = await request.get(anaLink, { maxRedirects: 0 })
  expect(fresh.status()).toBe(302)
  expect(new URL(fresh.headers()['location']!).searchParams.get('error')).toBeNull()

  await advanceClock(request, 2 * HOUR) // 25 hours in all
  const old = await request.get(boLink, { maxRedirects: 0 })
  expect(new URL(old.headers()['location']!).searchParams.get('error')).toBe('TOKEN_EXPIRED')
})

test('resetting the test server empties accounts, emails and the clock', async ({ request }) => {
  await signUp(request, 'ana@example.com', 'ana_9')
  await advanceClock(request, 3 * HOUR)
  await resetServer(request)

  expect(await emailsTo(request, 'ana@example.com')).toEqual([])
  // The same address and username can be used again, so the account is gone.
  expect((await signUp(request, 'ana@example.com', 'ana_9')).status()).toBe(200)
  expect(await emailsTo(request, 'ana@example.com')).toHaveLength(1)
  // And the clock is back: a link made now is not already old.
  const link = linkIn((await emailsTo(request, 'ana@example.com'))[0]!)
  const opened = await request.get(link, { maxRedirects: 0 })
  expect(new URL(opened.headers()['location']!).searchParams.get('error')).toBeNull()
})
