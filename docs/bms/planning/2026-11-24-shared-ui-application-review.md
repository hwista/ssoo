# BMS 공통 UI 계약 적용 재검토

> 2026-11-24 · 상태: BMS 적용 및 로컬3001 주요 화면 smoke 완료. 5앱 공용 탭 회귀는 담당 세션의 별도 검수이며, 기존 데모 패리티 검수와도 구분한다.

## 목적과 범위

Admin·PMS에 적용한 공통 프레임·본문·검색·그리드 계약을 BMS에 적용할 위치와 순서를 검토한다. 개별 화면 CSS 보정, 공통 컴포넌트 이름 사용 여부, 과거 자동 검사 건수로 완료를 판정하지 않는다. 역할·메뉴 재편, 변경 책임 이전, 조회 기본 범위 변경은 이번 시각 계약 적용과 구분한다.

기준: [Admin 템플릿 경계](../../common/explanation/architecture/2026-11-20-admin-template-boundary.md), [본문 높이](../../common/explanation/architecture/2026-11-20-admin-workspace-height.md), [최신 본문·스크롤 검수](../../common/explanation/architecture/2026-11-23-admin-body-boundary-audit.md), [PMS 실행 대장](../../pms/planning/2026-11-23-ralph-acceptance.md). 기존 미커밋 작업을 보존하고 적용 시작 시 소스·실행 이미지 기준선을 다시 고정한다.

## 재검토로 정정한 판단

1. **공통 UI가 없는 것이 아니라, BMS의 본문 조립이 그 계약을 충분히 소비하지 않는다.** BMS ContentArea는 공용 MDI registry를 사용하지만 `bmsLocalPage` adapter는 `display: contents` 경계다. 내부 페이지의 제목·폭·여백·스크롤을 자동으로 통일하지 않는다.
2. **독립 목록과 보조 표의 높이를 구분한다.** 독립 업무 목록은 빈 결과·소량 결과에서도 공통 workspace 본문 경계와 하단을 유지한다. 보조 표·선택 후보만 content/bounded를 사용한다. 앞선 “적은 행이면 화면을 줄인다”는 일괄 제안은 폐기한다.
3. **새 요약·검색·페이지 템플릿을 먼저 만들지 않는다.** `SsooWorkspaceSummary`, `SsooWorkspaceFilters/FilterField`, `SsooWorkspaceSection/Results`, `SsooDataWorkspacePage`가 이미 있다. PMS `ListPageTemplate`도 공용 DataWorkspace에 위임한다. BMS은 PMS 컴포넌트를 직접 import하거나 복사하지 않는다.
4. **공용 요약으로 교체해도 지표 과다는 해결되지 않는다.** 공용부는 배치를, BMS은 핵심 지표와 관련 업무별 배치를 결정한다. 원가 13개 지표는 모두 보존하면서 내부원가·외부원가·AMS 구역에 대응시켜 배치하는 안을 먼저 검토한다. 차단·권한·오류 상태를 접힌 설명으로 보내지 않는다.
5. **공용 그리드 수정은 재현 후 결정한다.** 고객 두 번째 행 일부가 잘리는 현상은 현재 화면에서 확인했지만, 공용 높이 계산·상위 배치·저장된 보기 중 원인 분리는 미완료다. BMS에서 고정 높이를 덧붙이거나 모든 소비자의 행 높이를 일괄 바꾸지 않는다.

## 확인한 구현과 수정 위치

