// (a) Front-end bytes shipped: every JS/CSS file the browser loads on first visit, raw and gzip (level 9).
// Legacy: the <script>/<link rel=stylesheet> tags in legacy/ClinicDesk.Web/index.html (no bundler, no minify of app code).
// Modern: the files referenced by the Angular production build's index.html (initial load; lazy chunks listed apart).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, extname } from 'node:path';
import { LEGACY_WEB, MODERN_DIST, save, kb } from './common.mjs';

function measure(dir, files) {
  const rows = files.map((f) => {
    const buf = readFileSync(join(dir, f));
    return { file: f, raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length };
  });
  const sum = (type, k) => rows.filter((r) => extname(r.file) === type).reduce((a, r) => a + r[k], 0);
  return { files: rows, js: { raw: sum('.js', 'raw'), gzip: sum('.js', 'gzip') }, css: { raw: sum('.css', 'raw'), gzip: sum('.css', 'gzip') }, html: { raw: sum('.html', 'raw'), gzip: sum('.html', 'gzip') } };
}

function referenced(indexHtml) {
  const html = readFileSync(indexHtml, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  const styles = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]+rel="stylesheet"/g)].map((m) => m[1] ?? m[2]);
  return [...styles, ...scripts].filter((u) => !/^https?:/.test(u)).map((u) => u.replace(/^\//, ''));
}

const result = { legacy: measure(LEGACY_WEB, referenced(join(LEGACY_WEB, 'index.html'))) };
// AngularJS templates are fetched by XHR on first route change, so count them too.
const views = readdirSync(join(LEGACY_WEB, 'Scripts/app/views')).map((f) => `Scripts/app/views/${f}`);
result.legacyTemplates = measure(LEGACY_WEB, views);

if (existsSync(join(MODERN_DIST, 'index.html'))) {
  const initial = referenced(join(MODERN_DIST, 'index.html'));
  result.modern = measure(MODERN_DIST, initial);
  const lazy = readdirSync(MODERN_DIST).filter((f) => /\.(js|css)$/.test(f) && !initial.includes(f));
  result.modernLazy = measure(MODERN_DIST, lazy);
} else {
  console.log('modern build not found (run ng build first); measuring legacy only');
}

save('bundle-size', result);
for (const [k, v] of Object.entries(result)) console.log(k.padEnd(16), `JS ${kb(v.js.raw)} KB (gzip ${kb(v.js.gzip)})`, `CSS ${kb(v.css.raw)} KB (gzip ${kb(v.css.gzip)})`, v.html.raw ? `HTML ${kb(v.html.raw)} KB (gzip ${kb(v.html.gzip)})` : '');
