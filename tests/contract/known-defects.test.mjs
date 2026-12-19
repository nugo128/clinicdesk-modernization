// Known defects that the migration must remove. Each test asserts the SAFE behaviour.
// They are marked `todo` while the defect may still exist, so they are reported but do not fail the run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call } from './helpers.mjs';

const TODO = process.env.DEFECTS_FIXED === '1' ? false : 'known legacy defect, removed during the migration';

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
