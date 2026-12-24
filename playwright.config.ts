import { defineConfig, devices } from '@playwright/test'

// The browser suite runs against PRODUCTION builds that read made-up content from
// tests/fixtures (CONTENT_SOURCE=fixture). Nothing here may reach a real Sanity dataset:
//  - the Sanity settings below are dummies (the project id does not exist),
//  - tests/e2e/block-network.mjs refuses every connection that leaves this computer.
// Port 3100 serves the full fixture; port 3101 serves a "sparse" fixture (one job, no
// projects, no more, no resume) from its own build folder, for the missing-content tests.
export const FULL = 'http://localhost:3100'
export const SPARSE = 'http://localhost:3101'
// Port 3103 serves a fixture whose More has only the commits chart (its own build folder), for the
// test that the section and its band still show.
export const COMMITS_ONLY = 'http://localhost:3103'
// Each server is built with NEXT_PUBLIC_SITE_URL set to its own address, so canonical links, preview
// pictures and the sitemap point at it.
// Port 3102 serves `next dev` (own build folder) for the one test that needs development-only
// warnings: React reports hydration mismatches in words only in development.
export const DEV = 'http://localhost:3102'

const base = {
  CONTENT_SOURCE: 'fixture',
  NEXT_PUBLIC_SANITY_PROJECT_ID: 'e2edummy',
  NEXT_PUBLIC_SANITY_DATASET: 'development',
  SANITY_WEBHOOK_SECRET: 'e2e-dummy-secret',
  NEXT_TELEMETRY_DISABLED: '1',
  NODE_OPTIONS: '--no-deprecation --import ./tests/e2e/block-network.mjs',
}

// Optional: use an already-installed Chromium instead of the one Playwright expects
// (for example when only a neighbouring revision is on this computer).
const executablePath = process.env.PW_CHROMIUM_PATH || undefined

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  // One retry on CI, none here. The suite passes with no retries locally (3 workers), so a second
  // try only covers a rare slow runner; a test that needs it is reported as "flaky", not hidden:
  // the list reporter names every flaky test in its summary and github marks it in the run.
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  // On CI also an HTML report (playwright-report/), which checks.yml uploads only when the suite fails.
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  // A trace only for a test's retry (CI only, since only CI retries): it keeps the upload small, and a
  // test that fails twice has its trace in test-results/ and in the report.
  use: { baseURL: FULL, trace: 'on-first-retry', launchOptions: { executablePath } },
  projects: [
    {
      name: 'desktop',
      testIgnore: /hydration\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1440, height: 820 } },
    },
    {
      name: 'phone',
      testIgnore: /hydration\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'dev-hydration',
      testMatch: /hydration\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        baseURL: DEV,
        viewport: { width: 1440, height: 820 },
      },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npx next start -p 3100',
      url: FULL,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...base, NEXT_PUBLIC_SITE_URL: FULL },
    },
    {
      command: 'npm run build && npx next start -p 3101',
      url: SPARSE,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...base, NEXT_PUBLIC_SITE_URL: SPARSE, FIXTURE_VARIANT: 'sparse', NEXT_DIST_DIR: '.next-sparse' },
    },
    {
      command: 'npm run build && npx next start -p 3103',
      url: COMMITS_ONLY,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...base, NEXT_PUBLIC_SITE_URL: COMMITS_ONLY, FIXTURE_VARIANT: 'commits-only', NEXT_DIST_DIR: '.next-commits' },
    },
    {
      command: 'npx next dev -p 3102',
      url: DEV,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: { ...base, NEXT_PUBLIC_SITE_URL: DEV, NEXT_DIST_DIR: '.next-dev-e2e' },
    },
  ],
})
