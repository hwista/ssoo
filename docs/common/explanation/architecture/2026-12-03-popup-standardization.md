# 팝업 공용 구조·앱별 적용 및 Ralph 검증 계획

작성일: 2026-12-03. 상태: 5앱·공용 이관, 실제 컴포넌트 검수, 필수 플랫폼 검사·관리형5웹 빌드·정확5웹 전환과 지정 후속 정상 실행본 검수를 마쳤고 독립 Ralph 검토에서 해당 범위를 인수했다. 아래 항목별 실제 도달 범위·주입 검수·미검증 한계를 구분하며 전체 업무 전수 완료를 뜻하지 않는다.

## 소유

- web-ui: Radix dialog/alert/menu/select, overlay·focus trap·ARIA 원자.
- web-shell: 목적별 크기, header/body/feedback/actions 조립·초점 복귀·공용 확인 계약·후보 표현.
- web-auth: 공용 권한/프로필/접근 복구 업무. 해당 데이터/처리 소유는 그대로.
- 각 앱: 열림/대상/조회/입력/권한/변경/취소 정책과 업무 본문. popup 외곽 pixel/viewport/scroll 재정의 금지.
- root: 공용 소스/표준/검사, 통합 manifest·빌드·실행본 전환. 앱 세션: 자기 사용처 이관/업무 회귀. 구현은 소유 파일별 순차 진행.

## 목적별 외형

| 목적 | 공용 크기 | 용도 |
|---|---|---|
| 확인/짧은 안내 | confirm, 최대32rem | 정확 대상·영향·취소/실행 |
| 일반 입력 | form, 최대42rem | 일반 필드 입력/단일 업무 |
| 상세/검색 결합 입력 | detail, 최대48rem | 긴 대상·개체 후보·읽기 상세 |
| 복합 작업/표/비교 | workspace, 최대72rem | 다열 데이터와 작업, 내부 가로스크롤은 그리드 소유 |
| 인쇄 원본·미디어 | 목적별 명시 예외 | 기존 원본 배율/인쇄·zoom 기능 유지, 공용 viewport와 원본 내부를 분리 |

폭은 최대값이며 실제 가용 너비(양옆16px)보다 커지지 않는다. 같은 모양의 창을 업무마다 다시 만들지 않는다. 작은 내용은 자연 높이를 쓰고 최대높이는 화면에서 상하16px를 뺀 값으로 통일한다. 모바일을 이유로 데스크톱을 항상 좁은 form으로 만들지 않고, 반대로 모든 폰 popup을 강제 fullscreen으로 만들지 않는다.

## 명시 조립 API

기존 `SsooWorkspaceDialogContent`의 open/close/focus 전달·returnFocus는 유지한다. 내부는 flex column 및 아래의 본문/전체 순차 스크롤 계약으로 바꾸되 **모든 소비 이관 후 함께 배포**한다.

- `SsooWorkspaceDialogHeader`: 제목/설명, 닫기 버튼과 겹치지 않는 공용 여백. 긴 제목도 생략하지 않고 줄바꿈. 극단적 긴 설명은 제한된 header scroll로 전체 문구 접근 보장.
- `SsooWorkspaceDialogBody`: min-height 0·내부 수직 스크롤, 공용 본문 여백. 본문의 업무 데이터/의미/처리는 도메인 소유. 필드 열/span·선택값·펼침·후보 표 조립은 [폼 공용 계약](2026-12-04-form-layout-standardization.md)을 따른다.
- `SsooWorkspaceDialogFooter`: 기본 취소/주 작업의 일관된 정렬과 간격. `feedback` 슬롯은 동일 작업의 오류·결과·정확 retry를 받으며 긴 오류만 별도 제한 스크롤, 실제 버튼은 덮지 않음.
- `SsooWorkspaceDialogForm`: form onSubmit/ref/id/validation을 유지하는 flex 조립. 허용 조립은 Header–Form(Body+Footer) 또는 Form(Header+Body+Footer)이다. Form 밖에 별도 Footer를 남기는 임의 배치는 금지한다. form을 UI div로 바꾸거나 중첩 form 만들지 않음. submit 버튼 form 밖 이동 시 원래 form 연결을 검증.
- `SsooWorkspaceAlertDialogContent`: 동일 크기/영역 정책을 쓰되 AlertDialog의 취소·강제 복구 semantics는 유지. generic header/body/footer를 공유하고 title/description/Action/Cancel은 원래 Radix 종류 유지.

children 타입을 탐색해 header/footer를 자동 분류하지 않는다. legacy `DialogBody=DialogHeader` alias는 의미를 바꾸지 않는다. 상기 새 부품은 앱의 className/style로 외곽 정책을 재정의하지 않도록 제한한다. 직접 body 내 field layout은 업무 구조에 맞게 허용한다.

