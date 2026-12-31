---
applyTo: "apps/web/bms/**"
---

# BMS 앱 개발 규칙 (apps/web/bms)

> 이 규칙은 `apps/web/bms/` 경로의 파일 작업 시 적용됩니다.
> 각 항목은 현재 코드 기준이며 근거 파일을 함께 적습니다. 공용 패키지 규칙은 `web-packages.instructions.md`, 프레임 정본은 `docs/common/explanation/architecture/ssoo-frame-system.md`입니다.
> 역할 분담: 코드·구조·플랫폼 정합은 코어가 맡고, BMS 담당자는 도메인 지식으로 실제 업무 시나리오를 검증하고 기능을 정렬한다.

---

## 앱 개요

| 항목 | 값 |
|------|-----|
| 역할 | 영업 관리(고객·영업기회·견적·계약·사업계획·실적·원가계획·운영·보고서·사업연도·노무단가·설정) |
| 포트 | 3001 (`package.json` `dev`) |
| 권한 | 플랫폼 접근은 `SharedPlatformAccessBoundary app="bms"`(`src/app/providers.tsx`), 업무 기능 권한은 서버의 BMS 도메인 접근 스냅샷(`src/lib/useBmsDomainAccess.ts`)이 정한다 |
| 공용 패키지 | `@ssoo/web-auth`, `@ssoo/web-shell`, `@ssoo/web-ui`, `@ssoo/types` |
| lint | `createNextAppConfig`(`eslint.config.mjs`), 앱별 규칙 추가·완화 금지(`verify:lint-presets`) |

---

## 폴더 구조

```
src/
├── app/
│   ├── (auth)/              # 로그인
│   ├── (main)/              # 업무 화면 route(새로고침·북마크용), layout.tsx = 보호 셸
│   ├── api/
│   │   ├── _shared/serverApiProxy.ts   # createServerApiProxyHelpers (X-SSOO-App: bms)
│   │   ├── bms/             # 업무 API 프록시 route, 대부분 _shared/forwardBmsJson.ts 로 서버에 전달
│   │   └── auth, codes, health, notifications
│   └── recovery/
├── components/
│   ├── layout/              # AppLayout, ContentArea(MDI registry), Header, TabBar
│   ├── common/              # 여러 업무 화면이 함께 쓰는 필드(조직·실행팀·노무등급)
│   └── pages/<영역>/         # 업무 화면 컴포넌트
├── hooks/queries/           # TanStack Query 훅 (useBusinessYears, useCommonCodes, useDomainAccess, useOrganizations, useLaborUnitPrices, useRecordAccess, useVendorQuotes)
├── lib/
│   ├── api/client.ts        # 공용 axios 클라이언트(baseURL '/api') + bmsRequest(응답 봉투 해제)
│   ├── api/endpoints/       # 업무 API 호출 함수 묶음
│   ├── bmsNavigation.ts, bmsWorkspaceRoutes.ts   # 메뉴·탭 경로
│   └── user-scope.ts        # 사용자 전환 시 탭·조회 캐시 초기화
└── stores/                  # auth.store.ts, tab.store.ts(createSsooMdiActions, persist key `bms-mdi-tabs`)
```

---

## 데이터 계층 (CORE-API-02)

```
pages → hooks/queries → lib/api/endpoints → lib/api/client (공용 axios, baseURL '/api') → app/api/bms/* 프록시 → 서버
```

