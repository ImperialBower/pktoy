import { defineConfig, devices } from '@playwright/test';
import type { LabOptions } from './tests/lab';

// Not 8080: `make serve` keeps that one, and serves only www/.
const PORT = 8081;
const SITE = `http://localhost:${PORT}`;
const MATH = '**/math.spec.ts';
const CONTRACT = '**/contract.spec.ts';
const LAB_SPECS = { testIgnore: [MATH, CONTRACT] };

export default defineConfig<LabOptions>({
  testDir: './tests',
  fullyParallel: true,

  // Fail the build on CI if tests are accidentally skipped with test.only.
  forbidOnly: !!process.env.CI,

  // Retry once on CI to reduce false negatives from WASM load timing.
  retries: process.env.CI ? 1 : 0,

  // Single worker on CI; auto-detect locally.
  workers: process.env.CI ? 1 : undefined,

  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['html', { open: 'never' }]],

  use: {
    baseURL: SITE,
    // Capture a trace on the first retry so failures are diagnosable.
    trace: 'on-first-retry',
  },

  projects: [
    // The trainer's specs, against two targets. LAB.md says what a target must do.
    { name: 'page', ...LAB_SPECS, use: { ...devices['Desktop Chrome'], target: 'page' } },
    { name: 'embedded', ...LAB_SPECS, use: { ...devices['Desktop Chrome'], target: 'embedded' } },
    // The math page is not a lab: its spec knows its own page.
    { name: 'math', testMatch: MATH, use: { ...devices['Desktop Chrome'] } },
    // Reads files only; opens no browser.
    { name: 'contract', testMatch: CONTRACT },
  ],

  webServer: {
    // Serve the whole repository, so the host page in tests/ can frame www/.
    // Only this machine can reach it. Run `make build` before testing.
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    cwd: __dirname,
    url: `${SITE}/www/`,
    // Never reuse one: it could belong to another page repository.
    reuseExistingServer: false,
    timeout: 10_000,
  },
});
