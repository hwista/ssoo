import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// 코어 아키텍처 규칙을 소스 정적 검사로 강제한다(규칙 정본: .github/standards/rules.json).
// 위반이 0건인 규칙은 기준선 없이 0건을 유지한다.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const repoRoot = path.resolve(serverRoot, '..', '..');

function listFiles(dir: string, predicate: (file: string) => boolean): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      out.push(...listFiles(full, predicate));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

const bodyBaselinePath = path.join(serverRoot, 'test', 'architecture', 'body-dto-baseline.json');

const rel = (file: string) => path.relative(repoRoot, file).split(path.sep).join('/');
const read = (file: string) => fs.readFileSync(file, 'utf8');
const srcDir = path.join(serverRoot, 'src');
const controllers = listFiles(srcDir, (file) => file.endsWith('.controller.ts'));

describe('core architecture rules', () => {
  it('finds the server controllers it checks', () => {
    expect(controllers.length).toBeGreaterThan(50);
  });

  // CORE-PROH-15: Controller는 DatabaseService·Prisma를 직접 쓰지 않는다(서비스 계층에서만 사용).
  it('CORE-PROH-15: controllers do not use DatabaseService or Prisma directly', () => {
    const forbidden = /\bDatabaseService\b|@ssoo\/database|\bPrismaClient\b|\bthis\.(db|prisma)\b/;
    const violations = controllers.filter((file) => forbidden.test(read(file))).map(rel);
    expect(violations).toEqual([]);
  });

  // CORE-PROH-17: BigInt ID는 API·공유 타입 경계에서 string이다(number·bigint 금지).
  it('CORE-PROH-17: shared types and server DTOs never type ids as number or bigint', () => {
    const idAsNumber = /\b(id|[a-z][A-Za-z]*Id)\??\s*:\s*(number|bigint)\b/;
    const typeFiles = listFiles(path.join(repoRoot, 'packages', 'types', 'src'), (file) => file.endsWith('.ts'));
    const dtoFiles = listFiles(srcDir, (file) => file.endsWith('.dto.ts'));
    expect(typeFiles.length).toBeGreaterThan(20);
    const violations = [...typeFiles, ...dtoFiles]
      .flatMap((file) => read(file).split('\n')
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => idAsNumber.test(line) && !line.trim().startsWith('//') && !line.trim().startsWith('*'))
        .map(({ index }) => `${rel(file)}:${index + 1}`));
    expect(violations).toEqual([]);
  });

  it('CORE-PROH-17: route params are not parsed as numbers', () => {
    const violations = controllers.filter((file) => /\bParseIntPipe\b/.test(read(file))).map(rel);
    expect(violations).toEqual([]);
  });

  // CORE-SEC-02: 인증 예외(@Public) 라우트는 아래 목록과 정확히 일치해야 한다.
  // 새 공개 라우트는 보안 검토 후 이 목록에 추가한다.
  it('CORE-SEC-02: the set of @Public routes matches the reviewed list', () => {
    const routeDecorator = /@(Get|Post|Put|Patch|Delete)\(\s*(?:['"`]([^'"`]*)['"`])?\s*\)/;
    const found: string[] = [];
    for (const file of controllers) {
      const lines = read(file).split('\n');
      lines.forEach((line, index) => {
        if (!/^\s*@Public\(\)/.test(line)) return;
        const window = lines.slice(Math.max(0, index - 4), index + 6);
        const classLine = lines.slice(index + 1, index + 4).find((candidate) => /\bclass\s+\w+/.test(candidate));
        if (classLine) {
          found.push(`${rel(file)} class ${/\bclass\s+(\w+)/.exec(classLine)?.[1]}`);
          return;
        }
        const route = window.map((candidate) => routeDecorator.exec(candidate)).find(Boolean);
        found.push(`${rel(file)} ${route ? `${route[1].toUpperCase()} ${route[2] ?? ''}`.trim() : 'UNKNOWN'}`);
      });
    }
    expect(found.sort()).toEqual([
      'apps/server/src/modules/common/auth/auth.controller.ts GET microsoft/callback',
      'apps/server/src/modules/common/auth/auth.controller.ts GET microsoft/start',
      'apps/server/src/modules/common/auth/auth.controller.ts GET public-config',
      'apps/server/src/modules/common/auth/auth.controller.ts POST login',
      'apps/server/src/modules/common/auth/auth.controller.ts POST password-reset/confirm',
      'apps/server/src/modules/common/auth/auth.controller.ts POST password-reset/request',
      'apps/server/src/modules/common/auth/auth.controller.ts POST session',
      'apps/server/src/modules/common/auth/auth.controller.ts POST session/access',
      'apps/server/src/modules/common/health/health.controller.ts class HealthController',
      'apps/server/src/modules/common/onboarding/initial-setup.controller.ts class InitialSetupController',
    ]);
  });

  // CORE-API-01: @Body() 본문 타입은 class DTO여야 전역 ValidationPipe가 검증·whitelist를 적용한다.
  // interface·type·인라인 객체 타입은 검증 없이 그대로 통과한다. 도입 시점 위반은 기준선에 두고 줄어들기만 한다.
  // 고친 뒤에는 BODY_DTO_BASELINE_PRUNE=1 로 이 시험을 실행해 기준선을 줄인다(새 위반이 있으면 쓰지 않는다).
  it('CORE-API-01: @Body() parameters are class DTOs except the shrinking baseline', () => {
    const classNames = new Set<string>();
    for (const file of listFiles(srcDir, (candidate) => candidate.endsWith('.ts'))) {
      for (const match of read(file).matchAll(/\bclass\s+(\w+)/g)) classNames.add(match[1]);
    }
    const found: string[] = [];
    for (const file of controllers) {
      for (const match of read(file).matchAll(/@Body\(\s*\)\s*(\w+)\??\s*:\s*([^,)=]+)/g)) {
        const type = match[2].replace(/\s+/g, ' ').trim();
        const base = type.replace(/\s*\|\s*undefined$/, '').replace(/\[\]$/, '').trim();
        if (!classNames.has(base)) found.push(`${rel(file)} ${match[1]}: ${type}`);
      }
    }
    found.sort();
    const baseline = (JSON.parse(fs.readFileSync(bodyBaselinePath, 'utf8')) as { entries: string[] }).entries;
    const remaining = [...baseline];
    const added = found.filter((entry) => {
      const index = remaining.indexOf(entry);
      if (index === -1) return true;
      remaining.splice(index, 1);
      return false;
    });
    if (process.env.BODY_DTO_BASELINE_PRUNE === '1' && added.length === 0 && remaining.length > 0) {
      fs.writeFileSync(bodyBaselinePath, `${JSON.stringify({ entries: found }, null, 2)}\n`);
      return;
    }
    expect({ added, resolvedButStillInBaseline: remaining }).toEqual({ added: [], resolvedButStillInBaseline: [] });
  });

  // R4-D7: 컨테이너 중지(SIGTERM) 때 onModuleDestroy가 실행되고 PID 1이 자식 프로세스를 거둔다.
  it('R4-D7: the server enables shutdown hooks and runs under an init process', () => {
    expect(read(path.join(srcDir, 'main.ts'))).toMatch(/app\.enableShutdownHooks\(\)/);
    const compose = read(path.join(repoRoot, 'compose.yaml'));
    const serverBlock = compose.slice(compose.indexOf('\n  server:\n'), compose.indexOf('\n  pms:\n'));
    expect(serverBlock).toMatch(/\n {4}init: true\n/);
  });
});
