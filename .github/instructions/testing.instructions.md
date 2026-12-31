---
applyTo: "apps/**/tests/**,**/*.test.ts,**/*.test.tsx,**/*.spec.ts,**/*.spec.tsx"
---

# 테스트 작성 규칙

> 이 규칙은 테스트 파일 작업 시 적용됩니다.

---

## 테스트 철학

1. **코드 작성 후 테스트 필수** - 기능 구현 후 반드시 테스트 작성
2. **Jest 미도입이라도 테스트 코드 작성** - 추후 Jest 도입 대비
3. **수동 테스트 시나리오 문서화** - 자동화 전까지 수동 검증 가이드

---

## 테스트 우선순위

| 등급 | 설명 | 자동화 우선 |
|------|------|------------|
| **P0** | 핵심 기능 (로그인, 권한) | 🔴 필수 |
| **P1** | 주요 기능 (CRUD) | 🟠 권장 |
| **P2** | 보조 기능 | 🟡 선택 |
| **P3** | 엣지 케이스 | ⚪ 여유 시 |

---

## 테스트 파일 구조

```
apps/server/
├── src/**/*.spec.ts        # 기존 대상 파일 옆 시험 108개 (Jest 실행, 빌드 `tsconfig.build.json`에서 제외). 새 시험은 test/에 둔다(이동은 코어 P3)
└── test/                   # 서버 시험: 도메인별 폴더(common/, dms/ ...), fixtures/
automation/
├── tests/e2e/              # 브라우저 E2E (Playwright, automation/playwright.config.ts)
├── tests/ci/               # CI·파이프라인·DB 초기화 계약 시험 (node --test, sh)
└── tests/storage/          # 저장소 정리 작업 시험
packages/database/scripts/*.test.mjs  # DB 계약 시험 (`pnpm db:contract:test`, TC-DB-*)
```

- 웹앱과 공용 웹 패키지에는 아직 단위 시험 체계가 없다(Testing Library 미설치). 도입 시 이 절을 먼저 갱신한다.
- 2026-12-29 정정: 이전의 `tests/unit|integration|e2e` 구조는 실제로 존재하지 않는다.

---

## 테스트 케이스 형식

```typescript
/**
 * 테스트 케이스 ID: TC-{도메인}-{번호}
 * 우선순위: P0/P1/P2/P3
 * 
 * @description 테스트 설명
 * @precondition 전제조건
 * @input 입력 값
 * @expected 예상 결과
 */
describe('UserService', () => {
  describe('login', () => {
    // TC-AUTH-01: 정상 로그인
    it('should return tokens when credentials are valid', async () => {
      // Arrange
      const input = { loginId: 'admin', password: 'admin123!' };
      
      // Act
      const result = await userService.login(input);
      
      // Assert
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });

    // TC-AUTH-02: 잘못된 비밀번호
    it('should throw UnauthorizedException when password is wrong', async () => {
      // Arrange
      const input = { loginId: 'admin', password: 'wrong' };
      
      // Act & Assert
      await expect(userService.login(input)).rejects.toThrow(UnauthorizedException);
    });
  });
});
```

---

## 백엔드 테스트 (NestJS + Jest)

### 설정

```typescript
// jest.config.js
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
```

### 서비스 테스트 패턴

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { PrismaService } from '@/database/prisma.service';

