import type { Message } from '../mail.ts'

export const confirmationEmail = (to: string, link: string): Message => ({
  to,
  subject: 'Confirm your email address for Tenuki',
  text: [
    'Welcome to Tenuki.',
    '',
    `Open this link to confirm your email address: ${link}`,
    '',
    'The link works for 24 hours. If you did not create an account, you can ignore this email.',
  ].join('\n'),
})

export const resetEmail = (to: string, link: string): Message => ({
  to,
  subject: 'Choose a new Tenuki password',
  text: [
    `Open this link to choose a new password: ${link}`,
    '',
    'The link works once, for 1 hour. If you did not ask for this, you can ignore this email.',
  ].join('\n'),
})

/** Sent when someone creates an account with an address that already has one. It holds no link. */
export const alreadyRegisteredEmail = (to: string): Message => ({
  to,
  subject: 'Someone tried to create a Tenuki account with your address',
  text: [
    'Someone tried to create a Tenuki account with this email address, which already has one.',
    '',
    'If it was you, sign in, or use "Forgot password" on the sign-in page if you forgot your password.',
    'If it was not you, you can ignore this email.',
  ].join('\n'),
})
