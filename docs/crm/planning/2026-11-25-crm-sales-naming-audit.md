# CRM·Sales 명칭 변경 전 사용처 감사

> 기준일: 2026-11-25. 목적: 새 이름을 결정하기 전에 현재 사용처와 변경 영향을 식별한다. 제품명·코드·DB·문서 본문을 일괄 치환하는 작업은 아직 수행하지 않았다.
> 분류: 명칭 변경 작업의 범위·검수 계획. 관련 기준: [공통 UI 적용 검토](2026-11-24-shared-ui-application-review.md).

## 1. 결과와 원장

같은 앱이 `SSOT Sales`, `Sales`, `CRM`, `고객·영업 관리`, `영업관리`, `영업 관리`로 표현된다. 공용 앱 identity만 바꾸면 모바일 헤더, DB 메뉴·권한 이름, Admin/PMS/DMS 연결 문구, 검색·알림의 앱 코드 대문자화가 남는다. 표시명, 기술 식별자, 저장된 업무 기록을 각각 구분해 변경 범위를 정해야 한다.

저장소의 추적 파일과 ignore되지 않은 미추적 파일 7,349개를 열거하고, 비밀정보 파일 등을 제외한 7,336개를 대소문자 구분 없이 `crm|sales`로 검색했다. **1,075개 파일, 19,426개 줄, 30,043회** 일치했다. 파일·디렉터리 경로 일치는 별도로 **3,263개**다. 이 숫자는 사용자 화면에 보이는 이름의 개수가 아니다. 타입·SQL·테스트·과거 증거의 반복 참조도 포함한다.

- 저장소에 보존한 [전체 일치 파일 목록](2026-11-25-crm-sales-naming-files.csv): 파일, 분류, CRM/Sales 횟수, 검사 시점 SHA-256.
- [줄·위치별 전체 원장](../../../output/audits/crm-naming-20261125/occurrences.csv): 파일, 줄, 바이트 열, 실제 일치 문자열, 해당 줄. 민감한 문맥은 위치만 남기고 본문을 가렸다.
- [경로 전체 목록](../../../output/audits/crm-naming-20261125/paths.csv), [표시 문구 후보](../../../output/audits/crm-naming-20261125/display-candidates.csv), [공통 동적 생성 지점](../../../output/audits/crm-naming-20261125/dynamic-producers.csv).
- [실제 화면별 관찰](../../../output/audits/crm-naming-20261125/browser-views.csv), [화면에서 읽힌 문자열·접근성 속성](../../../output/audits/crm-naming-20261125/browser-labels.csv). 각 행에 스크린샷 경로가 있다.

전체 증거 디렉터리는 `output/audits/crm-naming-20261125/`이며 로컬 산출물로 보관한다. `output/`는 Git 추적 대상이 아니다. 위 파일 목록 CSV와 이 보고서는 저장소 문서로 남긴다. 감사 산출물 자체가 검색 결과를 증식시키지 않도록 이 보고서와 동반 CSV를 작성하기 직전에 소스 목록을 확정했다. 다른 세션이 수정한 파일은 마지막 검색에서 다시 읽었다.

| 영역 | 일치 파일 | 문자열 일치 횟수 |
|---|---:|---:|
| CRM 웹 | 170 | 1,527 |
| 다른 웹 앱 | 42 | 303 |
| 공용 패키지 | 47 | 1,454 |
| 서버 | 116 | 4,372 |
| DB 계약·seed | 54 | 1,702 |
| DB migration·과거 변경 이력 | 44 | 1,654 |
| 문서·문서 증거·Markdown | 422 | 9,820 |
| 지침·CI 비문서 파일 | 7 | 88 |
| 검증·자동화 | 164 | 8,862 |
| 실행·빌드 등 나머지 | 9 | 261 |

문서 분류 422개에는 JSON/DOM 증거도 포함된다. 전체 일치 파일 중 Markdown은 152개, `docs/` 아래 파일은 405개다. 표시 후보 896줄과 AST 문자열 추출 1,916건은 검토용 후보이며 모두 화면에 노출된다는 뜻이 아니다. 실제 화면 관찰과 별도 집계했다.

## 2. 사용자에게 보이는 이름의 공급 지점

