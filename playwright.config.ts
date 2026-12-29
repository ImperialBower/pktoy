import { defineConfig, devices } from '@playwright/test';

// The whole repository is served, on a port of its own, so that a test can
// also reach pages that are not part of the site.
const PORT = 8081;
const SITE = `http://localhost:${PORT}`;

export default defineConfig({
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
    // Capture a trace on the first retry so failures are diagnosable.
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'site',
      testDir: './tests/site',
      use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/` },
    },
    {
      name: 'cycle',
      testDir: './tests/cycle',
      use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/cycle/` },
    },
    // Uncomment to add browser coverage:
    // { name: 'firefox',  use: { ...devices['Desktop Firefox'] } },
    // { name: 'webkit',   use: { ...devices['Desktop Safari'] }  },
  ],

  webServer: {
    // Run `make build` before testing: this serves what is already built.
    command: `python3 tests/serve.py ${PORT}`,
    cwd: __dirname,
    url: `${SITE}/www/`,
    // Never test a server that was started for something else.
    reuseExistingServer: false,
    timeout: 10_000,
  },
});
