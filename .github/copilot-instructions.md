# SSOO 모노레포 - GitHub Copilot 전역 가이드라인

> 이 파일은 Copilot이 SSOO를 처음 읽을 때 보는 repo-wide 진입점입니다.
> 경로별 상세 규칙은 `.github/instructions/*.md`가 우선합니다.
> `.github` 규칙을 바꾸면 `pnpm run codex:verify-sync`로 CLAUDE/Codex mirror marker를 확인하세요.

---

## 저장소 개요

SSOO(삼삼오오)는 SI/SM 조직의 **Opportunity -> Project -> System** 흐름을 하나로 묶는 pnpm workspace + Turborepo 모노레포입니다. 서버와 Admin/BMS/PMS/DMS/SNS 웹 앱이 공유 타입, 공용 인증 런타임, 공용 웹 셸을 함께 사용하고, 프로세스 정본은 `.github/`, 산출물 문서는 `docs/`와 `docs/dms/`에 둡니다.

| 영역 | 위치 | 역할 |
|------|------|------|
| Server | `apps/server` | NestJS REST API, JWT 인증, Swagger/OpenAPI, 공통 백엔드 진입점 |
| Admin | `apps/web/admin` | 사용자/역할/조직 및 DMS 운영 설정을 다루는 관리 프론트엔드 |
| BMS | `apps/web/bms` | 영업기회/견적/계약/PMS 인계 흐름을 다루는 영업 프론트엔드 |
| PMS | `apps/web/pms` | 프로젝트 관리 프론트엔드, keep-alive MDI 탭 셸 |
| DMS | `apps/web/dms` | 문서 관리 프론트엔드, same-origin Next API 프록시를 통해 서버 DMS 모듈과 통신 |
| SNS | `apps/web/sns` | 콘텐츠 관리 프론트엔드, App Router 기반 피드/게시판/프로필 셸 |
| Database | `packages/database` | Prisma Client, multi-schema PostgreSQL, request-context 기반 감사 메타데이터 |
| Types | `packages/types` | `common/`, `bms/`, `pms/`, `dms/`, `sns/` 서브패스 중심의 type-only 공유 계약 |
| Web Auth | `packages/web-auth` | 공통 auth storage, auth API adapter, auth store factory, bootstrap UI |
| Web Shell | `packages/web-shell` | Admin/BMS/PMS/DMS/SNS가 공통으로 쓰는 4슬롯 app frame, header, sidebar, tabbar, content/page chrome primitive |
| Web UI | `packages/web-ui` | 공통 Tailwind preset, semantic typography/spacing/radius token, Button/Badge/Card/Input/Table primitive |

핵심 도메인 키워드: `Project`, `Customer`, `Menu`, `Post`, `Skill`, `Document`.

---

## 빌드, 테스트, 린트, 검증 명령

### 기본 세팅 및 실행

- 요구사항은 Node.js 22.13 이상, Corepack으로 고정한 pnpm 11.13.1, PostgreSQL 15 이상입니다. Docker compose를 사용할 때 루트 `.env`의 `DATABASE_URL`은 host CLI 기준(`localhost`)으로 유지하고, 컨테이너 내부 연결은 `DOCKER_*` 환경변수로 분리합니다.

| 작업 | 명령 | 비고 |
|------|------|------|
| 초기 세팅 | `cp .env.example .env && pnpm install` | 루트 워크스페이스 설치 |
| DMS 로컬 env | `cp apps/web/dms/.env.example apps/web/dms/.env.local` | DMS runtime env가 필요할 때 |
| Docker 로컬 전체 스택 | `pnpm docker:up` | `compose.yaml + compose.local.yaml`, postgres + db-init + server + Admin + BMS + PMS + DMS + SNS |
| Docker 프로덕션 gate/실행 | `pnpm docker:production:verify-env` → `pnpm docker:production:config` → `pnpm docker:production:up` | `.env.production + compose.production.yaml`, fail-closed 보안/경로 검증 선행 |
| DB 부트스트랩 | `pnpm db:setup` | DB 생성/스키마/시드/트리거 초기화 |
| 전체 개발 서버 | `pnpm dev` | Turborepo 개발 서버 |
| 서버 개발 서버 | `pnpm dev:server` | `http://localhost:4000` |
| Admin 개발 서버 | `pnpm dev:web-admin` | `http://localhost:3000` |
| BMS 개발 서버 | `pnpm dev:web-bms` | `http://localhost:3001` |
| PMS 개발 서버 | `pnpm dev:web-pms` | `http://localhost:3002` |
| DMS 개발 서버 | `pnpm dev:web-dms` | `http://localhost:3003` |
| SNS 개발 서버 | `pnpm dev:web-sns` | `http://localhost:3004` |
| Health check | `curl http://localhost:4000/api/health` | 서버 기동 확인 |
| OpenAPI JSON | `curl http://localhost:4000/api/openapi.json` | Swagger 문서 원본 |

