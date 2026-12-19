// Tiny static file server used by tests and metrics (no dependencies).
// Usage: node tools/serve-static.mjs <dir> <port> [--spa]
//   --spa  serve index.html for unknown paths without a file extension (Angular routing)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8'
};

export async function serveFile(root, urlPath, res, { spa = false } = {}) {
  const clean = normalize(decodeURIComponent(urlPath.split('?')[0])).replace(/^([/\\])+/, '');
  let file = resolve(root, clean);
  if (!file.startsWith(resolve(root))) { res.writeHead(403).end(); return true; }
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
    return true;
  } catch {
    if (spa && !extname(clean)) {
      const body = await readFile(join(root, 'index.html'));
      res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-store' });
      res.end(body);
      return true;
    }
    return false;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dir = '.', port = '4300'] = process.argv.slice(2);
  const spa = process.argv.includes('--spa');
  const root = resolve(dir);
  createServer(async (req, res) => {
    if (!(await serveFile(root, req.url, res, { spa }))) res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }).listen(Number(port), '127.0.0.1', () => console.log(`static ${root} on http://127.0.0.1:${port}/`));
}
