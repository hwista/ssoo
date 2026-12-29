#!/usr/bin/env node
// CORE-HYG-04: 저장소 마크다운의 상대 링크는 저장소에 올라간 파일·폴더를 가리킨다.
// 대상 존재 여부는 파일 시스템이 아니라 `git ls-files` 기준으로 판정한다.
// 로컬에만 있는 output/ 등 때문에 로컬과 GitLab CI 결과가 달라지지 않게 하기 위해서다.
// 도입 시점의 깨진 링크는 기준선(.github/standards/doc-links-baseline.json)에 두고 줄어들기만 하게 한다.
//   node scripts/verify-doc-links.mjs           검사: 새 깨진 링크, 기준선에 남은 해소 링크 모두 실패
//   node scripts/verify-doc-links.mjs --prune   해소된 링크를 기준선에서 지운다
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const baselinePath = join(root, '.github/standards/doc-links-baseline.json');
const prune = process.argv.includes('--prune');

const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  .split('\0')
  .filter(Boolean);
const existing = new Set(tracked);
for (const file of tracked) {
  let dir = dirname(file);
  while (dir !== '.' && !existing.has(dir)) {
    existing.add(dir);
    dir = dirname(dir);
  }
}

// _archive 는 보존 기록, .github/templates 는 새 프로젝트용 틀(자리표시 링크)이라 검사하지 않는다.
const isSkipped = (file) => file.includes('/_archive/') || file.includes('node_modules/') || file.startsWith('.github/templates/');
const LINK = /\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|#|<|\{|\/)/i;

const broken = new Set();
for (const file of tracked) {
  if (!file.endsWith('.md') || isSkipped(file)) continue;
  let text;
  try {
    text = readFileSync(join(root, file), 'utf8');
  } catch {
    continue;
  }
  text = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  for (const match of text.matchAll(LINK)) {
    const target = match[1];
    if (EXTERNAL.test(target)) continue;
    const path = decodeURIComponent(target.split('#')[0].split('?')[0]);
    if (!path) continue;
    const resolved = normalize(join(dirname(file), path)).replace(/\/$/, '');
    // output/ 은 로컬 증거 폴더(저장소 비추적)라 판정에서 뺀다.
    if (resolved === 'output' || resolved.startsWith('output/')) continue;
    if (resolved.startsWith('..') || !existing.has(resolved)) broken.add(`${file} -> ${target}`);
  }
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const allowed = new Set(baseline.links);
const added = [...broken].filter((entry) => !allowed.has(entry)).sort();
const resolved = [...allowed].filter((entry) => !broken.has(entry)).sort();

if (prune && resolved.length > 0) {
  baseline.links = baseline.links.filter((entry) => broken.has(entry));
  writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`);
  console.log(`[doc-links] 해소된 링크 ${resolved.length}건을 기준선에서 지웠습니다.`);
  process.exit(added.length > 0 ? 1 : 0);
}

if (added.length > 0) {
  console.error(`[doc-links] 새 깨진 링크 ${added.length}건 (CORE-HYG-04):`);
  for (const entry of added) console.error(`  ${entry}`);
}
if (resolved.length > 0) {
  console.error(`[doc-links] 해소됐지만 기준선에 남은 링크 ${resolved.length}건: node scripts/verify-doc-links.mjs --prune`);
  for (const entry of resolved) console.error(`  ${entry}`);
}
if (added.length > 0 || resolved.length > 0) process.exit(1);
console.log(`[doc-links] OK: 기준선 ${allowed.size}건, 새 깨진 링크 없음`);