- 화면은 서버 데이터를 `hooks/queries/use*.ts`의 Query 훅으로 쓴다. Query key는 훅 파일의 `*Keys` 객체로 정의한다(예: `businessYearsKeys`).
- 호출 함수는 `lib/api/endpoints/*.ts`에 두고 `bmsRequest`(`lib/api/client.ts`)로 서버 응답 봉투(`{ success, data }`)를 푼다.
- 토큰 주입·401 세션 복원·재시도·오류 문구 정리는 공용 클라이언트(`createSharedAxiosApiClient`, `@ssoo/web-auth`)가 맡는다. 화면에서 `Authorization`을 넣거나 `/api`를 직접 `fetch`하지 않는다. lint가 막는다(`packages/eslint-config/core-rules.mjs` `WEB_CLIENT_RESTRICTED_SYNTAX`).
- BMS는 다른 앱과 달리 같은 출처 프록시를 거친다. 프록시 route가 `X-SSOO-App: bms` 헤더와 파일·스트림 응답 전달을 맡기 때문이다. 업무 로직·권한 판정은 서버가 소유하고 route는 전달만 한다.
- 경합 방지 상태 처리가 촘촘한 큰 화면(예: 고객, 영업기회, 계약, 원가계획)은 먼저 호출 경로만 엔드포인트로 옮기고 상태 처리는 유지한다. Query 전환은 화면별로 따로 판단한다.
- 파일 응답(DOCX·이미지)은 `bmsDownload`(`lib/api/client.ts`) 또는 `apiClient`의 `responseType`으로 받는다. 업로드는 `FormData`를 그대로 넘기면 공용 클라이언트가 multipart로 보낸다.
- 변경 후 다시 조회는 Query 무효화(`invalidateQueries`)로 한다. 같은 QueryClient를 쓰는 모든 탭에 반영된다.
- 사용자가 바뀌면 `useBmsUserScopeQueryCacheReset`(`lib/user-scope.ts`)이 조회 캐시를 비운다.
- 화면 여러 곳이 비교하는 세션 키(`authorizationKey`)는 지금처럼 현재 토큰을 쓴다. 조회 결과는 토큰 갱신으로 다시 읽지 않고, 같은 결과를 새 토큰으로 다시 알린다(`BusinessOrganizationField`).
- 기존 위반은 `apps/web/bms/eslint-suppressions.json` 기준선으로 관리하며 줄어들기만 한다(도입 시 163건·27개 파일 → 공통 lib·컴포넌트 전환 뒤 149건·20개 파일, 고객 전환 뒤 138건·18개 파일, 영업기회·견적 설정 전환 뒤 89건·15개 파일, 계약 전환 뒤 62건·11개 파일, 원가계획 전환 뒤 43건·10개 파일, 사업계획 전환 뒤 21건·6개 파일, 운영·보고서·설정 전환 뒤 0건). BMS 화면의 기존 위반은 모두 전환했고, 기준선 파일은 새 위반을 막는 용도로만 남는다.

---

## 페이지 추가

- 화면 컴포넌트: `src/components/pages/<영역>/<이름>.tsx`
- MDI 등록: `src/components/layout/ContentArea.tsx`(lazy import와 `renderBmsPage` 분기)
- 메뉴·탭 경로: `src/lib/bmsNavigation.ts`, `src/lib/bmsWorkspaceRoutes.ts`
- 새로고침·북마크가 필요하면 `src/app/(main)/<경로>/page.tsx`가 같은 화면을 렌더한다.
- 화면 골격(본문 계약)은 `scripts/qa/bms-body-contracts.json`과 `verify:bms-template`이 검사한다.

---

## 빌드 시 검사

`pnpm --filter web-bms build`는 Next 빌드 전에 다음을 실행한다(`package.json` `build`).

| 검사 | 내용 |
|------|------|
| `scripts/verify-popup-template.mjs --app bms` | 팝업은 공용 팝업 템플릿 계약을 따른다 |
| `scripts/verify-form-layout.mjs --app bms` | 폼은 `SsooFormGrid`/`SsooField`/`SsooSettingsFields` 계약을 따른다 |

- 루트 `pnpm verify:bms-template`이 화면 본문 계약을 검사한다. 출시 준비 검사는 `pnpm verify:bms-launch`다.

---

## 금지 사항

1. 화면에서 `/api` 직접 `fetch`·`Authorization` 직접 지정 — `CORE-API-02`
2. 앱 `components/ui`에 원자 UI 정의 — `CORE-UI-01`
3. 인증 store·프록시 helper·공용 클라이언트 재구현 — `CORE-PROH-16`
4. 업무 권한 판정 규칙을 화면에서 새로 만들기 — 판정은 서버의 BMS 도메인 접근 스냅샷이 소유
5. 앱 eslint 설정에 규칙 추가·완화 — `verify:lint-presets`
6. 기존 업무 화면·버튼·복구 동선의 임의 제거 — `CORE-PROH-14`(Behavior Impact Gate)

---

## 검증

```bash
pnpm --filter web-bms typecheck
pnpm --filter web-bms lint
pnpm --filter web-bms build      # 위 빌드 시 검사 포함
pnpm verify:bms-template
pnpm run codex:preflight
```

---

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-30 | 공통 lib·컴포넌트 전환(공통코드·도메인 권한·사업부·실행 팀·노무단가·자료 공유·견적 불러오기), 기준선 149건 |
| 2026-12-29 | 최초 작성. 데이터 계층 표준(CORE-API-02)과 공용 클라이언트·Query Provider 도입, 기존 위반 기준선 163건 |