긴 header/feedback/여러 actions가 있는 낮은 화면은 별도 검증 필수다. 보통 화면에서는 Header/Footer가 줄어들지 않고 Body만 스크롤한다. Content는 전체 overflow-y-auto를 최후 fallback으로 남긴다. Body의 최소 min(8rem,20dvh), confirm의 최소 min(3rem,20dvh)를 출발안으로 쓰고, Form은 min-h-0 flex column/overflow-visible로 body와 footer를 함께 소유한다. header/feedback의 제한 스크롤과 주 작업 합이 가용 높이를 넘으면 Content 전체가 순차 스크롤하여 제목·작업도 이동할 수 있다. 이 상태를 모든 요소 동시가시성으로 주장하지 않는다. 잘라 숨기거나 overlay로 입력/작업을 덮지 않는다.

fallback은 별도 JS 크기추정/ResizeObserver 루프보다 CSS flex 최소 높이로 우선 구성한다. 짧은 폼의 불필요 공백, 200% 확대/가상키보드/320px 높이에서 실제 휠·Tab/ShiftTab으로 마지막 입력·오류·주 작업·취소가 모두 접근되는지 확인하고 수치/배치를 조정한다. 임의의 최소 너비·줄 수만으로 가독성을 판정하지 않는다.

## 검색과 후보

공용 SsooSearchInput/WorkspaceFilters/WorkspacePicker/Collection을 조립한다. Picker의 viewport md 3열을 가용 너비에 따른 auto-fit grid로 바꾼다. 좁은 팝업에서 강제 3열을 유지하지 않는다.

검색 조건, 결과/건수/페이지, 현재 선택, 적용 또는 즉시 선택의 의미를 일관되게 보여준다. 조직 부모처럼 선택 즉시 로컬 form만 갱신하는 경우는 기존 계약 유지. 선택 결과는 검색 실패/빈 결과/다른 페이지에서도 유지한다. loading/empty/error/retry를 이름 없는 빈 목록으로 대체하지 않는다.

데이터 소유/API 권한은 공용 Picker로 옮기지 않는다. 완전한 작은 코드 목록의 Select는 유지할 수 있다. 사용자/조직/프로젝트 같은 큰 후보는 전체조회/첫50·100 잘림과 서버 paging 지원을 항목별로 조사해 설계한다. 전체 메뉴의 검색 개편은 별도 범위이며 이번 팝업 안 실제 잘림 문제를 CSS 완료로 숨기지 않는다.

## 오류 표면 소유

열린 팝업이 수행한 작업의 실패는 동일 대상·열림 수명이 계속 유효할 때 그 팝업의 공용 Footer feedback 한 곳에서 원문과 정확한 복구 동선을 제공한다. 같은 실패를 전역 toast로 중복 표시하여 입력·재시도·닫기를 덮지 않는다. 작업을 시작한 팝업이 닫히거나 다른 대상으로 바뀐 경우에는 새 팝업에 옛 오류를 옮기지 않으며 기존 비팝업 알림 계약을 보존한다. 동일 처리 함수를 팝업과 본문이 공유하면 실패 표시의 소유만 구분하고 업무 변경 로직을 복제하지 않는다. 전역 Toaster의 z-index 변경이나 일괄 숨김으로 오류를 은닉하지 않는다. 서버 오류의 재시도 대기 정보 등 판단 정보도 유지한다.

## 확인·수명

공용 확인 presentation을 재사용하되 MDI/접근 복구 등 독립 정책은 보존한다. 선택 결과 boolean만 반환하는 confirm의 AlertDialogAction/Cancel은 기존 선택 완료에 닫혀도 된다. 실제 API 실행과 503 오류를 popup 안에서 복구해야 하는 폼은 Button/도메인 성공 후 닫기 소유를 사용하며 AlertDialogAction/Close로 조기 닫히지 않는다. form=id 연결은 fieldset disabled 상속을 대신하지 않으므로 기존 disabled와 validation을 별도 보존하고, portal 중첩 form Enter가 상위 submit을 발생시키지 않는지 검증한다. native confirm을 async로 전환하는 항목은 승인 직후 현재 target/actor/token/권한/dirty/pending을 다시 확인한다. 취소·unmount·scope변경은 작업0. Promise 반환형을 void/boolean에 그대로 끼우지 않는다. 부모 popup→확인창→원 popup의 초점/배경 잠금과 trigger 재생성 복귀를 검증한다.

anchored menu/help/select, mobile navigation, media viewer는 각각 목적별 원자와 공용 규격을 사용한다. 브라우저 beforeunload/인쇄창/파일 선택은 browser 소유이며 억지 HTML modal 대체 대상이 아니다.

## 진행 순서

1. 5앱+공용 목록 고정, 실제 조직 baseline·앱별 코드 위험 분리.
2. 독립 설계 리뷰 후 최종 plan/test-spec/정본 확정.
3. root 공용 recipe/선택 배치/경계 검사. Admin 조직을 첫 수직 적용 사례로 검증.
4. Admin 나머지 → BMS → PMS → DMS → SNS 명시 이관. 확인/복합본문은 항목별 API/초안 수명 보존. 공용 web-auth·shell 소비는 root가 담당.
5. 소유 타입/린트/정적 경계/의미 있는 회귀 → 5웹 필수 guard/관리형 build → 동일 입력 후보 실제 브라우저.
6. Ralph: 목록→설계→diff→기능/사용성 증거를 전수 연결, 독립 리뷰, 불필요 코드 정리, 영향 재검증, 문서·sync. 미해소/미검증을 완료로 바꾸지 않음.

