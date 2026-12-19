// Characterization: the double-booking rule (problems #2 and #3).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, clearDay, book, DAY, LEGACY_TARGET } from './helpers.mjs';

const day = DAY.rules;
before(() => clearDay(day));

test('overlapping booking for the same doctor is 409 with a Message', async () => {
  assert.equal((await book(day, '10:00')).status, 201);
  const r = await book(day, '10:15');
  assert.equal(r.status, 409);
  assert.equal(r.text, '{"Message":"This time slot is already booked."}');
});

test('a booking that contains an existing one is 409', async () => {
  const r = await book(day, '09:45', { DurationMinutes: 60 });
  assert.equal(r.status, 409);
});

test('the same time with another doctor is allowed', async () => {
  const r = await book(day, '10:00', { Doctor: 'Dr. Amara Reyes' });
  assert.equal(r.status, 201);
});

test('a cancelled slot can be booked again', async () => {
  const first = await book(day, '13:00');
  await call('POST', `/api/appointments/${first.json.Id}/cancel`);
  const again = await book(day, '13:00');
  assert.equal(again.status, 201);
});

// behaviour change BC-2 (problem #3, docs/RISKS.md#3): legacy used <= / >=, so a slot starting exactly when another
// ends was rejected. Ranges are now half-open [start, end).
test('@behaviour-change back-to-back booking (10:30 after 10:00-10:30): legacy 409, now 201', async () => {
  const r = await book(day, '10:30');
  assert.equal(r.status, LEGACY_TARGET ? 409 : 201, r.text);
});

test('a booking ending exactly when another starts (09:30-10:00 before 10:00) follows the same rule', async () => {
  const r = await book(day, '09:30');
  assert.equal(r.status, LEGACY_TARGET ? 409 : 201, r.text);
});
