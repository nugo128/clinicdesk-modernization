// (f) Lines of code per layer (non-blank, comment lines included). Vendor libraries and generated files excluded.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { ROOT, save } from './common.mjs';

const SKIP = new Set(['node_modules', 'bin', 'obj', 'dist', '.angular', 'vendor', 'bootstrap', 'fixtures']);
function walk(dir, exts) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (SKIP.has(f)) return [];
    if (statSync(p).isDirectory()) return walk(p, exts);
    return exts.includes(extname(f)) ? [p] : [];
  });
}
const count = (files) => files.reduce((a, f) => a + readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).length, 0);
const layers = {
  'legacy back end (C#)': walk(join(ROOT, 'legacy'), ['.cs']),
  'legacy back end (SQL)': walk(join(ROOT, 'legacy'), ['.sql']),
  'legacy front end (JS/HTML/CSS)': walk(join(ROOT, 'legacy/ClinicDesk.Web'), ['.js', '.html', '.css']),
  'modern API (C#)': walk(join(ROOT, 'modern/ClinicDesk.Api'), ['.cs']),
  'modern web (TS/HTML/CSS)': walk(join(ROOT, 'modern/clinicdesk-web/src'), ['.ts', '.html', '.css']).filter((f) => !f.endsWith('.spec.ts')),
  'modern web unit tests': walk(join(ROOT, 'modern/clinicdesk-web/src'), ['.ts']).filter((f) => f.endsWith('.spec.ts')),
  'contract tests': walk(join(ROOT, 'tests/contract'), ['.mjs']),
  'e2e tests (Playwright)': walk(join(ROOT, 'tests/e2e'), ['.ts']),
  'legacy double': walk(join(ROOT, 'tests/legacy-double'), ['.mjs'])
};
const result = { layers: Object.fromEntries(Object.entries(layers).map(([k, files]) => [k, { files: files.length, lines: count(files) }])) };
save('loc', result);
for (const [k, v] of Object.entries(result.layers)) console.log(k.padEnd(32), String(v.lines).padStart(6), `(${v.files} files)`);
