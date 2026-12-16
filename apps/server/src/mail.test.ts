import { describe, expect, it } from 'vitest'
import { consoleMailer, memoryMailer, type Message } from './mail.ts'

const welcome: Message = {
  to: 'Ana@Example.com',
  subject: 'Confirm your email',
  text: 'Open https://tenuki.example/confirm?token=abc',
}

describe('memoryMailer', () => {
  it('keeps what it is asked to send, oldest first', async () => {
    const mailer = memoryMailer()
    const second = { ...welcome, subject: 'Again' }
    await mailer.send(welcome)
    await mailer.send(second)
    expect(mailer.sent()).toEqual([welcome, second])
  })

  it('finds the mail for an address, ignoring capital letters', async () => {
    const mailer = memoryMailer()
    await mailer.send(welcome)
    await mailer.send({ ...welcome, to: 'bo@example.com' })
    expect(mailer.sentTo('ana@example.com')).toEqual([welcome])
  })

  it('starts empty, and can be emptied', async () => {
    const mailer = memoryMailer()
    expect(mailer.sent()).toEqual([])
    await mailer.send(welcome)
    mailer.clear()
    expect(mailer.sent()).toEqual([])
  })

  it('hands out copies, so a caller cannot change what it kept', async () => {
    const mailer = memoryMailer()
    await mailer.send(welcome)
    mailer.sent().pop()
    expect(mailer.sent()).toHaveLength(1)
  })
})

describe('consoleMailer', () => {
  it('prints the address, the subject and the text, link included', async () => {
    const lines: string[] = []
    await consoleMailer((line) => lines.push(line)).send(welcome)
    const printed = lines.join('\n')
    expect(printed).toContain('Ana@Example.com')
    expect(printed).toContain('Confirm your email')
    expect(printed).toContain('https://tenuki.example/confirm?token=abc')
  })
})