### 빌드, 린트, 타입 체크

| 작업 | 명령 | 비고 |
|------|------|------|
| 전체 빌드 | `pnpm build` | 관측형 wrapper (`pnpm run build:raw` = `turbo build --concurrency=1`) |
| 전체 린트 | `pnpm lint` | 관측형 wrapper (`pnpm run lint:raw` = `turbo lint`) |
| 서버 빌드 | `pnpm build:server` | |
| BMS 빌드 | `pnpm build:web-bms` | |
| PMS 빌드 | `pnpm build:web-pms` | |
| DMS 빌드 | `pnpm build:web-dms` | |
| SNS 빌드 | `pnpm build:web-sns` | |
| Admin 빌드 | `pnpm build:web-admin` | |
| 서버 타입 체크 | `pnpm --filter server exec tsc --noEmit` | |
| BMS 타입 체크 | `pnpm --filter web-bms exec tsc --noEmit` | |
| PMS 타입 체크 | `pnpm --filter web-pms exec tsc --noEmit` | |
| DMS 타입 체크 | `pnpm --filter web-dms exec tsc --noEmit` | |
| SNS 타입 체크 | `pnpm --filter web-sns exec tsc --noEmit` | |
| Admin 타입 체크 | `pnpm --filter web-admin exec tsc --noEmit` | |
| Types 패키지 빌드 | `pnpm --filter @ssoo/types build` | |
| Database 패키지 빌드 | `pnpm --filter @ssoo/database build` | |
| Web Auth 패키지 빌드 | `pnpm --filter @ssoo/web-auth build` | |
| Web Shell 패키지 빌드 | `pnpm --filter @ssoo/web-shell build` | |
| Web UI 패키지 빌드 | `pnpm --filter @ssoo/web-ui build` | |
| DB 시작 | `pnpm db:up` | Docker Compose postgres |
| 폐기 가능한 로컬 DB 스키마 실험 | `pnpm db:push:unsafe-local` | 기존 `db:push`는 호환 alias; 배포 이력 대체 금지 |
| Launch migration 적용/상태 | `pnpm db:migrate:deploy` / `pnpm db:migrate:status` | 새 DB와 launch-managed DB |
| Launch baseline 검증 | `pnpm db:baseline:verify` | 일회용 DB deploy/status/schema parity |
| 실제 DB launch 계약 검증 | `pnpm db:runtime:verify` | migration checksum/native contract/trigger/pending/drift fail-closed |
| DB 시드 | `pnpm db:seed` | `.codex/scripts/db-seed.sh` |
| DB 트리거 설치 | `pnpm db:triggers` | 히스토리 트리거 적용 |
| Production 의존성 감사 | `pnpm security:audit` | 관측형 wrapper, high/critical 발견 또는 registry 미검증 시 실패 |
| Sharp native runtime | `pnpm security:sharp-runtime` | Next.js optional sharp 0.35.5/libvips 8.18.7 로드와 실제 PNG 변환 검증 |
| Style runtime | `pnpm security:style-runtime` | 실제 스타일 생성에서 탭·사이드바의 기존 hover 표시·클릭 규칙 보존 검증 |

- `turbo.json`에서 `build`는 의존 패키지의 `^build`를 먼저 실행하고, `lint`/`test`도 `^build` 이후 실행됩니다. 특정 워크스페이스만 볼 때는 루트 alias나 `turbo <task> --filter=<workspace>`를 사용합니다.

### 테스트와 타깃 검증