describe('UserService', () => {
  let service: UserService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: PrismaService,
          useValue: {
            cmUserM: {
              findUnique: jest.fn(),
              create: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  // 테스트 케이스...
});
```

### API 테스트 패턴 (Supertest)

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '@/app.module';

describe('AuthController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('/api/auth/login (POST)', () => {
    it('should return 200 and tokens', () => {
      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ loginId: 'admin', password: 'admin123!' })
        .expect(200)
        .expect((res) => {
          expect(res.body.accessToken).toBeDefined();
        });
    });
  });
});
```

---

## 프론트엔드 테스트

### 컴포넌트 테스트 (React Testing Library, 도입 시 기준 — 현재 미설치)

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('should render with text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('should call onClick when clicked', () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Click</Button>);
    fireEvent.click(screen.getByText('Click'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
```

### 훅 테스트 (renderHook)

```typescript
import { renderHook, act } from '@testing-library/react';
import { useAuthStore } from '@/stores';

describe('useAuthStore', () => {
  it('should set user', () => {
    const { result } = renderHook(() => useAuthStore());
    
    act(() => {
      result.current.setUser({ id: '1', name: 'Test' });
    });
    
    expect(result.current.user).toEqual({ id: '1', name: 'Test' });
  });
});
```

---

## E2E 테스트 (Playwright)

```typescript
import { test, expect } from '@playwright/test';

test.describe('Login Flow', () => {
  test('should login successfully', async ({ page }) => {
    await page.goto('/login');
    await page.fill('[name="loginId"]', 'admin');
    await page.fill('[name="password"]', 'admin123!');
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/');
    await expect(page.locator('.user-name')).toContainText('관리자');
  });
});
```

### 런칭 브라우저 증거 계약

- DMS/Admin 런칭 spec은 첫 navigation 전에 공용 failure monitor를 연결해 console warning/error, pageerror, 관련 `requestfailed`, HTTP 5xx와 예상하지 않은 401/403을 수집합니다.
- refresh-cookie replay 방어를 완화하지 않습니다. 직렬 browser context는 session 복원으로 회전된 HttpOnly cookie가 반영된 storage state를 다음 context에 전달합니다.
- mutation spec은 원본 snapshot을 먼저 확보하고 LIFO cleanup을 실행한 뒤 post-state 동등성을 검증합니다. 본문 실패와 cleanup 실패는 함께 보고하며 cleanup 실패를 무시하지 않습니다.
- 런칭 proof는 desktop 1440×1000과 핵심 Admin/DMS navigation·settings의 mobile 390×844를 포함하고, API/proxy/console/runtime 오류가 있으면 화면이 보여도 실패입니다.
- Playwright artifact와 JSON report는 release SHA/run ID별 경로에 보존하며, 고정 `test-results`의 과거 결과를 현재 증거로 재사용하지 않습니다.

### 입력 의도 브라우저 증거 계약

- 검색·필터·lookup 공용 계약 변경은 `pnpm run test:e2e:input-intent`로 실행 중인 로컬 Docker 5앱을 모두 검증합니다.
- Admin/BMS/PMS/DMS/SNS는 선택 불가능한 고정 검증 집합입니다. Chromium CDP native `:autofill` pseudo-state를 header/sidebar에 강제하고, 계정명·사번형·점 포함 ID·이메일형 등 서로 다른 credential 후보가 필드별 거부 이벤트 1회와 원래 값 복구를 만드는지 증명합니다.
- 키보드·paste·composition·URL 소유 초기 query는 보존하고, BMS GET submit/reload 및 console/page/request/HTTP failure 0을 동시에 확인합니다.
- 실제 사용자 저장-profile 검증은 결정론적 CDP gate를 대체하지 않는 최종 인수 확인으로 별도 수행합니다.

---

## 수동 테스트 문서 형식

Jest 미도입 시 수동 테스트 문서 형식:

```markdown
### TC-AUTH-01: 정상 로그인

| 항목 | 내용 |
|------|------|
| **우선순위** | P0 |
| **전제조건** | 활성 사용자 존재 |
| **입력** | loginId: admin, password: admin123! |
| **실행 단계** | 1. POST /api/auth/login 요청 |
| **예상 결과** | 200 OK, tokens 반환 |
| **검증 항목** | accessToken JWT 형식 |
| **자동화** | ✅ 가능 |
| **테스트 결과** | ✅ PASS / ❌ FAIL |
| **테스트 일자** | 2026-02-04 |
| **테스터** | 홍길동 |
```

---

## CI 통합

- 정식 게이트는 GitLab `development` push의 verify 단계다: `pnpm run verify:gitlab-pipeline && pnpm run verify:core`(서버 Jest·DB 계약 시험 포함, `scripts/ci/run-app-job.sh`). GitHub Actions 트리거는 두지 않는다(`CORE-GATE-01`).
- 브라우저 E2E(`automation/tests/e2e`)는 게이트에 들어 있지 않으며 런칭 증거 수집 때 실행한다.
- 새 스크립트 시험(`*.test.mjs` 등)은 게이트가 실행하는 스크립트(예: `.codex/hooks/preflight.sh`, `verify:script-tests`)에 연결한다. 연결하지 않으면 `pnpm verify:test-gate-coverage`가 실패한다. 실제 Docker가 필요한 `--run` 수동 시험만 예외 목록(`scripts/verify-test-gate-coverage.mjs`의 `OPT_IN`)에 둔다(`CORE-GATE-06`). 새 검사 스크립트(`scripts/verify-*.mjs`)도 같다. 소스만 읽는 검사는 `verify:static-contracts`에 넣고, 실행 중인 앱·네트워크·배포 파일이 필요한 검사는 `RUNTIME_VERIFY`에 실행 방법과 함께 적는다. 게이트가 package.json 스크립트나 셸 파일에서 `node <파일>`로 실제로 실행하는 것만 연결로 센다. 다른 JS 검사가 문자열로 이름을 적은 것은 실행이 아니다.

---

## 테스트 작성 체크리스트

코드 작성 후 확인:

- [ ] 단위 테스트 작성 (서비스, 유틸리티)
- [ ] P0 케이스 모두 커버
- [ ] 에러 케이스 테스트
- [ ] 경계값 테스트
- [ ] 수동 테스트 시나리오 문서화
- [ ] 테스트 실행 및 통과 확인

---

## 관련 문서

**테스트 케이스**:
- [테스트 문서 인덱스](../../docs/pms/tests/README.md) - 테스트 상태 추적, 자동화 계획
- [인증 테스트](../../docs/pms/tests/auth/) - 로그인, 로그아웃, 토큰 갱신
