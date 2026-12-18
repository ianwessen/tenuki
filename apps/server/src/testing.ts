// What a test needs to build the app besides its own settings. Imported by tests and the e2e server,
// never by main.ts.
import { openDatabase } from './db/index.ts'
import { memoryMailer } from './mail.ts'

export const testAuthConfig = () => {
  return {
    db: openDatabase(':memory:').db,
    mailer: memoryMailer(),
    authSecret: 'test-secret-that-is-long-enough-for-better-auth',
    rateLimit: false,
  }
}