| ID | 현재 근거 | 적용 판단 / 담당 |
|---|---|---|
| CV01 | BMS MDI adapter 안에서 각 Client가 header/main/maxWidth/padding/overflow를 직접 조립. 계약·원가·계획·보고·고객에서 확인 | 기존 Workspace/DataWorkspace/Settings로 페이지 외곽을 맡긴다. 원래 adapter 경계를 유지하되 페이지를 템플릿으로 이중 감싸지 않는다. 공용 폭·여백을 소비하고 앱에서 숫자를 복제하지 않는다. |
| CV02 | BMS 업무 코드는 DataWorkspace를 사용하지만 `heightMode="content"`로 독립 목록을 축소. 사업연도도 자체 프레임과 content grid | 독립 목록은 DataWorkspace table 기본 fill 또는 Section workspace/Results. 그 아래 보조 표만 content/bounded. 공통 계약 소비 수정이 우선이다. |
| CV03 | 고객·계약 등에서 검색 form과 필드 폭을 개별 조립. 영업기회도 자체 PageHeader/필터 | 선언형 toolbar 또는 Filters/FilterField를 사용한다. 즉시 조회/제출 조회, 미제출 입력, URL 조건, 초기화, 입력 intent와 접근성 이름은 기존 BMS 처리로 보존한다. 검색 form 중첩 금지. |
| CV04 | 고객·계약·계약실적·사업계획·계획실적·원가·보고·운영에 로컬 `Metric` 함수 8개 | 공용 Summary로 표현을 수렴한다. BMS이 항목·단위·금액 기준·그룹을 제공한다. 항목을 임의 삭제하거나 다른 업무의 합계로 합치지 않는다. |
| CV05 | 고객은 bounded grid와 하단 상세/편집을 자체 조립. 영업기회도 별도 Table·상세·footer 조립 | 목록+상세의 주 결과 높이·스크롤·하단 소유를 정한다. 기존 공용 second panel 계약이 실제 편집/초안에 적합한지 확인 후 사용한다. 이전 차수·선택·입력 표 때문에 일반 grid 전환을 강제하지 않는다. |
| CV06 | 공용 모바일 renderer에는 2열·식별 필드·작업 전체 폭·mobileSpan 기능이 이미 존재 | BMS의 mobileSummaryColumns/열 metadata부터 검토한다. 고객명·상태·다음 행동·주 작업을 보존하고 보조 상세와 중복하지 않는다. 동일 배치 결함이 최소 공용 재현에서도 나타날 때만 renderer 수정. |
| CV07 | 설정/회사정보와 사업계획·원가 입력 표는 서로 다른 외곽/스크롤을 사용 | 설정은 Settings + Section scroll, 월별 입력은 공용 프레임/구역 안 기존 Table을 유지하는 안. 붙여넣기·월 비교·소계·고정 열·행 추가/삭제·저장 위치를 보존한다. 인쇄/견적 문서 원본 재현은 업무 프레임과 분리한다. |
| CV08 | Admin 전용 AST 검사는 프레임 재정의·독립 목록 높이·필수 본문을 검사하지만 BMS 전체에 동일하게 적용되지 않음 | 기존 검사 중 공통 소유권 규칙을 재사용하고 앱별 경로/본문 종류는 데이터로 등록한다. Admin 파일명 전용 예외나 fill 요구를 모든 BMS 보조 표에 복사하지 않는다. 필수 본문 누락을 성공으로 처리하지 않는다. |

주요 소스: [BMS ContentArea](../../../apps/web/bms/src/components/layout/ContentArea.tsx), [adapter 구현](../../../packages/web-shell/src/mdi-page-registry.tsx), [DataWorkspace](../../../packages/web-shell/src/data-workspace-page.tsx), [Section·Results·Summary](../../../packages/web-shell/src/workspace-section.tsx), [필터](../../../packages/web-shell/src/workspace-filters.tsx), [공통 높이](../../../packages/web-shell/src/workspace-layout.ts), [grid 높이 계산](../../../packages/web-shell/src/data-grid/layout.ts), [모바일 renderer](../../../packages/web-shell/src/data-grid/mobile.tsx), [Admin 경계 검사](../../../scripts/verify-admin-template-boundary.mjs), [PMS 목록 adapter](../../../apps/web/pms/src/components/templates/ListPageTemplate.tsx).

## 화면 종류별 적용 대장 초안

