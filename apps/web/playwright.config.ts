import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4173'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts', // keeps these apart from the Vitest tests
  forbidOnly: !!process.env.CI,
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  // A production build, so that a running dev server does not get in the way.
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url },
})
