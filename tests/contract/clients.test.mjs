// Characterization: /api/clients (v1 contract). Golden fixtures were recorded from the legacy double.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, normalize, matchesFixture, V1_DATE, LEGACY_TARGET, assertValidationProblem } from './helpers.mjs';

test('GET /api/clients returns JSON sorted by FullName with PascalCase keys', async () => {
  const r = await call('GET', '/api/clients');
  assert.equal(r.status, 200);
  assert.match(r.type, /^application\/json; charset=utf-8/i);
  const names = r.json.map((c) => c.FullName);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  assert.deepEqual(Object.keys(r.json[0]), ['Id', 'FullName', 'Phone', 'Email', 'DateOfBirth', 'CreatedAt']);
  assert.ok(r.json.length >= 8);
});

test('GET /api/clients?search= matches name, case-insensitive (fixture)', async () => {
  const r = await call('GET', '/api/clients?search=hart');
  assert.equal(r.status, 200);
  matchesFixture('clients-search-hart', r.text);
});

test('GET /api/clients?search= matches phone (fixture)', async () => {
  const r = await call('GET', '/api/clients?search=555-0105');
  matchesFixture('clients-search-phone', r.text);
});

test('GET /api/clients?search= with no match returns []', async () => {
  const r = await call('GET', '/api/clients?search=zzz-nobody');
  assert.equal(r.status, 200);
  assert.equal(r.text, '[]');
});

test('GET /api/clients/{id} returns one client, nulls included (fixture)', async () => {
  const r = await call('GET', '/api/clients/3');
  assert.equal(r.status, 200);
  matchesFixture('client-3', r.text);
});

test('GET /api/clients/{id} unknown id is 404 with an empty body', async () => {
  const r = await call('GET', '/api/clients/999999');
  assert.equal(r.status, 404);
  assert.equal(r.text, '');
});

test('POST /api/clients creates a client: 201 and the stored row (fixture)', async () => {
  const r = await call('POST', '/api/clients', { FullName: '  Ruth Contract  ', Phone: '+1 555 0110', Email: 'ruth@example.com', DateOfBirth: '1990-05-06' });
  assert.equal(r.status, 201);
  assert.match(r.json.CreatedAt, V1_DATE);
  matchesFixture('client-created', normalize(r.text));
  const back = await call('GET', `/api/clients/${r.json.Id}`);
  assert.equal(back.text, r.text);
});

test('POST /api/clients without email or birth date stores nulls', async () => {
  const r = await call('POST', '/api/clients', { FullName: 'Omar Minimal', Phone: '555-0111' });
  assert.equal(r.status, 201);
  assert.equal(r.json.Email, null);
  assert.equal(r.json.DateOfBirth, null);
});

test('PUT /api/clients/{id} updates and returns the row', async () => {
  const created = await call('POST', '/api/clients', { FullName: 'Pia Before', Phone: '555-0112' });
  const r = await call('PUT', `/api/clients/${created.json.Id}`, { Id: created.json.Id, FullName: 'Pia After', Phone: '555-0113', Email: 'pia@example.com', DateOfBirth: '1999-09-09' });
  assert.equal(r.status, 200);
  assert.equal(r.json.FullName, 'Pia After');
  assert.equal(r.json.DateOfBirth, '1999-09-09T00:00:00');
  assert.equal(r.json.CreatedAt, created.json.CreatedAt);
  matchesFixture('client-updated', normalize(r.text));
});

test('PUT /api/clients/{id} unknown id is 404 with an empty body', async () => {
  const r = await call('PUT', '/api/clients/999999', { FullName: 'Nobody', Phone: '1' });
  assert.equal(r.status, 404);
  assert.equal(r.text, '');
});

// behaviour change BC-1 (problem #6, docs/RISKS.md#3): legacy answered 500, the migrated API answers 400 ProblemDetails.
test('@behaviour-change POST /api/clients with an empty name: legacy 500, now 400 ProblemDetails', async () => {
  const r = await call('POST', '/api/clients', { FullName: '', Phone: '555-0199' });
  if (LEGACY_TARGET) {
    assert.equal(r.status, 500);
    assert.equal(r.text, '{"Message":"An error has occurred."}');
  } else assertValidationProblem(r, 'FullName');
});

test('@behaviour-change POST /api/clients without a name: legacy 500, now 400 ProblemDetails', async () => {
  const r = await call('POST', '/api/clients', { Phone: '555-0199' });
  if (LEGACY_TARGET) {
    assert.equal(r.status, 500);
    assert.equal(r.text, '{"Message":"An error has occurred."}');
  } else assertValidationProblem(r, 'FullName');
});
