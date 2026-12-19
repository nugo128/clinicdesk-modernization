// Characterization: /api/appointments (v1 contract). Golden fixtures were recorded from the legacy double.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, normalize, matchesFixture, clearDay, book, DAY, V1_DATE, LEGACY_TARGET, assertValidationProblem } from './helpers.mjs';

const day = DAY.contract;
before(() => clearDay(day));

test('POST /api/appointments books a slot: 201 with the joined client name (fixture)', async () => {
  const r = await book(day, '09:00', { ClientId: 1, Doctor: 'Dr. Amara Reyes', Reason: 'Annual check-up' });
  assert.equal(r.status, 201);
  assert.deepEqual(Object.keys(r.json), ['Id', 'ClientId', 'ClientName', 'Doctor', 'Start', 'End', 'Reason', 'Status', 'CreatedAt']);
  for (const k of ['Start', 'End', 'CreatedAt']) assert.match(r.json[k], V1_DATE);
  matchesFixture('appointment-booked', normalize(r.text));
});

test('GET /api/appointments?date= lists the day ordered by start, cancelled rows included', async () => {
  const late = await book(day, '15:00', { Doctor: 'Dr. Jonas Lindqvist' });
  const early = await book(day, '08:00', { Doctor: 'Dr. Jonas Lindqvist' });
  await call('POST', `/api/appointments/${late.json.Id}/cancel`);
  const r = await call('GET', `/api/appointments?date=${day}`);
  assert.equal(r.status, 200);
  const starts = r.json.map((a) => a.Start);
  assert.deepEqual(starts, [...starts].sort());
  assert.ok(r.json.every((a) => a.Start.startsWith(day)));
  assert.ok(r.json.some((a) => a.Id === early.json.Id && a.Status === 'Booked'));
  assert.ok(r.json.some((a) => a.Id === late.json.Id && a.Status === 'Cancelled'));
});

test('GET /api/appointments for an empty day returns []', async () => {
  const r = await call('GET', '/api/appointments?date=2031-01-05');
  assert.equal(r.status, 200);
  assert.equal(r.text, '[]');
});

test('POST /api/appointments/{id}/cancel returns the row with Status Cancelled (fixture)', async () => {
  const b = await book(day, '11:00', { ClientId: 3, Doctor: 'Dr. Amara Reyes', Reason: 'Blood test results' });
  const r = await call('POST', `/api/appointments/${b.json.Id}/cancel`);
  assert.equal(r.status, 200);
  assert.equal(r.json.Status, 'Cancelled');
  matchesFixture('appointment-cancelled', normalize(r.text));
});

test('POST /api/appointments/{id}/cancel twice is still 200', async () => {
  const b = await book(day, '12:00', { Doctor: 'Dr. Amara Reyes' });
  await call('POST', `/api/appointments/${b.json.Id}/cancel`);
  const r = await call('POST', `/api/appointments/${b.json.Id}/cancel`);
  assert.equal(r.status, 200);
});

test('POST /api/appointments/{id}/cancel unknown id is 404 with an empty body', async () => {
  const r = await call('POST', '/api/appointments/999999/cancel');
  assert.equal(r.status, 404);
  assert.equal(r.text, '');
});

test('POST /api/appointments with DurationMinutes 0 is 400 with a Message', async () => {
  const r = await book(day, '16:00', { DurationMinutes: 0 });
  assert.equal(r.status, 400);
  assert.equal(r.text, '{"Message":"Duration must be positive."}');
});

test('POST /api/appointments in the past is 400 with a Message', async () => {
  const r = await book('2020-01-06', '10:00');
  assert.equal(r.status, 400);
  assert.equal(r.text, '{"Message":"Cannot book in the past."}');
});

// behaviour change BC-1 (docs/RISKS.md#3): a bad date was a 500 (DateTime.Parse threw), now a 400 ProblemDetails.
test('@behaviour-change GET /api/appointments?date=not-a-date: legacy 500, now 400 ProblemDetails', async () => {
  const r = await call('GET', '/api/appointments?date=not-a-date');
  if (LEGACY_TARGET) {
    assert.equal(r.status, 500);
    assert.equal(r.text, '{"Message":"An error has occurred."}');
  } else assertValidationProblem(r, 'date');
});

test('@behaviour-change POST /api/appointments for an unknown client: legacy 500, now 400 ProblemDetails', async () => {
  const r = await book(day, '17:00', { ClientId: 999999 });
  if (LEGACY_TARGET) {
    assert.equal(r.status, 500);
    assert.equal(r.text, '{"Message":"An error has occurred."}');
  } else assertValidationProblem(r, 'ClientId');
});