아래는 변경 소유자별 묶음이다. 같은 파일의 모든 일치 줄은 전체 원장에 있다.

| 구분 | 현재 표현·노출 위치 | 소유 파일·계약 | 확인 상태 |
|---|---|---|---|
| 앱 identity | `Sales`, `SSOT Sales`, `SSOT 영업기회 워크스페이스` | `packages/web-shell/src/app-identity.ts:36`; CRM `src/app/layout.tsx:7`, `components/layout/AppLayout.tsx:31` 소비 | PC 브랜드·브라우저 제목 확인. 공개 인증 화면은 브라우저 제목에서 확인 |
| 모바일 헤더 | `CRM / 홈`, `CRM / …`, `영업 관리` | `apps/web/crm/src/components/layout/Header.tsx:80` | 모바일 확인. 설정 화면에서는 `CRM / CRM 시…`로 중복·잘림도 나타남 |
| 메뉴·접근성 | `CRM 모바일 메뉴`, `CRM 메뉴 검색`, `CRM 역할·권한`, `CRM 시스템 설정` | CRM `AppLayout.tsx:95,165`, `src/lib/crmWorkspaceRoutes.ts`, `ContentArea`, 공통 메뉴 DB | 메뉴·탭·페이지 제목·aria-label 확인 |
| CRM 업무 본문 | CRM 원장/사업계획/보고/원가/운영 설명, 코드 관리 제목, 설정 안내, 오류·로딩 문구 | `apps/web/crm/src/components/pages/`의 opportunities, contracts, business-plan, reports, cost, operations, settings 등 | 현재 본문 확인. 실패·권한 조건 문구는 정적 원장 |
| 새로 저장되는 이름 | 연도별 `CRM 사업계획`, CRM 견적/DMS 인계 메모 등 | `BusinessPlanPreviewWorkspaceClient.tsx`, `OpportunityWorkspaceClient.tsx` 및 서버 생성기 | 소스 확인. 새 기록 생성은 실행하지 않음 |
| Admin 앱 이름 | `CRM · 고객·영업 관리`, `CRM 이용권 보기` | `ApplicationManagementPage.tsx`, `AccessManagementPage.tsx`, 공통 application-access | 앱 기준·권한 화면 확인 |
| Admin 이용 서비스 | `영업관리 · CRM · 서비스 관리자`, `영업관리 · CRM 열기`, `CRM · 사용자` | `packages/web-auth/src/service-access.ts`, 서비스 이용권/내 서비스 화면 | PC·모바일 확인 |
| Admin 운영·AI | `CRM 운영 화면 열기`, CRM live probe/snapshot, 앱 선택지 CRM | 공통 access-operations 서버, Admin 대시보드·AI 운영·작업 이력 | 현재 상태·선택지 확인. 내부 snapshot 코드도 별도 기록 |
| Admin/PMS 코드 연결 | `CRM 업무 코드 관리 ↗` | Admin `CodeManagementPage.tsx`, `OperationHistoryButton.tsx`; PMS `lib/navigation/code-management.ts:30` | 양쪽 `codeGroup=payment_term`으로 실제 버튼 확인 |
| PMS 수행 연결 | `CRM 스냅샷`, CRM 정본 안내, `CRM 원본 열기`, 인계 검색/목록/권한/미리보기 | PMS 홈, `HandoffsTab.tsx`, 제안 상세·review report 문맥 | 홈 확인. 인계·보고 빈 상태 확인. 프로젝트 선택 후 상세는 데이터 없어 미확인 |
| DMS 설정 | `CRM 계약 결재선`, `CRM 계약 산출 정책`, `DMS CRM contract standard approval route` | DMS `settingsPageConfig.ts`, `ContractExportPolicySection.tsx`, `dm_config_m` | 설정 메뉴·탭·본문·입력값 확인 |
| DMS 템플릿 | CRM 견적서/계약서/영업기회 계약서 용도·이름·설명 | DMS `TemplateSection.tsx`, `dm_template_m`, 실행 문서 `_templates/` | 관리자 템플릿 화면·DB·실행 파일 교차 확인 |
| 공통 검색 | CRM 소스 필터·결과 출처 | `packages/web-shell/src/global-search.tsx`, global-search-presentation, `packages/web-auth/src/search-routing.ts` | 실제 검색 화면 확인. 소스 코드 대문자화 경로도 기록 |
| 공통 알림 | CRM 필터·출처 badge | `packages/web-auth/src/notification-routing.ts`, 공통 알림 hook, 각 앱 HeaderNotifications | CRM 알림 팝오버 확인. 현재 CRM 알림은 0개여서 CRM 항목 본문은 미확인 |
| 접근 거부·복구 | `CRM 이용 권한이 필요합니다`, `CRM 열기`, 고객·영업 관리 | `packages/web-auth/src/platform-access.tsx`, application-access, service-access | 소스 확인. 권한을 변경하여 강제로 재현하지 않음 |
| 테마 정의 | `Sales Blue`, `CRM 확정 전 임시 영업 허브 테마` | `packages/web-shell/src/theme.ts:75` | 정의 확인. 이 라벨을 표시하는 현재 UI 소비는 확인하지 못함 |

