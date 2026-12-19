import { test as base, expect, type ConsoleMessage } from '@playwright/test';
import type { ClinicUi } from './pages/clinic-ui';
import { LegacyUi } from './pages/legacy-ui';
import { ModernUi } from './pages/modern-ui';

export interface UiOptions {
  uiKind: 'legacy' | 'modern';
  uiRoot: string;          // path the UI is served from, e.g. '/' or '/legacy/'
  day: string;             // a fixed future day owned by this project
}

// Console errors fail the test. The only allowed one is the browser's own log line for an expected HTTP error
// (e.g. the 409 when a double booking is rejected), which tests opt into with `allowHttpErrors`.
export const test = base.extend<UiOptions & { ui: ClinicUi; allowHttpErrors: number[] }>({
  uiKind: ['legacy', { option: true }],
  uiRoot: ['/', { option: true }],
  day: ['2031-03-12', { option: true }],
  allowHttpErrors: [[], { option: true }],
  ui: async ({ page, uiKind, uiRoot, allowHttpErrors }, use) => {
    const errors: string[] = [];
    const onConsole = (m: ConsoleMessage) => {
      if (m.type() !== 'error') return;
      if (m.location().url.endsWith('/favicon.ico')) return;   // the browser asks for it; the legacy app never had one
      const http = /status of (\d{3})/.exec(m.text());
      if (http && allowHttpErrors.includes(Number(http[1]))) return;
      errors.push(m.text());
    };
    page.on('console', onConsole);
    page.on('pageerror', (e) => errors.push(e.message));
    await use(uiKind === 'legacy' ? new LegacyUi(page, uiRoot) : new ModernUi(page));
    expect(errors, 'console errors').toEqual([]);
  }
});
export { expect };