아래는 route와 코드 분기를 대조한 적용 범위다. 실행 전 공통 메뉴의 실제 등록 경로·직접 URL·별칭·선택 상태와 대조해 최종 분모를 고정한다. 등록/조회, 빈/선택 상태와 내부 구역을 하나의 방문으로 합산하지 않는다.

| 대상 경로·보기 | 본문 계약 후보 | 반드시 보존할 내용 |
|---|---|---|
| `/`, dashboard 별칭 | Workspace overview | 지표 근거·최근 대상·업무 이동 |
| `/opportunities?sourceSurface=list` | 독립 목록 + 공통 필터 | 원값 금액·이전 차수·정렬·상세 연결 |
| `/opportunities`, `sourceSurface=workspace` | 목록/상세 복합 workspace | 목록·선택·차수·초안·기존 페이지 이동 |
| `/opportunities?sourceSurface=form`, create | 입력 form | 5종 라인·DC/절사·담당자·확정/회수·견적 |
| `/opportunities?sourceSurface=contract-document` | 문서 생성 form | 템플릿·변수·다운로드·빈 대상 관리 접근 |
| `/customers` | 목록/상세 복합 workspace | 고객·활동·선택·편집·권한 |
| `/contracts?sourceSurface=list` | 독립 목록 | 계약명·상태·금액·정렬·등록/조회 |
| `/contracts?sourceSurface=form`, create | 입력 form | 계약·라인·청구계획·승인·확정·초안 |
| `/contracts?sourceSurface=billing-actual` | 목록/입력 보기별 분리 | view/selected·월별 실적·저장·복귀 |
| `/contracts` | 복합 workspace | 승인함·계약·청구·DMS/PMS 요약·기존 모든 작업 |
| `/contract-performance`, source-compatible | 보고/월별 Table | 계획·실적·차이·집계 기준·조건 |
| `/business-plan`, source-compatible | 종합 조회/입력 Table | 연도·차수·이월·붙여넣기·확정 |
| `/business-plan-performance`, source-compatible | 보고/입력 Table | 모드별 계산·직접 실적·조건·원가 반영 |
| `/cost-plan`, internal-cost/ams-vendor/ams-cost | 종합 조회/각 입력 구역 | 13지표·업체/WBS·월별 입력·확정·회계 인계 |
| `/reports` | 보고 overview/명세 | 조건·월별/구분별 지표·확정/해제 |
| `/business-years`, source-compatible | 독립 목록 + 등록 | 활성/과거·등록·삭제·연도 소비 연계 |
| `/quote-settings`, source-compatible | 설정 form | 공급자 필드·CI·업로드 실패·미리보기/산출 |
| `/operations` | 운영 overview + 실행 목록 | 준비 상태·정체/실패·시도·재시도·원천 참조 |
| `/operations/settings`, `/settings` | 설정 form | 편집·저장·초안·이력·복원·관련 이동 |
| `/operations/settings?view=codes` 및 별칭 | 독립 목록 + 팝업 | 코드 유형·상태·편집·참조·Admin 이력 왕복 |
| `/operations/access` | 공용 권한 소비 | BMS 조건·조직·역할·권한·실패 복구 |
| `/ssoo/search`, `/__user/*`, 로그인/권한 안내 | 기존 전용 공용 계약 | 검색 sidecar·프로필·인증·탭 연결 회귀 |

overview는 목록처럼 모든 자식을 fill로 만들지 않는다. 업무 form의 고정 외곽/내부 스크롤과 인쇄 문서의 자연스러운 문서 흐름을 구분한다. 같은 페이지라도 주 결과, 보조 요약, 선택 후보의 높이 역할은 다를 수 있다.

## 실행 순서와 중간 산출물

