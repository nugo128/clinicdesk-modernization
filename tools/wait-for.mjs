// Waits until a URL answers (any HTTP status). Usage: node tools/wait-for.mjs <url> [timeoutMs]
const [url, timeout = '30000'] = process.argv.slice(2);
const until = Date.now() + Number(timeout);
while (Date.now() < until) {
  try { await fetch(url); process.exit(0); } catch { await new Promise((r) => setTimeout(r, 250)); }
}
console.error(`timed out waiting for ${url}`);
process.exit(1);
