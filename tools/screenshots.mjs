// Before/after screenshots for the README. Needs the .NET host running with the legacy UI switched on:
//   LegacyUi__Enabled=true ASPNETCORE_ENVIRONMENT=Testing dotnet run --project modern/ClinicDesk.Api -c Release --no-launch-profile -- --urls http://127.0.0.1:5200
// Usage: node tools/screenshots.mjs [baseUrl]   -> docs/screenshots/*.png
import { chromium } from '@playwright/test';
import { join } from 'node:path';
import { ROOT } from './metrics/common.mjs';

const BASE = (process.argv[2] ?? 'http://127.0.0.1:5200').replace(/\/$/, '');
const DAY = '2031-03-17';
const OUT = join(ROOT, 'docs/screenshots');
const api = (method, path, body) => fetch(BASE + path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) }).then((r) => r.json());

// A realistic day, the same for both UIs (booked through the v2 API).
for (const a of await api('GET', `/api/v2/appointments?date=${DAY}`)) if (a.status === 'booked') await api('POST', `/api/v2/appointments/${a.id}/cancel`);
const plan = [
  [1, 'Dr. Amara Reyes', '09:00', 30, 'Annual check-up'], [4, 'Dr. Amara Reyes', '09:30', 30, 'Follow-up'], [3, 'Dr. Amara Reyes', '11:00', 45, 'Blood test results'],
  [5, 'Dr. Jonas Lindqvist', '09:15', 45, 'Mole check'], [8, 'Dr. Jonas Lindqvist', '10:30', 30, 'Physio referral'], [6, 'Dr. Jonas Lindqvist', '12:00', 60, 'Back pain review'],
  [2, 'Dr. Mei Tanaka', '08:30', 15, 'Vaccination'], [7, 'Dr. Mei Tanaka', '10:00', 30, 'Travel advice'], [1, 'Dr. Mei Tanaka', '11:30', 30, 'Prescription'],
];
for (const [clientId, doctor, time, durationMinutes, reason] of plan) await api('POST', '/api/v2/appointments', { clientId, doctor, start: `${DAY}T${time}`, durationMinutes, reason });
const extra = await api('POST', '/api/v2/appointments', { clientId: 2, doctor: 'Dr. Amara Reyes', start: `${DAY}T13:00`, durationMinutes: 30, reason: 'Check-up' });
await api('POST', `/api/v2/appointments/${extra.id}/cancel`);

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const errors = [];
async function shot(name, url, { width = 1280, height = 800, scheme = 'light', act } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: scheme, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 409|favicon/.test(m.text() + m.location().url)) errors.push(`${name}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(BASE + url);
  await page.waitForLoadState('networkidle');
  if (act) await act(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  await page.close();
  console.log('saved', name);
}

await shot('before-appointments', `/legacy/#!/appointments?date=${DAY}`);
await shot('after-appointments', `/appointments?date=${DAY}`);
await shot('before-clients', '/legacy/#!/clients/1');
await shot('after-clients', '/clients/1');
await shot('before-double-booking', `/legacy/#!/appointments?date=${DAY}`, {
  act: async (p) => {
    await p.getByRole('button', { name: 'Book appointment' }).click();
    await p.locator('#bookClient option', { hasText: 'Grace Kim' }).waitFor({ state: 'attached' });
    await p.getByLabel('Client').selectOption({ label: 'Grace Kim' });
    await p.getByLabel('Time').selectOption({ label: '09:15' });
    await p.locator('#bookModal').getByRole('button', { name: 'Book', exact: true }).click();
    await p.locator('#bookModal .alert-danger').waitFor();
  },
});
await shot('after-double-booking', `/appointments?date=${DAY}`, {
  act: async (p) => {
    await p.getByRole('button', { name: 'New booking' }).click();
    const d = p.getByRole('dialog', { name: 'New booking' });
    await d.getByLabel('Client').locator('option', { hasText: 'Grace Kim' }).waitFor({ state: 'attached' });
    await d.getByLabel('Client').selectOption({ label: 'Grace Kim' });
    await d.getByLabel('Time').selectOption({ label: '09:15' });
    await d.getByRole('button', { name: 'Book appointment' }).click();
    await d.getByRole('alert').waitFor();
  },
});
await shot('after-appointments-dark', `/appointments?date=${DAY}`, { scheme: 'dark' });
await shot('after-phone', `/appointments?date=${DAY}`, { width: 390, height: 844 });
await browser.close();
if (errors.length) { console.error('console errors:', errors); process.exit(1); }
console.log('0 console errors');
