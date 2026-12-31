---
applyTo: "apps/web/bms/**"
---

# Codex BMS Instructions

> 최종 업데이트: 2026-12-30
> 정본: `.github/instructions/bms.instructions.md`

## 앱 개요

- 영업 관리(고객·영업기회·견적·계약·사업계획·실적·원가계획·운영·보고서·사업연도·노무단가·설정). 포트 3001.
- 플랫폼 접근은 `SharedPlatformAccessBoundary app="bms"`, 업무 권한은 서버 BMS 도메인 접근 스냅샷.
- 코드·구조·플랫폼 정합은 코어, 업무 시나리오 검증·기능 정렬은 BMS 담당자.

## 구조·데이터 계층 (CORE-API-02)

- `pages → hooks/queries → lib/api/endpoints → lib/api/client`(공용 axios, baseURL `/api`) `→ app/api/bms/*` 프록시 → 서버.
- 응답 봉투는 `bmsRequest`로 푼다. 화면에서 `/api` 직접 fetch·`Authorization` 직접 지정 금지(lint). 기존 위반은 `eslint-suppressions.json` 기준선은 0건이다(12-31 전 화면 전환 완료). 파일 응답은 `bmsDownload`, 업로드는 `FormData` 그대로(공용 클라이언트가 multipart 처리).
- 변경 후 갱신은 Query 무효화, 사용자 전환 시 `useBmsUserScopeQueryCacheReset`.

## 페이지 추가

- 화면 컴포넌트 + `ContentArea.tsx`(lazy import·`renderBmsPage`) + `bmsNavigation.ts`/`bmsWorkspaceRoutes.ts`. 새로고침용 `app/(main)/<경로>/page.tsx`. 본문 계약은 `verify:bms-template`.

## 빌드 시 검사

- `verify-popup-template --app bms`, `verify-form-layout --app bms`가 Next 빌드 전에 돈다.

## 금지 사항

- 화면 직접 fetch·인증 헤더(`CORE-API-02`), 원자 UI 정의(`CORE-UI-01`), 인증·프록시·클라이언트 재구현(`CORE-PROH-16`), 화면에서 권한 판정 신설, 앱 eslint 규칙 추가·완화, 기존 화면·동선 임의 제거(`CORE-PROH-14`).

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-31 | 운영·보고서·설정 전환 반영, 기준선 0건 |
| 2026-12-31 | 사업계획 전환 반영, 기준선 21건 |
| 2026-12-31 | 원가계획 전환 반영, 기준선 43건 |
| 2026-12-31 | 계약 전환 반영, 기준선 62건 |
| 2026-12-31 | 영업기회·견적 설정 전환 반영, 기준선 89건 |
| 2026-12-30 | 공통 lib·컴포넌트 전환 반영, 기준선 149건 |
| 2026-12-29 | 최초 작성(정본 요약 미러) |
