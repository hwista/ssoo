---
applyTo: "packages/web-auth/**,packages/web-shell/**,packages/web-ui/**"
---

# 공용 웹 패키지 개발 규칙 (web-auth · web-shell · web-ui)

> 이 규칙은 `packages/web-auth/`, `packages/web-shell/`, `packages/web-ui/` 경로의 파일 작업 시 적용됩니다.
> 각 항목은 현재 코드 기준이며 근거 파일을 함께 적습니다. 코드가 서로 어긋나는 곳은 목표를 정하지 않고 `[정리 대상]`으로 표시합니다.
> UI 소비 강제 기준의 상세 정본은 `project.instructions.md`의 "UI 공용화 강제 기준", 프레임 정본은 `docs/common/explanation/architecture/ssoo-frame-system.md`입니다.

---

## 패키지 개요

| 패키지 | 역할(소유 범위) | 공개 진입점(`package.json` `exports`) | 공용 패키지 의존 |
|--------|----------------|-------------------------------------|----------------|
| `@ssoo/web-ui` | Tailwind preset, 원자 UI primitive, `cn()` class merge 정본 | `.`(`dist/index.js`), `./tailwind-preset`(`tailwind-preset.cjs`) | 없음 |
| `@ssoo/web-shell` | 앱 shell/frame, MDI 탭·페이지 registry, 페이지·폼·팝업·DataGrid recipe, 오류 표면, 알림센터 panel, 전역 CSS/theme, Next config factory | `.`, `./route-policy`, `./fatal-error` | `@ssoo/web-ui`, `@ssoo/types` |
| `@ssoo/web-auth` | 로그인/세션/bootstrap, auth store·API adapter, same-origin 프록시 helper, 알림센터 상태, 접근·메뉴 관리 공용 화면, 사용자 surface | `.`, `./user-surface-routing` | `@ssoo/web-shell`, `@ssoo/web-ui`, `@ssoo/types` |

- 세 패키지 모두 `private`, `build: tsc`로 `dist/`를 만들고 `exports`는 `dist/`를 가리킨다(`packages/web-*/package.json`). 앱은 빌드된 `dist/`를 소비하므로 패키지 소스 변경은 패키지 빌드(또는 `dev: tsc --watch`) 후 앱에 반영된다. turbo `build`/`lint`/`typecheck`는 `dependsOn: ["^build"]`이다(`turbo.json`).
- peer 의존: 세 패키지 모두 `react`/`react-dom` ^19, `web-auth`는 추가로 `axios`·`zustand`(`packages/web-auth/package.json`).
- lint: 세 패키지 모두 `createLibraryConfig({ react: true })`(`packages/web-*/eslint.config.mjs` → `packages/eslint-config/library.mjs`). 코어 규칙(와일드카드 export·`any` 금지, `no-console` 경고)은 `packages/eslint-config/core-rules.mjs`에서만 정의한다(`verify:lint-presets`).

---

## 의존 방향

```
apps/web/{admin,bms,pms,dms,sns} ──→ web-auth ──→ web-shell ──→ web-ui
                                  └─→ web-shell, web-ui, @ssoo/types (직접 소비도 허용)
```

- 공용 패키지 사이 방향은 `web-auth → web-shell → web-ui` 한 방향이다. `web-ui/src`에는 `@ssoo/*` import가 없고, `web-shell/src`는 `web-ui`·`types`만, `web-auth/src`는 `web-shell`·`web-ui`·`types`만 import한다. 반대 방향 import는 `package.json` 의존과 순환을 만든다(`CORE-PRIN-06`).
- 세 패키지의 `src`에는 앱 경로(`@/`, `apps/`) import, `@ssoo/database` import, `next/*` import가 모두 0건이다(2026-12-29 grep). Next 전용 파일(`middleware.ts`, `app/api/**/route.ts`, `global-error.tsx`)은 앱이 두고 패키지 helper를 호출한다.
- 이 경계는 lint로 강제되지 않는다. `CORE-PROH-03`의 `import/no-restricted-paths`는 `apps/server`에만 걸려 있다(`.github/standards/rules.json`). 변경 시 위 grep으로 직접 확인한다.

