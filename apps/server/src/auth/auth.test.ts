import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../app.ts'
import type { MemoryMailer } from '../mail.ts'
import { testAuthConfig } from '../testing.ts'

const WEB = 'http://localhost:5173'
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const GOOD = 'a good password'
const limits = { maxGames: 100, endedKeepMs: HOUR, idleKeepMs: DAY }

type Jar = {
  header: () => string
  absorb: (res: Response) => void
  has: () => boolean
}

/** A browser's cookies. Mutable on purpose: it stands in for the browser. */
const newJar = (): Jar => {
  const cookies = new Map<string, string>()
  return {
    header: () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    has: () => [...cookies.keys()].some((name) => name.includes('session_token')),
    absorb: (res) =>
      res.headers.getSetCookie().forEach((line) => {
        const [pair = ''] = line.split(';')
        const at = pair.indexOf('=')
        const [name, value] = [pair.slice(0, at), pair.slice(at + 1)]
        if (value === '' || /max-age=0/i.test(line)) cookies.delete(name)
        else cookies.set(name, value)
      }),
  }
}

let tenuki: ReturnType<typeof createApp>
let mailer: MemoryMailer
let restartWith: ReturnType<typeof testAuthConfig>
let base: string

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
  const test = testAuthConfig()
  restartWith = test
  mailer = test.mailer
  tenuki = createApp({
    origins: [WEB],
    limits,
    secureCookies: false,
    now: Date.now,
    ...test,
  })
  base = await tenuki.listen(0)
})

afterEach(async () => {
  vi.useRealTimers()
  await tenuki.close()
})

const call = (
  method: 'GET' | 'POST',
  path: string,
  options: { body?: unknown; jar?: Jar; origin?: string | null } = {},
) => {
  const { body, jar, origin = WEB } = options
  return fetch(`${base}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(origin === null ? {} : { origin }),
      ...(jar ? { cookie: jar.header() } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((res) => {
    jar?.absorb(res)
    return res
  })
}

const post = (path: string, body: unknown, jar?: Jar, origin?: string | null) =>
  call('POST', path, { body, jar, origin })

const signUp = (who: { email?: string; username?: string; password?: string } = {}, jar?: Jar) => {
  const { email = 'ana@example.com', username = 'Ana_9', password = GOOD } = who
  return post(
    '/api/auth/sign-up/email',
    {
      email,
      password,
      name: username,
      username,
      displayUsername: username,
      callbackURL: `${WEB}/#/confirmed`,
    },
    jar,
  )
}

const linkIn = (to: string, index = -1) => {
  const mails = mailer.sentTo(to)
  const mail = mails.at(index)
  if (!mail) throw new Error(`no email was sent to ${to}`)
  return /https?:\/\/\S+/.exec(mail.text)![0]
}

const open = (link: string, jar?: Jar) => {
  const { pathname, search } = new URL(link)
  return call('GET', `${pathname}${search}`, { jar, origin: null })
}

/** An account that has been created and confirmed, and a browser that is signed in as it. */
const confirmed = async (who: { email?: string; username?: string } = {}) => {
  const email = who.email ?? 'ana@example.com'
  await signUp(who)
  const jar = newJar()
  await open(linkIn(email), jar)
  return { jar, email }
}

const sessionOf = async (jar: Jar) =>
  (await call('GET', '/api/auth/get-session', { jar })).json() as Promise<{
    user: { email: string; username: string; displayUsername: string } | null
  } | null>

const locationOf = (res: Response) => new URL(res.headers.get('location') ?? '', WEB)