특히 `app.toUpperCase()`, `sourceApp.toUpperCase()`, `serviceCode.toUpperCase()`는 문자열 리터럴 `CRM`을 검색하는 것만으로 놓치기 쉽다. `dynamic-producers.csv`의 62개 지점은 identity 소비와 이러한 생성 경로를 별도 수집한 것이다. 62개 모두가 CRM 전용 화면이라는 뜻은 아니다. 새 표시명은 공용 표시명 resolver로 전달하고 `crm`이라는 업무 식별자는 별도 판단해야 한다.

## 3. 실제 실행 화면 검수

대상은 실제 로컬 `3000~3004` 및 서버 `4000`이다. 프록시·fixture 응답으로 대체하지 않았다. CRM 실행 이미지는 `sha256:c9722f3c769cf2002b4093457cacfea357bba03e8a9e80ff57bb5179373bce4a`이며 다른 앱/서버 이미지도 `runtime-images.txt`에 보관했다. 앞선 공통 UI 작업의 QA 148/44/14건이나 이전 이미지의 smoke 결과를 이번 이름 감사에 합산하지 않았다.

화면 크기는 PC `1280×720`, 모바일 `390×844`다. DOM의 렌더링된 본문, 제목, 메타데이터, 접근성 이름, placeholder, 표시 입력값과 링크를 읽고 스크린샷을 저장했다. 스크롤 아래의 렌더링된 텍스트도 수집하므로 첫 viewport 스크린샷에 모든 관찰 문자열이 들어 있지는 않다. 모든 조건부 동작의 기능 성공이나 사용성 완료를 뜻하지 않는다.

| 그룹 | 경로·보기·상태 수 | 범위 |
|---|---:|---|
| CRM 업무 | 36 | 홈/대시보드, 영업기회 작업공간·현황·등록·조회·계약서 생성, 고객/활동, 계약 원장·현황·등록·조회·청구목록·실적, 사업계획·실적, 내부원가·공급업체·연간외부원가·AMS, 보고, 사업연도, 회사정보·견적설정, 운영·설정·코드·역할권한 및 alias |
| 공개 인증 | 3 | 로그인, 비밀번호 재설정, 복구. 이 페이지 본문에서 Sales를 확인한 것으로 집계하지 않고 브라우저 제목으로 구분 |
| Admin | 8 | 홈, 앱 기준, 역할, 코드, AI 운영, 운영 이력, 내 서비스, 서비스 이용권 |
| DMS | 3 | CRM 계약 결재선, CRM 계약 산출 정책, 관리자 템플릿 |
| PMS | 4 | 홈, 인계, 코드, 보고 |
| SNS | 1 | 홈. 현재 본문에 CRM/Sales 없음; 공통 검색·알림 조건은 공용 코드 영향 범위 |
| CRM 공통 진입 | 3 | 전체 검색, 내 프로필, 내 설정 |
| 추가 노출 상태 | 4 | Admin/PMS CRM 코드 소유자 링크, CRM 사용자 메뉴, CRM 알림 팝오버 |

합계 **62개 경로·보기·상태 × 2크기 = 124개 관찰**이다. alias와 팝오버를 포함하므로 62개의 독립 업무 프로그램으로 해석하지 않는다. 정확한 요청 URL과 도착 URL은 `browser-views.csv`에 분리했다. CRM 대시보드 query는 홈 URL로 정규화되는 경우가 있다.