---

## 공개 API 규칙

- 공개 표면은 각 `src/index.ts`의 명시 named/type re-export다. `export * from`은 금지다(`CORE-PROH-01`, `core-rules.mjs`가 `ExportAllDeclaration` 차단). 현재 세 패키지 모두 0건.
- 앱은 패키지 루트 또는 `exports`에 선언된 서브패스만 import한다. 서브패스는 앱 런타임 제약 때문에 둔다:
  - `@ssoo/web-shell/route-policy`, `@ssoo/web-auth/user-surface-routing`: import가 없는 순수 helper. 5앱 `src/middleware.ts`가 사용(SNS만 user-surface-routing).
  - `@ssoo/web-shell/fatal-error`: router·auth store·query provider 없이 동작하는 `SsooFatalError`. 5앱 `src/app/global-error.tsx`가 사용.
  - `@ssoo/web-ui/tailwind-preset`: 5앱 `tailwind.config.*`가 사용.
- 새 서브패스는 `package.json` `exports`와 `dist` 산출물을 함께 추가해야 앱에서 해석된다.
- [정리 대상] `exports` 밖 경로를 앱이 상대경로로 직접 소비한다:
  - `packages/web-shell/next-config.cjs` → 5앱 `next.config.*`가 `../../../packages/web-shell/next-config.cjs`로 import.
  - `packages/web-shell/src/styles/ssoo-global.css` → 5앱 `src/app/layout.tsx`가 `../../../../../packages/web-shell/src/styles/ssoo-global.css`로 import.

---

## 패키지에 둘 것과 앱에 남길 것

| 패키지에 둔다 | 앱에 남긴다 |
|--------------|------------|
| 표현·조작 형태(크기·간격·스크롤·접힘·초점·탭 수명주기), slot 구조 | 메뉴·프로젝트·문서·사용자 등 실제 데이터 |
| 5앱이 같은 동작을 가져야 하는 흐름(로그인·세션·프록시·MDI·오류 표면) | 클릭 시 실행할 도메인 action, 권한·후보 적격 판정, 저장 |
| theme preset·shell metric·app identity registry | 앱 기본 theme key 선택, route 목록, Next 전용 파일 |

- 데이터나 action 구현 차이는 공용 컴포넌트를 fork하는 사유가 아니다(`ssoo-frame-system.md` 핵심 원칙). 차이는 props·slot·factory 옵션으로 받는다.
- 공용 패키지에 새 패턴(새 컴포넌트 계열·새 서브패스·새 factory)을 들이는 것은 사용자 승인 대상이다(`CORE-PRIN-07`).

---

## @ssoo/web-ui

- 원자 primitive inventory 정본은 `packages/web-ui/primitive-inventory.json`(20개, 모두 `status: "platform"`)이다. inventory의 export는 `src/index.ts`와 AST로 대조된다(`verify:ui-primitives`, `CORE-UI-01`).
- 원자 UI(variant·size·radius·focus ring·control height recipe, Radix wrapper, `cva`)는 이 패키지에만 정의한다(`CORE-UI-01`). 앱 `components/ui/*`는 `@ssoo/web-ui` named re-export만 둔다. 2026-12-29 기준 Admin 5개·PMS 15개·DMS 11개·SNS 9개 파일이 모두 re-export만 하며, BMS는 `components/ui`가 없고 `@ssoo/web-ui`를 직접 import한다.
- `cn()`(`src/cn.ts`)은 SSOO typography·color token을 함께 보존하는 class merge 정본이다. 5앱 `lib/utils`와 `web-shell/src/cn.ts`는 모두 `export { cn } from '@ssoo/web-ui'`이다(`verify:ui-style-boundary`, `CORE-UI-03`).
- Tailwind theme extension 정본은 `tailwind-preset.cjs`다. 앱 `tailwind.config.*`는 preset과 content 대상만 선언한다(`ssoo-frame-system.md` 핵심 원칙).
- 사용처 `className`에는 배치·간격 override만 허용하고 색상·높이·radius·border·typography·focus recipe를 다시 조합하지 않는다(`verify:ui-consumption`, `CORE-UI-02`).
- 새 primitive 추가 순서: `src/<name>.tsx` → `src/index.ts` named export → `primitive-inventory.json` 등록 → 필요한 앱 thin adapter. 상세는 `docs/common/explanation/architecture/ui-primitive-inventory.md`.
- [정리 대상] 원자 UI의 Storybook stories는 패키지가 아니라 `apps/web/pms/src/components/ui/*.stories.tsx`(button·card·checkbox·input·select·table·textarea)에 있다.

