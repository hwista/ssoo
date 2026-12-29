# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> Claude Code 세션 시작 시 자동 로드되는 전역 규칙입니다.
> 경로별 상세 규칙은 `.github/instructions/` 및 각 서브디렉토리 `CLAUDE.md`를 참조하세요.

---

## 환경 요구사항

- **Node.js** ≥ 22.13.0 (`package.json` engines), **pnpm** 11 (`packageManager: pnpm@11.13.1`)
- **PostgreSQL** ≥ 15 (또는 로컬 Docker 전체 스택: `pnpm docker:up`)
- 환경변수: `.env` 파일 참조 (아래 "데이터베이스 명령" 섹션)
- Health check: `curl http://localhost:4000/api/health`
- 환경 설정: `.env.example` 복사 → `.env`. 시드 계정/데이터는 `pnpm db:seed` 실행 (스크립트: `.codex/scripts/db-seed.sh`)

---

## 프로젝트 개요

| 항목 | 값 |
|------|-----|
| 구조 | pnpm workspace + Turborepo |
| 앱 | `apps/server` (NestJS, 4000), `apps/web/admin` (Next.js, 3000), `apps/web/bms` (Next.js, 3001), `apps/web/pms` (Next.js, 3002), `apps/web/dms` (Next.js, 3003), `apps/web/sns` (Next.js, 3004) |
| 공유 패키지 | `packages/database` (Prisma), `packages/types`, `packages/web-auth`, `packages/web-shell`, `packages/web-ui`, `packages/eslint-config` |
| 아키텍처 | 모듈러 모놀리스 (도메인별 모듈 분리: common/pms/dms/sns/bms) |

---

<!-- ssoo-rules:principles:begin — .github/standards/rules.json 에서 생성. 직접 고치지 말고 pnpm rules:write -->
## 핵심 원칙 (12개)

1. **코드 정리** (`CORE-PRIN-01`): 사용 코드만 유지, 미사용 코드 즉시 삭제, 조기 추상화 금지
2. **코드-문서 동기화** (`CORE-PRIN-02`): 코드 변경 → 문서 갱신 → 커밋 (항상 동시 반영)
3. **증거 기반** (`CORE-PRIN-03`): 추정 금지, 파일 경로/라인번호 명시, "~일 것 같음" 금지
4. **승인 프로세스** (`CORE-PRIN-04`): 탐색 → 분석 → 계획 → 사용자 승인 → 실행
5. **점검 우선** (`CORE-PRIN-05`): 수정 전 반드시 탐색, "점검 → 분석 → 실행" 순서
6. **패키지 경계** (`CORE-PRIN-06`): `apps/` → `packages/` 방향만, 역방향/순환 참조 금지
7. **일관성** (`CORE-PRIN-07`): 기존 코드 패턴 참조 우선, 새 패턴 도입 시 사용자 승인 필요
8. **불확실성** (`CORE-PRIN-08`): 추정 대신 `[NEEDS CLARIFICATION: ...]` 사용 (최대 3개)
9. **사전 게이트** (`CORE-PRIN-09`): Simplicity, Anti-Abstraction, Integration 체크
10. **비판적 수용** (`CORE-PRIN-10`): 사용자 요청도 기술적 타당성 검증 후 수행, 무조건 긍정 금지
11. **기존 결과 보존** (`CORE-PRIN-11`): 새 작업이 기존 기능·동작·UI 외형을 왜곡·축소·변형 금지
12. **패턴 최우선 + 경계 관리** (`CORE-PRIN-12`): 워크스페이스 패턴 동일 적용, 역할/책임 경계 명확, 비대화 방지
<!-- ssoo-rules:principles:end -->

## Behavior Impact Gate

- 이미 구현되어 사용자가 볼 수 있는 화면, 버튼, 안내 문구, 오류/빈 상태, 수동 복구 동선, 권한 fallback 은 모두 사용자-visible 기능으로 취급한다.
- 사용자-visible 기능은 단순 미사용 코드나 dead code로 간주하지 않는다.
- 사용자가 명시적으로 지시하지 않은 삭제, 축소, 대체, 자동 병합, 다른 UI로 흡수하는 작업은 실행 전 사용자 확정 게이트를 거친다.
- 게이트 요청 시 기존 동작, 변경/제거 이유, 대체 사용자 동선, 실패 영향, 회귀 검증 방법을 함께 제시한다.
- 코드 정리 원칙과 충돌하면 기존 결과 보존과 사용자 확정 게이트가 우선한다.

