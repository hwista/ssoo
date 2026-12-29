#!/usr/bin/env node
// CORE-GATE-02: 모든 워크스페이스가 공용 ESLint 프리셋을 쓰고, lint·typecheck 대상에서 빠지지 않는지 검사한다.
// - lint 스크립트는 디렉토리 대상이어야 한다 (따옴표 glob 은 이 환경에서 하위 디렉토리를 놓쳐 3/622 파일만 검사한 전례가 있다).
// - 웹앱·패키지 설정은 프리셋 호출만 하고 규칙을 덧붙이거나 완화하지 않는다.
// - 서버는 경계 규칙 때문에 자체 설정을 쓰되 공용 코어 규칙을 반드시 펼쳐 넣는다.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;

function workspaces() {
  const list = ['apps/server', ...readdirSync(join(root, 'apps/web')).map((name) => `apps/web/${name}`)];
  for (const name of readdirSync(join(root, 'packages'))) {
    if (name !== 'eslint-config') list.push(`packages/${name}`);
  }
  return list.filter((dir) => existsSync(join(root, dir, 'package.json')));
}

const failures = [];
const fail = (dir, message) => failures.push(`${dir}: ${message}`);

for (const dir of workspaces()) {
  const pkg = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
  const scripts = pkg.scripts ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };

  if (!scripts.lint) fail(dir, 'lint 스크립트가 없습니다.');
  else {
    if (!/^eslint\s/.test(scripts.lint)) fail(dir, `lint 스크립트는 eslint 를 직접 실행해야 합니다: ${scripts.lint}`);
    if (/["'*]/.test(scripts.lint)) fail(dir, `lint 대상은 디렉토리로 지정합니다(glob·따옴표 금지): ${scripts.lint}`);
  }
  if (scripts.typecheck !== 'tsc --noEmit') fail(dir, 'typecheck 스크립트는 "tsc --noEmit" 이어야 합니다.');
  if (deps['@ssoo/eslint-config'] !== 'workspace:*') fail(dir, '@ssoo/eslint-config(workspace:*) 의존성이 없습니다.');

  const configPath = join(root, dir, 'eslint.config.mjs');
  if (!existsSync(configPath)) {
    fail(dir, 'eslint.config.mjs 가 없습니다.');
    continue;
  }
  const config = readFileSync(configPath, 'utf8');
  if (existsSync(join(root, dir, '.eslintrc.json'))) fail(dir, '사용되지 않는 .eslintrc.json 이 남아 있습니다.');

  if (dir === 'apps/server') {
    if (!config.includes("from '@ssoo/eslint-config/core-rules'") || !config.includes('...CORE_RULES')) {
      fail(dir, '서버 설정은 @ssoo/eslint-config/core-rules 의 CORE_RULES 를 펼쳐 넣어야 합니다.');
    }
    continue;
  }

  const preset = dir.startsWith('apps/web/') ? 'next-app' : 'library';
  if (!config.includes(`from '@ssoo/eslint-config/${preset}'`)) {
    fail(dir, `@ssoo/eslint-config/${preset} 프리셋을 사용해야 합니다.`);
  }
  if (/\brules\s*:/.test(config)) fail(dir, '앱·패키지 설정에서 규칙을 덧붙이거나 완화할 수 없습니다. 공용 프리셋을 고치세요.');
}

if (failures.length > 0) {
  console.error('[verify:lint-presets] 실패');
  for (const line of failures) console.error(`  - ${line}`);
  process.exit(1);
}
console.log(`[verify:lint-presets] ${workspaces().length}개 워크스페이스 통과`);
