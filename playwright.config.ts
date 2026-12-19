import { defineConfig, devices } from '@playwright/test';
import type { UiOptions } from './tests/e2e/fixtures';

// PW_CHROMIUM_PATH lets a machine without Playwright's own browser download use a local Chromium.
const launchOptions = process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};
const reuse = !process.env.CI;
const use = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions, trace: 'retain-on-failure' as const };

// E2E_PAGES=1: only the GitHub Pages build (run `node tools/pages/build.mjs` first).
const pagesBase = process.env.PAGES_BASE ?? '/clinicdesk-modernization/';
const pagesConfig = defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  workers: 1,
  reporter: [['list']],
  use,
  webServer: [{ command: 'node tools/pages/serve.mjs 4400', url: `http://127.0.0.1:4400${pagesBase}`, reuseExistingServer: reuse }],
  projects: [{ name: 'pages', testMatch: /pages\.spec\.ts/, use: { baseURL: 'http://127.0.0.1:4400' } }],
});

// E2E_TARGET picks the back end that serves the UI(s): the legacy double (spec-derived) or the .NET host.
const target = process.env.E2E_TARGET ?? 'dotnet';
const servers = {
  double: { command: 'node --disable-warning=ExperimentalWarning tests/legacy-double/server.mjs 5100', url: 'http://127.0.0.1:5100/', env: {} },
  dotnet: {
    command: 'dotnet run --project modern/ClinicDesk.Api -c Release --no-launch-profile -- --urls http://127.0.0.1:5200',
    url: 'http://127.0.0.1:5200/',
    // LegacyUi__Enabled: after cutover the legacy UI is off by default; the legacy-ui project checks the rollback path.
    env: { ASPNETCORE_ENVIRONMENT: 'Testing', LegacyUi__Enabled: 'true' },
  },
} as const;
const server = servers[target as keyof typeof servers];
if (!server) throw new Error(`unknown E2E_TARGET ${target}`);

const appConfig = defineConfig<UiOptions>({
  testDir: 'tests/e2e',
  testIgnore: [/pages\.spec\.ts/],
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use,
  webServer: [
    { command: 'node tools/serve-static.mjs legacy/ClinicDesk.Web 4300', url: 'http://127.0.0.1:4300/', reuseExistingServer: reuse },
    { command: server.command, url: server.url, env: server.env, reuseExistingServer: reuse, timeout: 120_000 },
  ],
  projects: [
    { name: 'smoke', testMatch: /smoke\.spec\.ts/, use: { baseURL: 'http://127.0.0.1:4300/' } },
    // On the .NET host the legacy UI lives at /legacy/ since M4; the legacy double still serves it at /.
    { name: 'legacy-ui', testMatch: /scenarios\.spec\.ts/, use: { baseURL: server.url, uiKind: 'legacy', uiRoot: target === 'dotnet' ? '/legacy/' : '/', day: '2031-03-12' } },
    ...(target === 'dotnet'
      ? [{ name: 'modern-ui', testMatch: /scenarios\.spec\.ts/, use: { baseURL: server.url, uiKind: 'modern' as const, day: '2031-03-13' } }]
      : []),
  ],
});

export default process.env.E2E_PAGES ? pagesConfig : appConfig;
