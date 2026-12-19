// Characterization: the double-booking rule (problems #2 and #3).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, clearDay, book, DAY } from './helpers.mjs';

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

// @legacy-behaviour: problem #3. The check uses <= / >=, so a slot that starts exactly when another ends clashes.
test('@legacy-behaviour back-to-back booking (10:30 after 10:00-10:30) is rejected with 409', async () => {
  const r = await book(day, '10:30');
  assert.equal(r.status, 409);
});
