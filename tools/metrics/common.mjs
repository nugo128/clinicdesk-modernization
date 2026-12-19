// Shared helpers for the metrics scripts. Every number in docs/METRICS.md comes from these scripts.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import os from 'node:os';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const OUT = join(ROOT, 'docs', 'metrics');
export const LEGACY_WEB = join(ROOT, 'legacy', 'ClinicDesk.Web');
export const MODERN_DIST = join(ROOT, 'modern', 'clinicdesk-web', 'dist', 'clinicdesk-web', 'browser');

export function save(name, data) {
  mkdirSync(OUT, { recursive: true });
  const record = { measuredAt: new Date().toISOString(), machine: machine(), ...data };
  writeFileSync(join(OUT, name + '.json'), JSON.stringify(record, null, 2) + '\n');
  console.log(`saved docs/metrics/${name}.json`);
  return record;
}

export function load(name) {
  const f = join(OUT, name + '.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}

export function machine() {
  return { platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model ?? 'unknown', cores: os.cpus().length, memGb: Math.round(os.totalmem() / 2 ** 30), node: process.version };
}

export const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;
