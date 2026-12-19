// (d) .NET 10 API throughput and latency with autocannon. Starts the Release build itself (Testing environment,
// logging at Warning, in-memory store with the seed data), so load generator and API share this machine.
// No legacy comparison: the legacy back end needs Windows/IIS and was not measured.
import autocannon from 'autocannon';
import { spawn, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, save } from './common.mjs';

const URL_BASE = 'http://127.0.0.1:5390';
const DURATION = Number(process.env.BENCH_SECONDS ?? 10);
const CONNECTIONS = Number(process.env.BENCH_CONNECTIONS ?? 20);

const api = spawn('dotnet', [join(ROOT, 'modern/ClinicDesk.Api/bin/Release/net10.0/ClinicDesk.Api.dll'), '--contentRoot', join(ROOT, 'modern/ClinicDesk.Api'), '--urls', URL_BASE],
  { env: { ...process.env, ASPNETCORE_ENVIRONMENT: 'Testing' }, stdio: 'ignore' });
for (let i = 0; ; i++) {
  try { await fetch(URL_BASE + '/health'); break; } catch { if (i > 100) throw new Error('API did not start'); await new Promise((r) => setTimeout(r, 150)); }
}

const day = '2031-04-07';
for (const [time, doctor] of [['09:00', 'Dr. Amara Reyes'], ['10:00', 'Dr. Jonas Lindqvist'], ['11:00', 'Dr. Mei Tanaka']]) {
  await fetch(URL_BASE + '/api/v2/appointments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientId: 1, doctor, start: `${day}T${time}`, durationMinutes: 30 }) });
}

const targets = [
  ['GET /health', '/health'],
  ['GET /api/v2/clients', '/api/v2/clients'],
  ['GET /api/v2/clients?search=ha', '/api/v2/clients?search=ha'],
  ['GET /api/v2/appointments?date=…', `/api/v2/appointments?date=${day}`],
  ['GET /api/clients (v1)', '/api/clients'],
];

const results = [];
// Warm-up (JIT, tiered compilation) so the first endpoint is not penalised.
await autocannon({ url: URL_BASE + '/api/v2/clients', connections: CONNECTIONS, duration: 3 });
for (const [title, path] of targets) {
  const r = await autocannon({ url: URL_BASE + path, connections: CONNECTIONS, duration: DURATION });
  results.push({ title, rps: Math.round(r.requests.average), p50: r.latency.p50, p99: r.latency.p99, errors: r.errors, non2xx: r.non2xx, total: r.requests.total });
  console.log(title.padEnd(34), `${Math.round(r.requests.average)} req/s`, `p50 ${r.latency.p50} ms`, `p99 ${r.latency.p99} ms`, `errors ${r.errors}`, `non2xx ${r.non2xx}`);
}
api.kill();
save('api-bench', { tool: 'autocannon', connections: CONNECTIONS, durationSec: DURATION, dotnetSdk: execFileSync('dotnet', ['--version'], { encoding: 'utf8' }).trim(), results });
