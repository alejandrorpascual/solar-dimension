import { defineConfig, devices } from '@playwright/test'
import { PHONE } from './e2e/phone'
import { BUDGET_DAILY_READS, BUDGET_PORT, DOWN_DATABASE_URL, DOWN_PORT, E2E_ADMIN, E2E_DAILY_READS, E2E_PORT as PORT } from './e2e/servers'
import { loadTestEnv } from './e2e/test-env'

loadTestEnv()

// Only the CI shards receive the build from this run. Even then, start fresh servers with the checked test env.
const build = process.env.CI && process.env.E2E_PREBUILT === '1' ? '' : 'npm run build && '

const GOOGLE_TEST_CLIENT_ID = 'e2e-google-client-id'
/**
 * The stubbed model answers in a moment, and the page asks about a quote being read this often (3 s in production,
 * where a read takes about 30 s), so a test waits a moment for a read instead of a full poll. A test that acts while a
 * quote is still being read uploads it with slowQuotePdf(), which the stub takes SLOW_READ_MS over.
 */
const STUB_READ_MS = 200
const POLL_MS = 400

/**
 * Auth only trusts its own origin, so it has to follow the port. Dummy Google credentials turn the Google button on;
 * tests stop at Google's URL, and inline vars win over anything in .env.local.
 */
const serverEnv = (port: number, dailyReads: number) => [
  `PORT=${port}`, `BETTER_AUTH_URL=http://localhost:${port}`,
  `GOOGLE_CLIENT_ID=${GOOGLE_TEST_CLIENT_ID}`, 'GOOGLE_CLIENT_SECRET=e2e-google-client-secret', `ADMIN_EMAILS=${E2E_ADMIN.email}`,
  'QUOTES_STORAGE=local', 'QUOTES_LOCAL_DIR=.data/e2e-quotes', 'QUOTES_MODEL_STUB=1', `QUOTES_STUB_DELAY_MS=${STUB_READ_MS}`,
  `QUOTES_POLL_MS=${POLL_MS}`, `QUOTES_DAILY_READS=${dailyReads}`, `HOUSE_DAILY_TURNS=${dailyReads}`,
  'CATALOG_API_TOKEN=e2e-catalog-token-0123456789abcdef0123456789abcdef',
].join(' ')

export default defineConfig({
  testDir: './e2e',
  // Each test makes its own account, project and catalog rows, so tests of one file can run at once (admin.spec.ts,
  // whose tests share one account, opts out). Without this a long file runs on one worker while the others sit idle.
  fullyParallel: true,
  timeout: 30_000,
  // In CI a test that fails once runs again, and the run's summary names every test that needed it (the github
  // reporter): a flaky test stays visible without failing the run. Locally a failure is a failure.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  // A `test.only` left in a commit would skip the rest of the suite and still pass.
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Only the tests declared with PHONE: running every test here too doubled the suite's time, mostly on tests whose
    // checks no viewport changes.
    { name: 'phone', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' }, grep: new RegExp(PHONE.tag) },
  ],
  // Never reuse a running server: its database is whatever it started with, which loadTestEnv() can't check. A dev
  // server on the port makes the run fail ("already used") instead; set E2E_PORT to run beside it.
  webServer: [
    {
      command: `${build}${serverEnv(PORT, E2E_DAILY_READS)} npm run start`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // The same build, started once the first server is up (Playwright starts them in order), with a spent budget.
      command: `${serverEnv(BUDGET_PORT, BUDGET_DAILY_READS)} npm run start`,
      url: `http://localhost:${BUDGET_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // The same build again, on a database it cannot reach (DOWN_PORT in e2e/servers.ts).
      command: `${serverEnv(DOWN_PORT, E2E_DAILY_READS)} DATABASE_URL=${DOWN_DATABASE_URL} npm run start`,
      url: `http://localhost:${DOWN_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