1. **기준선 고정**: 현재 파일/실행 이미지·메뉴·route/보기·grid ID·열 ID·저장 보기·입력 상태를 수집한다. 최신 공용 패키지 소스와 BMS 배포본 차이를 확인한다. 앞선 4화면의 사진만으로 전체 분모를 대체하지 않는다.
2. **본문 계약 고정**: 각 보기에 frame owner, 제목/작업, 주 결과, 보조 구역, 스크롤 소유자, 최소 높이와 모바일 대응을 명시한다. 전수 목록은 Admin body-contract 목록과 같은 의미를 사용하되 BMS 업무 분기를 독립 데이터로 둔다.
3. **기존 계약 소비로 해결**: 업무 코드·사업연도 등 독립 목록, 설정/회사정보 form, 고객 목록/상세의 서로 다른 세 종류에서 기존 recipe 연결을 먼저 검증한다. 이는 설계 타당성 확인이며 대표 화면 통과를 전체 완료로 계산하지 않는다.
4. **공용 결함 분리**: 고객 행 clipping과 작은 viewport·모바일 카드·도구 높이를 같은 데이터의 최소 공용 조립에서 재현한다. 최신 공용 실행물에서도 재현될 때만 web-shell을 수정한다. 원자 크기·색·글꼴 수정은 현재 근거상 선행 필요 없음.
5. **나머지 BMS 적용**: 확정된 계약을 위 전체 대장에 순차 적용한다. 원가/보고 지표 재배치는 모든 지표의 기존 위치→새 위치 대응표와 경고 보존을 확인한다. 같은 수치를 상단과 구역에 다시 중복 표시하지 않는다.
6. **재발 방지·문서 동기화**: frame/section/filter/popup 재정의와 필수 본문 누락을 검사한다. 규칙 범위를 BMS에 확장하는 구현 시 `.github/instructions/project.instructions.md`와 `.codex/instructions/project.instructions.md`를 동기화한다. 이번 검토 단계에서 시행 규칙을 미리 바꾸지 않는다.
7. **최종 전체 인수**: 마지막 변경 이후 BMS 모든 보기와 실제 공용 변경을 소비하는 5앱 영향 화면을 검증한다. 공용부 수정이 없으면 다른 앱 전체 업무 검수를 불필요하게 재실행하지 않되 공통 연결·영향 없음 근거를 남긴다. 중복 구현·거대 조건 분기·불필요한 설명을 다시 검토한다.

시각 개선을 이유로 메뉴 제거, 계약 원장 기능의 다른 프로그램 이전, 기본 업무 필터 변경을 섞지 않는다. 그런 변경은 앞선 역할·경계 분석의 별도 기능 이동 대장으로 다룬다. 편집 컴포넌트를 다른 컨테이너로 옮길 때 key/remount 때문에 초안이 사라지는 회귀도 완료 차단이다.

## 브라우저 인수 명세

도구는 playwright-cli. PC 1920×1080·1280×720·1024×768, 모바일 390×844, 낮은 PC 1280×540·모바일 390×640을 사용한다. 넓이뿐 아니라 사이드바 상태와 실제 본문 폭을 기록한다. 수치 검사는 직접 화면 읽기·실제 휠/터치/키보드 검증과 함께 사용한다.

