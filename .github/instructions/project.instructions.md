# SSOO 프로젝트 설정 (레포 특화)

> **이 파일은 SSOO 모노레포에 특화된 설정입니다.**
> 
> 깃헙독스 코어(`copilot-instructions.md`)의 범용 원칙을 이 레포에 맞게 구체화합니다.
> 새 프로젝트 생성 시 이 파일을 프로젝트에 맞게 수정하세요.

---

## 프로젝트 개요

| 항목 | 값 |
|------|-----|
| **프로젝트명** | SSOO (삼삼오오) |
| **목적** | SI/SM 조직의 Opportunity-Project-System 통합 업무 허브 |
| **구조** | 모노레포 (pnpm workspace + Turborepo) |
| **아키텍처** | 모듈러 모놀리스 (도메인별 모듈 분리: common/pms/dms/sns/bms/admin) |

---

## 빌드 및 검증 명령어

> 코어 문서의 `[PROJECT_BUILD_COMMAND]` 플레이스홀더에 대응

| 용도 | 명령어 |
|------|--------|
| **타입 체크** | `npx tsc --noEmit` (앱별) 또는 `pnpm build` (전체) |
| **린트** | `pnpm lint` |
| **테스트** | `pnpm test` (현재 server Jest 포함) |
| **전체 빌드** | `pnpm build` |
| **Production 의존성 감사** | `pnpm security:audit` |

---

## 패키지 경계

```
apps/server ──→ packages/database
     ↓                 ↓
apps/web/admin ─→ packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/bms ───→ packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/pms ──→ packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/sns ──→ packages/types, packages/web-auth, packages/web-shell, packages/web-ui
apps/web/dms ──→ packages/types, packages/web-auth, packages/web-shell, packages/web-ui
```

### 참조 규칙

- `apps/` → `packages/` 방향만 허용
- 역방향 참조 절대 금지
- 웹 앱은 공유 계약을 `@ssoo/types`, 공용 인증/세션/알림센터 상태를 `@ssoo/web-auth`, 공용 shell/frame/알림센터 panel surface를 `@ssoo/web-shell`, 공용 디자인 토큰/Tailwind preset/UI primitive를 `@ssoo/web-ui`로 관리
- DMS는 pnpm workspace 앱이며 파일/Git/스토리지 런타임은 `src/app/api/* -> server/*` 경계를 유지

### 패키지 목록

| 패키지 | 역할 |
|--------|------|
| `@ssoo/database` | Prisma 스키마, 트리거, 시드 |
| `@ssoo/types` | 공유 타입 정의 |
| `@ssoo/web-auth` | 공용 로그인/세션/bootstrap/auth store adapter, 알림센터 상태/API adapter |
| `@ssoo/web-shell` | 공용 앱 shell / frame / shared layout surface / 알림센터 panel surface |
| `@ssoo/web-ui` | 공용 Tailwind preset, semantic typography/spacing/radius token, 원자 UI primitive inventory |

---

## UI 공용화 강제 기준

- 폼·조회·선택의 열/span·readonly 값·펼침·후보 Grid는 공용 조립 계약을 따른다. 상세 정본은 `docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md`이며, 업무 데이터·처리는 담당 모듈에 유지한다.

- 팝업 공용 구조 계약: 5앱의 업무·확인 팝업은 `SsooWorkspaceDialogContent`/`SsooWorkspaceAlertDialogContent`와 명시 `Header`·`Body`·`Footer`·`Form`을 사용한다. 목적 크기와 가용 높이·스크롤·작업/복구 배치는 web-shell이 소유하고 앱의 className/style/spread 재정의를 금지한다. 검색·권한·대상·저장·초안은 업무 소유자에 유지한다. 열린 팝업의 같은 대상·열림 수명에서 발생한 실패는 공용 Footer feedback에서 원문·재시도 정보를 단일 표시하며, 중복 toast가 주 작업을 덮지 않게 한다. 팝업 밖 또는 종료된 작업의 기존 알림을 일괄 숨기지 않는다. 독립 검색폼과 업무폼이 공존하면 고유 form id로 footer submit을 연결하고 Enter·required·pending을 보존한다. native 확인을 비동기 공용 확인으로 전환할 때 승인 후 최신 대상·권한·token·busy/dirty를 재검사한다. 메뉴·도움말·미디어·브라우저 beforeunload는 역할별 계약을 유지한다. `verify:popup-template`로 5앱과 공용 소비를 검사하며 실제 PC/390·낮은 높이의 대상/상태/작업·오류/복구·초점 검증을 정적 통과로 대체하지 않는다. 상세 정본은 `docs/common/explanation/architecture/2026-12-03-popup-standardization.md`다.

