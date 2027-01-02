import { defineConfig, devices } from '@playwright/test';
import type { LabOptions } from './tests/leduc/lab';

// The whole repository is served, on a port of its own, so that a test can
// also reach pages that are not part of the site.
const PORT = 8081;
const SITE = `http://localhost:${PORT}`;

// Leduc's trainer specs run twice: on its own page, and in a frame inside
// another page. Its other four specs do not use the lab (tests/leduc/LAB.md).
const LEDUC = `${SITE}/www/leduc/`;
const LEDUC_LAB = { testDir: './tests/leduc', testIgnore: ['**/math.spec.ts', '**/methods.spec.ts', '**/walks.spec.ts', '**/contract.spec.ts'] };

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
    // Capture a trace on the first retry so failures are diagnosable.
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'site',
      testDir: './tests/site',
      testIgnore: '**/look.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/` },
    },
    // Only on request, and only on one computer: see tests/site/look.spec.ts.
    ...(process.env.LOOK
      ? [{
          name: 'look',
          testDir: './tests/site',
          testMatch: '**/look.spec.ts',
          snapshotDir: './.look',
          use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/` },
        }]
      : []),
    {
      name: 'cycle',
      testDir: './tests/cycle',
      use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/cycle/` },
    },
    { name: 'kuhn', testDir: './tests/kuhn', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/kuhn/` } },
    { name: 'mental', testDir: './tests/mental', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}/www/mental/` } },
    { name: 'leduc-page', ...LEDUC_LAB, use: { ...devices['Desktop Chrome'], baseURL: LEDUC, target: 'page' } },
    { name: 'leduc-embedded', ...LEDUC_LAB, use: { ...devices['Desktop Chrome'], baseURL: LEDUC, target: 'embedded' } },
    { name: 'leduc-math', testDir: './tests/leduc', testMatch: '**/math.spec.ts', use: { ...devices['Desktop Chrome'], baseURL: LEDUC } },
    { name: 'leduc-methods', testDir: './tests/leduc', testMatch: '**/methods.spec.ts', use: { ...devices['Desktop Chrome'], baseURL: LEDUC } },
    { name: 'leduc-walks', testDir: './tests/leduc', testMatch: '**/walks.spec.ts', use: { ...devices['Desktop Chrome'], baseURL: LEDUC } },
    { name: 'leduc-contract', testDir: './tests/leduc', testMatch: '**/contract.spec.ts' },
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