| 시작/흐름 | 눈으로 확인할 결과 | 완료 차단 조건 |
|---|---|---|
| 모든 route 직접 진입 → 새로고침 → 내부 보기 | 제목·대상·조건·주 작업과 해당 종류의 필수 본문 존재 | 본문이 없는 상태를 예외 없이 통과, 공통 외곽 이중 래핑 |
| 코드/사업연도/계약현황 → 0/1/2/다량 결과 → 조건 접기/펼치기 | 독립 목록의 외곽/하단 일관, 실제 행·페이지 이동·빈 상태 작업 접근 | 행 수에 따라 주 결과 경계가 사라짐, 하단/작업 가림 |
| 고객/영업기회/계약 → 대상 선택 → 상세/편집 → PC↔모바일 → 취소 | 선택·초안·포커스·저장 보기와 상세 식별 유지 | 행 clipping, 목록·상세가 수십 px로 축소, 선택 대상 혼동 |
| 검색 → 조건 적용 → 접기 → 새로고침/복귀 | 적용 조건과 미제출 입력의 기존 의미 유지 | 즉시 검색이 제출 검색으로 바뀜, 조건·입력/초점 유실 |
| 계획/원가/청구 Table → 마지막 월/열 → 붙여넣기 → 저장/재조회 | 월 비교·합계·고정 열·입력/저장·실패 복구 유지 | 넓은 표 축소로 숫자 잘림, 마지막 월/삭제/저장 접근 불가 |
| 원가 종합 → 내부/외부/AMS 구역 → 운영 차단/오류 상태 | 기존 13개 지표 대응, 업무 구역과 관련 상태를 함께 판단 | 지표·차단 조건 누락, 반복 요약 때문에 입력 접근 지연 |
| 설정/회사정보 → 편집 → 마지막 필드 → 조회/저장 실패 → 재시도 | 외곽·제목/하단은 안정, 내부 끝까지 접근, 초안·복구 보존 | 미저장 값 소실, 오류가 빈 상태나 성공으로 표시 |
| 동일 grid의 저장 보기·열 폭·정렬·밀도 → 탭 왕복·재로드 | 기존 grid/열 식별자와 개인 설정 복원 | ID 변경에 따른 보기 초기화, 모바일 작업 callback/권한 불일치 |

짧은 화면에서 공통 최소 본문을 위해 바깥을 스크롤하는 동작은 허용한다. 그러나 설명·요약·도구만 여러 화면 소비하고 주 대상을 늦게 보여주는 구조를 그 이유로 통과시키지 않는다. 최초 화면, 주 대상에 도달하기까지 조작, 선택 후 결과를 각각 기록한다. 내부 휠 조작으로 외곽 높이가 변하거나 부모가 의도 없이 함께 움직이면 실패다.

관련 API/프록시 실패·console/runtime 오류는 정상 실행의 완료를 막는다. 주입한 503/403은 예상 실패로 분리하고 복구까지 확인한다. 표시용 GET 응답 fixture, 실제 조회, 실제 저장·재조회를 각각 기록한다. 저장은 전용 자료와 정리 계획을 사용하며 외부 문서/회계 실행을 시각 검수에 임의 포함하지 않는다.

저장소 검사는 변경 범위의 타입·lint, 기존 UI 원자/소비/스타일/input-intent/frame/grid 검사와 새 본문 계약 검사를 사용한다. 공용 패키지 변경 시 서버+5앱 platform guard와 실제 영향 화면 검증을 수행한다. 문서 검사·규칙 sync를 포함하며 빌드 통과를 사용성 통과로 확대하지 않는다.

## 적용 전 증거와 한계

- 직전 실제 화면 확인: [캡처 폴더](../../../output/playwright/bms-visual-review-20261124/), 영업기회 작업공간·계약 원장·고객·원가의1280×720/390×844. 계약/고객/원가는 조회 대기 후 추가 캡처했다. 모바일 고객 첫 행 y=832, 계약 grid y=900, 원가13개 요약 카드와 PC 고객 두 번째 행 일부 clipping 확인.
- 고객은 기존2건, 영업기회/계약은 빈 목록이었다. 운영 데이터의 대량/긴 값/입력·저장/모든 권한과 전체 BMS 화면의 검증 결과가 아니다. 배포 이미지와 현재 작업본의 동일성도 아직 증명하지 않았다.
- 이번 검토는 공용 구현·BMS route/본문·PMS 목록 adapter·Admin 검사 소스를 대조했다. 로컬 Metric8개 중복과 BMS 코드의 content 높이 override를 확인했다. 공용 height 계산 결함은 후보이며 확정하지 않았다.
- 앞선 preflight와 이번 재실행 모두 SNS content legacy fallback의 공용 content area 소비로 실패했다. BMS 시각 문제와 별도이며 검사 완화나 SNS 변경으로 처리하지 않았다. 로그: `/tmp/bms-shared-review-preflight-20261124.log`.
- 문서 검사376개와 `codex:verify-sync` 통과. README에 검토안 진입점을 추가했다. 제품 코드·규칙·실행 이미지 변경은 없으며 이번 검토를 적용 완료로 판정하지 않는다.