- BMS의 업무 페이지 외곽은 기존 Workspace/DataWorkspace/Settings recipe가 소유하며, 공용 recipe의 폭·여백·표면·검색 필드·팝업 크기를 앱에서 재정의하지 않는다. `scripts/qa/bms-body-contracts.json`에 route/보기별 필수 본문과 소유 파일을 등록하고 `verify:bms-template`로 검사한다. 독립 그리드는 fill, 보조 이력은 content/bounded를 구분한다. 월별 입력·차수·문서 본문 데이터와 처리는 BMS에 유지하며 원본 인쇄 예외는 기존 source-fidelity 계약을 따른다. 정적 검사와 표시용 fixture를 실제 저장·재조회 및 사용성 통과로 확대하지 않는다.
- Admin의 페이지 폭·외곽 여백·구역 표면은 공용 recipe가 소유한다. 화면에서 `className/contentClassName/style/contentWidth/frameWidth`와 JSX spread로 프레임·구역·목록 recipe를 재정의하지 않는다. 카드형 목록의 조건·빈 상태·건수·페이지 이동은 `SsooWorkspaceCollection`, 표형 목록은 `SsooDataGrid`, 구역/접힘 패널은 `SsooWorkspaceSection`/`SsooWorkspaceDisclosure`를 소비한다. `verify:admin-template`가 루트·Admin 개별/Docker build와 frame/preflight/push 검사에서 이 경계를 검사하며, 필드의 업무 의미·데이터·권한·변경 처리는 화면이 소유하고 열/span·컨트롤 표현은 공용 조립이 소유한다. 정적 검사 통과를 실제 화면 사용성 전수 통과로 해석하지 않는다. 검색 조건은 `SsooWorkspaceFilters`/`SsooWorkspaceFilterField` 또는 선언형 filters, 보기 전환은 page index, 후보 선택은 `SsooWorkspacePicker`, 업무 팝업은 `SsooWorkspaceDialogContent`의 목적별 크기를 사용한다. 검색 필드의 개별 width와 원자 팝업의 폭·높이·스크롤 재정의를 추가하지 않는다. 헤더 compact와 본문 높이를 결합하지 않는다. 독립 목록은 DataWorkspace 또는 Section workspace/Results, 카드 목록은 Collection workspace가 남은 높이와 스크롤을 소유한다. 빈 결과·소량 결과·창 높이 변경에서 목록 하단과 페이지 이동 접근성을 검증한다.
- Admin 본문 경계·높이·스크롤은 목록의 `workspace`, 폼의 `SsooWorkspaceSection layout="scroll"`이 소유한다. Collection의 viewport를 명시하고, 보기 전환 wrapper도 공용 Section으로 높이를 전달한다. `scripts/qa/admin-body-contracts.json`에 메뉴와 보기를 등록하며 필수 본문 부재는 실패로 처리한다. overview/search 예외는 사유를 기록하고, 폼 내부 스크롤 전후 외곽 고정과 빈 목록·낮은 창에서 하단 접근을 실제 브라우저로 검증한다.
- `@ssoo/web-ui`는 기본 UI primitive의 variant, size, typography, radius, focus ring, control height를 소유합니다.
- 원자 UI inventory 정본은 `packages/web-ui/primitive-inventory.json`입니다. inventory에 등록된 모든 원자는 `platform` 상태여야 하며, `@ssoo/web-ui`만 구현할 수 있습니다.
- 앱 `components/ui/*`는 기존 import 호환을 위한 thin re-export adapter만 허용합니다.
- inventory 밖 앱 로컬 `components/ui/*` 파일 추가, 중간/local-only 상태, 앱 로컬 재정의는 `pnpm run verify:ui-primitives`에서 실패합니다.
- inventory export는 `packages/web-ui/src/index.ts`의 named/type re-export와 AST로 대조합니다. 문자열 포함만으로는 통과하지 않습니다.
- 앱 `components/ui/*` adapter는 `@ssoo/web-ui`에서 inventory에 선언된 export만 named re-export할 수 있으며 wildcard re-export, 다른 import source, JSX markup, variant/class recipe를 둘 수 없습니다.
- 각 웹 앱의 `components/ui/*`는 앱별 Button/Badge/Card/Input/Table/Dialog/Select 등 primitive recipe를 새로 정의하지 않습니다.
- `apps/web`, `packages/web-shell`, `packages/web-auth`의 TSX surface는 원시 `button/input/textarea/select/table/thead/tbody/tfoot/tr/th/td`를 직접 렌더링하지 않고 `@ssoo/web-ui` primitive 또는 앱 thin adapter를 소비합니다.
- `@ssoo/web-ui`의 `Input`은 목적 중립 원자입니다. 검색·필터·lookup 입력은 `@ssoo/web-shell`의 `SsooSearchInput`으로 `id/name/ariaLabel/intent`를 선언하고, query state·URL·API·선택 로직은 화면 소유로 유지합니다. 로그인·재설정·비밀번호 변경·관리 대상 사용자·비자격증명 secret은 각 목적에 맞는 `name/id/autocomplete`와 `data-ssoo-input-intent`를 명시합니다.
- header/sidebar/독립 검색 페이지처럼 구조상 검색 시설인 표면만 고유 이름의 `role="search"` landmark를 사용합니다. 화면 내부 조건·lookup마다 form/landmark를 추가하거나 기존 submit/DOM 경계를 바꾸지 않습니다. 이 계약과 43개 입력 inventory는 `pnpm run verify:input-intent`가 build/preflight/push guard/PR validation에서 검사합니다.
- 입력 의도 회귀 계약의 앱 범위는 Admin/BMS/PMS/DMS/SNS 고정 5앱이며 앱 선택·제외 분기를 두지 않습니다. 비의도 autofill 차단은 `admin` 같은 값의 내용이나 앱 이름을 판별하지 않고, 앱 소유값과의 불일치·브라우저 native autofill 상태·최근 실제 입력 의도만으로 결정합니다.
- 정적 intrinsic 태그에 `role=button/tab/checkbox/...`, `onClick+tabIndex`, `onClick+onKeyDown`을 붙여 interactive primitive처럼 쓰는 pseudo-control은 금지합니다.
- `@ssoo/web-ui` 원자 컴포넌트 사용처의 `className`에는 배치/간격 같은 문맥 override만 허용합니다. Button/Input/NativeSelect/SelectTrigger/Textarea/Checkbox의 색상, 높이, radius, border, typography, focus recipe를 다시 조합하면 `pnpm run verify:ui-consumption`에서 실패합니다.
- `@ssoo/web-ui`의 `cn()`은 SSOO 커스텀 typography token과 color token을 동시에 보존하는 class merge 정본입니다. 앱/공용 패키지 로컬 utils는 이 구현을 재사용해야 하며, 단순 `twMerge(clsx(...))`로 되돌리면 `pnpm run verify:ui-style-boundary`에서 실패합니다.
- DMS 문서 페이지의 header action 리듬은 플랫폼 page action 기준선입니다. 기준값은 36px control height, 12px horizontal padding, 13px medium action label이며, `SsooPageHeader`와 데이터/설정 page header action은 Button `pageAction` 같은 공용 role size를 사용하고, 사용처 className에서 height/spacing/typography recipe를 다시 조합하지 않습니다.
- 이 전역 소비 기준은 `pnpm run verify:ui-consumption`에서 실패 처리되며, `build`, `codex:preflight`, `codex:push-guard`에 묶입니다.
- 전역 디자인 표준은 공유 패키지의 원자 UI/페이지 템플릿/auth surface와 도메인 앱의 `components/templates`, `components/common/{page,datagrid,form}`, DMS settings surface 같은 재사용 surface뿐 아니라 `apps/web/*/src/components/pages/**` 최종 페이지 내부와 주요 App Router page/error surface까지 적용됩니다. 앱 `globals.css`, 앱 Tailwind theme recipe, 공용/도메인 재사용 surface와 최종 페이지 내부의 font/theme/raw Tailwind 색상(arbitrary/hex 및 `white`/`black` 포함) visual token 재정의는 `pnpm run verify:ui-style-boundary`에서 실패합니다.
- `verify:ui-style-boundary`는 `build`, `codex:preflight`, `codex:push-guard`에 묶이며, 제어 가능한 third-party/editor/export renderer도 `--font-sans`/`--font-mono` 같은 플랫폼 token을 사용해야 합니다.
- 외부 원본의 시각·인쇄 계약을 그대로 재현해야 하는 final-page 문서 renderer만 `design/source-fidelity-override:start ref=<reference-id> evidence=<test-id>`와 대응 end marker로 감싼 블록에서 원본 visual token을 유지할 수 있습니다. 이 예외는 source reference와 fresh visual evidence가 모두 있을 때만 허용되며 shell, 공용 primitive, 일반 업무 화면을 감싸면 안 됩니다. `verify:ui-style-boundary`는 경로·metadata·중첩·종료 marker를 fail closed로 검증합니다.
- MDI 탭 열기·재선택·닫기·순서·한도·교체 확인은 `packages/web-shell/src/mdi-lifecycle.ts`의 `createSsooMdiActions`가 5앱 공통으로 소유한다. 앱은 화면 식별/경로/메타데이터와 미저장 상태만 연결하며 한도 분기·자동 퇴출·별도 확인창·스크롤 구현을 복제하지 않는다. `verify:ssoo-frame`은 5개 실제 저장소의 공통 수명주기 회귀도 실행한다.
- 열린 화면 검색·전체 제목·일괄 정리·고정·최근 닫은 화면·키보드 조작은 공용 `SsooMdiTabBar`/`mdi-tools`와 `mdi-lifecycle`만 구현한다. 앱은 업무 대상/접근 범위/편집 상태/데이터 갱신 연결만 제공한다. 고정/최근 기록 저장은 `persistSsooMdiState`를 사용하고, 새로고침은 미저장 확인 후 현재 pane만 재생성한다. 편집 소유자는 `useSsooUnsavedChanges(dirty, busy)`로 미저장과 처리 중 상태를 구분한다. 처리 중인 선택 대상의 닫기·새로고침·대상 교체·본문 보기 교체는 공용 계층이 차단하고 실행 직전 재검사하며, 닫기를 저장 요청 취소로 표현하지 않는다. 앱별 도구 UI·닫기 정책 복제는 허용하지 않는다.
- 내부 페이지 recipe는 `@ssoo/web-shell`의 `SsooRegisteredMdiContentArea`와 `defineSsooMdiPageRegistry`를 통해 `contentPage` 단일 route contract로 조립합니다.
- 앱 TS/TSX 소스는 저수준 `SsooMdiContentArea`, `SsooMdiContentPane`, `SsooMdiTabbedContentArea`를 직접 소비하지 않습니다.
- `legacyException`, `shellPage`, app-local page recipe clone, 저수준 MDI content primitive 우회는 `pnpm run verify:ssoo-frame`에서 실패 처리되며, `codex:preflight`, `codex:push-guard`, PR validation에 묶입니다.
- `codex:push-guard`는 `packages/types`, `packages/web-auth`, `packages/web-shell`, `packages/web-ui` 변경을 5개 Next 앱(Admin/BMS/PMS/DMS/SNS) 전체의 production build 영향으로 계산합니다. 공용 브라우저 패키지 변경을 일부 앱 빌드만으로 통과시키지 않습니다.