---

## @ssoo/web-shell

- 소유 범위(근거: `src/index.ts`, `ssoo-frame-system.md`):
  - frame/shell: `SsooAppFrame`, `SsooWorkbenchShell`, `SsooAppHeader`, `SsooSidebarSurface`, `SsooMdiTabBar`, 모바일 overlay, `SSOO_SHELL_METRICS`(`shell-metrics.ts`)
  - MDI: `createSsooMdiActions`(`mdi-lifecycle.ts`), `defineSsooMdiPageRegistry`·`SsooRegisteredMdiContentArea`(`mdi-page-registry.tsx`)
  - 페이지·폼·팝업·목록: `SsooFormGrid`/`SsooFormRegion`(`form-grid.tsx`), `SsooField`/`SsooSettingsFields`/`SsooReadonlyField`(`settings-fields.tsx`), `SsooWorkspaceDisclosure`/`SsooWorkspaceSection`(`workspace-section.tsx`), `SsooWorkspaceDialogContent` 계열(`workspace-dialog.tsx`), `SsooDataWorkspacePage`, `SsooDataGrid`(`data-grid/`), `SsooEntityPickerField`, `SsooSearchInput`
  - 오류·알림: `SsooErrorPage`/`SsooErrorPanel`/`SsooErrorNotice`/`ssooToast`/`SsooFatalError`, `SsooHeaderNotificationCenter`/`SsooNotificationPanel`
  - 정체성·테마·설정: `app-identity.ts`(`SsooAppKey = 'admin'|'bms'|'pms'|'dms'|'sns'`), `app-icon.ts`, `theme.ts`, `src/styles/ssoo-global.css`, `next-config.cjs`·`next-security-headers.cjs`
- 보안 헤더(`CORE-SEC-03`, `verify:next-security-headers`): `next-security-headers.cjs`의 `createSsooSecurityHeaders`가 5앱 공통 헤더를 만든다. Next 설정 헤더는 route 응답의 같은 키를 덮어쓰므로, 서버가 응답마다 CSP를 정하는 경로는 앱이 `createSsooNextConfig({ upstreamCspPaths })`로 명시해 공용 CSP만 뺀다(나머지 헤더는 유지, 경로 정확 일치). 현재 DMS `/api/file/serve-attachment` 한 곳이다.
- 앱 확장 방식: 앱은 메뉴·트리 데이터, 검색 값/handler, action 함수, 탭 경로·메타데이터, 미저장 상태를 slot/data로 주입한다. 5앱 모두 `src/components/layout/ContentArea.tsx`에서 `defineSsooMdiPageRegistry`, `src/stores/tab.store.ts`에서 `createSsooMdiActions`를 호출한다.
- 공용 primitive는 서비스명을 prop으로 받아 내부 분기하지 않는다(`ssoo-frame-system.md` "금지 패턴"). 서비스별 표시명은 `app-identity.ts` registry만 가진다.
- 앱 TS/TSX는 저수준 `SsooMdiContentArea`·`SsooMdiContentPane`·`SsooMdiTabbedContentArea`를 직접 쓰지 않는다(`verify:ssoo-frame`, `CORE-UI-04`).
- 오류 표시는 공용 오류 표면을 거친다(`verify:error-routing`, `CORE-UI-05`). 검색 입력의 의도·autofill 계약은 `search-input.tsx`가 소유한다(`verify:input-intent`, `CORE-UI-06`).
- 폼·조회·선택 표현은 CLAUDE.md "폼·조회·선택 표현의 공용 계약"을 따른다. 후보 적격·범위·권한·저장 처리는 도메인 앱이 소유하고 web-shell은 표현과 조립만 가진다.
- [정리 대상] `package.json`의 `clsx`, `tailwind-merge` 의존은 `src`·`*.cjs`에서 import되지 않는다(`cn`은 `web-ui` re-export).