## 적용 진행 기록

사용자 승인 후 페이지 외곽을 Workspace/Settings로 연결하고 8개 로컬 Metric 표현을 공용 Summary로 옮겼다. 검색 form의 submit/즉시 조회 처리는 유지하며 Filters/Field를 소비한다. 사업연도·업무 코드·계약현황·청구 목록의 주 그리드는 fill, 설정 변경 이력은 content로 구분한다. 설정·회사정보·영업기회/계약 입력에는 공용 Section의 내부 스크롤을 연결했다. 기존 인쇄 원본과 월별 입력 Table의 데이터·처리는 유지한다.

원가 요약 대응: 내부원가 후보/입력 계획/입력 실적/내부 확정/내부 Gap은 내부원가 입력 앞, 외부원가 후보/실적/Gap은 월별 원가 집계 앞, AMS 입력 계획/실적/Gap/정산 확정/readiness는 AMS 업체·입력 구역 앞에 배치했다. 기존 13개를 중복 없이 보존한다.

- 본문 대장: [BMS route/보기 계약](../../../scripts/qa/bms-body-contracts.json). 청구 상세의 선택 계약은 별도 fixture가 필요하며 미해결 placeholder로 검사를 시작할 수 없다.
- 정적 검사: [공통 recipe 검사](../../../scripts/workspace-template-contract.mjs)를 Admin/BMS에서 재사용한다. Admin의 기존 38개 회귀와 BMS의 3개 계약 검사를 통과했다. BMS은 업무별 월 입력·문서·상세 본문의 구성을 소유하며, 공용 recipe의 프레임·필터·결과 높이·팝업 재정의를 차단한다. 모든 도메인 자식 요소가 공용 Section이라는 의미는 아니다.
- 브라우저: [공통 수집기](../../../scripts/qa/workspace-body-browser.mjs), [BMS 실행기](../../../scripts/qa/bms-body-browser.mjs). 필수 본문 부재는 실패이며 기능·사용성 흐름의 검증은 별도로 남긴다.
- 기준선 압축 파일은 중단으로 뒤쪽 문서 데이터가 잘렸다. BMS 페이지 소스 40개는 모두 복구했고 사전 SHA-256과 일치함을 확인했다. JSX를 반환하지 않는 기존 arrow 처리 함수 88개와 grid ID는 동일하다. 별도 useCallback 조회 처리 2곳(운영 설정·회사정보)은 아래 입력 복구 문제를 수정했다. 사업연도 test ID는 공용 page의 contentDataAttributes로 이동했다. 이 정적 대조는 실제 입력·저장 성공의 증거가 아니다.
- 최종 검수는 아래 기록을 따른다. 통합 반영 전 BMS 자체 검수와 다른 세션의 공용 탭 변경 검수를 구분한다.


## 구현 및 인수 기록

고객·계약 원장·영업기회/계약 현황은 목록을 요약보다 먼저 배치했다. 모바일 다중 조회 조건은 기존 공용 Disclosure로 접고 현재 조건을 요약에 표시한다. 입력 DOM은 유지하며 기존 즉시 조회/제출 조회 의미를 바꾸지 않았다. 영업기회 현황의 등록 버튼은 공용 제목 영역으로 이동했다. 고객 첫 대상과 상세 작업이 첫 화면에 드러나며, PC 두 번째 행 clipping은 fill 결과 영역 적용 후 재현되지 않았다.