- 루트 `pnpm test`는 `turbo test`이고, 현재 실제 테스트 스크립트는 서버 패키지의 Jest가 담당합니다.
- 서버 전체 테스트: `pnpm test:server` 또는 `pnpm -C apps/server test`
- 서버 단일 테스트 파일/케이스: `pnpm -C apps/server test -- test/path/to/file.spec.ts` 또는 `pnpm -C apps/server exec jest test/path/to/file.spec.ts -t "case name"`
- 서버 watch/coverage: `pnpm -C apps/server test:watch`, `pnpm -C apps/server test:cov`
- 웹 앱에는 별도 `test` 스크립트가 없으므로 변경 범위에 맞춰 app별 type-check/build와 아래 타깃 검증을 사용합니다.
- 가장 좁은 범위의 검증 명령은 다음과 같습니다.
  - `pnpm verify:access-smoke`
  - `pnpm verify:access-admin`
  - `pnpm verify:access-dms`
  - `pnpm -C apps/web/dms run check:golden-example`
  - `pnpm -C apps/web/dms run check:shell-body-contract`
  - `pnpm -C apps/web/dms run check:user-scope-contract`

### 규칙/문서 검증

| 작업 | 명령 | 비고 |
|------|------|------|
| Preflight | `pnpm run codex:preflight` | 작업 전 기본 게이트 |
| Sync 검증 | `pnpm run codex:verify-sync` | `.github` <-> `.codex`/`CLAUDE` marker 확인 |
| Push guard | `pnpm run codex:push-guard` | push 전 게이트 |
| DMS 가드 | `pnpm run codex:dms-guard` | DMS 변경 시 |
| Production 의존성 감사 | `pnpm security:audit` | `pnpm audit --prod --audit-level high`, 공개 전 registry evidence 필수 |
| SSOO frame/page recipe 검증 | `pnpm run verify:ssoo-frame -- --skip-runtime` | 내부 페이지 `contentPage` route contract, 저수준 MDI content primitive 우회, shell/page recipe 회귀 차단 |
| UI style boundary 검증 | `pnpm run verify:ui-style-boundary` | 공용 원자/페이지 템플릿/auth surface, 앱 globals/Tailwind, domain reusable surface, 최종 페이지 내부의 font/theme/raw visual token 재정의 차단(`white`/`black` 포함) |
| 문서 검증 | `node .github/scripts/check-docs.js --all` | 문서/규칙 변경 시 |
| 패턴 검증 | `node .github/scripts/check-patterns.js [파일경로]` | `export *`, `any`, 패턴 금지 검사 |
| 디자인 검증 | `node .github/scripts/check-design.js [파일경로]` | UI 변경 시 |
| SDD 구조 검증 | `node .github/scripts/sdd-verify.js --quick` | 구조/문서 점검 |
| Access verification pack | `pnpm verify:access-ci` | CI에서 DB + 서버 기동 후 실행 |

기본 계정: `admin` / `admin123!`

CI 기준선: GitLab `development` verify의 `pnpm verify:core` (정식 게이트, `scripts/ci/run-app-job.sh`). GitHub는 개인 백업 push 전용이며 워크플로를 트리거하지 않는다. 규칙 정본은 `.github/standards/rules.json`이다.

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

### Behavior Impact Gate

- 이미 구현되어 사용자가 볼 수 있는 화면, 버튼, 안내 문구, 오류/빈 상태, 수동 복구 동선, 권한 fallback 은 모두 사용자-visible 기능입니다.
- 사용자-visible 기능은 단순 미사용 코드나 dead code로 간주하지 않는다.
- 사용자가 명시적으로 지시하지 않은 삭제, 축소, 대체, 자동 병합, 다른 UI로 흡수하는 작업은 실행 전 사용자 확정 게이트를 거칩니다.
- 게이트 요청 시 기존 동작, 변경/제거 이유, 대체 사용자 동선, 실패 영향, 회귀 검증 방법을 함께 제시합니다.
- 코드 정리 원칙과 충돌하면 기존 결과 보존과 사용자 확정 게이트가 우선합니다.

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

## 아키텍처

### 워크스페이스 경계

```text
apps/server   -> packages/database, packages/types
apps/web/admin -> packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/bms  -> packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/pms  -> packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/dms  -> packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/sns  -> packages/types, packages/web-auth, packages/web-shell, packages/web-ui
packages/*    -> never import apps/*
```