describe('creating an account', () => {
  it('sends a confirmation email and does not sign the person in', async () => {
    const jar = newJar()
    const res = await signUp({}, jar)
    expect(res.status).toBe(200)
    expect(jar.has()).toBe(false)
    expect(mailer.sentTo('ana@example.com')).toHaveLength(1)
    expect(linkIn('ana@example.com')).toContain('/api/auth/verify-email?token=')
    expect(await sessionOf(jar)).toBeNull()
  })

  it('confirms the account with the link, and signs the person in', async () => {
    const jar = newJar()
    await signUp({}, jar)
    const res = await open(linkIn('ana@example.com'), jar)
    expect(res.status).toBe(302)
    expect(locationOf(res).hash).toBe('#/confirmed')
    expect(locationOf(res).searchParams.get('error')).toBeNull()
    expect(jar.has()).toBe(true)
    expect(await sessionOf(jar)).toMatchObject({ user: { displayUsername: 'Ana_9' } })
  })

  it('does not sign anyone in when a confirmed account opens its link again', async () => {
    const { jar } = await confirmed()
    await post('/api/auth/sign-out', {}, jar)
    const again = newJar()
    const res = await open(linkIn('ana@example.com'), again)
    expect(res.status).toBe(302)
    expect(locationOf(res).searchParams.get('error')).toBeNull()
    expect(again.has()).toBe(false)
  })

  it('says an old confirmation link has expired, after 24 hours', async () => {
    await signUp()
    const link = linkIn('ana@example.com')
    vi.setSystemTime(Date.now() + 24 * HOUR - 60_000)
    expect(locationOf(await open(link)).searchParams.get('error')).toBeNull()

    await signUp({ email: 'bo@example.com', username: 'bob' })
    const old = linkIn('bo@example.com')
    vi.setSystemTime(Date.now() + 25 * HOUR)
    expect(locationOf(await open(old)).searchParams.get('error')).toBe('TOKEN_EXPIRED')
  })

  it('can send another confirmation email', async () => {
    await signUp()
    const res = await post('/api/auth/send-verification-email', {
      email: 'ana@example.com',
      callbackURL: `${WEB}/#/confirmed`,
    })
    expect(res.status).toBe(200)
    expect(mailer.sentTo('ana@example.com')).toHaveLength(2)
  })

  it('refuses to sign in before the address is confirmed', async () => {
    await signUp()
    const res = await post('/api/auth/sign-in/email', { email: 'ana@example.com', password: GOOD })
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' })
  })
})

describe('usernames', () => {
  const refused = async (username: string) => {
    const res = await signUp({ username })
    return { status: res.status, code: ((await res.json()) as { code?: string }).code }
  }

  it('accepts 3 to 20 letters, digits and underscores, and shows them as typed', async () => {
    expect((await signUp({ username: 'Abc' })).status).toBe(200)
    expect((await signUp({ email: 'b@example.com', username: 'A_1'.padEnd(20, 'x') })).status).toBe(
      200,
    )
    const { jar } = await confirmed({ email: 'c@example.com', username: 'Ana_Go9' })
    expect((await sessionOf(jar))?.user).toMatchObject({ displayUsername: 'Ana_Go9' })
  })

  it('refuses a name that is too short, too long, or has other characters', async () => {
    expect((await refused('ab')).status).toBe(400)
    expect((await refused('a'.repeat(21))).status).toBe(400)
    for (const bad of ['ana go', 'ana-go', 'ana.go', 'añá', 'ana@go'])
      expect((await refused(bad)).status).toBe(400)
  })

  it('refuses the reserved names, in any capitalization', async () => {
    for (const name of ['admin', 'Guest', 'ANONYMOUS', 'Tenuki']) {
      expect((await refused(name)).status).toBe(400)
    }
  })

  it('refuses a name already taken, ignoring capitalization', async () => {
    await signUp()
    const res = await signUp({ email: 'other@example.com', username: 'ana_9' })
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(await res.json()).toMatchObject({ code: 'USERNAME_IS_ALREADY_TAKEN' })
  })
})

describe('passwords', () => {
  it('accepts 8 to 128 characters, of any kind', async () => {
    expect((await signUp({ password: '12345678' })).status).toBe(200)
    expect(
      (await signUp({ email: 'b@example.com', username: 'bob', password: 'é'.repeat(128) })).status,
    ).toBe(200)
  })

  it('refuses fewer than 8 and more than 128, with the reason', async () => {
    const short = await signUp({ password: '1234567' })
    expect(short.status).toBe(400)
    expect(await short.json()).toMatchObject({ code: 'PASSWORD_TOO_SHORT' })
    const long = await signUp({ password: 'x'.repeat(129) })
    expect(long.status).toBe(400)
    expect(await long.json()).toMatchObject({ code: 'PASSWORD_TOO_LONG' })
  })
})

describe('one account for each email address', () => {
  it('answers a second sign-up the same as a first, makes no second account, and warns the owner', async () => {
    await confirmed()
    const fresh = await signUp({ email: 'new@example.com', username: 'new_one' })
    const again = await signUp({ email: 'ANA@Example.com', username: 'someone_else' })
    expect(again.status).toBe(fresh.status)
    expect(Object.keys((await again.json()) as object)).toEqual(
      Object.keys((await fresh.json()) as object),
    )
    // The owner is told, and nothing else about the existing account is changed.
    expect(mailer.sentTo('ana@example.com').length).toBeGreaterThanOrEqual(2)
    const signIn = await post('/api/auth/sign-in/username', {
      username: 'someone_else',
      password: GOOD,
    })
    expect(signIn.status).toBe(401)
  })
})