표시용 데이터를 사용하는 월별 입력 Table·청구·영업기회 이전 차수·인쇄 원본은 업무 모듈이 계속 소유한다. 공용 패키지의 제품 구현은 이번 BMS 작업에서 수정하지 않았다. Admin의 템플릿 AST 검사와 본문 브라우저 수집기를 추출해 재사용했고, Admin Dockerfile의 새 검사 모듈 COPY는 Admin 소유 세션이 보완했다.

오류 복구 검수에서 적용 전부터 있던 두 문제를 구분해 재현했다. 운영 설정은 조회 503 때 폼과 초안을 비웠고, 회사정보는 실패 후 재조회 성공 때 초안을 서버 값으로 덮어썼다. 마지막 성공 스냅샷·미저장 입력을 보존하고 조회 복구 전 저장을 차단한다. 입력 폐기는 명시적인 `변경 취소`로 제공한다. 서버·DB 스키마·업무 저장 API는 변경하지 않았다.

증거 루트: [BMS 적용 검수](../../../output/playwright/bms-shared-ui-20261124/). 비밀 로그인 상태와 계정 도우미는 이 폴더에 포함하지 않는다. 최신 standalone UI를 격리 포트3201에서 실행하고 브라우저의 승인된3001 origin에서 UI/정적 자원만 연결했다. `/api/`는 실제 API를 사용했다. 운영3001 이미지가 변경됐다는 증거가 아니다.

| 범위 | 증거 | 판정/제한 |
|---|---|---|
| 실제 조회36보기 × 1920×1080·1280×720·1024×768·390×844 | `final/batch-{0,6,12,18,24,30}.log`, 각 화면 캡처 | 144개 프레임/필수 본문 검사 통과, 관련 API·runtime 오류0 |
| 선택 계약이 필요한 청구 상세 | `final/billing-detail.log` | 표시용 계약 fixture, 4해상도 통과. 37번째 필수 보기 |
| 채움 상세·월별 표·이전 차수·자동분할 창22흐름 | `fixtures/batch-*.log`, `flow-*.png` | PC/모바일44건 통과. GET fixture 및 계산 preview만, DB/권한/외부 실행 성공 증거 아님 |
| 낮은 높이의 목록/폼7보기 | `low/results.log`, `low/company-final.log` | 1280×540·390×640 14건 통과 |
| 0·1·2·35건 목록 | `year-count-flow.log` | PC432px/모바일533px 목록 외곽 유지, 빈 상태·행 표시, 실제 저장과 별도 |
| 접기/펼치기·PC 전환 시 미제출 입력 | `filter-draft.log` | 입력 유지 및 미제출 상태 통과 |
| 운영 설정 조회/저장503·재시도·취소 | `settings-recovery-before.log`, `settings-recovery-after.log` | 입력 유지/실패 시 저장 차단/복구/명시 취소 통과. PUT503은 주입했으며 실제 설정 변경 없음 |
| 사업연도 실제 저장·새로고침·상태 변경·삭제 | `year-save-flow.log` | 미사용2097년 UI 등록→재조회→비활성화→삭제 통과, 잔여 검증 자료 없음 |
| 회사정보 재조회 복구 | `company-recovery-before.log`, `company-recovery-after.log`, `final/company-final.log` | 기존 초안 유실 재현 후 보존·복구·취소 및 두 보기 4해상도 통과 |

초기 fixture 검사의 about:blank storage 접근 오류, 직접3201 origin의403, 오래된 인증 세션의401, 한글 글꼴 누락은 검수 환경 실패로 남기고 통과에서 제외했다. 승인 origin·한글 글꼴·유효 세션으로 재실행한 최종 로그만 집계했다. API 오류를 검사기에서 무시하도록 완화하지 않았다. 자료가 없는 계획/AMS의 본문은 명시적인 빈 상태로 검증하며, 같은 보기의 채움 Table도 별도 확인했다.

