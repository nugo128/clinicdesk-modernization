// Problem #4 (local time). Runs only against an API started for this scenario:
//   TZ=UTC  Clinic__TimeZone=Asia/Tbilisi  Clinic__FixedNow=2031-03-09T22:30:00Z
// The server's own clock says 2031-03-09 22:30 (UTC); at the clinic (UTC+4) it is already 2031-03-10 02:30.
// The legacy app used DateTime.Now, so it would show the wrong "today" and accept bookings that are in the past.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call } from './helpers.mjs';

const skip = process.env.CLINIC_TZ_SCENARIO === '1' ? false : 'needs an API started with the clinic-time scenario settings';

test('"today" is the clinic\'s day, not the server\'s UTC day', { skip }, async () => {
  const r = await call('GET', '/api/appointments');
  assert.equal(r.status, 200);
  assert.ok(r.json.length > 0, 'seeded appointments are on the clinic\'s today');
  assert.ok(r.json.every((a) => a.Start.startsWith('2031-03-10')), r.text);
});

test('01:00 clinic time is already in the past at 02:30 clinic time', { skip }, async () => {
  const r = await call('POST', '/api/appointments', { ClientId: 1, Doctor: 'Dr. Mei Tanaka', Start: '2031-03-10T01:00:00', DurationMinutes: 15, Reason: 'tz' });
  assert.equal(r.status, 400);
  assert.equal(r.text, '{"Message":"Cannot book in the past."}');
});

test('a clinic wall-clock time round-trips unchanged', { skip }, async () => {
  const r = await call('POST', '/api/appointments', { ClientId: 1, Doctor: 'Dr. Mei Tanaka', Start: '2031-03-10T03:00:00', DurationMinutes: 15, Reason: 'tz' });
  assert.equal(r.status, 201);
  assert.equal(r.json.Start, '2031-03-10T03:00:00');
  assert.equal(r.json.End, '2031-03-10T03:15:00');
});