최종 채택 결과는 124개 모두 수집되었고 수집 중 기록된 브라우저 runtime/console 오류·HTTP 400 이상 응답은 0건이다. 반복 관찰을 포함한 문자열·속성 기록 1,099행, 중복 제거 문자열·속성 값 219종을 `browser-labels.csv`에 남겼다. 사용자 데이터·기술 키·브랜드가 섞인 관찰 수이므로 219개를 모두 제품명으로 치환하지 않는다.

초기 수집기의 탭 누적으로 열린 화면 제한이 나타났고, DMS 설정 전용 셸에는 공통 사용자 메뉴 버튼이 없어 대기 selector가 실패했다. 감사 브라우저의 sessionStorage를 비우고 DMS의 실제 렌더링 텍스트로 대기 조건을 고쳐 재수집했다. 초기 실패 JSON을 최종 통과 근거로 사용하지 않는다. 최종 채택 파일은 `browser/accepted-inputs.json`에만 열거했다.

대표 화면 증거:

- [CRM 모바일 시스템 설정](../../../output/audits/crm-naming-20261125/browser/crm-settings-390.png): 모바일 CRM, 페이지 CRM, 기술 템플릿 키가 함께 보임.
- [Admin 앱 기준](../../../output/audits/crm-naming-20261125/browser/admin-applications-1280.png): CRM과 고객·영업 관리 병기.
- [DMS 결재선](../../../output/audits/crm-naming-20261125/browser/dms-approval-route-1280.png): UI 제목, 저장된 정책 이름, 정책 식별자가 각각 존재.

## 4. DB·API·실행 문서의 사용처

| 검사 대상 | 결과·근거 | 변경 시 구분 |
|---|---|---|
| 공통 메뉴·권한·코드·역할·조직 | `database-catalog.csv` 91행: 코드 31, 메뉴 29, 권한 28, 역할 2, 조직 1 | 실제 CRM 문구를 가진 메뉴 이름 2개 및 권한 이름 28개 등 표시 필드와 식별자 필드를 구분. 29개 메뉴 이름 전부에 CRM이 있다는 의미는 아님 |
| DMS 설정·템플릿 metadata | `database-config.csv` 111개 JSON 경로/값 | CRM 키 아래 다른 값도 포함. 111개의 서로 다른 표시명이 아님. 정책 이름·템플릿 이름·설명과 key/route/version을 분리 |
| 시스템 템플릿 경로 | `database-template-paths.csv` 3행 | `crm-opportunity-contract-v1`, `crm-quote-v1`, `crm-contract-v1` 및 `system/*.md` |
| DB 구조 | `database-identifiers.csv` 243개 | CRM schema, relation/index/column/function 식별자. 운영 표시명 변경과 별도 migration 범위 |
| 실행 OpenAPI | `openapi.csv` 549개 JSON 경로/값 | `/api/crm` 경로, tag, operation 설명, DTO. 공개 설명과 호출 계약 구분 |
| 환경설정 | `environment-keys.csv`, 10개 env 파일 중 일치 7줄 | `NEXT_PUBLIC_CRM_APP_URL`, CRM 포함 CORS/URL 참조. 값은 증거에 출력하지 않고 키·일치 토큰만 기록 |
| DMS 실행 저장소 | `runtime-files.json`, `runtime-occurrences.csv` | 실행 markdown·JSON·DOCX 등 116파일을 열거, 16파일에서 일치 207줄/ZIP member. Git 저장소 검색에서 제외되는 `.runtime`도 별도 확인 |

DB 쿼리는 `BEGIN READ ONLY`로 수행했다. 업무 내용 전체, 모든 사용자 메시지·이력·개인 문서를 전역 덤프한 검사는 아니다. 명칭 공급원인 공통 카탈로그·DMS 설정·템플릿을 조사했고 실제 화면에서 보인 테스트 데이터도 구분했다.

