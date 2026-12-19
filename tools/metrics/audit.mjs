// (c) npm audit for the front-end dependencies: the legacy vendor libraries (tools/metrics/legacy-deps)
// and the Angular app's production dependencies (modern/clinicdesk-web, --omit=dev).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, save } from './common.mjs';

function audit(dir, extra = []) {
  let out;
  try { out = execFileSync('npm', ['audit', '--json', ...extra], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch (e) { out = e.stdout; }                  // npm audit exits 1 when it finds something
  const d = JSON.parse(out);
  const packages = Object.fromEntries(Object.entries(d.vulnerabilities ?? {}).map(([name, v]) => [name, {
    severity: v.severity,
    advisories: v.via.filter((x) => typeof x === 'object').map((x) => ({ title: x.title, severity: x.severity, url: x.url }))
  }]));
  return { counts: d.metadata.vulnerabilities, packages };
}

const result = { legacy: audit(join(ROOT, 'tools/metrics/legacy-deps')) };
const modern = join(ROOT, 'modern/clinicdesk-web');
if (existsSync(join(modern, 'package-lock.json'))) {
  result.modernProd = audit(modern, ['--omit=dev']);
  result.modernAll = audit(modern);
}
save('audit', result);
for (const [k, v] of Object.entries(result)) console.log(k.padEnd(12), JSON.stringify(v.counts));