---

## 폼·조회·선택 표현의 공용 계약

- 일반 화면·팝업의 폼은 `SsooFormGrid`/`SsooField`, 설정은 `SsooSettingsFields`로 열·span·라벨/컨트롤/안내를 정렬한다. 좁은 실제 컨테이너에서 열을 줄이며 앱 wrapper가 직접 필드의 subgrid를 끊지 않게 한다. 긴 메모·본문과 표·트리는 의미에 따라 full span 또는 `SsooFormRegion`을 명시한다.
- 대상 선택값은 readonly 입력으로 표시하고 찾기/변경·해제와 구분한다. 없음과 조회 미확인/실패를 혼동하지 않는다. 직접 편집하는 이름·검색어, enum Select, 다중 체크박스의 기존 기능을 일괄 대체하지 않는다.
- 같은 화면 조회 영역 펼침은 공용 Disclosure로 표시하고 업무 실행·다른 화면 이동과 구분한다. 평면 후보·조회표는 기존 DataGrid를 소비하며 별도 목록/페이지/카드 엔진을 만들지 않는다. 후보 적격·범위·권한·저장 처리는 담당 도메인이 소유한다.
- 전문 병합시트·행편집·WBS·트리·편집기·미디어의 의미와 조작은 보존한다. 공용 변경의 모든 영향 소비자와 연결 동선은 PC/모바일에서 기능·사용성을 나누어 검수한다. 대표 화면·정적 검사 통과를 전체 완료로 확대하지 않는다.
- 상세 정본: `docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md`.

## 상위 범위 → 하위 대상 데이터 연계

- 사용자 확정(2026-12-03): 등록·수정·목록 검색·필터·대상 선택·화면 이동에서 실제 데이터 관계에 따라 상위 범위를 먼저 정하고 하위 후보를 좁힌다. 단순 필드 순서 변경으로 완료하지 않는다.
- 상위 조건은 후보 API·조회 캐시 키·페이지·선택 유효성·저장 검증까지 연결한다. 조건 변경 시 페이지와 종속 조회를 초기화하고 이전 응답이 새 범위의 후보·선택을 덮지 않게 한다.
- 기존 하위 선택은 새 범위에서 유효한 경우 유지한다. 관계 해제가 필요한 편집은 영향과 대상을 확인한 뒤 처리하고 취소하면 원값을 유지한다. 조회 실패·미확인 상태를 연결 없음으로 간주하지 않는다.
- 서버는 저장 시 권한과 실제 관계를 다시 검사한다. 명시한 상위 범위를 하위 선택의 값으로 조용히 바꾸지 않는다. 기존 생략 입력의 호환 처리는 명시 입력 검증과 구분한다.
- 공용 UI는 표현과 조립을 재사용하며 후보 적격·관계·변경 처리는 담당 도메인이 소유한다. 실제 의존성이 없는 필터를 억지 계층으로 만들거나 단계별 화면을 일괄 신설하지 않는다.
- 검수는 조건 변경·늦은 응답·선택 유지/해제·취소·화면 이동 문맥·서버 불일치 거부를 연결해서 수행한다. 조사한 대표 흐름을 전체 데이터의 연계 완료로 확대하지 않는다.

## 네이밍 규칙

| 대상 | 규칙 | 예시 |
|------|------|------|
| 컴포넌트 | PascalCase | `ProjectCard.tsx` |
| 훅 | use 접두사 + camelCase | `useAuth.ts` |
| 유틸 | camelCase | `formatDate.ts` |
| 타입/인터페이스 | PascalCase | `User`, `ProjectDto` |
| 상수 | UPPER_SNAKE_CASE | `DEFAULT_PAGE_SIZE` |
| 스토어 | kebab-case + `.store.ts` | `tab.store.ts` |

### 디렉토리-파일 명명 규칙

디렉토리 하위 컴포넌트는 디렉토리명을 파일명 prefix로 사용하지 않음:

```
✅ editor/Toolbar.tsx
❌ editor/EditorToolbar.tsx
```

---

## 레이어 아키텍처

```
pages → templates → common → ui
  ↓
hooks → stores → lib/api
```

- 상위 → 하위만 참조 가능
- 역방향 참조 금지 (ui → pages ❌)
- 순환 참조 금지

---

## 아키텍처 패턴

### PMS MDI Keep-Alive (탭 시스템)

```
URL은 항상 `/` → ContentArea가 탭 기반으로 페이지 동적 로드
TabBar ↔ tab.store → ContentArea가 활성 탭의 컴포넌트 렌더링
```

- 탭 전환 시 URL 변경 없음, 컴포넌트 keep-alive 방식
- 탭 상태는 `tab.store.ts`에서 관리
- 새 페이지 추가 시 `src/components/layout/ContentArea.tsx`의 `pageComponents` 맵에 lazy import를 등록
- Zustand 스토어는 `auth.store.ts`, `tab.store.ts`, `menu.store.ts`, `sidebar.store.ts`, `layout.store.ts`, `confirm.store.ts`를 사용

### DMS 서버 경계 (웹 route = 프록시)

```
apps/web/dms/src/app/api/*/route.ts → app/api/_shared/serverApiProxy → NestJS apps/server/src/modules/dms/*
```

- DMS 웹 route는 서버로 전달하고 응답 형식만 맞춘다. 업무 로직·권한 판정·`fs` 접근은 서버 DMS 모듈이 소유한다.
- 서버 `modules/dms/runtime/`의 모듈 싱글턴은 DI 도입 전 구조이며 새 코드에서 늘리지 않는다(코어 P3·P4에서 DI 이전)

### 데이터베이스 (Multi-Schema Prisma)

- PostgreSQL 5개 스키마: `common`, `pms`, `dms`, `sns`, `bms`
- 히스토리 테이블 패턴: 주 테이블 `cm_code` → 이력 테이블 `cm_code_h` (historySeq 복합 PK)
- 공통 감사 컬럼: `createdBy`, `createdAt`, `updatedBy`, `updatedAt`
- DB 테이블 네이밍은 `{스키마접두사}_{도메인}_m` 패턴을 사용
- BigInt PK는 API 응답에서 `string`으로 직렬화해야 함
- 도메인 스키마(`pms`·`dms`·`sns`·`bms`) 사이 FK는 금지하고 애플리케이션 레벨 조인을 사용한다. 도메인 → `common` FK(사용자·조직 등 공통 마스터 참조)만 허용한다(`CORE-PROH-19`, 시험 TC-DB-14)

### 서버 아키텍처 핵심

- `DatabaseService`는 Prisma 래퍼이며 Controller에서 직접 Prisma를 사용하지 않음
- 도메인 모듈은 `modules/common/`, `modules/pms/`, `modules/sns/`, `modules/dms/`, `modules/bms/` 구조를 따른다
- 인증은 `JwtAuthGuard`, `RolesGuard`, `@CurrentUser()`, `@Public()` 패턴을 사용
- `GlobalHttpExceptionFilter`, `RequestContextInterceptor`, 전역 `ValidationPipe`를 기본 전제로 한다
- 모든 엔드포인트는 `/api` prefix를 사용하고, OpenAPI 스펙은 `/api/openapi.json`에서 제공한다

### PMS API 클라이언트 패턴

- Axios 인스턴스와 인터셉터로 토큰을 자동 주입한다
- 401 응답 시 refreshToken으로 자동 갱신 후 원 요청을 재시도한다
- 서버 상태는 TanStack Query 훅(`hooks/queries/`) 패턴으로 관리한다
- Import alias는 `@/*` → `./src/*` 를 사용한다

### Prisma Client Extensions

- `commonColumnsExtension`: 감사 컬럼 자동 세팅. `createPrismaClient()`가 적용하는 유일한 Extension이며 `DatabaseService`를 통해서만 쓴다
- soft delete·활성 필터 Extension은 적용된 곳이 없어 2026-12-29 삭제했다. 삭제와 `isActive` 조회 조건은 각 서비스 쿼리에서 명시한다

---

