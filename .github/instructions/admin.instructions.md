---
applyTo: "apps/web/admin/**"
---

# Admin 앱 개발 규칙 (apps/web/admin)

> 이 규칙은 `apps/web/admin/` 경로의 파일 작업 시 적용됩니다.
> 각 항목은 현재 코드 기준이며 근거 파일을 함께 적습니다. 공용 패키지 규칙은 `web-packages.instructions.md`, 프레임 정본은 `docs/common/explanation/architecture/ssoo-frame-system.md`입니다.

---

## 앱 개요

| 항목 | 값 |
|------|-----|
| 역할 | 플랫폼 관리(사용자·조직·권한·역할·공통코드·인증 정책·AI 운영·승인·운영 이력)와 개인 화면(내 조직·내 서비스) |
| 포트 | 3000 (`package.json` `dev`) |
| 관리 권한 | 플랫폼 관리자(`usePlatformAccess().snapshot.isPlatformAdmin`, 활성 상태)만 관리 화면을 본다. 그 밖의 사용자는 `/`에서 내 조직 화면을 본다(`src/app/(main)/layout.tsx`, `src/components/layout/ContentArea.tsx`) |
| 공용 패키지 | `@ssoo/web-auth`, `@ssoo/web-shell`, `@ssoo/web-ui`, `@ssoo/types` |
| lint | `createNextAppConfig`(`eslint.config.mjs`), 앱별 규칙 추가·완화 금지(`verify:lint-presets`) |

---

## 폴더 구조

```
src/
├── app/
│   ├── (auth)/              # login, password-reset, setup
│   ├── (main)/              # 관리 화면 route(새로고침·북마크용), layout.tsx = 보호 셸
│   ├── api/                 # same-origin 프록시 route (auth, health, initial-setup, launch-readiness, notifications)
│   └── recovery/
├── components/
│   ├── layout/              # ContentArea(MDI registry), Sidebar, Header, TabBar, navigation.ts
│   ├── pages/<영역>/         # 화면 컴포넌트 (users, organizations, roles, access, auth, ai, codes, ...)
│   └── ui/                  # @ssoo/web-ui 얇은 재수출만 (CORE-UI-01)
├── hooks/queries/           # TanStack Query 훅 (useUsers, useOrganizations, ...)
├── lib/
│   ├── api/client.ts        # createSharedAxiosApiClient (@ssoo/web-auth)
│   ├── api/endpoints/       # 서버 API 호출 함수 묶음
│   └── user-scope.ts        # 사용자 전환 시 상태 초기화
└── stores/                  # auth.store.ts(createAuthStore), tab.store.ts(createSsooMdiActions)
```

- Admin에는 `components/templates`·`components/common`이 없다. 페이지·폼·팝업·그리드 골격은 `@ssoo/web-shell`을 직접 쓴다.

---

## 데이터 계층

```
pages → hooks/queries → lib/api/endpoints → lib/api/client (공용 axios)
```

- 서버 호출은 `lib/api/client.ts`의 공용 axios 클라이언트(`createSharedAxiosApiClient`)로 한다. 토큰 주입·401 갱신은 `@ssoo/web-auth`가 처리하므로 앱에서 인증 헤더를 직접 만들지 않는다(`CORE-PROH-16`).
- 화면은 `hooks/queries/use*.ts`의 Query 훅으로 서버 상태를 쓴다. Query key는 훅 파일의 `*Keys` 객체로 정의한다(예: `userKeys`, `src/hooks/queries/useUsers.ts`).
- Next API route는 쿠키 세션이 필요한 경로(auth·initial-setup·notifications 등)만 두고 `app/api/_shared/serverApiProxy.ts`(`createServerApiProxyHelpers`)로 서버에 전달한다. 업무 로직·권한 판정은 서버가 소유한다.
- 화면이 Admin 자체 route를 부를 때는 같은 출처 클라이언트 `appRouteClient`(`lib/api/client.ts`)를 거친다(예: `lib/api/endpoints/launchReadiness.ts`). 화면에서 `/api`를 직접 fetch하거나 `Authorization`을 넣지 않는다(`CORE-API-02`, lint). 유일한 예외는 로그인 전 최초 설정 호출(`lib/api/endpoints/initialSetup.ts`)이다. 세션 복원이 필요 없고 서버의 설치 안내(5xx)를 그대로 보여야 해서, 이유를 적은 lint 예외로 둔다. 기준선은 0건이다.
- `lib/api`는 `stores`·`hooks`를 참조하지 않는다. `lib/user-scope.ts`는 auth store를 읽는 예외 유틸이다.

---

## 페이지 추가

새 관리 화면은 세 곳을 함께 바꾼다.

1. `src/components/pages/<영역>/<이름>Page.tsx`: 화면 컴포넌트
2. `src/components/layout/ContentArea.tsx`: lazy import와 `renderAdminPage`의 경로 분기(MDI 탭 표시)
3. `src/components/layout/navigation.ts`: `ADMIN_NAV_GROUPS`/`ADMIN_NAV_ITEMS`(메뉴·탭 제목·breadcrumb)

- 새로고침·북마크가 필요하면 `src/app/(main)/<경로>/page.tsx`가 같은 페이지 컴포넌트를 렌더한다(예: `users/page.tsx`).
- 탭 상태는 `tab.store.ts`(`createSsooMdiActions`, persist key `admin-mdi-tabs`)가 관리한다. 저수준 MDI content 컴포넌트를 직접 쓰지 않는다(`CORE-UI-04`).

---

## 빌드 시 검사

`pnpm --filter web-admin build`는 Next 빌드 전에 다음을 실행한다(`package.json` `build`).

| 검사 | 내용 |
|------|------|
| `scripts/verify-popup-template.mjs --app admin` | 팝업은 공용 팝업 템플릿 계약을 따른다 |
| `scripts/verify-form-layout.mjs --app admin` | 폼은 `SsooFormGrid`/`SsooField`/`SsooSettingsFields` 계약을 따른다 |
| `scripts/verify-admin-template-boundary.mjs` (+ `.test.mjs`) | 공용 프레임 폭(1325px)·설정/프로필 폭·스크롤 소유 계약, 설정 필드 파일 목록 |

- 브라우저 증거는 `automation/tests/e2e/admin-operational-readiness.spec.ts`가 수집한다(게이트 밖).

---

## 금지 사항

1. 앱 `components/ui`에 원자 UI 정의(재수출만) — `CORE-UI-01`
2. 공용 axios 클라이언트를 우회한 인증 헤더 수동 구성, auth store·프록시 helper 재구현 — `CORE-PROH-16`
3. 메뉴·역할·권한 판정 규칙을 화면에서 새로 만들기 — 판정은 서버와 `@ssoo/web-auth` 접근 상태가 소유
4. ContentArea·navigation·route 페이지 중 일부만 등록 — 탭·메뉴·새로고침 동선이 어긋남
5. 앱 eslint 설정에 규칙 추가·완화 — `verify:lint-presets`
6. 기존 관리 화면·버튼·복구 동선의 임의 제거 — `CORE-PROH-14`(Behavior Impact Gate)

---

## 검증

```bash
pnpm --filter web-admin typecheck
pnpm --filter web-admin lint
pnpm --filter web-admin build      # 위 빌드 시 검사 포함
pnpm run codex:preflight
```

---

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-29 | 최초 작성. 기존에는 전용 문서 없이 `pms.instructions.md`를 준용했다. 실제 코드 기준으로 구조·데이터 계층·페이지 추가 절차·빌드 시 검사·금지 사항 정리 |
