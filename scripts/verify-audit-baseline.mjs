#!/usr/bin/env node
// CORE-SEC-01: prod 의존성의 high·critical 권고는 기준선에 기록된 것만 허용한다.
// 새 권고가 생기면 실패하고, 해소된 권고가 기준선에 남아 있어도 실패한다(기준선은 줄어들기만 한다).
// 해소 후에는 `node scripts/verify-audit-baseline.mjs --prune` 으로 기준선을 줄인다.
// 새 권고를 기준선에 넣는 것은 사용자 승인 후 파일을 직접 고친다.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const baselinePath = new URL('../.github/standards/audit-baseline.json', import.meta.url);
const prune = process.argv.includes('--prune');

const run = spawnSync('pnpm', ['audit', '--prod', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
let report;
try {
  report = JSON.parse(run.stdout);
} catch {
  console.error('[audit-baseline] pnpm audit 결과를 읽지 못했습니다(레지스트리 접근 확인).');
  console.error(run.stderr.trim());
  process.exit(1);
}

const current = new Map();
for (const advisory of Object.values(report.advisories ?? {})) {
  if (!['high', 'critical'].includes(advisory.severity)) continue;
  const id = advisory.github_advisory_id ?? String(advisory.id);
  current.set(id, { severity: advisory.severity, module: advisory.module_name, title: advisory.title });
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const allowed = new Set(baseline.advisories.map((entry) => entry.id));
const added = [...current.keys()].filter((id) => !allowed.has(id)).sort();
const resolved = [...allowed].filter((id) => !current.has(id)).sort();

if (prune && resolved.length > 0) {
  baseline.advisories = baseline.advisories.filter((entry) => current.has(entry.id));
  writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`);
  console.log(`[audit-baseline] 해소된 권고 ${resolved.length}건을 기준선에서 지웠습니다: ${resolved.join(', ')}`);
  process.exit(added.length > 0 ? 1 : 0);
}

let failed = false;
if (added.length > 0) {
  failed = true;
  console.error('[audit-baseline] 기준선에 없는 high·critical 권고가 생겼습니다. 의존성을 올려 해소하세요:');
  for (const id of added) {
    const item = current.get(id);
    console.error(`  - ${id} ${item.severity} ${item.module}: ${item.title}`);
  }
}
if (resolved.length > 0) {
  failed = true;
  console.error(`[audit-baseline] 해소된 권고가 기준선에 남아 있습니다. --prune 으로 줄이세요: ${resolved.join(', ')}`);
}
if (failed) process.exit(1);
console.log(`[audit-baseline] 통과: high·critical ${current.size}건, 모두 기준선 안 (기준선 ${allowed.size}건)`);
