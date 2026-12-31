---
applyTo: "apps/web/admin/**"
---

# Codex Admin Instructions

> 최종 업데이트: 2026-12-29
> 정본: `.github/instructions/admin.instructions.md`

## 앱 개요

- 플랫폼 관리(사용자·조직·권한·역할·공통코드·인증 정책·AI 운영·승인·운영 이력)와 개인 화면. 포트 3000.
- 관리 화면은 활성 플랫폼 관리자(`isPlatformAdmin`)만 본다. 그 밖의 사용자는 `/`에서 내 조직 화면.
- 공용 패키지 규칙은 `web-packages.instructions.md`, 프레임 정본은 `ssoo-frame-system.md`.

## 구조·데이터 계층

- `components/layout`(ContentArea MDI registry·navigation), `components/pages/<영역>`, `components/ui`(web-ui 재수출만), `hooks/queries`(TanStack Query), `lib/api/endpoints` → `lib/api/client`(`createSharedAxiosApiClient`), `stores`(auth·tab).
- 인증 헤더 수동 구성 금지(공용 클라이언트가 처리). Next API route는 쿠키 세션 경로만 두고 `_shared/serverApiProxy`로 전달.
- Admin 자체 route 호출은 `appRouteClient`. 화면 `/api` 직접 fetch·`Authorization` 금지(`CORE-API-02`, 기준선 0건). 예외: 로그인 전 최초 설정(`endpoints/initialSetup.ts`, 사유를 적은 lint 예외).
- `components/templates`·`components/common` 없음. 골격은 `@ssoo/web-shell` 직접 사용.

## 페이지 추가

- 페이지 컴포넌트 + `ContentArea.tsx`(lazy import·`renderAdminPage` 분기) + `navigation.ts`(메뉴) 세 곳을 함께 바꾼다. 새로고침용 `app/(main)/<경로>/page.tsx`는 같은 컴포넌트를 렌더.

## 빌드 시 검사

- `verify-popup-template --app admin`, `verify-form-layout --app admin`, `verify-admin-template-boundary`(+test)가 Next 빌드 전에 돈다.

## 금지 사항

- 원자 UI 정의(`CORE-UI-01`), 인증·프록시·store 재구현(`CORE-PROH-16`), 화면에서 권한 판정 신설, 세 등록 지점 중 일부만 등록, 앱 eslint 규칙 추가·완화, 기존 화면·동선 임의 제거(`CORE-PROH-14`).

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-29 | 최초 작성(정본 요약 미러) |
| 2026-12-31 | Admin 자체 route 호출 규칙, `CORE-API-02` 기준선 0건 |