<!-- ssoo-rules:prohibitions:begin — .github/standards/rules.json 에서 생성. 직접 고치지 말고 pnpm rules:write -->
## 금지 사항 (20개)

각 항목 끝은 강제 수준이다: 강제(커밋·push·CI가 막음) · 부분(일부 범위·경고) · 리뷰(사람·에이전트 리뷰) · 미강제.

1. **와일드카드 export** (`export * from`) · `CORE-PROH-01` · 강제
2. **any 타입 사용** - `unknown` 또는 구체적 타입 사용 · `CORE-PROH-02` · 강제
3. **역방향 의존성** - ui가 pages 참조, packages가 apps 참조, 서버 common이 도메인 참조 · `CORE-PROH-03` · 부분
4. **미사용 코드 커밋** - Dead Code는 삭제 · `CORE-PROH-04` · 부분
5. **불필요한 추상화** - BaseService 등 · `CORE-PROH-05` · 리뷰
6. **문서 갱신 없이 코드 커밋** · `CORE-PROH-06` · 리뷰
7. **근거 없는 추정** - 증거 없이 "~일 것 같음" 금지 · `CORE-PROH-07` · 리뷰
8. **요청하지 않은 컨테이너 래핑** - 컨트롤 요청 시 컨트롤만 생성 · `CORE-PROH-08` · 리뷰
9. **디렉토리명 접두사 파일명 중복** - `editor/EditorToolbar.tsx` 금지 · `CORE-PROH-09` · 부분
10. **사용자 요청의 무조건적 수용/긍정** - 기술적 타당성 검증 없이 그대로 수행 · `CORE-PROH-10` · 리뷰
11. **기존 기능·동작·UI 외형의 왜곡/축소/변형** - 새 작업이 기존 결과물을 훼손 · `CORE-PROH-11` · 리뷰
12. **역할/책임 경계 무시한 비대 모듈** - 하나의 파일/컴포넌트에 과도한 책임 집중 · `CORE-PROH-12` · 리뷰
13. **DMS에서 `@ssoo/database` 직접 import 또는 Next API 프록시 경계 우회** - DMS는 웹 앱이며 DB 접근은 서버/플랫폼 경계를 통해 관리 · `CORE-PROH-13` · 부분
14. **사용자-visible 기능의 임의 제거/대체** - 명시 지시 없는 화면·버튼·복구 동선·상태 표현 제거는 Behavior Impact Gate 없이 수행 금지 · `CORE-PROH-14` · 리뷰
15. **Controller에서 Prisma 직접 사용** - `DatabaseService`는 서비스 계층에서만 사용 · `CORE-PROH-15` · 강제
16. **공용 패키지로 흡수 가능한 기능의 앱별 중복 구현** - 인증 `@ssoo/web-auth`, 셸 `@ssoo/web-shell`, UI `@ssoo/web-ui`, 계약 `@ssoo/types`를 우선 확장 · `CORE-PROH-16` · 리뷰
17. **BigInt ID를 API/공유 타입 경계에서 number로 다루기** - 응답에서는 string · `CORE-PROH-17` · 강제
18. **PMS 새 페이지 path 추가 시 `ContentArea.tsx` 매핑 누락** · `CORE-PROH-18` · 부분
19. **Prisma schema에 도메인 스키마 간 직접 FK 추가** - 도메인(pms·dms·sns·bms) 사이는 애플리케이션 레벨 조인, 도메인 → common FK만 허용 · `CORE-PROH-19` · 강제
20. **규칙 정본 변경 후 생성·동기화 검사 누락** - `.github/standards/rules.json` 수정 뒤 `pnpm rules:write`, `pnpm run codex:verify-sync` · `CORE-PROH-20` · 강제
<!-- ssoo-rules:prohibitions:end -->

---

## 커밋 메시지 형식

```
<type>(<scope>): <subject>
```

- **Type**: `feat` | `fix` | `docs` | `style` | `refactor` | `perf` | `test` | `build` | `ci` | `chore` | `revert`
- **Scope** (필수, 쉼표로 여러 개): `server` | `database` | `types` | `web-admin` | `web-bms` | `web-pms` | `web-dms` | `web-sns` | `web-auth` | `web-shell` | `web-ui` | `eslint-config` | `platform` | `ci` | `docs` | `deps`
- `commitlint.config.mjs`로 자동 검증 (subject 최대 100자)