---

## 기술 스택

### 백엔드 (apps/server)

| 기술 | 버전 | 용도 |
|------|------|------|
| NestJS | 11.x | 프레임워크 |
| TypeScript | 5.x | 언어 |
| Prisma | 6.x | ORM |
| PostgreSQL | 15+ | 데이터베이스 (Multi-Schema: common, pms) |
| JWT | - | 인증 |
| bcrypt | - | 비밀번호 해싱 |
| class-validator | - | DTO 검증 |
| Swagger/OpenAPI | - | API 문서화 |

### 프론트엔드 - Admin/BMS/PMS/SNS

| 기술 | 버전 | 용도 |
|------|------|------|
| Next.js | 15.x | 프레임워크 (App Router) |
| React | 19.x | UI 라이브러리 |
| TypeScript | 5.x | 언어 |
| Tailwind CSS | 3.x | 스타일링 |
| shadcn/ui | - | UI 컴포넌트 (Radix primitives) |
| Zustand | 5.x | 상태 관리 |
| TanStack Query | 5.x | 서버 상태 |
| TanStack Table | 8.x | 테이블 |
| React Hook Form + Zod | - | 폼/검증 |

### 프론트엔드 - DMS (apps/web/dms)

| 기술 | 버전 | 용도 |
|------|------|------|
| Next.js | 15.x | 프레임워크 (App Router + keep-alive layout) |
| React | 19.x | UI 라이브러리 |
| Tailwind CSS | 3.x | 스타일링 |
| Radix UI | - | low-level UI primitive |
| Zustand | 5.x | 상태 관리 |
| CodeMirror | 6.x | 블록 에디터 런타임 |

