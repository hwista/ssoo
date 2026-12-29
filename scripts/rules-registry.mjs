#!/usr/bin/env node
// CORE-RULE-01: 규칙 정본(.github/standards/rules.json)을 검사하고, 에이전트 문서의 생성 블록을 만든다.
//   node scripts/rules-registry.mjs          검사: 레지스트리 형식, 강제 장치 존재, 생성 블록 일치
//   node scripts/rules-registry.mjs --write  생성 블록을 다시 쓴 뒤 검사
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const registryPath = join(root, '.github/standards/rules.json');
const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
const write = process.argv.includes('--write');
const failures = [];

const STATUSES = Object.keys(registry.statusLabels);
const MACHINE = new Set(['eslint', 'script', 'test', 'file']);
const rootScripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts ?? {};
const ESLINT_SOURCES = {
  'core-rules': 'packages/eslint-config/core-rules.mjs',
  'apps/server': 'apps/server/eslint.config.mjs',
  library: 'packages/eslint-config/library.mjs',
};

function checkEntry(entry) {
  if (!STATUSES.includes(entry.status)) failures.push(`${entry.id}: 알 수 없는 status ${entry.status}`);
  const mechanisms = entry.enforcement ?? [];
  const machine = mechanisms.filter((item) => MACHINE.has(item.type));
  if (['enforced', 'partial'].includes(entry.status) && machine.length === 0) {
    failures.push(`${entry.id}: ${entry.status} 규칙인데 기계 검사 장치가 없습니다.`);
  }
  if (entry.status === 'review' && !mechanisms.some((item) => item.type === 'review')) {
    failures.push(`${entry.id}: review 규칙은 enforcement 에 { "type": "review" } 를 둡니다.`);
  }
  for (const item of machine) {
    if (item.type === 'script' && !rootScripts[item.name]) failures.push(`${entry.id}: 루트 script 없음 ${item.name}`);
    if (item.type === 'eslint') {
      const source = ESLINT_SOURCES[item.where];
      if (!source || !readFileSync(join(root, source), 'utf8').includes(`'${item.rule}'`)) {
        failures.push(`${entry.id}: ESLint 규칙 ${item.rule} 이 ${item.where} 설정에 없습니다.`);
      }
    }
    if (item.type === 'test') {
      const path = join(root, item.file);
      if (!existsSync(path) || !readFileSync(path, 'utf8').includes(entry.id)) {
        failures.push(`${entry.id}: 시험 파일 ${item.file} 이 없거나 규칙 ID 를 언급하지 않습니다.`);
      }
    }
    if (item.type === 'file') {
      const path = join(root, item.path);
      if (!existsSync(path) || !readFileSync(path, 'utf8').includes(item.contains)) {
        failures.push(`${entry.id}: ${item.path} 에 "${item.contains}" 가 없습니다.`);
      }
    }
  }
}

const ids = new Set();
for (const entry of [...registry.principles, ...registry.prohibitions, ...registry.rules]) {
  if (ids.has(entry.id)) failures.push(`중복 규칙 ID ${entry.id}`);
  ids.add(entry.id);
}
for (const entry of [...registry.prohibitions, ...registry.rules]) checkEntry(entry);

const label = (status) => registry.statusLabels[status];
const blocks = {
  principles: [
    `## 핵심 원칙 (${registry.principles.length}개)`,
    '',
    ...registry.principles.map((item, index) => `${index + 1}. **${item.title}** (\`${item.id}\`): ${item.text}`),
  ].join('\n'),
  prohibitions: [
    `## 금지 사항 (${registry.prohibitions.length}개)`,
    '',
    '각 항목 끝은 강제 수준이다: 강제(커밋·push·CI가 막음) · 부분(일부 범위·경고) · 리뷰(사람·에이전트 리뷰) · 미강제.',
    '',
    ...registry.prohibitions.map((item, index) => `${index + 1}. ${item.text} · \`${item.id}\` · ${label(item.status)}`),
  ].join('\n'),
};

function markers(name) {
  return [
    `<!-- ssoo-rules:${name}:begin — .github/standards/rules.json 에서 생성. 직접 고치지 말고 pnpm rules:write -->`,
    `<!-- ssoo-rules:${name}:end -->`,
  ];
}

for (const target of registry.targets) {
  const path = join(root, target);
  const original = readFileSync(path, 'utf8');
  const newline = original.includes('\r\n') ? '\r\n' : '\n';
  let text = original;
  for (const [name, body] of Object.entries(blocks)) {
    const [begin, end] = markers(name);
    const start = text.indexOf(begin);
    const stop = text.indexOf(end);
    if (start < 0 || stop < start) {
      failures.push(`${target}: ${name} 생성 블록 표식이 없습니다.`);
      continue;
    }
    const generated = `${begin}${newline}${body.replaceAll('\n', newline)}${newline}${end}`;
    const current = text.slice(start, stop + end.length);
    if (current !== generated) {
      if (write) text = text.slice(0, start) + generated + text.slice(stop + end.length);
      else failures.push(`${target}: ${name} 블록이 레지스트리와 다릅니다. pnpm rules:write 를 실행하세요.`);
    }
  }
  if (write && text !== original) {
    writeFileSync(path, text);
    console.log(`[rules] 갱신: ${target}`);
  }
}

const graded = [...registry.prohibitions, ...registry.rules];
const counts = Object.fromEntries(STATUSES.map((status) => [status, graded.filter((item) => item.status === status).length]));
const summary = STATUSES.map((status) => `${label(status)} ${counts[status]}`).join(' · ');

if (failures.length > 0) {
  console.error('[rules] 실패');
  for (const line of failures) console.error(`  - ${line}`);
  process.exit(1);
}
console.log(`[rules] 통과: 원칙 ${registry.principles.length}, 판정 대상 ${graded.length}건 (${summary})`);