describe('signing in', () => {
  it('works with the email address, and with the username in any capitalization', async () => {
    await confirmed()
    const byEmail = newJar()
    expect(
      (await post('/api/auth/sign-in/email', { email: 'Ana@Example.com', password: GOOD }, byEmail))
        .status,
    ).toBe(200)
    expect((await sessionOf(byEmail))?.user).toMatchObject({ displayUsername: 'Ana_9' })
    const byName = newJar()
    expect(
      (await post('/api/auth/sign-in/username', { username: 'ana_9', password: GOOD }, byName))
        .status,
    ).toBe(200)
    expect(byName.has()).toBe(true)
  })

  it('answers the same for a wrong password and for an account that does not exist', async () => {
    await confirmed()
    const text = async (res: Response) => `${res.status} ${await res.text()}`
    expect(
      await text(
        await post('/api/auth/sign-in/email', {
          email: 'ana@example.com',
          password: 'wrong wrong',
        }),
      ),
    ).toBe(
      await text(
        await post('/api/auth/sign-in/email', {
          email: 'nobody@example.com',
          password: 'wrong wrong',
        }),
      ),
    )
    expect(
      await text(
        await post('/api/auth/sign-in/username', { username: 'Ana_9', password: 'wrong wrong' }),
      ),
    ).toBe(
      await text(
        await post('/api/auth/sign-in/username', { username: 'nobody', password: 'wrong wrong' }),
      ),
    )
  })

  it('keeps a browser signed in until it has gone 30 days unused', async () => {
    const { jar } = await confirmed()
    vi.setSystemTime(Date.now() + 29 * DAY)
    expect(await sessionOf(jar)).toMatchObject({ user: { email: 'ana@example.com' } })
    // That visit counted as use, so the 30 days start again.
    vi.setSystemTime(Date.now() + 29 * DAY)
    expect(await sessionOf(jar)).toMatchObject({ user: { email: 'ana@example.com' } })
    vi.setSystemTime(Date.now() + 31 * DAY)
    expect(await sessionOf(jar)).toBeNull()
  })

  it('signs out', async () => {
    const { jar } = await confirmed()
    expect((await post('/api/auth/sign-out', {}, jar)).status).toBe(200)
    expect(await sessionOf(jar)).toBeNull()
  })
})

describe('resetting a forgotten password', () => {
  const askForReset = (email: string) =>
    post('/api/auth/request-password-reset', { email, redirectTo: `${WEB}/#/reset-password` })

  it('answers the same whether or not the address has an account, and emails only the owner', async () => {
    await confirmed()
    const known = await askForReset('ana@example.com')
    const unknown = await askForReset('nobody@example.com')
    expect(known.status).toBe(unknown.status)
    expect(await known.json()).toEqual(await unknown.json())
    expect(mailer.sentTo('nobody@example.com')).toEqual([])
    expect(mailer.sentTo('ana@example.com').at(-1)?.subject).toMatch(/password/i)
  })

  const resetWith = async (link: string, newPassword = 'a brand new one') => {
    const landed = await open(link)
    const token = locationOf(landed).searchParams.get('token')
    return token
      ? post('/api/auth/reset-password', { newPassword, token })
      : { status: 400, json: async () => ({ code: locationOf(landed).searchParams.get('error') }) }
  }

  it('lets the owner choose a new password with the link; the old one stops working', async () => {
    await confirmed()
    await askForReset('ana@example.com')
    expect((await resetWith(linkIn('ana@example.com'))).status).toBe(200)
    const old = await post('/api/auth/sign-in/email', { email: 'ana@example.com', password: GOOD })
    expect(old.status).toBe(401)
    const fresh = await post('/api/auth/sign-in/email', {
      email: 'ana@example.com',
      password: 'a brand new one',
    })
    expect(fresh.status).toBe(200)
  })

  it('signs every browser out', async () => {
    const { jar: phone } = await confirmed()
    const laptop = newJar()
    await post('/api/auth/sign-in/email', { email: 'ana@example.com', password: GOOD }, laptop)
    expect(await sessionOf(laptop)).not.toBeNull()
    await askForReset('ana@example.com')
    await resetWith(linkIn('ana@example.com'))
    expect(await sessionOf(phone)).toBeNull()
    expect(await sessionOf(laptop)).toBeNull()
  })

  it('works once', async () => {
    await confirmed()
    await askForReset('ana@example.com')
    const link = linkIn('ana@example.com')
    expect((await resetWith(link)).status).toBe(200)
    const second = await resetWith(link, 'yet another one')
    expect(second.status).toBe(400)
    expect(await second.json()).toMatchObject({ code: 'INVALID_TOKEN' })
  })

  it('works for an hour, and not after', async () => {
    await confirmed()
    await askForReset('ana@example.com')
    const link = linkIn('ana@example.com')
    vi.setSystemTime(Date.now() + 61 * 60_000)
    const late = await resetWith(link)
    expect(late.status).toBe(400)
    expect(await late.json()).toMatchObject({ code: 'INVALID_TOKEN' })
  })

  it('works just inside the hour', async () => {
    await confirmed()
    await askForReset('ana@example.com')
    const link = linkIn('ana@example.com')
    vi.setSystemTime(Date.now() + 59 * 60_000)
    expect((await resetWith(link)).status).toBe(200)
  })
})