> **DMS 특이사항**: pnpm workspace 앱이며 파일/Git/스토리지 런타임은 앱 내부 `src/app/api/* -> server/*` 경계로 유지

### 공급망 기준

- 루트 `packageManager`의 pnpm 11.13.1과 Node.js 22.13+ 기준을 유지합니다. Docker base/runner도 Node.js 22 LTS를 사용합니다.
- `pnpm-workspace.yaml`은 24시간 release-age strict gate와 package/version 단위 `allowBuilds`를 사용합니다. 리뷰되지 않은 dependency install script를 일괄 허용하지 않습니다.
- 공개 전 `pnpm security:audit`로 production high/critical 0을 확인하며, registry 연결 실패는 통과로 간주하지 않습니다.
- Next.js의 optional image runtime이 요구하는 `sharp`는 취약한 `<0.35.5` 요청을 검증된 `0.35.5`으로 override합니다. 변경 시 5개 웹 production build와 Linux native image 변환 smoke를 함께 통과시킵니다.
- 스타일 선택자 처리 6.x의 보안 수정은 `6.1.4`를 기준으로 고정하고, 변경 시 `pnpm security:style-runtime`과 다섯 웹 빌드·실제 hover 동작을 검증한다. `6.1.3`에서 기존 group-hover 규칙 누락을 재현했으므로 감사 통과만으로 호환성을 판단하지 않는다. 의존성 교체 후에는 웹의 생성 산출물과 캐시를 제거한 뒤 빌드해 이전 CSS 재사용을 배제한다.
- 서버 spreadsheet extraction은 SheetJS 공식 CDN tarball을 사용하고, 브라우저 앱에는 실제 사용하지 않는 `xlsx` 의존성을 선언하지 않습니다.