---

## @ssoo/web-auth

- 소유 범위(근거: `src/index.ts`): 로그인·비밀번호 재설정 페이지(`login-page.tsx`, `password-reset-page.tsx`), 세션 bootstrap·복구(`session-bootstrap.ts`, `protected-app-bootstrap.ts`, `session-recovery.tsx`), auth store factory(`store.ts`), API client(`axios-api-client.ts`, `auth-api.ts`), same-origin 프록시(`auth-proxy*.ts`, `server-api-proxy.ts`, `state-changing-proxy.ts`, `notification-proxy*.ts`), 알림센터 상태(`notification-center-state.ts`), 전역 검색 adapter(`global-search-adapter.ts`), 서비스 접근·메뉴 관리 공용 화면(`application-*.tsx`, `platform-access.tsx`, `service-access.ts`), 사용자 메뉴·surface(`user-menu.tsx`, `user-surface*.ts(x)`).
- 앱 확장 방식: 앱은 factory를 호출하는 얇은 adapter만 둔다. 5앱 공통 확인 위치:
  - `src/stores/auth.store.ts` → `createAuthStore({ authApi, normalizeUser })`(SNS만 `normalizeUser`로 프로필 필드 확장)
  - `src/lib/api/auth.ts` → `createAuthApiAdapter()`
  - `src/app/api/auth/[action]/route.ts` → `createAuthProxyPostHandler(...)`
  - `src/app/api/_shared/serverApiProxy.ts` → `createServerApiProxyHelpers(...)`
- 상태는 web-auth, 표면은 web-shell이 가진다: 알림센터 상태·API adapter는 web-auth, panel surface는 web-shell(`project.instructions.md` 패키지 목록).
- 서비스 접근 집계(`service-access.ts`)는 `@ssoo/types/{bms,dms,pms,sns}`의 접근 snapshot 타입을, 사용자 surface(`user-surface.tsx`, `profile-expertise.tsx`)는 `@ssoo/types/sns` 타입을 import한다. 앱 추가·서비스 접근 계약 변경 시 이 파일들이 수정 지점이다.
- 인증·세션·프록시 동작을 앱에서 다시 구현하지 않는다(`CORE-PROH-16`). 앱별 차이는 factory 옵션으로 넘긴다.
- 공용 API client(`createSharedAxiosApiClient`)는 토큰 주입·401 세션 복원·오류 문구(`SharedApiError`)를 맡는다. 본문이 `FormData`이면 기본 JSON `Content-Type`을 지워 브라우저가 multipart 경계를 붙이게 한다(지우지 않으면 axios가 파일을 JSON 문자열로 바꾼다). 앱은 업로드에 헤더를 따로 지정하지 않아도 된다. 파일로 받는 요청(`responseType: 'blob'`)의 JSON 오류 본문은 읽어서 서버 문구를 살리고, 서버 문구가 없는 오류는 axios 영문 문구(`Request failed with status code …`) 대신 상태별 공용 문구를 쓴다. 회귀 검사: `scripts/verify-error-recovery.mjs`.
- [정리 대상] `axios`가 `peerDependencies`와 `dependencies`에 동시에 선언되어 있다(`packages/web-auth/package.json`).
- [정리 대상] `src/user-menu.tsx`는 `@radix-ui/react-dropdown-menu`를 직접 import해 메뉴를 조립한다. 같은 Radix wrapper가 `@ssoo/web-ui`의 `DropdownMenu*`로 제공되며, `verify:ui-primitives`의 Radix 금지 패턴은 앱 `components/ui`만 검사한다.

---

## 금지 사항