- `packages/`는 `apps/`를 참조하지 않습니다.
- DMS는 workspace 앱이지만 **`@ssoo/database`를 직접 import하지 않고**, Next API 프록시를 통해 서버 DMS 모듈로만 접근합니다.

### 서버 요청/응답 흐름

- `apps/server/src/main.ts`는 `/api` 전역 prefix, CORS, `ValidationPipe`, `/api/openapi.json` 노출을 설정합니다.
- `apps/server/src/app.module.ts`는 `CommonModule`, `PmsModule`, `SnsModule`, `DmsModule`, `BmsModule`을 조합하고 `RequestContextInterceptor`, `GlobalHttpExceptionFilter`, `ThrottlerGuard`를 전역 등록합니다.
- 일반적인 백엔드 호출 경로는 **Controller -> Service -> DatabaseService** 입니다.
- `DatabaseService`는 `@ssoo/database`의 `createPrismaClient()`를 감싸며, 새 모델 접근은 보통 `db.client.<model>` 패턴을 사용합니다.
- `apps/server/src/common/responses.ts`의 `success`, `paginated`, `error`, `notFound`, `deleted`가 공통 응답 모양의 기준입니다.

### Prisma Client Extensions

- DB는 Prisma multi-schema(`common`, `pms`, `dms`, `sns`, `bms`)를 사용합니다. 도메인 스키마 사이 직접 FK 대신 애플리케이션 레벨 조인을 유지하고(도메인 → `common` FK만 허용, 시험 TC-DB-14), 새 영속 모델은 필요 시 원본 테이블과 `_h` 히스토리 테이블/트리거를 함께 다룹니다.
- `packages/database/src/index.ts`의 `createPrismaClient()`는 현재 **`commonColumnsExtension`만 기본 적용**합니다.
- `RequestContextInterceptor`는 요청별 `userId`, `source`, `transactionId`를 `AsyncLocalStorage`에 넣고, `commonColumnsExtension`이 이를 읽어 `createdBy`, `updatedBy`, `lastSource`, `lastActivity`, `transactionId`를 자동 세팅합니다.
- soft delete·활성 필터 Extension은 적용된 곳이 없어 2026-12-29 삭제했습니다. 삭제와 `isActive` 조회 조건은 각 서비스 쿼리에서 명시합니다.
- PostgreSQL 히스토리 테이블/트리거는 row 기록을 담당하고, Prisma extension은 감사 메타데이터를 채우는 역할입니다.

### 공유 인증 구조

- `packages/web-auth`는 shared storage, `createAuthApiAdapter`, `createAuthStore`, `useProtectedAppBootstrap`, 로그인/로딩 UI를 제공합니다.
- Admin/BMS/PMS/DMS/SNS의 `src/stores/auth.store.ts`는 모두 `createAuthStore(...)`를 감싼 thin wrapper입니다.
- 각 앱의 `src/app/(main)/layout.tsx`는 `useProtectedAppBootstrap(...)`로 hydration, auth 확인, access hydrate, redirect를 공통 처리합니다.
- PMS/DMS는 기본 `AuthIdentity`를 그대로 쓰고, SNS/Admin은 profile display 필드를 덧붙인 `AuthUser`를 씁니다.

### 프론트엔드 앱별 큰 흐름

- **Admin**: App Router 기반 관리 앱입니다. `@ssoo/web-auth`를 공유하고, 사용자/역할/조직 화면과 DMS 운영 설정 화면을 `apps/web/admin/src/components/pages/*`와 `src/app/(main)/*`에서 연결합니다.
- **BMS**: 영업기회 중심 앱이며, `SsooWorkbenchShell`, `SsooAppHeader`, `SsooSidebarSurface`, `SsooMdiTabBar`, `SsooMdiTabbedContentArea`를 통해 4슬롯 app frame을 소비합니다.
- **PMS**: URL을 `/`에 고정한 keep-alive MDI 구조입니다. `apps/web/pms/src/components/layout/ContentArea.tsx`의 `pageComponents` 맵이 메뉴 path를 실제 페이지에 연결하고, 열린 탭은 unmount 하지 않은 채 숨깁니다.
- **DMS**: 브라우저는 `apps/web/dms/src/app/api/*/route.ts`를 호출하고, 이 라우트는 `serverApiProxy.ts`로 `authorization`/`cookie`를 전달해 서버 `/dms/*` 엔드포인트로 프록시합니다. `apps/server/src/modules/dms/dms.module.ts`가 access/search/ask/create/chat/git/file/storage/ingest/template 등 서버 기능 모듈을 묶습니다.
- DMS의 binary route는 `serverApiProxy.ts`에서 `/auth/session`으로 access token을 복원해 upstream 요청을 재시도할 수 있습니다.
- **SNS**: App Router 기반 페이지 라우팅을 사용하지만, auth bootstrap/store 패턴은 다른 웹 앱과 동일합니다. 공통 프레임은 `@ssoo/web-shell`의 `SsooAppFrame`, `SsooAppHeader`, `SsooSidebarSurface`, `SsooMdiTabBar`, `SsooMdiTabbedContentArea`로 맞춥니다.