---

## 레포 특화 네이밍 규칙

### DB 테이블 네이밍

| 스키마 | 접두사 | 예시 |
|--------|--------|------|
| common | `cm_` | `cm_user_m`, `cm_code_m` |
| pms | `pr_` | `pr_project_m`, `pr_task_m` (예외: `pms.Customer` → `cm_customer_m`) |
| dms | `dm_` | `dm_document_m` |
| sns | `sns_` | `sns_board_m` |
| bms | `bms_` | `bms_opportunity_m` |

### NestJS 클래스 네이밍

| 대상 | 규칙 | 예시 |
|------|------|------|
| 서비스 | PascalCase + Service | `UserService`, `ProjectService` |
| 컨트롤러 | PascalCase + Controller | `AuthController` |
| DTO | PascalCase + Dto | `CreateUserDto`, `UpdateProjectDto` |

---

## 백엔드 모듈 구조

```
modules/
├── common/           # 공용 모듈 (auth, user, health)
├── pms/              # PMS 도메인 모듈
│   ├── project/
│   ├── menu/
│   └── pms.module.ts
├── sns/              # SNS 도메인 모듈
└── dms/              # DMS 도메인 모듈
```

---

## 레포 특화 금지 사항

> 코어 문서의 범용 금지 사항에 추가

1. **DMS에서 `@ssoo/database` 직접 import** - DMS는 웹 앱이며 DB 접근은 서버/플랫폼 경계를 통해 관리
2. **도메인 스키마 간 직접 참조** - 도메인(pms·dms·sns·bms) 사이 FK 금지, 애플리케이션 레벨 조인 사용. 도메인 → common FK만 허용

