// Known defects that the migration must remove. Each test asserts the SAFE behaviour.
// On the legacy target they are marked `todo` (reported, expected to fail); on the modern API they are required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, LEGACY_TARGET } from './helpers.mjs';

const TODO = LEGACY_TARGET ? 'known legacy defect, removed during the migration' : false;

test('defect #1: search with SQL injection text returns no rows', { todo: TODO }, async () => {
  const r = await call('GET', '/api/clients?search=' + encodeURIComponent("' OR 1=1--"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, []);
});

test("defect #1: a name with an apostrophe (O'Brien) can be saved", { todo: TODO }, async () => {
  const r = await call('POST', '/api/clients', { FullName: "Siobhan O'Brien", Phone: '555-0120' });
  assert.equal(r.status, 201);
  assert.equal(r.json.FullName, "Siobhan O'Brien");
});
