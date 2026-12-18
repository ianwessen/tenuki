import { describe, expect, it } from 'vitest'
import { alreadyRegisteredEmail, confirmationEmail, resetEmail } from './emails.ts'

const link = 'https://api.example/api/auth/verify-email?token=abc'

describe('the account emails', () => {
  it('put the link in the text and go to the address', () => {
    expect(confirmationEmail('ana@example.com', link)).toMatchObject({ to: 'ana@example.com' })
    expect(confirmationEmail('ana@example.com', link).text).toContain(link)
    expect(resetEmail('ana@example.com', link).text).toContain(link)
  })

  it('say how long the link works', () => {
    expect(confirmationEmail('a@example.com', link).text).toContain('24 hours')
    expect(resetEmail('a@example.com', link).text).toContain('1 hour')
  })

  it('have different subjects, so the owner can tell them apart', () => {
    const subjects = [
      confirmationEmail('a@example.com', link).subject,
      resetEmail('a@example.com', link).subject,
      alreadyRegisteredEmail('a@example.com').subject,
    ]
    expect(new Set(subjects).size).toBe(3)
  })

  it('tell an owner that someone tried to use their address, with no link to click', () => {
    const mail = alreadyRegisteredEmail('ana@example.com')
    expect(mail.to).toBe('ana@example.com')
    expect(mail.text).not.toMatch(/https?:\/\//)
    expect(mail.text).toMatch(/forgot/i)
  })
})
