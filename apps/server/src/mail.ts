export type Message = { to: string; subject: string; text: string }

/** The one way the server sends email. A real provider is added behind this when hosting is chosen. */
export type Mailer = { send: (message: Message) => Promise<void> }

/** For development: prints each email, link included, instead of sending it. */
export const consoleMailer = (print: (line: string) => void = console.log): Mailer => ({
  send: async ({ to, subject, text }) =>
    print(
      ['--- email ---', `To: ${to}`, `Subject: ${subject}`, '', text, '-------------'].join('\n'),
    ),
})

export type MemoryMailer = Mailer & {
  sent: () => Message[]
  sentTo: (address: string) => Message[]
  clear: () => void
}

/** For tests: keeps each email so a test can read it, and open the link in it. */
export function memoryMailer(): MemoryMailer {
  // Mutable on purpose: this is an edge, a stand-in for a mail server.
  let kept: Message[] = []
  return {
    send: async (message) => {
      kept = [...kept, message]
    },
    sent: () => [...kept],
    sentTo: (address) => kept.filter((m) => m.to.toLowerCase() === address.toLowerCase()),
    clear: () => {
      kept = []
    },
  }
}
