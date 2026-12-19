// Serves ./site the way GitHub Pages does: under a base path, with 404.html for unknown paths.
// Usage: node tools/pages/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveFile } from '../serve-static.mjs';

const SITE = resolve(fileURLToPath(new URL('../../site', import.meta.url)));
const BASE = process.env.PAGES_BASE ?? '/clinicdesk-modernization/';
const port = Number(process.argv[2] ?? 4400);

createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (!path.startsWith(BASE)) { res.writeHead(302, { location: BASE }).end(); return; }
  if (await serveFile(SITE, path.slice(BASE.length - 1), res)) return;
  res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end(await readFile(join(SITE, '404.html')));
}).listen(port, '127.0.0.1', () => console.log(`pages preview on http://127.0.0.1:${port}${BASE}`));