실행 문서에서 확인한 현재 공급원에는 `CRM 계약서 기본 템플릿`, `CRM 견적서 기본 템플릿`, `CRM 영업기회 계약서 원천 호환 템플릿`, 정책명 `DMS CRM contract standard approval route`가 있다. Markdown뿐 아니라 시스템 DOCX 4개의 XML을 확인했다. 과거 Ralph 검증용 템플릿 이름·업로드 파일은 현재 표준 템플릿과 별도 기록이다. ingest queue는 파일 소유 컨테이너에서 내용 출력 없이 일치 여부를 읽었으며 CRM/Sales 일치가 없었다.

## 5. 기술 이름과 기록을 분리할 항목

| 묶음 | 예시 | 이름 변경의 영향 |
|---|---|---|
| 앱·서비스 식별자 | `crm`, serviceCode/sourceApp/applicationCode, 권한 `crm.*`, 앱 key·enum | Admin 이용권·권한, 검색·알림, 앱 이동에 걸친 공통 계약. 표시명과 같은 방식으로 치환하면 안 됨 |
| 소스·빌드·배포 | `apps/web/crm`, `@ssoo/web-crm`, 서버 CRM 모듈, `Crm*` 타입, `ssoo-crm`, 3001, env key, compose/Dockerfile | import·workspace·CI·이미지·실행 설정을 함께 바꿔야 함 |
| API·DB | `/api/crm`, `crm.crm_*`, Prisma model, migration·trigger·function·index | 구버전 호환, 데이터 이관, migration 실행 이력 판단 필요 |
| 브라우저 저장 상태 | MDI tab id, route alias, grid key, local/session storage, theme `crm`, `data-*`/test id | 저장된 사용자 설정·열린 탭·링크 호환성에 영향 |
| 문서·인계 식별자 | template key, `dms-crm-contract-standard`, 문서 경로, `CRM-CT-*`, `CRM-OPP-*`, source metadata | 기존 DMS 파일·첨부·승인·PMS 인계 참조 보존 필요 |
| 문서·검증 | README/AGENTS/CLAUDE/HANDOFF, 아키텍처/실행/배포/운영/사용 가이드, CRM·PMS·DMS 계약, QA script·fixture·snapshot | 현재 안내를 갱신하되 과거 증거와 원천 출처는 의미를 보존해야 함 |

실행 완료된 과거 migration 44개 파일을 새 표시명에 맞춰 소급 치환하는 작업은 이번 감사에서 제안하지 않는다. 신규 표시명 데이터 변경은 새 migration/seed 정합성 작업으로 다룬다. 새 기술 코드까지 바꾸기로 결정할 경우에는 별도 호환성 계획이 필요하다.

## 6. Sales가 제품명이 아닌 경우

- `USER_DEPARTMENT`의 `SALES / 영업부 / Sales`, 현재 조직 `SALES`: 조직·업무 데이터다. 실제 영업기회/계약 입력 화면과 Admin 이력에서도 보였다.
- `sales@example.com` 입력 예시, seed·검증 계정/이메일: 연락처·검증 데이터다.
- `Sales Management System -proto`: 원천 데모의 고유 출처명이다. seed 52/56, 원천 패리티 문서, manifest에 남아 있다.
- `crm.uiux.*`, `GRID_QA_CRM_*`, `crm-cust-*`: 실제 화면에 보이는 검증 사용자·고객명·내부 ID다. 브랜드 문자열과 구분해야 한다.
- 영어 주석의 일반 영업 의미 `sales`: 새 앱 이름의 자동 치환 대상이라고 단정할 수 없다.

한글 음차 `씨알엠`, `시알엠`, `세일즈`, `고객관계관리`, 영어 풀네임도 보조 검색했다. 해당 검색에서는 위 원천명 관련 7줄이 확인됐으며 결과는 `alias-matches.txt`에 있다.

## 7. 확인 한계와 남은 검수