### 공유 계약과 직렬화

- `packages/types`는 runtime 로직이 없는 **type-only 패키지**이며, 루트와 `common/`, `pms/`, `sns/`, `dms/` 서브패스를 모두 제공합니다.
- `packages/types`는 `export *` 대신 **명시적 re-export**를 사용합니다.
- Prisma의 BigInt PK/FK는 서버에서 `toBigInt`, `toIdString`, `serializeBigInt*` 헬퍼로 변환하고, API와 `@ssoo/types` 경계에서는 **문자열**로 직렬화합니다.

---

## 핵심 관례

| 주제 | 관례 |
|------|------|
| 프론트엔드 레이어 | `pages -> templates -> common -> ui`, `hooks -> lib/api -> stores` 방향만 허용합니다. |
| PMS 페이지 추가 | 메뉴 path를 만들었으면 `apps/web/pms/src/components/layout/ContentArea.tsx`의 `pageComponents` 맵에도 등록해야 실제 탭이 열립니다. |
| PMS/SNS API 패턴 | 도메인 API 함수는 `lib/api/endpoints/*`, 캐싱/조회는 `hooks/queries/use{Domain}.ts` 패턴을 우선 따릅니다. |
| DMS API 패턴 | 브라우저 로직은 `src/`에 두고, 서버 접근은 `src/app/api/*/route.ts -> serverApiProxy -> apps/server/src/modules/dms/*` 경계를 유지합니다. |
| Auth 공통화 | 앱별 auth store/login/logout/checkAuth 흐름을 새로 만들기보다 `@ssoo/web-auth` adapter/store/bootstrap을 확장합니다. |
| Shell 공통화 | 앱 프레임 레이아웃은 `@ssoo/web-shell`의 `SsooAppFrame`/`SsooWorkbenchShell`, `SsooAppHeader`, `SsooHeaderNotificationCenter`, `SsooSidebarSurface`, `SsooMdiTabBar`, `SsooMdiTabbedContentArea`, `SsooContentAreaState`를 우선 사용합니다. 알림센터 panel/filter chip/read-state 표면은 공용 primitive가 소유하고 앱은 현재 앱 chip 우선순위와 열기 action만 주입합니다. shell metric은 `SSOO_SHELL_METRICS`, 앱별 light/dark theme token은 `SSOO_THEME_PRESETS`/`body[data-ssoo-theme]`가 소유하며 앱은 데이터, 도메인 action, 사용자 preference key만 소유합니다. |
| UI 공통화 | Tailwind theme extension과 Button/Badge/Card/Input/Table/SegmentedControl 같은 반복 primitive는 `@ssoo/web-ui`를 사용합니다. 앱 로컬 `components/ui/*`는 `@ssoo/web-ui` named re-export adapter만 허용하며, raw 원자 태그/pseudo-control/primitive recipe className 재정의는 검증에서 실패합니다. `cn()` class merge는 `@ssoo/web-ui` 정본을 재사용해 SSOO typography/color token을 동시에 보존하고, DMS 문서 page action 리듬(36px control, 12px horizontal padding, 13px medium label)은 Button role size 기준선으로 둡니다. 공용 원자/페이지 템플릿/auth surface, 앱 globals/Tailwind/domain reusable surface, 최종 페이지 내부의 font/theme/raw visual token 재정의(`white`/`black` 포함)도 `verify:ui-style-boundary`에서 실패합니다. 외부 원본 문서의 exact visual/print renderer 예외는 final-page의 `design/source-fidelity-override` 블록과 실제 reference/evidence가 모두 있을 때만 허용합니다. |
| 서버 접근 | Controller에서 Prisma를 직접 쓰지 않고 `DatabaseService`를 통해 접근합니다. |
| 서버 응답 형식 | 서버는 공통 response helper 형식을 유지하고, BigInt ID는 문자열로 내보냅니다. |
| 공유 타입 | `packages/types`에는 런타임 로직을 넣지 않고, 명시적 re-export만 사용합니다. |
| GitLab workspace | push는 일반 `git push` 대신 `pnpm run codex:workspace-publish`를 사용합니다. 사내에서는 GitHub·GitLab 모두, 사외(GitLab 불통)에서는 GitHub 백업만 push하고 GitLab 대기를 표시합니다. GitLab branch가 앞서 있으면 `pnpm run codex:workspace-sync-from-gitlab`로 먼저 재통합합니다. 절차: `docs/common/guides/git-remotes.md` |
| 관측형 루트 스크립트 | `pnpm build`, `pnpm lint`, `pnpm security:audit`, `pnpm run codex:preflight`, `pnpm run docs:verify`, `pnpm run verify:access-*`는 `scripts/run-observed-command.sh` 관측 wrapper를 사용합니다. local observer가 없으면 raw 명령으로 fallback 합니다. raw 실행이 필요하면 `*:raw` 스크립트를 사용합니다. |

