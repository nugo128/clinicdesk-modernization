import { defineConfig, devices } from '@playwright/test';

// PW_CHROMIUM_PATH lets a machine without Playwright's own browser download use a local Chromium.
const launchOptions = process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions, trace: 'retain-on-failure' },
  webServer: [
    { command: 'node tools/serve-static.mjs legacy/ClinicDesk.Web 4300', url: 'http://127.0.0.1:4300/', reuseExistingServer: !process.env.CI }
  ],
  projects: [
    { name: 'smoke', testMatch: /smoke\.spec\.ts/, use: { baseURL: 'http://127.0.0.1:4300/' } }
  ]
});