---

## 개발 서버 실행

| 앱 | 명령어 | 포트 | 비고 |
|----|--------|------|------|
| 전체 | `pnpm dev` | - | 모든 워크스페이스 dev 스크립트 병렬 실행 (turbo) |
| server | `pnpm dev:server` | 4000 | NestJS |
| web-admin | `pnpm dev:web-admin` | 3000 | Next.js |
| web-bms | `pnpm dev:web-bms` | 3001 | Next.js |
| web-pms | `pnpm dev:web-pms` | 3002 | Next.js |
| web-dms | `pnpm dev:web-dms` | 3003 | Next.js |
| web-sns | `pnpm dev:web-sns` | 3004 | Next.js |

### 앱별 빌드 / 린트 / 타입 체크

```bash
pnpm build                                    # 전체 빌드
pnpm lint                                     # 전체 린트
turbo lint --filter=server                    # 서버만 린트
turbo lint --filter=web-pms                   # PMS만 린트
pnpm -C apps/server exec tsc --noEmit         # 서버 타입 체크
pnpm -C apps/web/pms exec tsc --noEmit        # PMS 타입 체크
pnpm --filter web-dms exec tsc --noEmit       # DMS 타입 체크
pnpm --filter web-admin exec tsc --noEmit     # Admin 타입 체크
```

### 데이터베이스 명령

```bash
pnpm db:up          # PostgreSQL (pgvector/pgvector:pg17) Docker 컨테이너 시작
pnpm db:push        # Prisma 스키마를 DB에 반영
pnpm db:seed        # 기초 데이터 삽입 (SQL 시드)
pnpm db:triggers    # 히스토리 트리거 설치
pnpm db:generate    # Prisma Client 생성
pnpm db:setup       # docker up → generate → push → seed → triggers (헬스체크 포함 일괄 초기화)
```

필수 환경변수 (`.env`):
```
DATABASE_URL="postgresql://ssoo:ssoo_dev_pw@localhost:5432/ssoo_dev?schema=public"
PORT=4000
JWT_SECRET=...
JWT_REFRESH_SECRET=...
NEXT_PUBLIC_API_URL=http://localhost:4000/api
```

환경 설정:

```bash
cp .env.example .env
pnpm install
```

---

## 빌드 & 검증 명령

| 용도 | 명령어 |
|------|--------|
| 타입 체크 | `npx tsc --noEmit` (앱별) 또는 `pnpm build` |
| 코어 게이트 (GitLab verify와 동일) | `pnpm verify:core` |
| 전체 타입 체크 | `pnpm typecheck` (turbo, 11개 워크스페이스) |
| lint 프리셋 점검 | `pnpm verify:lint-presets` |
| 규칙 레지스트리 점검/생성 | `pnpm rules:verify` / `pnpm rules:write` |
| 문서 상대 링크 점검 (기준선) | `pnpm docs:links:verify` (해소 후 `node scripts/verify-doc-links.mjs --prune`) |
| 의존성 감사 기준선 | `pnpm security:audit:baseline` |
| 린트 | `pnpm lint` |
| Production 의존성 감사 | `pnpm security:audit` |
| DMS 빌드 | `pnpm run build:web-dms` |
| DMS 가드 | `pnpm run codex:dms-guard` |
| GitLab workspace 동기화 | `pnpm run codex:workspace-sync-from-gitlab` (LSWIKI ← GitLab `LSITC_WEB/LSWIKI`; legacy alias: `codex:dms-sync-from-gitlab`) |
| GitLab workspace 배포 | `pnpm run codex:workspace-publish` (사내: GitHub + GitLab 양쪽 push·일치 확인, 사외: GitHub 백업만 push하고 GitLab 대기 표시; legacy alias: `codex:dms-publish`). 절차: `docs/common/guides/git-remotes.md` |
| 문서 점검 | `node .github/scripts/check-docs.js` |
| 패턴 점검 | `node .github/scripts/check-patterns.js` |
| 디자인 점검 | `node .github/scripts/check-design.js` |
| SDD 구조 점검 | `node .github/scripts/sdd-verify.js --quick` |
| Codex 동기화 검증 | `node .codex/scripts/verify-codex-sync.js` |
| Codex preflight | `pnpm run codex:preflight` |
| 전체 클린 | `pnpm clean` (turbo clean + node_modules 삭제) |
| 접근제어 스모크 | `pnpm verify:access-smoke` |
| 접근제어 CI 묶음 | `pnpm verify:access-ci` (smoke + admin + dms) |
| Docker 운영 | `pnpm docker:up` / `docker:down` / `docker:logs` / `docker:ps` |
| 문서 생성 (TypeDoc) | `pnpm docs:typedoc` |
| 문서 생성 (OpenAPI) | `pnpm docs:openapi` |
| 문서 생성 (DB) | `pnpm docs:db` |
| 문서 생성 (Storybook) | `pnpm docs:storybook` |
| 문서 일괄 생성/검증 | `pnpm docs:all` |