describe('requests from other sites', () => {
  const withCallback = (link: string, callback: string) => {
    const url = new URL(link)
    url.searchParams.set('callbackURL', callback)
    return url.toString()
  }

  it('does not redirect a confirmation link to another site, even if the address in it is changed', async () => {
    await signUp()
    const res = await open(withCallback(linkIn('ana@example.com'), 'https://evil.example/steal'))
    expect(res.status).toBe(403)
    expect(res.headers.get('location')).toBeNull()
  })

  it('does not redirect a reset link to another site, even if the address in it is changed', async () => {
    await confirmed()
    await post('/api/auth/request-password-reset', {
      email: 'ana@example.com',
      redirectTo: `${WEB}/#/reset-password`,
    })
    const res = await open(withCallback(linkIn('ana@example.com'), 'https://evil.example/steal'))
    expect(res.status).toBe(403)
    expect(res.headers.get('location')).toBeNull()
  })

  it('refuses a reset request that asks to be sent to another site', async () => {
    await confirmed()
    mailer.clear()
    const res = await post('/api/auth/request-password-reset', {
      email: 'ana@example.com',
      redirectTo: 'https://evil.example/steal',
    })
    expect(res.status).toBe(403)
    expect(mailer.sent()).toEqual([])
  })

  it('refuses account requests from an origin that is not listed, or with none', async () => {
    const body = { email: 'x@example.com', password: GOOD, name: 'xx', username: 'xxx' }
    expect(
      (await post('/api/auth/sign-up/email', body, undefined, 'https://evil.example')).status,
    ).toBe(403)
    expect((await post('/api/auth/sign-up/email', body, undefined, null)).status).toBe(403)
    expect(
      (
        await post(
          '/api/auth/sign-in/email',
          { email: 'x@example.com', password: GOOD },
          undefined,
          'https://evil.example',
        )
      ).status,
    ).toBe(403)
    expect(mailer.sent()).toEqual([])
  })

  it('accepts a listed origin, so the refusals above are not a missing route', async () => {
    expect((await signUp({ email: 'x@example.com', username: 'xxx' })).status).toBe(200)
  })

  it('does not follow a callback address that is not a listed origin', async () => {
    const res = await post('/api/auth/sign-up/email', {
      email: 'x@example.com',
      password: GOOD,
      name: 'xxx',
      username: 'xxx',
      callbackURL: 'https://evil.example/steal',
    })
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(mailer.sent()).toEqual([])
  })
})