## 브라우저 합격/실패

PC1440×900, 390×844, 390×600에서 대상/상태/작업/결과·복구 경로를 각각 확인한다. 긴 대상/긴 설명·오류, 많은 후보, 빈 목록, pending/503·retry, dirty 취소/폐기, Tab/ShiftTab/Escape/Enter, nested popup·원 trigger 복귀를 item에 연결한다. viewport 안 존재만으로 판정하지 않고 직접 이미지로 줄바꿈·겹침·주작업 인지를 확인한다.

정상 시나리오의 관련 API/proxy 실패, console/runtime 오류, 초안/선택 유실, 권한 오표시, 작업 가림, 대상 혼동은 blocker. 의도한 실패 주입은 기대 상태/복구와 별도 집계한다. 실제 업무쓰기는 하지 않고 정상 UI 읽기와 격리 fixture·미전달 응답 검수를 구분한다. server 정책변경이 필요한 항목은 별도 설계/승인 범위 내 검증하며 UI 성공으로 서버 무결성을 주장하지 않는다.

## 전수 분석 분모와 진행 대장

TS/TSX 조사: Admin124/BMS215/PMS241/DMS371/SNS99 = 1050파일. 직접 dialog/alert body 정의는 Admin22/BMS12/PMS29/DMS6/SNS6/공용10 = 85. wrapper 호출/확인 호출/다른 역할 overlay 수는 이 수와 더하지 않는다. DMS의 호출0 입력창 정의1도 분석에 포함하되 정상UI 진입 통과로 집계하지 않는다.

각 앱의 세부 계획·검수 명세와 원소스 지문은 `output/checkpoints/popup-standardization-20261203/{admin,bms,pms,dms,sns}/`에 고정한다. 같은 디렉터리의 `architecture-review.md`와 `organization-before.json`은 독립 검토 및 새 기준 관측이다. 다음 목록은 직접 본문 정의의 빠짐 검사를 위한 구현 전 대장이다.

