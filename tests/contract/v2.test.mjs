// /api/v2: the new contract used by the Angular front end (does not exist on the legacy back end).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, LEGACY_TARGET } from './helpers.mjs';

const skip = LEGACY_TARGET ? 'v2 does not exist on the legacy back end' : false;
const day = '2031-03-15';
const ISO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?([+-]\d{2}:\d{2}|Z)$/;
const book = (time, extra = {}) => call('POST', '/api/v2/appointments', { clientId: 5, doctor: 'Dr. Jonas Lindqvist', start: `${day}T${time}`, durationMinutes: 30, reason: 'v2 test', ...extra });

before(async () => {
  if (skip) return;
  const { json } = await call('GET', `/api/v2/appointments?date=${day}`);
  for (const a of json) if (a.status === 'booked') await call('POST', `/api/v2/appointments/${a.id}/cancel`);
});

test('v2 clients: camelCase, ISO dates, date of birth as yyyy-MM-dd', { skip }, async () => {
  const r = await call('GET', '/api/v2/clients?search=hart');
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json[0]), ['id', 'fullName', 'phone', 'email', 'dateOfBirth', 'createdAt']);
  assert.equal(r.json[0].dateOfBirth, '1986-04-12');
  assert.match(r.json[0].createdAt, ISO_OFFSET);
});

test('v2 search treats SQL text as plain text', { skip }, async () => {
  const r = await call('GET', '/api/v2/clients?search=' + encodeURIComponent("' OR 1=1--"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, []);
});

test('v2 unknown client is a 404 ProblemDetails', { skip }, async () => {
  const r = await call('GET', '/api/v2/clients/999999');
  assert.equal(r.status, 404);
  assert.match(r.type, /application\/problem\+json/);
  assert.equal(r.json.status, 404);
});

test('v2 create client: 201 with Location; visible through v1 too', { skip }, async () => {
  const r = await call('POST', '/api/v2/clients', { fullName: 'Vera Two', phone: '+1 (555) 010-0130', email: 'vera@example.com', dateOfBirth: '1991-02-03' });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.fullName, 'Vera Two');
  const v1 = await call('GET', `/api/clients/${r.json.id}`);
  assert.equal(v1.json.FullName, 'Vera Two');
  assert.equal(v1.json.DateOfBirth, '1991-02-03T00:00:00');
});

test('v2 validation: phone required, email format, birth date not in the future', { skip }, async () => {
  const r = await call('POST', '/api/v2/clients', { fullName: 'Bad Input', phone: '', email: 'not-an-email', dateOfBirth: '2099-01-01' });
  assert.equal(r.status, 400);
  assert.match(r.type, /application\/problem\+json/);
  assert.deepEqual(Object.keys(r.json.errors).sort(), ['dateOfBirth', 'email', 'phone']);
});

test('v2 update client', { skip }, async () => {
  const c = await call('POST', '/api/v2/clients', { fullName: 'Una Update', phone: '555-0131' });
  const r = await call('PUT', `/api/v2/clients/${c.json.id}`, { fullName: 'Una Updated', phone: '555-0132', email: null, dateOfBirth: null });
  assert.equal(r.status, 200);
  assert.equal(r.json.fullName, 'Una Updated');
});

test('v2 clinic info and doctors', { skip }, async () => {
  const info = await call('GET', '/api/v2/clinic');
  assert.equal(info.status, 200);
  assert.match(info.json.today, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(info.json.timeZone);
  const docs = await call('GET', '/api/v2/doctors');
  assert.deepEqual(docs.json, ['Dr. Amara Reyes', 'Dr. Jonas Lindqvist', 'Dr. Mei Tanaka']);
});

test('v2 book with clinic wall-clock time: 201, start has the clinic offset, status "booked"', { skip }, async () => {
  const r = await book('10:00');
  assert.equal(r.status, 201, r.text);
  assert.match(r.json.start, ISO_OFFSET);
  assert.ok(r.json.start.startsWith(`${day}T10:00:00`));
  assert.equal(r.json.status, 'booked');
  assert.equal(r.json.clientName, 'Grace Kim');
});

test('v2 clash is a 409 ProblemDetails that names the doctor and times', { skip }, async () => {
  const r = await book('10:15');
  assert.equal(r.status, 409);
  assert.match(r.type, /application\/problem\+json/);
  assert.match(r.json.detail, /Dr\. Jonas Lindqvist already has an appointment from 10:00 to 10:30/);
});

test('v2 back-to-back booking is allowed', { skip }, async () => {
  assert.equal((await book('10:30')).status, 201);
});

test('v2 rejects unknown doctor, past time, bad duration, unknown client', { skip }, async () => {
  assert.ok((await book('12:00', { doctor: 'Dr. Nobody' })).json.errors.doctor);
  assert.ok((await book('12:00', { start: '2020-01-06T10:00' })).json.errors.start);
  assert.ok((await book('12:00', { durationMinutes: 0 })).json.errors.durationMinutes);
  assert.ok((await book('12:00', { clientId: 999999 })).json.errors.clientId);
  assert.ok((await book('12:00', { start: 'tomorrow' })).json.errors.start);
});

test('v2 day list is ordered and cancel returns status "cancelled"', { skip }, async () => {
  const b = await book('08:00');
  const list = await call('GET', `/api/v2/appointments?date=${day}`);
  const starts = list.json.map((a) => a.start);
  assert.deepEqual(starts, [...starts].sort());
  const c = await call('POST', `/api/v2/appointments/${b.json.id}/cancel`);
  assert.equal(c.status, 200);
  assert.equal(c.json.status, 'cancelled');
  assert.equal((await call('POST', '/api/v2/appointments/999999/cancel')).status, 404);
});