---

## 문서 관리 규칙

- `.github/copilot-instructions.md`와 `.github/instructions/*.md`는 **프로세스/규칙 정본**입니다.
- 경로별 상세 규칙은 이 파일보다 더 구체적이므로, 실제 수정 경로가 정해지면 해당 instruction 파일을 먼저 확인합니다.
- 다른 AI 에이전트 설정은 `.github` 정본을 반영해야 합니다. `AGENTS.md`는 Codex 실행 루틴/하네스 관측성, `CLAUDE.md`와 `apps/web/dms/CLAUDE.md`는 Claude용 미러와 DMS 세부 컨텍스트입니다.
- `docs/`와 `docs/dms/`는 시스템/도메인/디자인 산출물 정본입니다.
- Diataxis 구조를 따르며 `reference/` 폴더는 자동 생성 영역으로 취급합니다.
- `.github` 규칙을 바꾸면 `pnpm run codex:verify-sync`를 실행해 mirror marker를 확인합니다.

---

## 경로별 상세 규칙

| 경로 | 참조 인스트럭션 |
|------|----------------|
| `apps/server/**` | `.github/instructions/server.instructions.md` |
| `apps/web/pms/**` | `.github/instructions/pms.instructions.md` |
| `apps/web/sns/**` | `.github/instructions/sns.instructions.md` |
| `apps/web/dms/**` | `.github/instructions/dms.instructions.md` |
| `apps/web/admin/**` | 전용 파일 없음. `docs/common/explanation/architecture/ssoo-frame-system.md`와 공용 auth/shell 패턴을 우선 준용 |
| `apps/web/bms/**` | 전용 인스트럭션 미작성(BMS 담당자 소유). 플랫폼 공통은 `web-packages.instructions.md` + `docs/common/explanation/architecture/ssoo-frame-system.md` |
| `packages/database/**` | `.github/instructions/database.instructions.md` |
| `packages/types/**` | `.github/instructions/types.instructions.md` |
| `packages/web-auth/**` | `.github/instructions/web-packages.instructions.md` |
| `packages/web-shell/**` | `.github/instructions/web-packages.instructions.md` |
| `packages/web-ui/**` | `.github/instructions/web-packages.instructions.md` |
| `docs/**` | `.github/instructions/docs.instructions.md` |
| `**/*.test.*`, `**/*.spec.*` | `.github/instructions/testing.instructions.md` |
| SDD 브리핑/검증 프로토콜 | `.github/instructions/workflow.instructions.md` |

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

> 관련 세부 구현 규칙은 `.github/instructions/*.md`가 우선하며, 이 파일은 미래 Copilot 세션이 저장소를 빠르게 이해하기 위한 전역 진입점입니다.