---

## 경로별 상세 규칙

| 경로 | 인스트럭션 파일 | 설명 |
|------|----------------|------|
| `apps/server/**` | `server.instructions.md` | NestJS 백엔드 규칙 |
| `apps/web/admin/**` | `pms.instructions.md` 준용 | Admin 앱 shell/API/store 패턴 |
| `apps/web/bms/**` | 전용 미작성(BMS 담당자 소유), 플랫폼 공통은 `web-packages.instructions.md` + frame system | BMS 앱 shell/API/store 패턴 |
| `apps/web/pms/**` | `pms.instructions.md` | PMS 프론트엔드 규칙 |
| `apps/web/sns/**` | `sns.instructions.md` | SNS 프론트엔드 규칙 |
| `apps/web/dms/**` | `dms.instructions.md` | DMS 프론트엔드 규칙 |
| `packages/database/**` | `database.instructions.md` | 데이터베이스/Prisma 규칙 |
| `packages/types/**` | `types.instructions.md` | 타입 패키지 규칙 |
| `packages/web-auth/**`, `packages/web-shell/**`, `packages/web-ui/**` | `web-packages.instructions.md` (UI 소비 강제 기준은 이 문서) | 공용 웹 패키지 경계·공개 API·디자인 토큰/UI primitive 규칙 |
| `**/*.test.*`, `**/*.spec.*` | `testing.instructions.md` | 테스트 작성 규칙 |

---

## 공용 오류 처리 경계

- 업무·오류 종류와 무관하게 사용자에게 표시하는 오류는 `SsooErrorPage`, `SsooErrorPanel`, `SsooErrorNotice`, `SsooErrorToast`, `SsooFatalError` 또는 이를 위임하는 기존 공용 adapter를 통한다.
- 앱 provider는 `SsooToaster`로 미처리 이벤트/Promise 오류를 공용 안내에 연결한다. 사용자 취소는 제외하고 브라우저 진단 이벤트는 유지한다.
- 오류/검증 경고 토스트는 `@ssoo/web-shell`의 `ssooToast`를 사용한다. 오류 `window.alert`는 `showSsooErrorAlert` 또는 화면 안의 공용 오류 표면에 연결한다. 확인·재시도·초안·충돌 비교 등 도메인 복구는 보존한다.
- 완료 기준은 개별 업무 오류 조합의 전수 재현이 아니라 오류 처리/표시 경로의 공용 템플릿 경유다. 정상 빈 상태·진행 상태·건수/업무 상태값·사용자 취소·정상 fallback 자체를 오류로 바꾸지 않는다.
- `pnpm run verify:error-routing`은 raw toast import, 오류 alert, 공용 템플릿 밖의 식별 가능한 오류 값/안내 렌더를 검사한다. build/preflight/push-guard/PR 검사에 연결하며 의미상 모든 런타임 오류를 정적으로 증명한다고 주장하지 않는다.

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-11-27 | 고객/활동 담당자 entity-lookup 1개 추가에 맞춰 입력 inventory49개와 정본 검사 수를 동기화 |
| 2026-09-30 | 공용 오류 처리 경계와 `verify:error-routing` 강제 검사 추가 |
| 2026-11-09 | 사용자 승인 보안 패치: sharp 0.35.5/libvips 8.18.7 기준으로 갱신, 기존 5앱 빌드·네이티브 변환 검증 유지 |
| 2026-09-11 | 사용자 승인 보안 수정: sharp 0.35.4/libvips 8.18.6, 스타일 선택자 6.1.4 기준과 실제 hover·캐시 없는 웹 빌드 검증 추가 |
| 2026-08-21 | 외부 원본 문서의 exact visual/print 패리티용 `design/source-fidelity-override`를 final-page renderer와 reference/evidence marker에 한정하고 style-boundary에서 fail-closed 검증하도록 추가 |
| 2026-08-20 | 검색·필터·lookup 입력의 공용 의미/비의도 autofill 차단 계약과 동적 filter renderer를 포함한 38개 입력 inventory, 자격증명 입력 분리, 정적·브라우저 회귀 게이트를 추가 |
| 2026-07-22 | Next.js optional image runtime의 취약한 sharp <0.35.0을 0.35.3으로 override하고 웹 production build/Linux native image smoke를 검증 기준으로 추가 |
| 2026-07-16 | Node.js 22.13+/NestJS 11/pnpm 11.13.1 기준, release-age strict gate, install-script allowlist, production dependency audit와 SheetJS 공식 배포 경로를 공급망 표준으로 추가 |
| 2026-07-08 | SSOO 커스텀 typography token과 color token이 같이 보존되도록 `@ssoo/web-ui` class merge 정본을 고정하고, DMS 문서 page action 리듬(36px/12px/13px medium)을 공용 Button role size 기준선으로 추가 |
| 2026-07-08 | `verify:ui-style-boundary` 범위를 app globals, 모든 웹 앱 최종 페이지 내부와 주요 App Router page/error surface까지 확장하고 raw `white`/`black` visual token도 차단 |
| 2026-07-07 | 공용 원자/페이지 템플릿/auth surface와 앱 globals/Tailwind/domain reusable surface 스타일 경계를 `verify:ui-style-boundary`로 추가하고 build/preflight/push guard에 연결 |
| 2026-06-19 | 원자 UI export/adapter AST 검증, pseudo-control 금지, primitive recipe className 중복 차단 기준 추가 |
| 2026-06-18 | 원자 UI raw 태그 소비를 `apps/web`, `web-shell`, `web-auth` 전역에서 금지하는 `verify:ui-consumption` 추가 |
| 2026-06-18 | 원자 UI inventory 중간 상태를 제거하고 모든 등록 원자를 `platform` 단일 상태로 정리 |
| 2026-06-18 | 원자 UI inventory 정본과 `verify:ui-primitives` 빌드/preflight/push guard 강제 기준 추가 |
| 2026-06-22 | 내부 페이지 `contentPage` route contract와 `verify:ssoo-frame` preflight/push/PR validation 강제 기준 추가 |
| 2026-06-17 | DMS 확정 화면과 PMS DataGrid/요청 목록을 선별 UI 기준선으로 정의하고 `selected-web-ui-primitives` 검증 기준 추가 |
| 2026-06-17 | `@ssoo/web-ui`를 공용 디자인 토큰/Tailwind preset/UI primitive 경계로 추가 |
| 2026-06-17 | Admin/CRM과 `@ssoo/web-auth`/`@ssoo/web-shell` 공유 경계를 현재 모노레포 기준으로 보정 |
| 2026-02-06 | 초기 버전 - copilot-instructions.md에서 레포 특화 내용 분리 |

