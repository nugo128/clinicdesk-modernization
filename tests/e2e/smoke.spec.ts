import { test, expect } from '@playwright/test';

// M0 check: the legacy AngularJS UI boots from plain static files (no back end yet, so data calls fail).
test('legacy UI boots from a static server', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'ClinicDesk' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Clients/ })).toBeVisible();
  await page.screenshot({ path: 'artifacts/screenshots/m0-legacy-static.png' });
});
