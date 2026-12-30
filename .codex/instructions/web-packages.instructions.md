---
applyTo: "packages/web-auth/**,packages/web-shell/**,packages/web-ui/**"
---

# Codex Web Packages Instructions

> 최종 업데이트: 2026-12-29
> 정본: `.github/instructions/web-packages.instructions.md`

## 패키지 개요

| 패키지 | 소유 범위 | `exports` | 공용 의존 |
|--------|----------|-----------|----------|
| `@ssoo/web-ui` | Tailwind preset, 원자 UI primitive, `cn()` | `.`, `./tailwind-preset` | 없음 |
| `@ssoo/web-shell` | shell/frame, MDI, 페이지·폼·팝업·DataGrid recipe, 오류·알림 표면, 전역 CSS/theme, Next config factory | `.`, `./route-policy`, `./fatal-error` | web-ui, types |
| `@ssoo/web-auth` | 로그인/세션/bootstrap, auth store·API adapter, same-origin 프록시, 알림센터 상태, 접근·메뉴 공용 화면 | `.`, `./user-surface-routing` | web-shell, web-ui, types |

- `exports`는 `dist/`를 가리킨다. 패키지 변경은 빌드 후 앱에 반영된다(turbo `^build`).
- lint는 `createLibraryConfig({ react: true })`(`packages/eslint-config/library.mjs`).

## 의존 방향

- `web-auth → web-shell → web-ui` 한 방향. 역방향·순환 금지(`CORE-PRIN-06`).
- 패키지 `src`에서 앱 경로·`@ssoo/database`·`next/*` import 0건. lint 강제 없음(`CORE-PROH-03`은 `apps/server`만) → 변경 시 grep으로 확인.

## 공개 API

- `src/index.ts` 명시 re-export만. `export * from` 금지(`CORE-PROH-01`).
- 서브패스 용도: `route-policy`·`user-surface-routing`은 5앱 `middleware.ts`, `fatal-error`는 5앱 `global-error.tsx`, `tailwind-preset`은 5앱 `tailwind.config.*`.
- [정리 대상] `web-shell/next-config.cjs`, `web-shell/src/styles/ssoo-global.css`를 앱이 `exports` 밖 상대경로로 import.

## 보안 헤더

- `createSsooSecurityHeaders`(`web-shell/next-security-headers.cjs`)가 5앱 공통 헤더를 만든다(`CORE-SEC-03`, `verify:next-security-headers`). 서버가 응답별 CSP를 정하는 경로만 앱이 `upstreamCspPaths`로 명시해 공용 CSP를 뺀다. 현재 DMS `/api/file/serve-attachment`.

## 패키지 vs 앱

- 패키지: 표현·조작 형태, slot 구조, 5앱 공통 흐름(세션·프록시·MDI·오류 표면), theme/metric/identity registry.
- 앱: 실제 데이터, 도메인 action, 권한·후보 적격·저장, route 목록, Next 전용 파일.
- 차이는 props·slot·factory 옵션으로 받고 fork하지 않는다. 새 패턴은 사용자 승인(`CORE-PRIN-07`).

## 패키지별 핵심

- **web-ui**: inventory 정본 `primitive-inventory.json`(20개, 모두 platform). 원자 UI는 여기서만 정의, 앱 `components/ui`는 named re-export만(`CORE-UI-01`). `cn()` 정본(`CORE-UI-03`). 사용처 className은 배치·간격만(`CORE-UI-02`).
- **web-shell**: 앱은 `ContentArea.tsx`에서 `defineSsooMdiPageRegistry`, `tab.store.ts`에서 `createSsooMdiActions` 호출. 서비스명 prop 분기 금지. 저수준 MDI content primitive 직접 소비 금지(`CORE-UI-04`). 오류 표면(`CORE-UI-05`), 검색 입력 의도(`CORE-UI-06`).
- **web-auth**: 앱 adapter는 `auth.store.ts`(`createAuthStore`), `lib/api/auth.ts`(`createAuthApiAdapter`), `app/api/auth/[action]/route.ts`(`createAuthProxyPostHandler`), `app/api/_shared/serverApiProxy.ts`(`createServerApiProxyHelpers`). 인증·세션·프록시 재구현 금지(`CORE-PROH-16`). 공용 API client는 `FormData` 본문의 JSON `Content-Type`을 지워 multipart로 보낸다(앱에서 헤더 지정 불필요). blob 응답의 JSON 오류 본문을 읽고, 서버 문구 없는 오류는 상태별 공용 문구로 보인다.

## [정리 대상]

- 원자 UI stories가 `apps/web/pms/src/components/ui/*.stories.tsx`에 있음.
- `web-shell/package.json`의 `clsx`, `tailwind-merge` 미사용.
- `web-auth/package.json`에 `axios`가 peer·dependencies 중복.
- `web-auth/src/user-menu.tsx`가 Radix dropdown을 직접 import(`verify:ui-primitives`는 앱 `components/ui`만 검사).

## 금지 사항

1. 와일드카드 export
2. 역방향·순환 의존(패키지 → 앱, web-ui → web-shell/web-auth, web-shell → web-auth)
3. `@ssoo/database` import
4. 원자 UI의 web-ui 밖 정의
5. 서비스명 분기 공용 컴포넌트
6. 도메인 처리(권한·후보 적격·저장) 흡수
7. 앱별 중복 구현
8. 5앱 기존 사용자-visible 동작의 임의 축소·대체(`CORE-PROH-11`, `CORE-PROH-14`)

## 검증

- 소비자: 5앱 전부(`workspace:*`). export 영향은 `grep -rn "<Export>" apps/web/*/src packages/web-*/src`.
- push guard가 공용 패키지 변경 시 5앱 build 요구(`.codex/hooks/push-guard.sh`).
- `pnpm --filter @ssoo/web-{ui,shell,auth} build`, `pnpm typecheck`, `pnpm run codex:preflight`. 폼·팝업 변경은 `verify:form-layout`, `verify:popup-template`.
- 영향 소비자·연결 동선을 PC/모바일(390px·낮은 높이)에서 기능·사용성 분리 검수. 정적 통과를 전체 완료로 확대하지 않음.

## Changelog

| 날짜 | 변경 내용 |
|------|-----------|
| 2026-12-29 | Codex 공용 웹 패키지 규칙 신설(정본 미러) |
