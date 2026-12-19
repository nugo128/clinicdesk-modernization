// (e) Test counts and pass rate. Starts each back end on a spare port, runs the contract suite against it,
// then runs the Playwright projects. Results go to docs/metrics/tests.json.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, save } from './common.mjs';

const API_DLL = join(ROOT, 'modern/ClinicDesk.Api/bin/Release/net10.0/ClinicDesk.Api.dll');

async function up(url) {
  for (let i = 0; i < 100; i++) { try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 150)); } }
  throw new Error('server did not start: ' + url);
}

function start(cmd, args, env = {}) {
  return spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, stdio: 'ignore' });
}

function contract(baseUrl, extraEnv = {}) {
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', 'tests/contract/'.concat('*.test.mjs')],
    { cwd: ROOT, env: { ...process.env, BASE_URL: baseUrl, ...extraEnv }, encoding: 'utf8', shell: false });
  const pick = (k) => Number((new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout) ?? [])[1] ?? 0);
  return { tests: pick('tests'), pass: pick('pass'), fail: pick('fail'), todo: pick('todo'), skipped: pick('skipped') };
}

const result = { contract: {} };

const double = start(process.execPath, ['--disable-warning=ExperimentalWarning', 'tests/legacy-double/server.mjs', '5190']);
await up('http://127.0.0.1:5190/');
result.contract['legacy double (spec-derived)'] = contract('http://127.0.0.1:5190', { CONTRACT_TARGET: 'legacy' });
double.kill();

if (existsSync(API_DLL)) {
  const api = start('dotnet', [API_DLL, '--contentRoot', join(ROOT, 'modern/ClinicDesk.Api'), '--urls', 'http://127.0.0.1:5290'], { ASPNETCORE_ENVIRONMENT: 'Testing' });
  await up('http://127.0.0.1:5290/health');
  result.contract['.NET 10 API'] = contract('http://127.0.0.1:5290');
  api.kill();
}

const pw = spawnSync('npx', ['playwright', 'test', '--reporter=json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 2 ** 20, env: process.env });
if (!pw.stdout.trim().startsWith('{')) throw new Error('playwright did not produce JSON: ' + pw.stderr);
const report = JSON.parse(pw.stdout);
if (report.errors?.length) throw new Error(report.errors.map((e) => e.message).join('\n'));
const perProject = {};
const visit = (suite) => {
  for (const s of suite.suites ?? []) visit(s);
  for (const spec of suite.specs ?? []) for (const t of spec.tests) {
    const p = (perProject[t.projectName] ??= { tests: 0, pass: 0, fail: 0 });
    p.tests++; if (t.status === 'expected') p.pass++; else p.fail++;
  }
};
for (const s of report.suites) visit(s);
result.playwright = { projects: perProject, stats: report.stats };

save('tests', result);
console.log(JSON.stringify({ contract: result.contract, playwright: perProject }, null, 2));
