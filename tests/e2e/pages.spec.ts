import { test, expect, type ConsoleMessage } from '@playwright/test';

// The GitHub Pages build (node tools/pages/build.mjs): both UIs side by side on the in-browser mock API.
test('pages demo: both UIs load, share the mock data and show no console errors', async ({ page }) => {
  const errors: string[] = [];
  const onConsole = (m: ConsoleMessage) => {
    if (m.type() === 'error' && !/status of 409/.test(m.text())) errors.push(m.text());
  };
  page.on('console', onConsole);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.PAGES_BASE ?? '/clinicdesk-modernization/');
  await page.evaluate(() => localStorage.removeItem('clinicdesk-demo-v1'));
  await page.reload();
  await expect(page.getByRole('heading', { name: /before and after/ })).toBeVisible();

  const legacy = page.frameLocator('iframe[title^="Before"]');
  const modern = page.frameLocator('iframe[title^="After"]');
  await expect(legacy.getByRole('heading', { name: /Appointments/ })).toBeVisible();
  await expect(legacy.locator('table.table-appointments tbody tr').filter({ hasText: 'Amelia Hart' })).toBeVisible();
  await expect(modern.locator('[data-testid="appt"]').filter({ hasText: 'Amelia Hart' }).first()).toBeVisible();
  await expect(modern.getByText('Demo · in-browser mock API, no server')).toBeVisible();
  await expect(legacy.getByText('Demo · in-browser mock API, no server')).toBeVisible();

  // Book in the modern pane on tomorrow, then see it in the legacy pane.
  // local calendar date (toISOString would give the UTC date, which is "today" near midnight in UTC+ zones)
  const tomorrow = await page.evaluate(() => {
    const d = new Date(); d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  await modern.getByLabel('Day', { exact: true }).fill(tomorrow);
  await modern.getByLabel('Day', { exact: true }).dispatchEvent('change');
  await expect(modern.locator('.summary')).toHaveAttribute('data-day', tomorrow);
  await modern.getByRole('button', { name: 'New booking' }).click();
  const dialog = modern.getByRole('dialog', { name: 'New booking' });
  await dialog.getByLabel('Client').selectOption({ label: 'Noah Brennan' });
  await dialog.getByLabel('Time').selectOption({ label: '16:00' });
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await expect(modern.locator('[data-testid="appt"][data-start="16:00"]').filter({ hasText: 'Noah Brennan' })).toBeVisible();

  await legacy.getByLabel('Day').fill(tomorrow);
  await legacy.getByRole('button', { name: 'Show' }).click();
  await expect(legacy.locator('table.table-appointments tbody tr').filter({ hasText: 'Noah Brennan' }).filter({ hasText: '16:00 - 16:30' })).toHaveCount(1);
  expect(errors).toEqual([]);
});