- 별도 로컬 컨테이너 교체도 정상 검증·recovery enrollment 후 `storage:docker:record-release <receipt.json>`으로 현재·직전 7서비스를 등록한다. 이미 런타임 잠금을 소유하면 같은 잠금 안에서 `node scripts/storage/docker-job.mjs local record-release <receipt.json>`을 호출한다. 등록 자체는 삭제하지 않으며 만료 정리는 명시 등록한 데이터 없는 웹 롤백만 재검증한다. 상세는 `docs/common/guides/storage-maintenance.md`를 따른다.

### 관측형 실행

`pnpm build`, `pnpm lint`, `pnpm security:audit`, `pnpm docs:verify`, `pnpm codex:preflight`, `pnpm verify:access-*` 는 모두 `*:observed` 변형으로 실행됨 (`package.json` 참조).

- `*:observed` = `scripts/run-observed-command.sh` 래퍼 (machine-local observer가 있으면 연결하고, 없으면 raw 명령으로 fallback)
- raw 명령은 `:raw` suffix 사용 (예: `pnpm run build:raw`, `pnpm run lint:raw`) — 래핑 노이즈 없이 디버깅할 때
- local observer 경로: `LSWIKI_COMMAND_OBSERVER` 또는 `agent-system/local/observe-command.sh`
- `pnpm run harness:*` 는 compatibility stub 이며, 필요 시 `agent-system/local/harness-command.sh` 를 통해 machine-local handler 를 연결한다.
- 상세: `scripts/run-observed-command.sh`, `scripts/harness-compat.sh`, `AGENTS.md`

### 테스트

| 범위 | 명령어 |
|------|--------|
| 전체 (turbo) | `pnpm test` |
| server만 | `pnpm test:server` 또는 `pnpm -C apps/server test` |
| server watch | `pnpm -C apps/server test:watch` |
| server 커버리지 | `pnpm -C apps/server test:cov` (출력: `apps/server/coverage/`) |
| 단일 파일 | `pnpm -C apps/server exec jest <path>` |

- **server**: Jest 운영 중. 위치 `apps/server/test/**/*.spec.ts`, 설정 `apps/server/jest.config.ts`
- **web 앱 (pms/dms/sns/admin)**: test 스크립트 없음 (미도입). `turbo test` 시 노옵 처리
- 작성 규칙: `.github/instructions/testing.instructions.md`

### CI

- 정식 게이트는 GitLab `development` push의 verify 단계 하나다: `pnpm run verify:gitlab-pipeline && pnpm run verify:core` (`scripts/ci/run-app-job.sh`).
- `pnpm verify:core` = preflight → `verify:lint-presets` → 전체 lint → 전체 `typecheck` → 서버 시험 → `db:contract:test` → `docs:verify`. 로컬에서도 같은 명령으로 확인한다.
- GitHub(origin)는 개인 백업 push 전용이며 워크플로 트리거를 두지 않는다. GitLab은 사내망에서만 닿으므로 사외에서는 `codex:workspace-publish`가 GitHub만 push하고, 사내에서 같은 명령을 다시 실행해 GitLab에 반영한다(`docs/common/guides/git-remotes.md`). 한 번도 실행되지 않던 `.github/workflows/pr-validation.yml`은 2026-12-29 삭제했다(`.github/workflows/`에는 수동 실행용 `ai-rag-runtime.yml`만 남음).
- 기존 위반은 기준선으로 관리한다: ESLint `eslint-suppressions.json`(워크스페이스별), 의존성 감사 `.github/standards/audit-baseline.json`, 깨진 문서 링크 `.github/standards/doc-links-baseline.json`. 기준선은 줄어들기만 하며, 해소한 위반을 기준선에서 지우지 않아도 실패한다(`eslint --prune-suppressions`, `node scripts/verify-audit-baseline.mjs --prune`).

