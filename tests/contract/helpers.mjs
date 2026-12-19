// Shared helpers for the HTTP characterization (contract) suite.
// BASE_URL picks the back end: the legacy double, the real legacy app on IIS Express, or the .NET 10 API.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

// CONTRACT_TARGET=legacy: assert the legacy behaviour for the deliberate behaviour changes (see docs/RISKS.md#3).
export const LEGACY_TARGET = process.env.CONTRACT_TARGET === 'legacy';

export const BASE_URL = (process.env.BASE_URL ?? 'http://127.0.0.1:5100').replace(/\/$/, '');
const RECORD = process.env.RECORD_FIXTURES === '1';
const fixtureDir = new URL('./fixtures/', import.meta.url);

// Fixed future days so "Cannot book in the past" never interferes. Each file owns its own day.
export const DAY = { contract: '2031-03-10', rules: '2031-03-11', defects: '2031-03-14' };

export async function call(method, path, body) {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
  return { status: res.status, type: res.headers.get('content-type') ?? '', text, json };
}

// Volatile values (new ids, server timestamps) are replaced in the RAW text, so the rest is compared byte for byte.
export function normalize(text, { ids = true } = {}) {
  let out = text.replace(/"CreatedAt":"[^"]*"/g, '"CreatedAt":"<now>"');
  if (ids) out = out.replace(/"Id":\d+/g, '"Id":"<id>"');
  return out;
}

export function matchesFixture(name, text) {
  const file = new URL(name + '.json', fixtureDir);
  if (RECORD) { writeFileSync(file, text + '\n'); return; }
  assert.ok(existsSync(file), `fixture ${name}.json is missing (record it against the legacy double with RECORD_FIXTURES=1)`);
  assert.equal(text, readFileSync(file, 'utf8').replace(/\n$/, ''), `response differs from fixtures/${name}.json`);
}

// ProblemDetails validation response (behaviour change BC-1).
export function assertValidationProblem(r, field) {
  assert.equal(r.status, 400, r.text);
  assert.match(r.type, /^application\/problem\+json/);
  assert.equal(r.json.status, 400);
  assert.ok(r.json.errors?.[field], `errors.${field} in ${r.text}`);
}

// v1 date format: yyyy-MM-ddTHH:mm:ss, no fraction, no offset.
export const V1_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

// Start each file from a clean day: cancel whatever is still booked on it (keeps re-runs independent).
export async function clearDay(day) {
  const { json } = await call('GET', `/api/appointments?date=${day}`);
  for (const a of json ?? []) if (a.Status === 'Booked') await call('POST', `/api/appointments/${a.Id}/cancel`);
}

export async function book(day, time, overrides = {}) {
  return call('POST', '/api/appointments', {
    ClientId: 2, Doctor: 'Dr. Mei Tanaka', Start: `${day}T${time}:00`, DurationMinutes: 30, Reason: 'Contract test', ...overrides
  });
}
