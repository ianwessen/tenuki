import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173'
const serverUrl = 'http://localhost:3001'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts', // keeps these apart from the Vitest tests
  forbidOnly: !!process.env.CI,
  // The tests that use the test server share it, and each empties it first, so one file runs at a time.
  workers: 1,
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: [
    {
      // A production build, so that a running dev server does not get in the way.
      command: `VITE_SERVER_URL=${serverUrl} npm run build && npm run preview -- --port 4173 --strictPort`,
      url,
    },
    {
      // The server, with a clock the tests can move. See apps/server/e2e/server.ts.
      command: `PORT=3001 ORIGINS=${url} node ../server/e2e/server.ts`,
      url: `${serverUrl}/__test/ready`,
    },
  ],
})