정적 확인: BMS40개 TSX/37개 보기 소유권, Admin38개+BMS3개 검사 회귀, 빌드의 타입·lint·정적 생성, 회사정보 보완 전 전체 preflight 및 규칙 sync 통과. BMS의 당시 마지막 실행은 DMS `@/lib/user-scope` 검사 참조 오류로 중단해 인계했다(`/tmp/bms-ui-preflight-delivery.log`). 공용 담당이 loader를 수정한 뒤 `/tmp/ssoo-tabtools-history-preflight.log`의 완료와 `/tmp/ssoo-tabtools-history-platform.log`의 서버+5앱 통과를 확인했다. 공통 recipe 재정의·로컬 Metric8개·중복 제목/요약을 검토하고, 기존 grid/열/입력 식별자와 조회·변경 소유 경계를 대조했다. 함수 정적 비교와 화면 수치는 전체 업무 사용성을 보장하지 않는다.

통합 반영은 Admin 소유 세션에서 조율하며, 공용 탭 보완 및 5웹 재빌드 후 로컬3001에 반영했다. 아래 BMS smoke를 5앱 공용 탭 회귀 전체 통과로 확대하지 않는다. 실제 권한 행렬 전체, 외부 DMS/회계 실행, 모든 업무 저장의 DB 결과는 이번 표시 계약 적용 검증 범위가 아니다.


## 로컬3001 반영 후 읽기·배치 smoke

Admin 세션이 반영한 실행 컨테이너 `ssoo-bms`의 이미지 `sha256:9aa419e35a541abb8dc4cb320abd8ee40bf30ff1c0018c2a980ca47ee1607bd0`와 healthy 상태를 직접 대조했다. 이미지 정본은 [통합 이미지 기록](../../../output/playwright/local-integration-20261124/bms-image.txt)이다.

새 브라우저에서 실제 `http://localhost:3001`의 UI와 API를 사용했다. 격리3201 UI 연결, fixture, 오류 주입 없이 읽기·크기 변경·스크롤만 수행했으며 저장 데이터는 변경하지 않았다. [반영 후 요약](../../../output/playwright/bms-shared-ui-20261124/deployed-3001/summary.json)과 `deployed-3001/batch-{0,4,8}.log`, 각 PC/모바일 캡처가 증거다.

- 범위: 영업기회 현황/등록, 고객, 계약현황, 사업연도, 업무 코드, 운영 설정, 견적 설정/회사정보, 원가, 사업계획, 보고서의 12보기.
- 1280×720 및390×844 총24건 통과, 관련 API·console/runtime 오류0. 이 숫자는 앞선 격리 검수148/44/14에 합산하지 않는다.
- 직접 화면 확인: 모바일 영업기회 등록과 접힌 조건·목록 배치, 고객 카드의 상세 작업, PC 고객2행 전체 표시, 계약 빈 목록과 주 작업, 사업연도 결과 영역, 설정/회사정보 내부 스크롤과 입력 배치가 유지됐다. 원가·사업계획·보고서 및 영업기회 등록의 필수 본문도 확인했다.
- 이 반영 후 검수는 주요 화면의 읽기·배치 smoke다. 전체37보기/모든 권한·저장·외부 연동을 실제 반영본에서 재수행했다는 뜻은 아니다. 공용 탭 담당의5앱 연결 회귀와 이미지 교체 판단은 통합 담당이 계속 소유한다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-24 | 실제3001 이미지 대조 및12보기 PC/모바일24건 읽기·배치 smoke 통과, 기존 격리 검수와 구분 기록 |
| 2026-11-24 | CRM16개 페이지 소스의 공용 프레임·요약·필터·본문 적용, 37보기 및 채움·복구·저장 증거 기록, 통합 반영 대기 |
| 2026-11-24 | 공용 구현과 소비 경계를 재검토하고 독립 목록/보조 표 높이 제안 정정, 적용 범위·순서·브라우저 인수 조건 작성 |