## 플랫폼 배포 검증

- 별도 로컬 컨테이너 교체도 정상 검증·recovery enrollment 후 `storage:docker:record-release <receipt.json>`으로 현재·직전 7서비스를 등록한다. 이미 런타임 잠금을 소유하면 같은 잠금 안에서 `node scripts/storage/docker-job.mjs local record-release <receipt.json>`을 호출한다. 등록 자체는 삭제하지 않으며 만료 정리는 명시 등록한 데이터 없는 웹 롤백만 재검증한다. 상세는 `docs/common/guides/storage-maintenance.md`를 따른다.

- Docker 공간 관리는 `scripts/storage/policy.json`과 `docs/common/guides/storage-maintenance.md`를 따른다. 로컬·CI 빌드/배포는 공통 잠금과 필수 정리를 거치고 현재 정상 배포 + 이전 정상 배포 3개 및 복구 대상을 보호한다. Windows C: 반환은 별도 유휴 예약 작업이며 실제 C: 전후 bytes로 검증한다. `pnpm run verify:storage`는 preflight/push-guard/CI에서 정리 경로 누락과 보존·실패 처리를 검증한다.

- 배포 공통 검사는 `pnpm run codex:platform-guard`로 공통 서버와 Admin/BMS/PMS/DMS/SNS 5개 앱을 함께 검증한다. DMS 소유 계약은 기존 `codex:dms-guard`로 보존한다.
- GitLab 배포는 정확한 SHA의 별도 checkout, 7개 이미지 manifest, 구성/secret snapshot, 실제 백업 복원 리허설과 5앱 인증·도메인 검사를 요구한다. 상세 절차와 활성화 조건은 `docs/common/explanation/architecture/2026-10-01-deployment-design.md`를 따른다.
