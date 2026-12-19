// Cutover (M5) configuration check. Runs only against an API started with the default (production-like) settings
// plus Features__ApiV1=false, to prove both switches: no legacy UI, no v1 API, Angular + v2 still served.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_URL, call } from './helpers.mjs';

const skip = process.env.CUTOVER_SCENARIO === '1' ? false : 'needs an API started with Features__ApiV1=false and default LegacyUi settings';

test('legacy UI is not served by default after cutover', { skip }, async () => {
  const r = await fetch(`${BASE_URL}/legacy/`);
  assert.equal(r.status, 404);
});

test('v1 API answers 404 when Features:ApiV1 is false', { skip }, async () => {
  assert.equal((await call('GET', '/api/clients')).status, 404);
  assert.equal((await call('POST', '/api/appointments/1/cancel')).status, 404);
});

test('v2 API, health check and the Angular app are still served', { skip }, async () => {
  assert.equal((await call('GET', '/api/v2/clients')).status, 200);
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(await health.text(), 'Healthy');
  const page = await fetch(`${BASE_URL}/appointments?date=2031-03-10`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<app-root>/);
});