1. 현재 등록 데이터가 없는 청구 상세와 프로젝트 선택 후 PMS 인계/보고 상세, 저장·실패·권한 차단 등 조건부 상태는 소스 목록에 포함했지만 모두 실제로 발생시키지 않았다. 감사 때문에 업무 데이터나 권한을 바꾸지 않았다.
2. Git 이력 전체, 의존성·빌드 산출물, 외부 운영 환경은 검사하지 않았다. 현재 작업 트리와 실행 중인 로컬 환경의 감사다.
3. 저장소 바이너리 후보 2,528개 중 PNG 2,513개는 대부분 과거 UI 증거다. 경로는 조사했지만 전 이미지 OCR을 수행한 것으로 주장하지 않는다. 글꼴 8개를 브랜드 문구로 해석하지 않았다. Office fixture 6개는 ZIP/XML, 기존 견적 PDF 1개는 텍스트 추출로 검사했고 CRM/Sales 일치가 없었다.
4. 실행 저장소 PNG 4개는 동일 이미지 중복을 포함한 3종이며 직접 확인했으나 CRM/Sales 글자는 보이지 않았다. 실행 PPTX 4개 중 하나는 빈 파일, 하나는 일반 텍스트 검증 fixture, 하나는 깨진 ZIP, 하나는 OLE/보호 또는 구형 포맷이다. 뒤의 두 파일 내용은 확정하지 못했으며 이를 발견 목록에 남겼다. 보호된 파일의 내용을 해제·복원하지 않았다.
5. 현재 화면 데이터가 CRM/Sales를 포함한다고 해서 과거 문서·고객명·계정·조직을 모두 바꾸어야 한다는 뜻은 아니다. 향후 신규 생성기의 표시와 기존 기록의 보존 정책을 구분해야 한다.

## 8. 새 이름 확정 후 적용 순서

1. 정식 표시명, 짧은 이름, 한글 설명, 브라우저 제목을 정하고 기술 앱 코드 `crm`까지 바꿀지 별도로 결정한다.
2. 공용 identity와 표시명 resolver에 기준을 두고 모바일 헤더, 검색·알림·접근 거부·서비스 선택의 독립 문자열 및 대문자화 소비를 연결한다.
3. CRM 내부 제목·메뉴·접근성·안내·오류·신규 문서 생성기를 바꾸고, Admin/PMS/DMS의 연결 버튼과 책임 설명을 같은 기준으로 맞춘다. 다른 앱의 데이터 편집 책임은 이동하지 않는다.
4. 공통 메뉴·권한 이름과 DMS 정책·템플릿 표시 필드를 migration/seed/실행 자산에 동기화한다. template key·문서 경로·이력·인계 참조의 변경 여부는 별도 판단한다.
5. 현재 운영 문서·실행 가이드·검증 기대값을 갱신한다. 역사 증거·원천 출처·일반 영업 의미의 Sales는 보존 여부를 명시한다.
6. 이 감사의 소스·DB·실행 자산 목록을 다시 검색하고 124개 관찰을 반복한다. 명칭 변경으로 영향받는 계약 상세·인계·권한 거부·오류 상태를 데이터가 있는 QA에서 추가 검증한다. 남은 CRM/Sales는 의도적 보존 목록과 대조한다.

## 9. 산출물 검증

- `pnpm run docs:verify`: 통과. 문서 산출물 17개와 추가 계약 검사 2개 확인.
- `pnpm run codex:verify-sync`: 통과.
- 보고서의 로컬 Markdown 링크 및 채택한 화면 스크린샷 존재 검사: 통과.
- `pnpm run codex:preflight`: 최종 실행은 실패. 이번 감사에서 변경하지 않은 공용 파일 `packages/web-shell/src/mdi-prompt.tsx:79`와 `packages/web-shell/src/settings-fields.tsx:25`가 `verify:error-routing`에 걸렸다. 각각 raw alert surface, 공용 오류 템플릿 밖의 `error ?? hint` 출력이다. 다른 세션의 변경을 수정하거나 preflight 통과로 기록하지 않았다. 감사 시작 시점 실행의 문서 Changelog 누락 실패와도 구분한다.
- 이번 작업의 제품 코드·서버·DB 변경과 빌드·배포는 없다. 새 감사 문서, 전체 일치 파일 CSV, CRM 문서 허브 링크 및 로컬 증거만 추가했다.

## Changelog

| 날짜 | 변경 내용 |
|---|---|
| 2026-11-25 | CRM/Sales 이름 변경 전 저장소 전수 문자열·경로 목록, 동적 표시 공급원, 실행 DB·API·DMS 문서, PC·모바일 화면 관찰 및 미확인 범위 기록. 이름 변경은 수행하지 않음 |
