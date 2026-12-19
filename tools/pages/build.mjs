// Builds the GitHub Pages demo into ./site: both UIs side by side, each on the in-browser mock API.
// Usage: node tools/pages/build.mjs   (env PAGES_BASE, default /clinicdesk-modernization/; REPO_URL for the link)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const SITE = join(ROOT, 'site');
const BASE = process.env.PAGES_BASE ?? '/clinicdesk-modernization/';
const REPO = process.env.REPO_URL ?? 'https://github.com/nugo128/clinicdesk-modernization#readme';
const MOCK = join(ROOT, 'tools/pages/mock-api.js');
const inject = (html, after, extra = '') => {
  const i = html.indexOf(after);
  if (i < 0) throw new Error(`marker ${after} not found`);
  return html.slice(0, i + after.length) + extra + '\n  <script src="mock-api.js"></script>' + html.slice(i + after.length);
};

rmSync(SITE, { recursive: true, force: true });
mkdirSync(join(SITE, 'legacy'), { recursive: true });

// Legacy UI: copied as is; the only change is the mock script, injected before jQuery/AngularJS load.
const legacy = join(ROOT, 'legacy/ClinicDesk.Web');
for (const dir of ['Content', 'Scripts']) cpSync(join(legacy, dir), join(SITE, 'legacy', dir), { recursive: true });
// (plus an empty icon link: the legacy app never had a favicon, and the browser's /favicon.ico request would 404)
writeFileSync(join(SITE, 'legacy/index.html'),
  inject(readFileSync(join(legacy, 'index.html'), 'utf8'), '<meta charset="utf-8" />', '\n  <link rel="icon" href="data:," />'));
cpSync(MOCK, join(SITE, 'legacy/mock-api.js'));

// Angular: production build with the Pages base href; mock injected right after <base>.
const web = join(ROOT, 'modern/clinicdesk-web');
const out = join(ROOT, '.tmp/pages-web');
execFileSync('npx', ['ng', 'build', '--base-href', `${BASE}modern/`, '--output-path', out], { cwd: web, stdio: 'inherit' });
cpSync(join(out, 'browser'), join(SITE, 'modern'), { recursive: true });
const modernIndex = inject(readFileSync(join(SITE, 'modern/index.html'), 'utf8'), `<base href="${BASE}modern/">`);
writeFileSync(join(SITE, 'modern/index.html'), modernIndex);
cpSync(MOCK, join(SITE, 'modern/mock-api.js'));
writeFileSync(join(SITE, '404.html'), modernIndex);   // deep links into the Angular app (GitHub Pages has no rewrites)

writeFileSync(join(SITE, 'index.html'), readFileSync(join(ROOT, 'tools/pages/index.template.html'), 'utf8').replaceAll('__REPO__', REPO));
writeFileSync(join(SITE, '.nojekyll'), '');
if (existsSync(join(ROOT, 'docs/screenshots'))) cpSync(join(ROOT, 'docs/screenshots'), join(SITE, 'screenshots'), { recursive: true });
console.log(`site/ ready (base ${BASE})`);