1. **와일드카드 export** - `export * from` 금지 (`CORE-PROH-01`)
2. **역방향·순환 의존** - 패키지가 앱 import, `web-ui → web-shell/web-auth`, `web-shell → web-auth` (`CORE-PRIN-06`, `CORE-PROH-03`)
3. **DB 접근** - `@ssoo/database` import 금지(현재 0건). 웹 계층은 `database`에 의존하지 않는다 (`project.instructions.md` "패키지 경계")
4. **원자 UI의 패키지 밖 정의** - primitive recipe·Radix wrapper는 `web-ui`에만 (`CORE-UI-01`)
5. **서비스명 분기 공용 컴포넌트** - `app="pms"` 같은 prop으로 내부 분기 금지 (`ssoo-frame-system.md`)
6. **도메인 처리 흡수** - 후보 적격·권한·저장·업무 데이터 처리를 공용 패키지로 옮기지 않음 (CLAUDE.md 폼·조회 공용 계약)
7. **앱별 중복 구현** - 공용으로 흡수 가능한 인증·셸·UI를 앱에서 따로 구현 금지 (`CORE-PROH-16`)
8. **사용자-visible 동작의 임의 변경** - 공용 변경으로 5앱 기존 화면·버튼·복구 동선을 축소·대체 금지 (`CORE-PROH-11`, `CORE-PROH-14`)

---

## 변경 시 영향 범위 확인

- 소비자: 5앱 모두 세 패키지를 `workspace:*`로 의존한다(`apps/web/*/package.json`). 2026-12-29 기준 `src`의 import 문 수:

| 앱 | web-auth | web-shell | web-ui |
|----|---------|-----------|--------|
| admin | 33 | 154 | 37 |
| bms | 39 | 73 | 31 |
| pms | 27 | 128 | 66 |
| dms | 23 | 101 | 56 |
| sns | 29 | 41 | 28 |

- 특정 export 영향: `grep -rn "<ExportName>" apps/web/*/src packages/web-*/src`로 소비 파일을 모두 찾는다. `web-ui` 변경은 `web-shell`·`web-auth`를 거쳐 간접 소비되는 화면도 포함한다.
- push guard: `packages/(types|web-auth|web-shell|web-ui)/` 변경은 5앱 production build 전체를 요구한다(`.codex/hooks/push-guard.sh`).
- 정적 검사: `pnpm --filter @ssoo/web-ui build`, `pnpm --filter @ssoo/web-shell build`, `pnpm --filter @ssoo/web-auth build`, `pnpm typecheck`, `pnpm run codex:preflight`(ui-primitives·ui-consumption·ui-style-boundary·input-intent·ssoo-frame·error-routing 포함, `.codex/hooks/preflight.sh`). 폼·팝업 변경은 `verify:form-layout`, `verify:popup-template`도 실행한다.
- 시험: 세 패키지에는 test 스크립트가 없다. `verify:error-recovery`가 `web-shell`·`web-auth`를 빌드한 뒤 오류·복구 동작을 script로 검사한다(`package.json`).
- 화면 검수: 공용 변경의 모든 영향 소비자와 연결 동선을 PC/모바일(390px·낮은 높이 포함)에서 기능·사용성을 나누어 검수한다. 대표 화면이나 정적 검사 통과를 전체 완료로 확대하지 않는다(CLAUDE.md 폼·조회 공용 계약, `project.instructions.md` 팝업 계약).

---

## 관련 문서

- [SSOO Frame System](../../docs/common/explanation/architecture/ssoo-frame-system.md) - shell/frame 소유 경계, 서비스별 적용
- [UI Primitive Inventory](../../docs/common/explanation/architecture/ui-primitive-inventory.md) - 원자 UI gate 기준
- [폼 레이아웃 표준화](../../docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md) - 폼·조회·선택 공용 계약
- [팝업 표준화](../../docs/common/explanation/architecture/2026-12-03-popup-standardization.md) - 팝업 공용 구조
- [인증 시스템](../../docs/common/explanation/architecture/auth-system.md) - 인증·권한 흐름

---

## Changelog

| 날짜 | 변경 내용 |
|------|-----------|
| 2026-12-29 | 공용 웹 패키지(web-auth·web-shell·web-ui) 규칙 신설. 현재 코드 기준 소유 범위·공개 진입점·앱 확장 방식·영향 확인 방법과 `[정리 대상]` 5건 기록 |