---

## 문서 관리

### 계층 구조

| 계층 | 경로 | 역할 |
|------|------|------|
| 깃헙독스 코어 | `.github/` | 프로세스 표준 (정본, 이식 가능) |
| 깃헙독스 서비스 | `.github/instructions/` | 서비스별 규칙 |
| 레포독스 | `docs/` | 산출물 문서 (레포 전용) |

### Diataxis 분류

- `tutorials/` - 학습 (step-by-step)
- `guides/` - 문제 해결 (How-to)
- `reference/` - 기술 명세 (자동 생성)
- `explanation/` - 개념 이해 (architecture/domain/design)

### 코드 변경 시 필수

- Changelog 항목 추가
- 관련 문서 동시 업데이트

---

## 경로별 상세 규칙

| 경로 | 참조 인스트럭션 |
|------|----------------|
| `apps/server/**` | `.github/instructions/server.instructions.md` |
| `apps/web/pms/**` | `.github/instructions/pms.instructions.md` |
| `apps/web/dms/**` | `.github/instructions/dms.instructions.md` + `apps/web/dms/CLAUDE.md` |
| `apps/web/sns/**` | `.github/instructions/sns.instructions.md` |
| `apps/web/admin/**` | 전용 인스트럭션 미작성. `.github/instructions/pms.instructions.md` 패턴 준용 |
| `apps/web/bms/**` | 전용 인스트럭션 미작성(BMS 담당자 소유). 플랫폼 공통은 `web-packages.instructions.md` + `docs/common/explanation/architecture/ssoo-frame-system.md` |
| `packages/database/**` | `.github/instructions/database.instructions.md` |
| `packages/types/**` | `.github/instructions/types.instructions.md` |
| `packages/web-auth/**` | `.github/instructions/web-packages.instructions.md` |
| `packages/web-shell/**` | `.github/instructions/web-packages.instructions.md` |
| `packages/web-ui/**` | `.github/instructions/web-packages.instructions.md` |

---

## 멀티 에이전트 동기화

### 정본 계층

| 계층 | 위치 | 에이전트 |
|------|------|---------|
| 규칙 정본 | `.github/standards/rules.json` | 원칙·금지·코어 규칙(ID·강제 수준·강제 장치) |
| 정본 | `.github/` | GitHub Copilot |
| 미러 | `.codex/instructions/` | Codex CLI |
| 미러 | `CLAUDE.md` | Claude Code |

### 규칙 변경 시 순서

1. 원칙·금지·코어 규칙은 `.github/standards/rules.json`을 고치고 `pnpm rules:write`로 세 문서의 생성 블록(`ssoo-rules:*`)을 갱신한다. 생성 블록은 직접 고치지 않는다.
2. 그 밖의 규칙은 `.github/` (정본) 먼저 수정
3. `.codex/instructions/` 미러 반영
4. `CLAUDE.md` 미러 반영
5. `pnpm rules:verify`, `node .codex/scripts/verify-codex-sync.js` 실행 (둘 다 preflight에 포함)
6. 검증 실패 시 커밋 불가

체크리스트 상세: `.github/guides/agent-sync-checklist.md`

---

## 추가 진입점 문서

| 파일 | 역할 |
|------|------|
| `AGENTS.md` | Codex 에이전트 진입점. 하네스 관측 의무, 정본 참조 순서 명시 |
| `HANDOFF.md` | 현재 진행 작업의 세션 핸드오프 컨텍스트 (다음 작업자 인계용) |
| `README.md` | 일반 온보딩 (개발자 대상). CLAUDE.md 와 역할 분리 |
| `.codex/instructions/` | Codex 정본 (Codex CLI 가 우선 참조) |
