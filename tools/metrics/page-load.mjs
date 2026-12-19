// (b) Page load in headless Chromium: median of N cold runs (new browser context each run) per UI.
// Both UIs are served from the same local static server code and get the same API data via page.route,
// so only the front end differs. Metrics: DOMContentLoaded, load, LCP (PerformanceObserver), and
// "data rendered" = first moment the first client name is in the DOM (rAF polling).
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { serveFile } from '../serve-static.mjs';
import { LEGACY_WEB, MODERN_DIST, save, median } from './common.mjs';
import { respond } from './mock-data.mjs';

const RUNS = Number(process.env.RUNS ?? 10);

function serve(root, port, spa) {
  return new Promise((ok) => {
    const s = createServer(async (req, res) => { if (!(await serveFile(root, req.url, res, { spa }))) res.writeHead(404).end(); });
    s.listen(port, '127.0.0.1', () => ok(s));
  });
}

const uis = [{ name: 'legacy', root: LEGACY_WEB, port: 4401, path: '/#!/clients', spa: false }];
if (existsSync(join(MODERN_DIST, 'index.html'))) uis.push({ name: 'modern', root: MODERN_DIST, port: 4402, path: '/clients', spa: true });

const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const result = { runs: RUNS, browser: `Chromium ${browser.version()} headless`, ui: {} };

for (const ui of uis) {
  const server = await serve(ui.root, ui.port, ui.spa);
  const samples = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.route('**/api/**', (route) => {
      const body = respond(route.request().url());
      return body === null ? route.fulfill({ status: 404, body: '' }) : route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) });
    });
    await page.addInitScript(() => {
      window.__lcp = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    await page.goto(`http://127.0.0.1:${ui.port}${ui.path}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.body.innerText.includes('Amelia Hart'), null, { polling: 'raf' });
    const dataRendered = await page.evaluate(() => performance.now());
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, lcp: window.__lcp, requests: performance.getEntriesByType('resource').length + 1 };
    });
    samples.push({ ...m, dataRendered });
    await ctx.close();
  }
  const pick = (k) => Math.round(median(samples.map((s) => s[k])) * 10) / 10;
  result.ui[ui.name] = { dclMs: pick('dcl'), loadMs: pick('load'), lcpMs: pick('lcp'), dataRenderedMs: pick('dataRendered'), requests: pick('requests'), samples };
  server.close();
  console.log(ui.name.padEnd(8), `DCL ${pick('dcl')} ms`, `load ${pick('load')} ms`, `LCP ${pick('lcp')} ms`, `data ${pick('dataRendered')} ms`, `requests ${pick('requests')}`);
}
await browser.close();
save('page-load', result);