| 앱/항목 | 소유 파일 | 초기 상태 |
|---|---|---|
| admin/ADM-D01 | `apps/web/admin/src/components/pages/codes/CodeManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D02 | `apps/web/admin/src/components/pages/codes/CodeManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D03 | `apps/web/admin/src/components/pages/codes/CodeManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D04 | `apps/web/admin/src/components/pages/ai/AiJobsPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D05 | `apps/web/admin/src/components/pages/auth/RegistrationRequestsPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D06 | `apps/web/admin/src/components/pages/auth/EmailMessagesPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D07 | `apps/web/admin/src/components/pages/auth/MailSettingsPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D08 | `apps/web/admin/src/components/pages/users/UserManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D09 | `apps/web/admin/src/components/pages/users/UserManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D10 | `apps/web/admin/src/components/pages/roles/CommonPermissionsPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D11 | `apps/web/admin/src/components/pages/roles/ApprovalAuthoritiesTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D12 | `apps/web/admin/src/components/pages/roles/ApprovalAuthoritiesTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D13 | `apps/web/admin/src/components/pages/access/MembershipManagementPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D14 | `apps/web/admin/src/components/pages/access/MyServicesPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D15 | `apps/web/admin/src/components/pages/access/ServiceGrantManagementPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D16 | `apps/web/admin/src/components/pages/access/ApprovalsPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D17 | `apps/web/admin/src/components/pages/access/MyOrganizationsPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D18 | `apps/web/admin/src/components/pages/access/UserParticipationDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D19 | `apps/web/admin/src/components/pages/access/OperationHistoryButton.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D20 | `apps/web/admin/src/components/pages/organizations/OrgManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D21 | `apps/web/admin/src/components/pages/organizations/OrgManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| admin/ADM-D22 | `apps/web/admin/src/components/pages/organizations/OrgManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D01 | `apps/web/bms/src/components/pages/contracts/ContractUpsertPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D02 | `apps/web/bms/src/components/pages/contracts/ContractUpsertPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D03 | `apps/web/bms/src/components/pages/contracts/ContractApprovalPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D04 | `apps/web/bms/src/components/pages/business-years/BusinessYearManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D05 | `apps/web/bms/src/components/pages/customers/CustomerOwnerField.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D06 | `apps/web/bms/src/components/pages/business-plan/BusinessPlanCarryContracts.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D07 | `apps/web/bms/src/components/pages/opportunities/OpportunityWorkspaceClient.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D08 | `apps/web/bms/src/components/pages/opportunities/OpportunityWorkspaceClient.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D09 | `apps/web/bms/src/components/pages/settings/BmsCodeManagement.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-D10 | `apps/web/bms/src/components/pages/settings/BmsCodeManagement.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-A01 | `apps/web/bms/src/components/pages/operations/LaunchOperationsSurface.tsx` | 분석 완료·이관/브라우저 검수 전 |
| bms/BMS-A02 | `apps/web/bms/src/components/pages/settings/BmsSettingsWorkspaceClient.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D01 | `apps/web/pms/src/components/common/ConfirmDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D02 | `apps/web/pms/src/components/layout/Header.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D03 | `apps/web/pms/src/components/pages/admin/CodeManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D04 | `apps/web/pms/src/components/pages/admin/MasterDataPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D05 | `apps/web/pms/src/components/pages/admin/MasterDataPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D06 | `apps/web/pms/src/components/pages/admin/TemplateManagementPage.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D07 | `apps/web/pms/src/components/pages/project/RecordEditDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D08 | `apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D09 | `apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D10 | `apps/web/pms/src/components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D11 | `apps/web/pms/src/components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D12 | `apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D13 | `apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D14 | `apps/web/pms/src/components/pages/project/tabs/MembersTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D15 | `apps/web/pms/src/components/pages/project/tabs/MilestonesTab.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D16 | `apps/web/pms/src/components/pages/project/tabs/control/ChangePanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D17 | `apps/web/pms/src/components/pages/project/tabs/control/EventPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D18 | `apps/web/pms/src/components/pages/project/tabs/control/IssuePanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D19 | `apps/web/pms/src/components/pages/project/tabs/control/RequirementPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D20 | `apps/web/pms/src/components/pages/project/tabs/control/RiskPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D21 | `apps/web/pms/src/components/pages/project/tabs/planning/EffortPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D22 | `apps/web/pms/src/components/pages/project/tabs/planning/ObjectivesPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D23 | `apps/web/pms/src/components/pages/project/tabs/planning/TaskPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D24 | `apps/web/pms/src/components/pages/project/tabs/planning/WbsPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D25 | `apps/web/pms/src/components/pages/project/tabs/review/FeedbackPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D26 | `apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D27 | `apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D28 | `apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| pms/PMS-D29 | `apps/web/pms/src/components/pages/project/tabs/review/SchedulePanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/D01 | `apps/web/dms/src/components/common/editor-dialog/EditorDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/D02 | `apps/web/dms/src/components/common/ImagePreviewDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/D03 | `apps/web/dms/src/components/pages/markdown/_components/document-panel/TemplatePreviewDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/D04 | `apps/web/dms/src/features/access/RequestDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/D05 | `apps/web/dms/src/components/pages/markdown/_components/editor/InputDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| dms/C01 | `apps/web/dms/src/components/common/ConfirmDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D01 | `apps/web/sns/src/components/pages/board/CreateBoardDialog.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D02 | `apps/web/sns/src/components/pages/feed/AttachLinkButton.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D03 | `apps/web/sns/src/components/pages/feed/SharePostButton.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D04 | `apps/web/sns/src/components/pages/feed/PostEditor.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D05 | `apps/web/sns/src/components/pages/feed/PostAccessPanel.tsx` | 분석 완료·이관/브라우저 검수 전 |
| sns/SNS-D06 | `apps/web/sns/src/components/pages/feed/PostImages.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH01 | `packages/web-auth/src/application-access.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH02 | `packages/web-auth/src/application-access.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH03 | `packages/web-auth/src/application-access-history.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH04 | `packages/web-auth/src/application-navigation-management.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH05 | `packages/web-auth/src/profile-expertise.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH06 | `packages/web-auth/src/platform-access.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH07 | `packages/web-shell/src/workspace-confirm.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH08 | `packages/web-shell/src/mdi-prompt.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH09 | `packages/web-shell/src/error-toast.tsx` | 분석 완료·이관/브라우저 검수 전 |
| 공용/SH10 | `packages/web-shell/src/data-grid/tools.tsx` | 분석 완료·이관/브라우저 검수 전 |

## 정정·한계

- Admin ParticipationTargets의 useUserList(params,true)는 전체 페이지를 선조회한다. 초기 첫100 절단 진단은 철회했으며 대량 선조회/로컬검색 비용으로 정정했다. DMS reference slice20과 구분한다.
- DMS 현재 AppLayout은 모바일 화면을 정상 조립한다. 과거 모바일 미지원 문서와 다른 현 상태를 기준으로 390 검수를 포함한다.
- 조직 새 기준 관측은 업무쓰기0/API실패0/runtime오류0이며, 제목·저장 가림을 측정했다. 이 결과는 다른 popup의 실제 실패 증거가 아니다.
- 최종 확인창·미디어·보조pane·native 항목과 앱별 mode는 앱 inventory/test-spec의 별도 분모를 유지한다.

## 실제 검수 후 보완과 완료 경계

초기 대장의 상태는 조사 당시 기록이다. 현재 근거는 각 앱의 `browser-handoff` 및 root의 `shared-stage-handoff`에 연결하며, 구조 검사·실제 컴포넌트 응답 주입·최종 정상 실행본을 별도 단계로 관리한다. 확인 수를 합쳐 고유 시나리오 수나 업무 전수 통과로 표시하지 않는다.

- PMS 보고 상세는 업무 본문을 Footer에 잘못 배치한 이관 오류를 실제 낮은 화면에서 확인해 Body로 바로잡았다. 오류 toast가 복구·닫기를 덮는 현상은 toast 소멸 후 도달과 구분해 보완한다. 기준정보 추가는 배치 근거만 있던 누락을 찾아 기능 근거를 보강한다.
- DMS는 비활성 도구의 키보드 메뉴 실행, 이미지 확대 종료 후 원래 실행 버튼으로의 초점 복귀, 템플릿 미리보기 왕복 시 검색 유지, 탭 복귀 시 조회 잠금의 경계를 각각 재현·보완한다. 서버 API 정책 변경이나 실파일 생성으로 검수하지 않는다.
- SNS 링크 복사 실패 시 링크 위치와 안내 표현을 일치시킨다. 기존 인계 파일과 후속 이미지를 구분하고 원본 SHA를 재대조한다.
- 공용 확대 검수는 720×450 CSS viewport/DPR2에서 키보드 마지막 입력·취소·저장·오류 복구·원초점 복귀를 확인한다. 1440×900의 200% 확대에 대응하는 배치 근거이며 실제 OS 확대 조작이나 모바일 가상 키보드 검수로 확대하지 않는다.
- 독립 리뷰에서 구현 후 자료까지 다시 읽고, 발견한 결함·누락을 닫은 뒤 최종 동일 입력 guard/5웹 빌드와 정상 UI 검수를 진행한다. 진행 중 발견을 기존 통과 자료에 덮어쓰지 않는다.

## 첫 이관의 form 경계 보완

ApprovalAuthoritiesTab의 신규/변경 창은 검색 form과 기간·사유 업무 form을 원래 분리한다. 둘을 새 DialogForm 하나로 감싸면 중첩 form이 되므로, 이 항목은 Header→Body(검색 form + 기존 업무 form)→Footer의 명시 예외를 쓴다. 업무 form은 고유 useId를 갖고 Footer submit의 form 속성으로 연결한다. 기존 필수 검증/Enter/handler를 유지하고, Footer 버튼 pending disabled는 별도로 보존한다. Body 안 form은 일반 문서 흐름이므로 Form 축소로 바깥 Footer를 덮는 조립과 구분한다. 검색 Enter→업무 제출0, 유효 저장1, invalid0, pending0을 별도 검수한다.

## 재발 방지 검사 연결

`verify:popup-template`는 5앱 및 web-auth/web-shell의 직접 팝업 소비를 검사한다. root build와 frame(preflight 경유)에 연결하며, 각 앱의 직접 build에도 `--app <앱>`으로 해당 앱과 두 공용 패키지를 검사한다. Docker builder에도 같은 검사 소스를 복사한다. 없는 소스 디렉터리나 알 수 없는 앱 이름을 무시해 성공시키지 않는다. 지역 className/style/props spread, raw DialogContent/DialogSurface/AlertDialogContent, 누락되거나 중첩된 공용 영역, window/globalThis.confirm을 차단한다. 도메인 처리·권한·초점·실제 가시성은 정적 검사로 보장하지 않으며 항목별 브라우저 근거가 별도로 필요하다.

공용 선택창의 현재 선택 요약은 결과 검색과 분리한다. `collapseAfterSelect` 소비에서 검색 중에도 기존 선택을 볼 수 있고, 검색 실패/빈 결과 후 재조회는 선택을 지우지 않는다. 해당 요약이 현재 권한이나 최신 조회 성공을 뜻하지는 않으며 적용 가능 여부는 업무 소유자가 판정한다.

선택 확인형 팝업도 `showSelection`으로 현재 선택을 검색 결과와 독립 표시한다. `selectionSummary`는 현재 결과에 없는 기존 선택의 이름을 담당 모듈이 제공하는 표시 전용 값이다. 선택 적격이나 권한을 공용 컴포넌트가 추론하지 않으며, 기존 적용 입장 조건은 담당 모듈이 유지한다. 이미 별도 선택 요약을 가진 소비는 중복 표시하지 않는다.

## 선택 필드 계획 대조와 공용 후속

초기 외곽 이관 뒤 원래 단계5 계획을 다시 대조해 선택 필드의 미이관을 별도로 닫는다. `SsooEntitySearch`는 검색/지우기/Enter만, `SsooEntityPickerField`는 현재 선택과 detail 팝업 조립만 소유한다. 후보 API/검색 시점/total/필수 검증/수락/초안은 각 앱이 소유한다. 현재 선택은 결과 페이지나 검색 실패로 지우지 않는다. 비동기 변경 확인이 취소(false)되면 선택창과 원값을 유지한다. 선택 중에는 검색·페이지·재조회·취소까지 동일 operation으로 잠근다.

| 소비 | 조회 계약과 보존 범위 | 현재 검증 단계 |
|---|---|---|
| Admin 상위 조직 | 기존 서버 페이지20·정확 total·자기/하위/임시 제외, 저장 재검증 유지 | 기존 20,000행 정책 근거와 이번 팝업 배치 근거 분리 |
| Admin 소속/이용권/공통권한 | 기존 전체 사용자/조직 수집 후 로컬20개, 부분 조회 실패를 후보로 사용하지 않음 | 공용 필드·소유 필수 오류/초점 컴포넌트 검수 완료, 원 전체실패의 부분 근거 별도 |
| Admin 승인 담당자 | 기존 서버 페이지10, 검색/페이지 밖 선택 보존·현재 적격 독립 재조회 | 컴포넌트 검수 완료, 실제 인증 경합 전수는 별도 |
| BMS 담당자4소비 | 명시 검색·지우기·재조회/현재 선택, 실제 서버50상한 표시 | 컴포넌트 검수 완료, 전체 후보 열람 보장으로 확대하지 않음 |
| PMS35논리필드 | Master 서버20페이지·멤버20상한·프로젝트 전체 배열 로컬20을 분리, enum/CSV header 유지 | 각 필드·부모·Import 확인 취소/수락·대량/current-ID 컴포넌트 검수 완료, 최종 실행본 별도 |
| DMS 참조/템플릿 | 기존 문서/템플릿 ID집합을 결과 밖 현재 선택으로 표시, 해제/복원·원문 입력 보존 | 컴포넌트 검수 완료, 원문 생성/AI 전송 없음 |
| SNS PostEditor 조직 | 현재 허용 조직 전체 배열을 로컬20개, 조회 수명/오류·기존값 보존, ComposeBox inline 유지 | 컴포넌트 검수 완료, 최종 실행본 별도 |

PMS 기준정보 중 정확 ID GET이 없는 세 종류는 같은 사용자/필드/ID의 확인된 캐시와 새 선택 DTO를 우선하고, 미확인 기존 ID는100개씩 조회하다 발견하면 중단한다. 최악 전체 페이지 읽기는 남으며 공용 UI가 이를 서버 exact 조회로 바꾸었다고 주장하지 않는다. BMS50/PMS멤버20 상한도 완전한 후보 열람이나 수만 건 성능을 보장하지 않는다. 검색 조건을 좁혀도 정확한 모든 후보가 보장되는 서버 계약은 별도다.

실제 앱에서 좁은2열의 긴 선택 이름이 고정 높이 버튼 밖으로 넘치는 것을 확인해 공용 trigger를 자연 높이/줄바꿈으로 보완했다. 숨긴 pagination 접근성 라벨의 위치 때문에 모바일 전체 팝업이 위로 스크롤되는 경계는 pagination 자체의 containing block으로 보완했다. 각 앱의 임시 높이·공백을 늘리지 않으며 접근성 라벨은 보존한다. 공용 required 표시만으로 업무 검증을 대신하지 않고 각 form의 명시 검증/첫 누락 필드 초점을 연결한다.

공용 검색 구현은 앱별8개 중복 입력을1개로 모아 현행44개 JSX 입력 inventory다. 소비 수와 입력 정의 수를 혼합하지 않는다. 최신 소스/검사/화면 증거는 항목별 인계 JSON에 SHA로 결속하며 최종 플랫폼 guard/관리형5웹 빌드/정확5웹 전환 및 아래 지정 후속 정상 UI 검수까지 연결한다.

## 최종 빌드와 실행본 경계

플랫폼 guard는 서버와5웹 빌드·서버150 test suite/1229 test 통과를 반환했고 검사 전후2612개 입력 지문이 같다. 일부 결과는 Turbo cache 재사용이며 새로운 실제 업무 호출 검수로 세지 않는다. 관리형5웹 이미지 빌드의 첫 시도는 npm 의존성 DNS ENOTFOUND로 실패했고, 호스트 HTTPS와 별도 컨테이너 DNS 정상 대조 후 설정·제품 변경 없는 재시도가 통과했다. 첫 실패와 중단된 guard 원본을 보존한다.

교체는 서버/DB/볼륨을 제외한5웹만 대상으로 정확 이전 ID를 보존했다. 새5개 로그인 페이지200·컨테이너 healthy와 보호 컨테이너70개 불변을 대조했다. DB 초기화/마이그레이션·서버 교체0이며, 정상UI 검수는 이 새 이미지에서 현재 데이터와 권한으로 수행한다. 업무 변경은 전송차단하고, 실제 대상 부재와 권한상 미도달은 격리 fixture 근거와 구분한다. 최종 build/activation/source manifest는 `output/checkpoints/popup-standardization-20261203/`에 고정한다.

## 정상 실행본에서 발견한 후속 보완

첫 통합 실행본에서 DMS 본문 이미지 직접 확대 종료와 수집 이력 정리 확인 취소가 BODY로 초점을 돌려보내는 두 경로를 재현했다. 단독 이미지는 실제 키보드 확대 대상으로 만들고, 링크 안 이미지는 기존 anchor 이동을 유지하면서 밖에 별도 확대 버튼을 제공한다. 실제 진입 대상을 열기 전에 focus해 기존 공용 복귀 정책을 재사용하며, 같은 HTML에서 콜백만 바뀌어도 확대 버튼을 재생성하지 않는다. 원 HTML/파일 내용과 이미지 원본 경로는 변경하지 않는다.

공용 Alert Content에는 선택적인 `returnFocus`만 추가한다. 미지정 소비의 Radix 동작은 유지한다. DMS 확인 store는 호출 당시 초점과 확인 요청 수명을 묶고 새 요청·Abort·계정 reset 시 이전 복귀를 무효화한다. 닫힘 뒤 reset도 포함하며 임의 다른 버튼으로 대체하거나 polling하지 않는다. 최종 컴포넌트 후속은 이미지49·확인 수명14·수집 취소8이며, 새 관리형 실행본의 같은 경로 재검수는 별도 단계다.

PMS 고객사 선택은 기준정보용 `includeInactive`가 고객사 조회에 섞여 실제400을 반환했다. 고객사(page/pageSize/search)와 기준정보3종(includeInactive 추가) 인자를 분리한다. `verify:pms-picker-query`는 실제 picker 함수·endpoint 변환·서버 DTO의 strict validator로 최종 인자 계약을 검사하며 플랫폼 guard와 PMS push 검사에 연결한다. HTTP 전송은 대체한 단위 검증이고 실제 조회200은 새 실행본에서 따로 확인한다. 기존 격리602검사에서 서버의 미허용 query 검증이 빠졌던 한계를 보존한다.

## 독립 지원검사 경계

PMS의 별도 `verify:pms-launch --skip-runtime`에는 HEAD(이번 작업 전)와 현재 소스에서 같은7개 실패가 남는다. 헤더의 옛 조립3개, 조직 연결 fallback 문구, scrollIntoView 속성 순서, 공용 확인 hook의 문자열 인자 오탐, 역할 메뉴 seed 문구다. 진단 수집본은 output에만 두며 실제 assert/throw나 필수 gate를 우회하지 않는다. 이번 팝업에서 바뀐 viewport·승인자 trigger 식별자 전달·고객 exact GET의 AbortSignal·Master 선택 caption 소유만 현재 코드에 맞춰 검사한다. 이 추가 점검의 기존 실패를 최신 플랫폼 guard 통과로 소급하거나 전체 PMS 출시 검수 통과로 표시하지 않는다.

## 저장공간 복구와 후속 실행본

후속 빌드 도중 Windows C: 공간 부족과 Docker 데이터 파일시스템 오류로 작업을 중단했다. 승인된 임시 파일 정리·WSL 전체 재시작 후 정확 데이터 디스크의 읽기 전용 확인, 정상 Docker 기동, 기존 서버의 원래 mount 복원과 DB·서비스 readiness를 순서대로 확인했다. 디스크 초기화·포맷·수리나 DB 마이그레이션으로 복구하지 않았다. 파일시스템 인식·자동 복구와 서비스 정상 응답을 DB 전체 무결성 검증으로 확대하지 않는다.

미사용 빌드 캐시 정리와 기존 유지보수 작업의 VHD 압축으로 C: 가용 공간은 압축 직전 12,902,506,496바이트에서 직후 50,782,916,608바이트로 늘었다. 유지보수 목표60GiB는 미달이다. 정본 빌드 최소8GiB와 구분하여, 승인된 순차5웹 빌드에 별도12GiB 중단 감시를 적용했다. 빌드 중140개 관측의 최소 가용 공간은33,951,526,912바이트였다. 초기 SIGBUS/I/O 실패와 Compose Bake가 병렬 실행하여 중단한 시도는 보존하고, 앱별 별도 관리형 호출5회가 모두 종료0인 결과만 최종 빌드로 인수한다.

후속 입력2613개는 필수 검사·빌드 전후 동일하다. 정확5웹만 `local-popupfocus-20261203`으로 전환하여 현재85컨테이너 중 보호75개를 유지하고 이전5웹도 정지 상태로 보존했다. 서버·DB·볼륨 교체 없이 기존 조직 관련 서버/DB/타입24개 소스 지문도 유지했다. Admin/BMS/PMS/DMS/SNS는 각각3000–3004, API4000·DB `ssoo_dev`가 최종 검수 대상이다. 과거 격리 QA 주소·DB의 성공을 이 실행본의 근거로 대체하지 않는다. 정확 ID·이미지·health는 `output/checkpoints/popup-standardization-20261203/focus-release/runtime-handoff.json`에 고정한다.

## 최종 지정 회귀와 인수 범위

후속 실행본의 앱별 인계는 아래와 같다. 수는 assertion 또는 명시 case의 각자 분모이며 합산해 고유 기능 수로 표시하지 않는다. 이전 컴포넌트·첫 실행본 검수를 반복하거나 새로운 실제 업무 데이터를 만들어 범위를 늘리지 않았다.

| 앱 | 후속 검수 | 근거 |
|---|---|---|
| Admin | PC1440/390×600 확인창 계속 편집·폐기, 부모/원호출 초점과 초안14검사. 상위 조직 검색은 Dialog1개 안 펼침이며 중첩 Dialog로 세지 않음. 후보 선택은 이전40검사 재사용 | `admin/alert-return-focus-runtime/handoff.json` |
| BMS | 고객/계약/기회 담당자24검사와 고객 초안 폐기 확인12검사. 실제GET319 실패0, 업무 시도0 | `output/playwright/bms-focus-recovery-20261203/handoff.json` |
| PMS | 고객사·상위 시스템 종류 PC/39032검사, 비어 있지 않은 로컬 초안 Escape8검사. 고객GET8건200에서 미허용 조건 없음, sites/catalogs의 기존조건 유지 | `output/playwright/popup-pms-focus-final-20261203/handoff.json` |
| DMS | 현재 문서 이미지 click/Enter/Space×PC3906case와 수집 이력 정리 확인 취소2case. 정확 원초점과 버튼 활성 복구 | `dms/runtime-focus-final/handoff.json` |
| SNS | 공용 확인/조직 선택20검사와 설정 오류·초안·다른 pane 왕복16검사. 최종 설정 PUT4개503은 전송하지 않은 주입 | `output/playwright/sns-popup-focus-release-20261203/handoff.json` |

상대 앱 경로는 `output/checkpoints/popup-standardization-20261203/` 기준이다. 다섯 인계의 참조221개 엔트리를 독립 재해시해 불일치0을 확인했다. 중복 참조가 있어 고유 파일 수와는 다르다. 검수 전후 정확 웹·서버 ID/이미지를 대조하고 각 전용 세션을 정상 로그아웃·종료했다. 종료 후 유한 요청과 SSE 대기0이다. DMS의 정상 조회 과정에서 자동 발생한 업무 요청17개는 차단했고 그 경로의 console17도 별도 보존했다. 허용한 실제 read/metadata 호출의 서버 내부 부수효과까지 무변경으로 단정하지 않는다.

준비 실패와 최종 결과는 분리한다. SNS 초기 읽기 허용목록의 skills누락2건은 수정된 검수 설정·새 세션의 설정 후속만으로 다시 확인했다. 초기 웹 요청 취소2건은 원인 미분류로 유지하며, 후속 non-navigation RSC ERR_ABORTED를 소급 적용하거나 모든 전송 실패0으로 쓰지 않는다. DMS 첫 전환 중 캡처/탭 복귀 시 IMG detach timeout은 원본을 보존하고 정상 sidebar 재진입 후 안정 이미지로 보강했다. PMS 초기 세션 소실·빈 landmark 수집과 BMS 존재하지 않는 일반 취소 버튼을 찾은 시도도 준비 실패로 분리했다. root 최종 audit의 최초 잘못된 health 경로404도 수집기 오류로 보존하고 정본 `/api/health/readiness` 결과로 재검증했다.

현재 사용자·정상UI 범위에 계약/기회·담당 프로젝트가 없어 실행하지 못한 편집 경로는 실제 업무 검수로 인수하지 않는다. BMS91 청구 성공안내의 실제 after·Carry, 기존 값이 있는 담당자/활동 소비, PMS project 팝업, SNS 개별 공유 결정/미디어·provider 없는 설정 등은 기존 한계를 유지한다. 후보50/멤버20 상한과 전체 배열 선조회 비용, OS 실제 확대·가상키보드 및 권한·저장 경합 전수도 해결·검증했다고 주장하지 않는다. 이 항목들은 팝업 외곽과 조회/업무 소유를 공용화했다는 결과와 구분한다.

독립 검토는 `final-ralph-review.json`/`.md`에 설계·현재 공용 소스·실행본 근거·직접 읽은 원본11장과 함께 고정했다. 새 확정 제품 차단 결함이나 추가 의미 변경이 필요한 불필요 구조는 발견하지 않았다. 판정은 **팝업 표준화와 지정한 후속 실행본 검수 인수**이며, 위 잔여를 성공으로 닫는 판단은 아니다. 최종 소스·실행본·근거 재대조는 `focus-release/final-audit.json`, 문서·동기화 검사 결과는 `final-docs.exit`/`final-sync.exit`에 연결한다.

## Changelog

| 날짜 | 변경 |
|---|---|
| 2026-12-03 | 5앱1050소스·직접85본문 진단, 공용 영역/크기/검색/초점·수명 설계와 명시예외·항목별 검증 계획 고정 |
| 2026-12-03 | 공용 및5앱 명시이관, DMS 추가미디어/참조검색2와 native확인 이관, 검색선택 요약과 빌드 경계검사 연결. 실제컴포넌트 및 최종런타임 인수는 본문 진행상태로 구분 |
| 2026-12-03 | 저장공간/WSL 복구 후 동결2613입력의 순차5웹 빌드·정확 전환과 지정 앱별 후속 검수 인계. 실제 API400·초점 복귀 보완 확인, 기존 미검증·전송 취소·준비 실패 한계 분리 |