describe('limits on attempts', () => {
  const MINUTE = 60_000
  const TOO_MANY = { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts, try again later' }
  const wrongByEmail = (email = 'ana@example.com') =>
    post('/api/auth/sign-in/email', { email, password: 'wrong wrong' })
  const wrongByName = (username = 'Ana_9') =>
    post('/api/auth/sign-in/username', { username, password: 'wrong wrong' })
  const rightByEmail = (jar?: Jar) =>
    post('/api/auth/sign-in/email', { email: 'ana@example.com', password: GOOD }, jar)
  const times = async (count: number, attempt: () => Promise<Response>) => {
    for (let i = 0; i < count; i += 1) await attempt()
  }
  const askForReset = (email: string) =>
    post('/api/auth/request-password-reset', { email, redirectTo: `${WEB}/#/reset-password` })

  it('refuses even the right details after 5 failed sign-ins, and allows them after 16 minutes', async () => {
    await confirmed()
    await times(5, () => wrongByEmail())
    const locked = await rightByEmail()
    expect(locked.status).toBe(429)
    expect(await locked.json()).toMatchObject(TOO_MANY)

    vi.setSystemTime(Date.now() + 16 * MINUTE)
    const jar = newJar()
    expect((await rightByEmail(jar)).status).toBe(200)
    expect(jar.has()).toBe(true)
  })

  it('allows the 5th wrong attempt to be answered as wrong, and refuses from the 6th', async () => {
    await confirmed()
    await times(4, () => wrongByEmail())
    expect((await wrongByEmail()).status).toBe(401)
    expect((await wrongByEmail()).status).toBe(429)
  })

  it('counts failures by email and by username against the same account', async () => {
    await confirmed()
    await times(3, () => wrongByEmail())
    await times(2, () => wrongByName('ANA_9'))
    expect((await rightByEmail()).status).toBe(429)
    const byName = await post('/api/auth/sign-in/username', { username: 'ana_9', password: GOOD })
    expect(byName.status).toBe(429)
  })

  it('locks an account that does not exist in the same way, so the lock gives nothing away', async () => {
    await confirmed()
    const known = []
    const unknown = []
    for (let i = 0; i < 6; i += 1) {
      known.push((await wrongByEmail('ana@example.com')).status)
      unknown.push((await wrongByEmail('nobody@example.com')).status)
    }
    expect(unknown).toEqual(known)
    expect(known).toEqual([401, 401, 401, 401, 401, 429])
  })

  it('does not lock other accounts', async () => {
    await confirmed()
    await confirmed({ email: 'bo@example.com', username: 'bob' })
    await times(5, () => wrongByEmail())
    const bo = await post('/api/auth/sign-in/email', { email: 'bo@example.com', password: GOOD })
    expect(bo.status).toBe(200)
  })

  it('does not extend a lock with attempts made while locked', async () => {
    await confirmed()
    await times(5, () => wrongByEmail())
    vi.setSystemTime(Date.now() + 10 * MINUTE)
    await times(8, () => wrongByEmail())
    vi.setSystemTime(Date.now() + 6 * MINUTE) // 16 minutes after the lock began
    expect((await rightByEmail()).status).toBe(200)
  })

  it('does not count a sign-in to an account that is not yet confirmed', async () => {
    await signUp()
    const statuses = []
    for (let i = 0; i < 7; i += 1) statuses.push((await rightByEmail()).status)
    expect(statuses).toEqual([403, 403, 403, 403, 403, 403, 403])
  })

  it('keeps the lock when the server restarts', async () => {
    await confirmed()
    await times(5, () => wrongByEmail())
    await tenuki.close()
    const again = createApp({
      origins: [WEB],
      limits,
      secureCookies: false,
      now: Date.now,
      ...restartWith,
    })
    base = await again.listen(0)
    tenuki = again
    expect((await rightByEmail()).status).toBe(429)
  })

  it('allows 3 reset requests an hour for one address, and refuses the 4th, with no email sent', async () => {
    await confirmed()
    mailer.clear()
    const statuses = []
    for (const email of [
      'ana@example.com',
      'ANA@example.com',
      'ana@example.com',
      'ana@example.com',
    ])
      statuses.push((await askForReset(email)).status)
    expect(statuses).toEqual([200, 200, 200, 429])
    expect(mailer.sentTo('ana@example.com')).toHaveLength(3)
  })

  it('limits an address that has no account in the same way', async () => {
    const statuses = []
    for (let i = 0; i < 4; i += 1) statuses.push((await askForReset('nobody@example.com')).status)
    expect(statuses).toEqual([200, 200, 200, 429])
  })

  it('allows a reset again once an hour has passed, and does not count refused requests', async () => {
    await confirmed()
    await times(3, () => askForReset('ana@example.com'))
    vi.setSystemTime(Date.now() + 30 * MINUTE)
    // Enough refused requests that, if they counted, the address would still be limited at 61 minutes.
    for (let i = 0; i < 3; i += 1) expect((await askForReset('ana@example.com')).status).toBe(429)
    vi.setSystemTime(Date.now() + 31 * MINUTE) // 61 minutes after the first three
    expect((await askForReset('ana@example.com')).status).toBe(200)
  })

  it('counts reset requests per address, not across addresses', async () => {
    await confirmed()
    await times(3, () => askForReset('ana@example.com'))
    expect((await askForReset('other@example.com')).status).toBe(200)
  })
})
