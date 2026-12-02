# PMS 전수 수집 부록: 소스·팝업·API·서버 경로

작성: 2026-11-20. [전체 보완·시나리오 대장](2026-11-20-full-remediation-register.md)의 근거 부록. 모든 항목은 정적 수집이다. 기능/사용성 판정은 [실화면 실행 기록](2026-11-20-ralph-execution.md)을 따르며 수집 수로 완료를 판단하지 않는다.

수집기: `output/planning/pms-full-review-20261120/inventory.cjs`; 현재 원문: 같은 위치의 `inventory.json`; 구현 전 원문은 `inventory-before-implementation.json`에 보존; 문서 변환: `render-inventory.py`. 저장된 파일별 SHA256은 TSX 기준선 비교용이며 배포 이미지와 같다고 증명하지 않는다.

## 집계

| 분류 | 수 |
|---|---|
| sourceFiles | 235 |
| tsx | 137 |
| pages | 70 |
| dialogDeclarations | 31 |
| api | 160 |
| controllers | 20 |
| serverRoutes | 167 |
| mdiRoutes | 20 |

TSX 담당 ID 미분류 0. API 참조는 PropertyAccess의 구문상 참조이며 alias/dynamic 호출·화면 도달·권한·실제 성공을 증명하지 않는다. hook은 이름으로 찾은 직접 호출만 수집한다. store 소비와 서버 전용/호환 경로를 별도 검토한다.

## 1. 34개 메뉴 대응

| 영역 / 묶음 | 실행 메뉴 코드 | 대장 ID |
|---|---|---|
| 프로젝트 운영 / 등록·현황 | `request.create` | O10 |
| 프로젝트 운영 / 등록·현황 | `my-projects` | O02 |
| 프로젝트 운영 / 등록·현황 | `action-required` | O03 |
| 프로젝트 운영 / 등록·현황 | `closeout` | O04 |
| 프로젝트 운영 / 등록·현황 | `operations-overview` | O05 |
| 프로젝트 운영 / 단계별 목록 | `request` | O06 |
| 프로젝트 운영 / 단계별 목록 | `proposal` | O07 |
| 프로젝트 운영 / 단계별 목록 | `execution` | O08 |
| 프로젝트 운영 / 단계별 목록 | `transition` | O09 |
| 프로젝트 운영 / 프로젝트 구성·설정 | `work.information` | F01 |
| 프로젝트 운영 / 프로젝트 구성·설정 | `work.stage` | F02 |
| 프로젝트 운영 / 프로젝트 구성·설정 | `work.members` | F03 |
| 프로젝트 운영 / 프로젝트 구성·설정 | `project.settings` | A06 |
| 계획·실행 / 목표·일정 | `work.objectives` | F07 |
| 계획·실행 / 목표·일정 | `work.milestones` | F08 |
| 계획·실행 / 목표·일정 | `work.events` | F13 |
| 계획·실행 / 작업·WBS·공수 | `work.tasks` | F04 |
| 계획·실행 / 작업·WBS·공수 | `work.wbs` | F05 |
| 계획·실행 / 작업·WBS·공수 | `work.effort` | F06 |
| 통제·검토 / 이슈·요구·리스크·변경 | `work.issues` | F09 |
| 통제·검토 / 이슈·요구·리스크·변경 | `work.requirements` | F10 |
| 통제·검토 / 이슈·요구·리스크·변경 | `work.risks` | F11 |
| 통제·검토 / 이슈·요구·리스크·변경 | `work.changes` | F12 |
| 통제·검토 / 산출물·종료·인계 | `work.deliverables` | F14 |
| 통제·검토 / 산출물·종료·인계 | `work.conditions` | F15 |
| 통제·검토 / 산출물·종료·인계 | `work.handoffs` | F16 |
| 통제·검토 / 피드백·보고·리뷰 | `work.feedback` | F17 |
| 통제·검토 / 피드백·보고·리뷰 | `work.reports` | F18 |
| 통제·검토 / 피드백·보고·리뷰 | `work.reviews` | F19 |
| PMS 관리 / 실행 자산·템플릿 | `admin.master` | A01 |
| PMS 관리 / 실행 자산·템플릿 | `admin.templates` | A02 |
| PMS 관리 / 코드·메뉴·권한 | `admin.code` | A03 |
| PMS 관리 / 코드·메뉴·권한 | `admin.menu` | A04 |
| PMS 관리 / 코드·메뉴·권한 | `admin.role` | A05 |

계층 대응은 직전 메뉴 작업의 expected-hierarchy를 현재 메뉴 정본/PROJECT_PROGRAMS와 대조한 것이다. 이번 문서 작업에서 운영 DB의 전체 권한별 메뉴를 재조회한 것은 아니다.

## 2. 내부 라우트·공통 진입

| ContentArea 등록 항목 | 처리 범위 |
|---|---|
| `/home` | O01 |
| `/my-projects` | O02 |
| `/action-required` | O03 |
| `/closeout` | O04 |
| `/operations` | O05 |
| `/request` | O06 |
| `/request/create` | O10 |
| `/proposal` | O07 |
| `/execution` | O08 |
| `/transition` | O09 |
| `/project/detail` | F01–F20/X02 종합 진입 |
| `/work` | F01–F19: query program 19개 |
| `/project-settings` | A06 |
| `/settings` | A06 과거 저장 탭 호환; 직접 주소는 공통 사용자 surface 정책 확인 |
| `[SSOO_GLOBAL_SEARCH_APP_PATH]` | X04 /ssoo/search |
| `/admin/code` | A03 |
| `/admin/role` | A05 |
| `/admin/menu` | A04 |
| `/admin/master` | A01 |
| `/admin/templates` | A02 |

별도 분기: 공용 `/__user/*` 프로필/개인 설정, `/` root query와 저장 탭 복원, login/password-reset/recovery/error/global-error/not-found. app 파일 전부는 아래 표에 포함한다. 실제 직접 URL 허용 여부는 middleware·route policy·bootstrap 및 권한별 브라우저에서 판정한다.

## 3. 전체 TSX 파일 137개

| 담당 | 파일 | 주요 조립 / 팝업 수 |
|---|---|---|
| X07 | [app/(auth)/layout.tsx](<../../../apps/web/pms/src/app/(auth)/layout.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(auth)/login/page.tsx](<../../../apps/web/pms/src/app/(auth)/login/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(auth)/password-reset/page.tsx](<../../../apps/web/pms/src/app/(auth)/password-reset/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/admin/code/page.tsx](<../../../apps/web/pms/src/app/(main)/admin/code/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/admin/master/page.tsx](<../../../apps/web/pms/src/app/(main)/admin/master/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/admin/menu/page.tsx](<../../../apps/web/pms/src/app/(main)/admin/menu/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/admin/role/page.tsx](<../../../apps/web/pms/src/app/(main)/admin/role/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/admin/templates/page.tsx](<../../../apps/web/pms/src/app/(main)/admin/templates/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/error.tsx](<../../../apps/web/pms/src/app/(main)/error.tsx>) | SsooRouteError / 0 |
| X07 | [app/(main)/execution/page.tsx](<../../../apps/web/pms/src/app/(main)/execution/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/layout.tsx](<../../../apps/web/pms/src/app/(main)/layout.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/page.tsx](<../../../apps/web/pms/src/app/(main)/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/project-settings/page.tsx](<../../../apps/web/pms/src/app/(main)/project-settings/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/proposal/page.tsx](<../../../apps/web/pms/src/app/(main)/proposal/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/request/page.tsx](<../../../apps/web/pms/src/app/(main)/request/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/settings/page.tsx](<../../../apps/web/pms/src/app/(main)/settings/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/ssoo/search/page.tsx](<../../../apps/web/pms/src/app/(main)/ssoo/search/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/transition/page.tsx](<../../../apps/web/pms/src/app/(main)/transition/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/(main)/work/page.tsx](<../../../apps/web/pms/src/app/(main)/work/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/error.tsx](<../../../apps/web/pms/src/app/error.tsx>) | SsooRouteError / 0 |
| X07 | [app/global-error.tsx](<../../../apps/web/pms/src/app/global-error.tsx>) | SsooFatalError / 0 |
| X07 | [app/layout.tsx](<../../../apps/web/pms/src/app/layout.tsx>) | SsooFaviconSync / 0 |
| X07 | [app/not-found.tsx](<../../../apps/web/pms/src/app/not-found.tsx>) | SsooErrorPage / 0 |
| X07 | [app/providers.tsx](<../../../apps/web/pms/src/app/providers.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X07 | [app/recovery/page.tsx](<../../../apps/web/pms/src/app/recovery/page.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X03/B01 | [components/common/ConfirmDialog.tsx](<../../../apps/web/pms/src/components/common/ConfirmDialog.tsx>) | 도메인/라우트/원자 구성 / 1 |
| X03/B01 | [components/common/StateDisplay.tsx](<../../../apps/web/pms/src/components/common/StateDisplay.tsx>) | SsooErrorPanel / 0 |
| X03/B01 | [components/common/datagrid/DataGrid.tsx](<../../../apps/web/pms/src/components/common/datagrid/DataGrid.tsx>) | SsooDataGrid / 0 |
| X03/B01 | [components/common/datagrid/utils.tsx](<../../../apps/web/pms/src/components/common/datagrid/utils.tsx>) | SsooGridLink, SsooGridActions / 0 |
| X03/B01 | [components/common/form/Components.tsx](<../../../apps/web/pms/src/components/common/form/Components.tsx>) | SsooErrorNotice / 0 |
| X03/B01 | [components/common/page/Breadcrumb.tsx](<../../../apps/web/pms/src/components/common/page/Breadcrumb.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X03/B01 | [components/common/page/Content.tsx](<../../../apps/web/pms/src/components/common/page/Content.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X03/B01 | [components/common/page/FilterBar.tsx](<../../../apps/web/pms/src/components/common/page/FilterBar.tsx>) | SsooSearchInput / 0 |
| X03/B01 | [components/common/page/Header.tsx](<../../../apps/web/pms/src/components/common/page/Header.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X01/X02/X04 | [components/layout/AppLayout.tsx](<../../../apps/web/pms/src/components/layout/AppLayout.tsx>) | SsooWorkbenchShell, SsooMobileSidebarOverlay, SsooErrorPanel / 0 |
| X01/X02/X04 | [components/layout/ContentArea.tsx](<../../../apps/web/pms/src/components/layout/ContentArea.tsx>) | SsooErrorPanel, SsooContentAreaState, SsooContentAreaEmptyState, SsooRegisteredMdiContentArea, SsooAccessRecovery / 0 |
| X01/X02/X04 | [components/layout/Header.tsx](<../../../apps/web/pms/src/components/layout/Header.tsx>) | SsooAppHeader, SsooWorkspaceDialogContent, SsooSearchInput / 1 |
| X01/X02/X04 | [components/layout/HeaderNotifications.tsx](<../../../apps/web/pms/src/components/layout/HeaderNotifications.tsx>) | SsooHeaderNotificationCenter / 0 |
| X01/X02/X04 | [components/layout/TabBar.tsx](<../../../apps/web/pms/src/components/layout/TabBar.tsx>) | SsooMdiTabBar / 0 |
| X01/X02/X04 | [components/layout/UserMenu.tsx](<../../../apps/web/pms/src/components/layout/UserMenu.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X01/X02/X04 | [components/layout/sidebar/AdminMenu.tsx](<../../../apps/web/pms/src/components/layout/sidebar/AdminMenu.tsx>) | SsooSidebarSearchableTree, SsooSidebarEmptyState / 0 |
| X01/X02/X04 | [components/layout/sidebar/Favorites.tsx](<../../../apps/web/pms/src/components/layout/sidebar/Favorites.tsx>) | SsooSidebarEmptyState, SsooSidebarSearchableTree, SsooSidebarTreeNodeIcon, SsooSidebarTreeActionButton / 0 |
| X01/X02/X04 | [components/layout/sidebar/MenuTree.tsx](<../../../apps/web/pms/src/components/layout/sidebar/MenuTree.tsx>) | SsooSidebarSearchableTree, SsooSidebarTreeActionButton, SsooSidebarEmptyState / 0 |
| X01/X02/X04 | [components/layout/sidebar/OpenTabs.tsx](<../../../apps/web/pms/src/components/layout/sidebar/OpenTabs.tsx>) | SsooSidebarEmptyState, SsooSidebarSearchableTree, SsooSidebarTreeNodeIcon, SsooSidebarTreeActionButton / 0 |
| X01/X02/X04 | [components/layout/sidebar/Sidebar.tsx](<../../../apps/web/pms/src/components/layout/sidebar/Sidebar.tsx>) | SsooSidebarSurface / 0 |
| A03 | [components/pages/admin/CodeManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/CodeManagementPage.tsx>) | SsooWorkspacePage, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspaceResults, DataGrid, SsooGridActions, SsooWorkspaceDialogContent, SsooErrorNotice / 1 |
| A01 | [components/pages/admin/MasterDataPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MasterDataPage.tsx>) | SsooWorkspacePage, SsooSearchInput, SsooWorkspaceResults, SsooErrorNotice, SsooWorkspaceDialogContent, DataGrid, SsooGridActions / 2 |
| A04 | [components/pages/admin/MenuManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MenuManagementPage.tsx>) | SsooWorkspacePage, SsooWorkspaceSection, SsooGridActions, SsooWorkspaceDialogContent, SsooErrorNotice / 1 |
| A02/F14/F15 | [components/pages/admin/ProjectTemplateDraftPage.tsx](<../../../apps/web/pms/src/components/pages/admin/ProjectTemplateDraftPage.tsx>) | SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceSection, SsooErrorNotice, SsooWorkspaceCollection / 0 |
| A05 | [components/pages/admin/RoleManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/RoleManagementPage.tsx>) | SsooWorkspacePage, SsooErrorNotice, SsooWorkspaceSection / 0 |
| A02 | [components/pages/admin/TemplateManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/TemplateManagementPage.tsx>) | SsooWorkspacePage, SsooSearchInput, SsooWorkspaceResults, DataGrid, SsooGridLink, SsooGridText, SsooWorkspaceSection, SsooErrorNotice, SsooWorkspaceDialogContent / 2 |
| O08 | [components/pages/execution/ListPage.tsx](<../../../apps/web/pms/src/components/pages/execution/ListPage.tsx>) | ListPageTemplate, SsooErrorNotice / 0 |
| O01 | [components/pages/home/DashboardPage.tsx](<../../../apps/web/pms/src/components/pages/home/DashboardPage.tsx>) | SsooWorkspacePage, SsooErrorPanel / 0 |
| X02/F01–F19 | [components/pages/project/DetailPage.tsx](<../../../apps/web/pms/src/components/pages/project/DetailPage.tsx>) | SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceSection / 0 |
| X05 | [components/pages/project/OwnedRecordLink.tsx](<../../../apps/web/pms/src/components/pages/project/OwnedRecordLink.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X02/F01–F19 | [components/pages/project/ProgramPage.tsx](<../../../apps/web/pms/src/components/pages/project/ProgramPage.tsx>) | SsooErrorPanel / 0 |
| X06 | [components/pages/project/QueryReadState.tsx](<../../../apps/web/pms/src/components/pages/project/QueryReadState.tsx>) | SsooErrorPanel, SsooWorkspaceSection / 0 |
| X03 | [components/pages/project/RecordEditDialog.tsx](<../../../apps/web/pms/src/components/pages/project/RecordEditDialog.tsx>) | SsooWorkspaceDialogContent, SsooErrorNotice / 1 |
| X06 | [components/pages/project/TargetItemNotice.tsx](<../../../apps/web/pms/src/components/pages/project/TargetItemNotice.tsx>) | 도메인/라우트/원자 구성 / 0 |
| X02/F01–F19 | [components/pages/project/WorkRecordPages.tsx](<../../../apps/web/pms/src/components/pages/project/WorkRecordPages.tsx>) | SsooWorkspaceFilters, SsooDataGridPagination, SsooWorkspaceFilterField / 0 |
| X02 | [components/pages/project/WorkSectionTabs.tsx](<../../../apps/web/pms/src/components/pages/project/WorkSectionTabs.tsx>) | 도메인/라우트/원자 구성 / 0 |
| F01 | [components/pages/project/sections/BasicInfoSection.tsx](<../../../apps/web/pms/src/components/pages/project/sections/BasicInfoSection.tsx>) | SsooErrorNotice / 0 |
| F01 | [components/pages/project/sections/DeleteProjectAction.tsx](<../../../apps/web/pms/src/components/pages/project/sections/DeleteProjectAction.tsx>) | SsooErrorNotice / 0 |
| F01 | [components/pages/project/sections/OrganizationsSection.tsx](<../../../apps/web/pms/src/components/pages/project/sections/OrganizationsSection.tsx>) | SsooErrorNotice, SsooSearchInput, ProjectRecordEditDialog / 0 |
| F02 | [components/pages/project/sections/ProjectControlDashboardPanel.tsx](<../../../apps/web/pms/src/components/pages/project/sections/ProjectControlDashboardPanel.tsx>) | SsooErrorNotice / 0 |
| F01 | [components/pages/project/sections/RelationsSection.tsx](<../../../apps/web/pms/src/components/pages/project/sections/RelationsSection.tsx>) | SsooErrorNotice, SsooSearchInput / 0 |
| F02 | [components/pages/project/sections/StageActionBar.tsx](<../../../apps/web/pms/src/components/pages/project/sections/StageActionBar.tsx>) | SsooErrorNotice / 0 |
| F02 | [components/pages/project/sections/StatusTimeline.tsx](<../../../apps/web/pms/src/components/pages/project/sections/StatusTimeline.tsx>) | 도메인/라우트/원자 구성 / 0 |
| F15 | [components/pages/project/tabs/CloseConditionsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx>) | SsooErrorNotice, SsooWorkspaceSection, SsooWorkspaceDialogContent / 2 |
| F14/F15 | [components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 2 |
| F14/F15 | [components/pages/project/tabs/CloseoutRecordEditors.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseoutRecordEditors.tsx>) | ProjectRecordEditDialog / 0 |
| F09–F13/F20 | [components/pages/project/tabs/ControlsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/ControlsTab.tsx>) | SsooWorkspaceSection, WorkSectionTabs, SsooErrorNotice / 0 |
| F14 | [components/pages/project/tabs/DeliverablesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx>) | SsooErrorNotice, SsooWorkspaceSection, SsooWorkspaceDialogContent / 2 |
| F13/F18/F19 | [components/pages/project/tabs/EventRollupSummary.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/EventRollupSummary.tsx>) | 도메인/라우트/원자 구성 / 0 |
| F02 | [components/pages/project/tabs/ExecutionDetailTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/ExecutionDetailTab.tsx>) | SsooErrorNotice, SsooSearchInput / 0 |
| F16 | [components/pages/project/tabs/HandoffsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/HandoffsTab.tsx>) | SsooErrorNotice, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooSearchInput, SsooWorkspacePicker, SsooWorkspaceSection, WorkRecordPages, ProjectRecordEditDialog / 0 |
| F03 | [components/pages/project/tabs/MemberRecordEditor.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MemberRecordEditor.tsx>) | ProjectRecordEditDialog / 0 |
| F03 | [components/pages/project/tabs/MembersTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MembersTab.tsx>) | SsooErrorNotice, SsooWorkspaceResults, DataGrid, SsooWorkspaceDialogContent, SsooSearchInput / 1 |
| F07/F08 | [components/pages/project/tabs/MilestonesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MilestonesTab.tsx>) | WorkSectionTabs, SsooWorkspaceSection, WorkRecordPages, SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F01/F02 | [components/pages/project/tabs/OverviewTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/OverviewTab.tsx>) | WorkSectionTabs / 0 |
| F03/X03 | [components/pages/project/tabs/ProjectMemberOwnerSelect.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/ProjectMemberOwnerSelect.tsx>) | SsooErrorNotice / 0 |
| F02 | [components/pages/project/tabs/ProposalDetailTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/ProposalDetailTab.tsx>) | SsooErrorNotice / 0 |
| F02 | [components/pages/project/tabs/RequestDetailTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/RequestDetailTab.tsx>) | SsooErrorNotice / 0 |
| F17–F19 | [components/pages/project/tabs/ReviewSummaryTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/ReviewSummaryTab.tsx>) | SsooWorkspaceSection, WorkSectionTabs / 0 |
| F04/X03 | [components/pages/project/tabs/TaskAssigneeSelect.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/TaskAssigneeSelect.tsx>) | SsooErrorNotice / 0 |
| F04–F06 | [components/pages/project/tabs/TasksTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/TasksTab.tsx>) | SsooWorkspaceSection, WorkSectionTabs / 0 |
| F02 | [components/pages/project/tabs/TransitionDetailTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/TransitionDetailTab.tsx>) | SsooErrorNotice / 0 |
| F12 | [components/pages/project/tabs/control/ChangePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/ChangePanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F09–F13 | [components/pages/project/tabs/control/DomainPanels.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/DomainPanels.tsx>) | SsooWorkspaceSection, WorkSectionTabs / 0 |
| F13 | [components/pages/project/tabs/control/EventPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/EventPanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F09 | [components/pages/project/tabs/control/IssuePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/IssuePanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F09–F13/X03 | [components/pages/project/tabs/control/RecordEditors.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/RecordEditors.tsx>) | ProjectRecordEditDialog / 0 |
| F10 | [components/pages/project/tabs/control/RequirementPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/RequirementPanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F11 | [components/pages/project/tabs/control/RiskPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/RiskPanel.tsx>) | SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F09–F13 | [components/pages/project/tabs/control/shared.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/shared.tsx>) | SsooWorkspaceSection / 0 |
| F06 | [components/pages/project/tabs/planning/EffortPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/EffortPanel.tsx>) | SsooWorkspaceSection, SsooWorkspaceDialogContent, SsooErrorNotice / 1 |
| F07 | [components/pages/project/tabs/planning/ObjectivesPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/ObjectivesPanel.tsx>) | SsooWorkspaceSection, WorkRecordPages, SsooErrorNotice, SsooWorkspaceDialogContent / 1 |
| F04/F05/F07/X03 | [components/pages/project/tabs/planning/RecordEditors.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/RecordEditors.tsx>) | ProjectRecordEditDialog / 0 |
| F04 | [components/pages/project/tabs/planning/TaskPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/TaskPanel.tsx>) | SsooErrorNotice, SsooWorkspaceSection, SsooWorkspaceDialogContent / 1 |
| F05 | [components/pages/project/tabs/planning/WbsPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/WbsPanel.tsx>) | SsooWorkspaceSection, SsooWorkspaceDialogContent / 1 |
| F04 | [components/pages/project/tabs/planning/task-fields.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/task-fields.tsx>) | 도메인/라우트/원자 구성 / 0 |
| F17–F19 | [components/pages/project/tabs/review/Context.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/Context.tsx>) | 도메인/라우트/원자 구성 / 0 |
| F17 | [components/pages/project/tabs/review/FeedbackPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/FeedbackPanel.tsx>) | SsooErrorNotice, SsooWorkspaceSection, WorkRecordPages, SsooWorkspaceDialogContent / 1 |
| F17–F19 | [components/pages/project/tabs/review/RecordActions.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/RecordActions.tsx>) | SsooErrorNotice / 0 |
| F18 | [components/pages/project/tabs/review/ReportPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx>) | SsooErrorNotice, SsooWorkspaceSection, WorkRecordPages, SsooWorkspaceDialogContent / 3 |
| F19 | [components/pages/project/tabs/review/SchedulePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/SchedulePanel.tsx>) | SsooErrorNotice, SsooWorkspaceSection, WorkRecordPages, SsooWorkspaceDialogContent / 1 |
| F17–F19 | [components/pages/project/tabs/review/shared.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/shared.tsx>) | SsooGridActions / 0 |
| O07 | [components/pages/proposal/ListPage.tsx](<../../../apps/web/pms/src/components/pages/proposal/ListPage.tsx>) | ListPageTemplate, SsooErrorNotice / 0 |
| O10 | [components/pages/request/CreatePage.tsx](<../../../apps/web/pms/src/components/pages/request/CreatePage.tsx>) | FormPageTemplate, SsooErrorNotice / 0 |
| O06 | [components/pages/request/ListPage.tsx](<../../../apps/web/pms/src/components/pages/request/ListPage.tsx>) | SsooGridLink, SsooDataGrid, SsooDataWorkspacePage, SsooErrorNotice / 0 |
| X04 | [components/pages/search/GlobalSearchPage.tsx](<../../../apps/web/pms/src/components/pages/search/GlobalSearchPage.tsx>) | SsooGlobalSearchPage / 0 |
| A06 | [components/pages/settings/SettingsPage.tsx](<../../../apps/web/pms/src/components/pages/settings/SettingsPage.tsx>) | SsooErrorPanel, SsooWorkspacePage, SsooErrorNotice, SsooWorkspaceSection / 0 |
| O09 | [components/pages/transition/ListPage.tsx](<../../../apps/web/pms/src/components/pages/transition/ListPage.tsx>) | ListPageTemplate, SsooErrorNotice / 0 |
| O02–O05 | [components/pages/work-queues/ProjectViews.tsx](<../../../apps/web/pms/src/components/pages/work-queues/ProjectViews.tsx>) | DataGrid, SsooGridText, SsooGridLink, SsooWorkspaceCollection / 0 |
| O02–O05/X02 | [components/pages/work-queues/WorkQueuePages.tsx](<../../../apps/web/pms/src/components/pages/work-queues/WorkQueuePages.tsx>) | SsooWorkspaceFilterField, SsooWorkspacePage, SsooErrorPanel, SsooWorkspaceFilters, SsooSearchInput, SsooErrorNotice, SsooWorkspaceCollection, SsooWorkspaceResults, SsooWorkspaceSummary / 0 |
| X03/B01 | [components/templates/FormPageTemplate.tsx](<../../../apps/web/pms/src/components/templates/FormPageTemplate.tsx>) | SsooWorkspacePage, SsooWorkspaceSection / 0 |
| X03/B01 | [components/templates/ListPageTemplate.tsx](<../../../apps/web/pms/src/components/templates/ListPageTemplate.tsx>) | SsooDataWorkspacePage / 0 |
| B01 | [components/ui/alert-dialog.tsx](<../../../apps/web/pms/src/components/ui/alert-dialog.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/badge.tsx](<../../../apps/web/pms/src/components/ui/badge.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/button.stories.tsx](<../../../apps/web/pms/src/components/ui/button.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/button.tsx](<../../../apps/web/pms/src/components/ui/button.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/card.stories.tsx](<../../../apps/web/pms/src/components/ui/card.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/card.tsx](<../../../apps/web/pms/src/components/ui/card.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/checkbox.stories.tsx](<../../../apps/web/pms/src/components/ui/checkbox.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/checkbox.tsx](<../../../apps/web/pms/src/components/ui/checkbox.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/dialog.tsx](<../../../apps/web/pms/src/components/ui/dialog.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/dropdown-menu.tsx](<../../../apps/web/pms/src/components/ui/dropdown-menu.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/input.stories.tsx](<../../../apps/web/pms/src/components/ui/input.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/input.tsx](<../../../apps/web/pms/src/components/ui/input.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/scroll-area.tsx](<../../../apps/web/pms/src/components/ui/scroll-area.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/select.stories.tsx](<../../../apps/web/pms/src/components/ui/select.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/select.tsx](<../../../apps/web/pms/src/components/ui/select.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/skeleton.tsx](<../../../apps/web/pms/src/components/ui/skeleton.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/table.stories.tsx](<../../../apps/web/pms/src/components/ui/table.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/table.tsx](<../../../apps/web/pms/src/components/ui/table.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/textarea.stories.tsx](<../../../apps/web/pms/src/components/ui/textarea.stories.tsx>) | 도메인/라우트/원자 구성 / 0 |
| B01 | [components/ui/textarea.tsx](<../../../apps/web/pms/src/components/ui/textarea.tsx>) | 도메인/라우트/원자 구성 / 0 |

## 4. 나머지 TS 파일 96개

API·hook·store·라우팅·공유 타입·export adapter도 조사 대상이다. B02는 기반 담당이며 개별 API의 업무 ID는 6절에 별도로 적는다.

| 담당 | 파일 |
|---|---|
| B02 | [app/api/_shared/serverApiProxy.ts](<../../../apps/web/pms/src/app/api/_shared/serverApiProxy.ts>) |
| B02 | [app/api/auth/[action]/route.ts](<../../../apps/web/pms/src/app/api/auth/[action]/route.ts>) |
| B02 | [app/api/auth/password-reset/[action]/route.ts](<../../../apps/web/pms/src/app/api/auth/password-reset/[action]/route.ts>) |
| B02 | [app/api/health/route.ts](<../../../apps/web/pms/src/app/api/health/route.ts>) |
| B02 | [app/api/notifications/[[...path]]/route.ts](<../../../apps/web/pms/src/app/api/notifications/[[...path]]/route.ts>) |
| B02 | [app/ssot-icon.svg/route.ts](<../../../apps/web/pms/src/app/ssot-icon.svg/route.ts>) |
| B01 | [components/common/datagrid/index.ts](<../../../apps/web/pms/src/components/common/datagrid/index.ts>) |
| B01 | [components/common/form/index.ts](<../../../apps/web/pms/src/components/common/form/index.ts>) |
| B01 | [components/common/index.ts](<../../../apps/web/pms/src/components/common/index.ts>) |
| B01 | [components/common/page/index.ts](<../../../apps/web/pms/src/components/common/page/index.ts>) |
| B01 | [components/index.ts](<../../../apps/web/pms/src/components/index.ts>) |
| B01 | [components/layout/index.ts](<../../../apps/web/pms/src/components/layout/index.ts>) |
| B02 | [components/layout/sidebar/constants.ts](<../../../apps/web/pms/src/components/layout/sidebar/constants.ts>) |
| B01 | [components/layout/sidebar/index.ts](<../../../apps/web/pms/src/components/layout/sidebar/index.ts>) |
| B02 | [components/layout/sidebar/useMenuExpansion.ts](<../../../apps/web/pms/src/components/layout/sidebar/useMenuExpansion.ts>) |
| B01 | [components/pages/admin/index.ts](<../../../apps/web/pms/src/components/pages/admin/index.ts>) |
| B01 | [components/pages/execution/index.ts](<../../../apps/web/pms/src/components/pages/execution/index.ts>) |
| B01 | [components/pages/home/index.ts](<../../../apps/web/pms/src/components/pages/home/index.ts>) |
| B01 | [components/pages/index.ts](<../../../apps/web/pms/src/components/pages/index.ts>) |
| B01 | [components/pages/project/index.ts](<../../../apps/web/pms/src/components/pages/project/index.ts>) |
| B01 | [components/pages/proposal/index.ts](<../../../apps/web/pms/src/components/pages/proposal/index.ts>) |
| B01 | [components/pages/request/index.ts](<../../../apps/web/pms/src/components/pages/request/index.ts>) |
| B01 | [components/pages/transition/index.ts](<../../../apps/web/pms/src/components/pages/transition/index.ts>) |
| B01 | [components/templates/index.ts](<../../../apps/web/pms/src/components/templates/index.ts>) |
| B01 | [hooks/index.ts](<../../../apps/web/pms/src/hooks/index.ts>) |
| B01 | [hooks/queries/index.ts](<../../../apps/web/pms/src/hooks/queries/index.ts>) |
| B02 | [hooks/queries/pms-template-cache.ts](<../../../apps/web/pms/src/hooks/queries/pms-template-cache.ts>) |
| B02 | [hooks/queries/useBusinessOrganizations.ts](<../../../apps/web/pms/src/hooks/queries/useBusinessOrganizations.ts>) |
| B02 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>) |
| B02 | [hooks/queries/useBmsHandoff.ts](<../../../apps/web/pms/src/hooks/queries/useBmsHandoff.ts>) |
| B02 | [hooks/queries/useCustomers.ts](<../../../apps/web/pms/src/hooks/queries/useCustomers.ts>) |
| B02 | [hooks/queries/useHomeSummary.ts](<../../../apps/web/pms/src/hooks/queries/useHomeSummary.ts>) |
| B02 | [hooks/queries/useMenuAdmin.ts](<../../../apps/web/pms/src/hooks/queries/useMenuAdmin.ts>) |
| B02 | [hooks/queries/useMenus.ts](<../../../apps/web/pms/src/hooks/queries/useMenus.ts>) |
| B02 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>) |
| B02 | [hooks/queries/usePmsSettings.ts](<../../../apps/web/pms/src/hooks/queries/usePmsSettings.ts>) |
| B02 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>) |
| B02 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>) |
| B02 | [hooks/queries/useRoles.ts](<../../../apps/web/pms/src/hooks/queries/useRoles.ts>) |
| B02 | [hooks/useCurrentTab.ts](<../../../apps/web/pms/src/hooks/useCurrentTab.ts>) |
| B02 | [hooks/useOpenTabWithConfirm.ts](<../../../apps/web/pms/src/hooks/useOpenTabWithConfirm.ts>) |
| B02 | [hooks/usePmsAccess.ts](<../../../apps/web/pms/src/hooks/usePmsAccess.ts>) |
| B02 | [hooks/useProjectItemFocus.ts](<../../../apps/web/pms/src/hooks/useProjectItemFocus.ts>) |
| B02 | [hooks/useProjectWorkNavigation.ts](<../../../apps/web/pms/src/hooks/useProjectWorkNavigation.ts>) |
| B02 | [hooks/useTabValue.ts](<../../../apps/web/pms/src/hooks/useTabValue.ts>) |
| B02 | [lib/api/auth.ts](<../../../apps/web/pms/src/lib/api/auth.ts>) |
| B02 | [lib/api/client.ts](<../../../apps/web/pms/src/lib/api/client.ts>) |
| B02 | [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>) |
| B02 | [lib/api/endpoints/bmsHandoff.ts](<../../../apps/web/pms/src/lib/api/endpoints/bmsHandoff.ts>) |
| B02 | [lib/api/endpoints/customers.ts](<../../../apps/web/pms/src/lib/api/endpoints/customers.ts>) |
| B02 | [lib/api/endpoints/home.ts](<../../../apps/web/pms/src/lib/api/endpoints/home.ts>) |
| B01 | [lib/api/endpoints/index.ts](<../../../apps/web/pms/src/lib/api/endpoints/index.ts>) |
| B02 | [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>) |
| B02 | [lib/api/endpoints/menus.ts](<../../../apps/web/pms/src/lib/api/endpoints/menus.ts>) |
| B02 | [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>) |
| B02 | [lib/api/endpoints/onboarding.ts](<../../../apps/web/pms/src/lib/api/endpoints/onboarding.ts>) |
| B02 | [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>) |
| B02 | [lib/api/endpoints/roles.ts](<../../../apps/web/pms/src/lib/api/endpoints/roles.ts>) |
| B02 | [lib/api/endpoints/settings.ts](<../../../apps/web/pms/src/lib/api/endpoints/settings.ts>) |
| B02 | [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>) |
| B01 | [lib/api/index.ts](<../../../apps/web/pms/src/lib/api/index.ts>) |
| B02 | [lib/api/read-all-pages.ts](<../../../apps/web/pms/src/lib/api/read-all-pages.ts>) |
| B02 | [lib/api/types.ts](<../../../apps/web/pms/src/lib/api/types.ts>) |
| B02 | [lib/constants/routes.ts](<../../../apps/web/pms/src/lib/constants/routes.ts>) |
| B01 | [lib/index.ts](<../../../apps/web/pms/src/lib/index.ts>) |
| B02 | [lib/navigation/code-management.ts](<../../../apps/web/pms/src/lib/navigation/code-management.ts>) |
| B02 | [lib/pms-format.ts](<../../../apps/web/pms/src/lib/pms-format.ts>) |
| B02 | [lib/project-display.ts](<../../../apps/web/pms/src/lib/project-display.ts>) |
| B02 | [lib/project-list-filters.ts](<../../../apps/web/pms/src/lib/project-list-filters.ts>) |
| X02/B02 | [lib/project-navigation.ts](<../../../apps/web/pms/src/lib/project-navigation.ts>) |
| X02/B02 | [lib/project-programs.ts](<../../../apps/web/pms/src/lib/project-programs.ts>) |
| B02 | [lib/project-record-edit.ts](<../../../apps/web/pms/src/lib/project-record-edit.ts>) |
| B02 | [lib/project-review-content.ts](<../../../apps/web/pms/src/lib/project-review-content.ts>) |
| B02 | [lib/project-review.ts](<../../../apps/web/pms/src/lib/project-review.ts>) |
| B02 | [lib/toast.ts](<../../../apps/web/pms/src/lib/toast.ts>) |
| B02 | [lib/user-scope.ts](<../../../apps/web/pms/src/lib/user-scope.ts>) |
| B02 | [lib/utils/icons.ts](<../../../apps/web/pms/src/lib/utils/icons.ts>) |
| B01 | [lib/utils/index.ts](<../../../apps/web/pms/src/lib/utils/index.ts>) |
| B02 | [lib/validations/auth.ts](<../../../apps/web/pms/src/lib/validations/auth.ts>) |
| B02 | [lib/validations/common.ts](<../../../apps/web/pms/src/lib/validations/common.ts>) |
| B01 | [lib/validations/index.ts](<../../../apps/web/pms/src/lib/validations/index.ts>) |
| B02 | [lib/validations/project.ts](<../../../apps/web/pms/src/lib/validations/project.ts>) |
| B02 | [lib/validations/zod.ts](<../../../apps/web/pms/src/lib/validations/zod.ts>) |
| X02/B02 | [lib/workspace-navigation.ts](<../../../apps/web/pms/src/lib/workspace-navigation.ts>) |
| B02 | [middleware.ts](<../../../apps/web/pms/src/middleware.ts>) |
| B02 | [stores/access.store.ts](<../../../apps/web/pms/src/stores/access.store.ts>) |
| B02 | [stores/auth.store.ts](<../../../apps/web/pms/src/stores/auth.store.ts>) |
| B02 | [stores/confirm.store.ts](<../../../apps/web/pms/src/stores/confirm.store.ts>) |
| B01 | [stores/index.ts](<../../../apps/web/pms/src/stores/index.ts>) |
| B02 | [stores/layout.store.ts](<../../../apps/web/pms/src/stores/layout.store.ts>) |
| B02 | [stores/menu.store.ts](<../../../apps/web/pms/src/stores/menu.store.ts>) |
| B02 | [stores/sidebar.store.ts](<../../../apps/web/pms/src/stores/sidebar.store.ts>) |
| X02/B02 | [stores/tab.store.ts](<../../../apps/web/pms/src/stores/tab.store.ts>) |
| B01 | [types/index.ts](<../../../apps/web/pms/src/types/index.ts>) |
| B02 | [types/layout.ts](<../../../apps/web/pms/src/types/layout.ts>) |
| B02 | [types/menu.ts](<../../../apps/web/pms/src/types/menu.ts>) |
| B02 | [types/sidebar.ts](<../../../apps/web/pms/src/types/sidebar.ts>) |
| X02/B02 | [types/tab.ts](<../../../apps/web/pms/src/types/tab.ts>) |

## 5. 팝업 선언 31곳

공유 확인창/편집기 한 곳은 여러 업무가 소비한다. 선언 수를 실제 업무 케이스 수로 환산하지 않는다. 실제 신규/수정/대상 종류/실패/권한 분기는 본대장 6절을 따른다.

| ID | 담당 | 위치 | 소스 제목 |
|---|---|---|---|
| D01 | X03/B01 | [components/common/ConfirmDialog.tsx](<../../../apps/web/pms/src/components/common/ConfirmDialog.tsx>):27 | {options.title} |
| D02 | X01/X02/X04 | [components/layout/Header.tsx](<../../../apps/web/pms/src/components/layout/Header.tsx>):148 | 통합 검색 |
| D03 | A03 | [components/pages/admin/CodeManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/CodeManagementPage.tsx>):390 | {formMode === 'create' ? '코드 추가' : '코드 수정'} |
| D04 | A01 | [components/pages/admin/MasterDataPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MasterDataPage.tsx>):1373 | {formMode === 'create' ? `${formLabel} 추가` : `${formLabel} 수정`} |
| D05 | A01 | [components/pages/admin/MasterDataPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MasterDataPage.tsx>):1412 | 기준정보 반입 |
| D06 | A04 | [components/pages/admin/MenuManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MenuManagementPage.tsx>):410 | {formMode === 'create' ? '메뉴 추가' : '메뉴 수정'} |
| D07 | A02 | [components/pages/admin/TemplateManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/TemplateManagementPage.tsx>):669 | 저장하지 않은 변경이 있습니다 |
| D08 | A02 | [components/pages/admin/TemplateManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/TemplateManagementPage.tsx>):674 | {confirmAction?.title ?? ''} |
| D09 | X03 | [components/pages/project/RecordEditDialog.tsx](<../../../apps/web/pms/src/components/pages/project/RecordEditDialog.tsx>):38 | {title} |
| D10 | F15 | [components/pages/project/tabs/CloseConditionsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx>):435 | 종료조건 추가 |
| D11 | F15 | [components/pages/project/tabs/CloseConditionsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx>):527 | 종료조건 템플릿 |
| D12 | F14/F15 | [components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx>):204 | {targetLabel ?? title}반려 |
| D13 | F14/F15 | [components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseoutApprovalRoutePanel.tsx>):215 | {title} |
| D14 | F14 | [components/pages/project/tabs/DeliverablesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx>):597 | 산출물 추가 |
| D15 | F14 | [components/pages/project/tabs/DeliverablesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx>):692 | 산출물 템플릿 |
| D16 | F03 | [components/pages/project/tabs/MembersTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MembersTab.tsx>):362 | 멤버 추가 |
| D17 | F07/F08 | [components/pages/project/tabs/MilestonesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MilestonesTab.tsx>):375 | 마일스톤 추가 |
| D18 | F12 | [components/pages/project/tabs/control/ChangePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/ChangePanel.tsx>):211 | 변경요청 등록 |
| D19 | F13 | [components/pages/project/tabs/control/EventPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/EventPanel.tsx>):244 | 이벤트 등록 |
| D20 | F09 | [components/pages/project/tabs/control/IssuePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/IssuePanel.tsx>):228 | 이슈 등록 |
| D21 | F10 | [components/pages/project/tabs/control/RequirementPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/RequirementPanel.tsx>):211 | 요구사항 등록 |
| D22 | F11 | [components/pages/project/tabs/control/RiskPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/RiskPanel.tsx>):216 | 리스크 등록 |
| D23 | F06 | [components/pages/project/tabs/planning/EffortPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/EffortPanel.tsx>):259 | {editingEffortLog ? '공수 기록 수정' : '공수 기록 추가'} |
| D24 | F07 | [components/pages/project/tabs/planning/ObjectivesPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/ObjectivesPanel.tsx>):329 | 목표 추가 |
| D25 | F04 | [components/pages/project/tabs/planning/TaskPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/TaskPanel.tsx>):270 | 작업 추가 |
| D26 | F05 | [components/pages/project/tabs/planning/WbsPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/WbsPanel.tsx>):312 | WBS 추가 |
| D27 | F17 | [components/pages/project/tabs/review/FeedbackPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/FeedbackPanel.tsx>):209 | 피드백 이슈 등록 |
| D28 | F18 | [components/pages/project/tabs/review/ReportPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx>):490 | PMR/PRR 정기 발행 예약 |
| D29 | F18 | [components/pages/project/tabs/review/ReportPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx>):712 | 보고 반려 |
| D30 | F18 | [components/pages/project/tabs/review/ReportPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx>):727 | 보고 내용 확인 |
| D31 | F19 | [components/pages/project/tabs/review/SchedulePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/SchedulePanel.tsx>):151 | {editingEvent ? '리뷰 일정·결과 편집' : '리뷰 일정 등록'} |

### 동적 확인·다운로드·이동 호출 위치

confirm/alert/download/openTab/openWork 이름을 가진 호출을 보조 수집했다. 모든 이벤트 handler를 의미상 분류한 결과가 아니며, 인라인 양식·삭제 버튼·서버 오류 복구는 본대장 작업 목록과 함께 검수한다.

| 담당 | 파일 | 호출명:행 |
|---|---|---|
| X03/B01 | [components/common/ConfirmDialog.tsx](<../../../apps/web/pms/src/components/common/ConfirmDialog.tsx>) | useConfirmStore:21 |
| X01/X02/X04 | [components/layout/AppLayout.tsx](<../../../apps/web/pms/src/components/layout/AppLayout.tsx>) | useOpenTabWithConfirm:47, openTab:65, openTab:70, openTab:84, openTab:86, openTab:92, openTab:96, openTab:100, openTab:105, openTab:116, openTab:123, openTab:130, openTab:144, openTab:158 |
| X01/X02/X04 | [components/layout/ContentArea.tsx](<../../../apps/web/pms/src/components/layout/ContentArea.tsx>) | openTab:93 |
| X01/X02/X04 | [components/layout/Header.tsx](<../../../apps/web/pms/src/components/layout/Header.tsx>) | useOpenTabWithConfirm:83, openTab:93, openTab:104 |
| X01/X02/X04 | [components/layout/HeaderNotifications.tsx](<../../../apps/web/pms/src/components/layout/HeaderNotifications.tsx>) | useOpenTabWithConfirm:50, openTab:104, openTab:109 |
| X01/X02/X04 | [components/layout/UserMenu.tsx](<../../../apps/web/pms/src/components/layout/UserMenu.tsx>) | useOpenTabWithConfirm:30, openTab:42, openTab:59, openTab:61, openTab:62, openTab:63 |
| X01/X02/X04 | [components/layout/sidebar/AdminMenu.tsx](<../../../apps/web/pms/src/components/layout/sidebar/AdminMenu.tsx>) | useOpenTabWithConfirm:21, openTabWithConfirm:32 |
| X01/X02/X04 | [components/layout/sidebar/Favorites.tsx](<../../../apps/web/pms/src/components/layout/sidebar/Favorites.tsx>) | useOpenTabWithConfirm:22, openTabWithConfirm:33 |
| X01/X02/X04 | [components/layout/sidebar/MenuTree.tsx](<../../../apps/web/pms/src/components/layout/sidebar/MenuTree.tsx>) | useOpenTabWithConfirm:24, openTabWithConfirm:35 |
| A03 | [components/pages/admin/CodeManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/CodeManagementPage.tsx>) | useConfirmStore:67, confirm:150, confirm:166 |
| A01 | [components/pages/admin/MasterDataPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MasterDataPage.tsx>) | useConfirmStore:340, downloadImportTemplate:636, confirm:942, confirm:949, confirm:963, confirm:970, confirm:984, confirm:991, confirm:1005, confirm:1012 |
| A04 | [components/pages/admin/MenuManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/MenuManagementPage.tsx>) | useConfirmStore:134, confirm:204 |
| A02/F14/F15 | [components/pages/admin/ProjectTemplateDraftPage.tsx](<../../../apps/web/pms/src/components/pages/admin/ProjectTemplateDraftPage.tsx>) | useOpenTabWithConfirm:21, openTab:40 |
| A05 | [components/pages/admin/RoleManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/RoleManagementPage.tsx>) | useConfirmStore.getState().confirm:198, useConfirmStore.getState:198 |
| A02 | [components/pages/admin/TemplateManagementPage.tsx](<../../../apps/web/pms/src/components/pages/admin/TemplateManagementPage.tsx>) | setConfirmAction:398, setConfirmAction:407, setConfirmAction:435, setConfirmAction:673, setConfirmAction:680, executeConfirmedAction:683 |
| O08 | [components/pages/execution/ListPage.tsx](<../../../apps/web/pms/src/components/pages/execution/ListPage.tsx>) | useOpenTabWithConfirm:117, openTab:162 |
| O01 | [components/pages/home/DashboardPage.tsx](<../../../apps/web/pms/src/components/pages/home/DashboardPage.tsx>) | openTab:190, openTab:194, useOpenTabWithConfirm:303, useOpenTabWithConfirm:501, useOpenTabWithConfirm:554, useOpenTabWithConfirm:595, useOpenTabWithConfirm:768, useOpenTabWithConfirm:809, useOpenTabWithConfirm:852, openTab:908 |
| X02/F01–F19 | [components/pages/project/DetailPage.tsx](<../../../apps/web/pms/src/components/pages/project/DetailPage.tsx>) | useConfirmStore:71, useOpenTabWithConfirm:74, openTab:98, openTab:109, openTab:119, openWork:124, openWork:125, confirm:139, openWork:141 |
| X02 | [components/pages/project/WorkSectionTabs.tsx](<../../../apps/web/pms/src/components/pages/project/WorkSectionTabs.tsx>) | openWork:15 |
| F01 | [components/pages/project/sections/DeleteProjectAction.tsx](<../../../apps/web/pms/src/components/pages/project/sections/DeleteProjectAction.tsx>) | useConfirmStore:10, useOpenTabWithConfirm:11, confirm:14, openTab:19 |
| F01 | [components/pages/project/sections/OrganizationsSection.tsx](<../../../apps/web/pms/src/components/pages/project/sections/OrganizationsSection.tsx>) | useConfirmStore:90, confirm:128 |
| F01 | [components/pages/project/sections/RelationsSection.tsx](<../../../apps/web/pms/src/components/pages/project/sections/RelationsSection.tsx>) | useOpenTabWithConfirm:78, useConfirmStore:96, confirm:146, openTab:313 |
| F15 | [components/pages/project/tabs/CloseConditionsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/CloseConditionsTab.tsx>) | useOpenTabWithConfirm:97, openTab:138 |
| F14 | [components/pages/project/tabs/DeliverablesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/DeliverablesTab.tsx>) | useOpenTabWithConfirm:221, openTab:262 |
| F16 | [components/pages/project/tabs/HandoffsTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/HandoffsTab.tsx>) | useConfirmStore:580, confirm:737 |
| F07/F08 | [components/pages/project/tabs/MilestonesTab.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/MilestonesTab.tsx>) | useConfirmStore:178, confirm:229 |
| F13 | [components/pages/project/tabs/control/EventPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/EventPanel.tsx>) | openWork:239 |
| F09 | [components/pages/project/tabs/control/IssuePanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/control/IssuePanel.tsx>) | openWork:217 |
| F07 | [components/pages/project/tabs/planning/ObjectivesPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/ObjectivesPanel.tsx>) | openWork:128, useConfirmStore:139, confirm:194 |
| F04 | [components/pages/project/tabs/planning/TaskPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/TaskPanel.tsx>) | useOpenTabWithConfirm:41, openTab:141, openWork:188, openWork:242 |
| F05 | [components/pages/project/tabs/planning/WbsPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/planning/WbsPanel.tsx>) | openWork:123 |
| F17–F19 | [components/pages/project/tabs/review/Context.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/Context.tsx>) | downloadTextFile:81 |
| F17–F19 | [components/pages/project/tabs/review/RecordActions.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/RecordActions.tsx>) | useConfirmStore:12, confirm:16, useConfirmStore:29, confirm:40 |
| F18 | [components/pages/project/tabs/review/ReportPanel.tsx](<../../../apps/web/pms/src/components/pages/project/tabs/review/ReportPanel.tsx>) | downloadTextFile:147 |
| O07 | [components/pages/proposal/ListPage.tsx](<../../../apps/web/pms/src/components/pages/proposal/ListPage.tsx>) | useOpenTabWithConfirm:117, openTab:162 |
| O10 | [components/pages/request/CreatePage.tsx](<../../../apps/web/pms/src/components/pages/request/CreatePage.tsx>) | useOpenTabWithConfirm:73, openTab:132 |
| O06 | [components/pages/request/ListPage.tsx](<../../../apps/web/pms/src/components/pages/request/ListPage.tsx>) | openTab:62, useOpenTabWithConfirm:212, openTab:282 |
| X04 | [components/pages/search/GlobalSearchPage.tsx](<../../../apps/web/pms/src/components/pages/search/GlobalSearchPage.tsx>) | useOpenTabWithConfirm:16, openTab:30, openTab:37 |
| O09 | [components/pages/transition/ListPage.tsx](<../../../apps/web/pms/src/components/pages/transition/ListPage.tsx>) | useOpenTabWithConfirm:114, openTab:159 |
| O02–O05/X02 | [components/pages/work-queues/WorkQueuePages.tsx](<../../../apps/web/pms/src/components/pages/work-queues/WorkQueuePages.tsx>) | useOpenTabWithConfirm:54, openTab:60, openTab:63, useOpenTabWithConfirm:174, openTab:188 |
| B01 | [components/ui/table.stories.tsx](<../../../apps/web/pms/src/components/ui/table.stories.tsx>) | alert:283 |

## 6. 프런트 API 메서드 160개

참조가 있어도 hook만 있고 화면 호출이 없을 수 있다. menu store 직접 소비, customer detail hook 미호출, menu getOne 무참조는 본대장 B02에서 별도 분류한다. 실제 편집 필드·버튼·복구 검수는 각 업무 행의 필수 항목이다.

| ID / 담당 | 메서드 / 선언 위치 | 직접 참조 위치 |
|---|---|---|
| API001 / A03 | `codesApi.getGroups` [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>):54 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>):22 |
| API002 / A03 | `codesApi.getByGroup` [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>):60 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>):33 |
| API003 / A03 | `codesApi.create` [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>):68 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>):46 |
| API004 / A03 | `codesApi.update` [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>):74 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>):62 |
| API005 / A03 | `codesApi.deactivate` [lib/api/endpoints/codes.ts](<../../../apps/web/pms/src/lib/api/endpoints/codes.ts>):80 | [hooks/queries/useCodes.ts](<../../../apps/web/pms/src/hooks/queries/useCodes.ts>):76 |
| API006 / F16 | `bmsHandoffApi.listCandidates` [lib/api/endpoints/bmsHandoff.ts](<../../../apps/web/pms/src/lib/api/endpoints/bmsHandoff.ts>):78 | [hooks/queries/useBmsHandoff.ts](<../../../apps/web/pms/src/hooks/queries/useBmsHandoff.ts>):26 |
| API007 / F16 | `bmsHandoffApi.getPreview` [lib/api/endpoints/bmsHandoff.ts](<../../../apps/web/pms/src/lib/api/endpoints/bmsHandoff.ts>):108 | [hooks/queries/useBmsHandoff.ts](<../../../apps/web/pms/src/hooks/queries/useBmsHandoff.ts>):35 |
| API008 / O10/F01/A01/X05 | `customersApi.list` [lib/api/endpoints/customers.ts](<../../../apps/web/pms/src/lib/api/endpoints/customers.ts>):55 | [hooks/queries/useCustomers.ts](<../../../apps/web/pms/src/hooks/queries/useCustomers.ts>):25; [hooks/queries/useCustomers.ts](<../../../apps/web/pms/src/hooks/queries/useCustomers.ts>):39 |
| API009 / O10/F01/A01/X05 | `customersApi.getById` [lib/api/endpoints/customers.ts](<../../../apps/web/pms/src/lib/api/endpoints/customers.ts>):93 | [hooks/queries/useCustomers.ts](<../../../apps/web/pms/src/hooks/queries/useCustomers.ts>):33 |
| API010 / O01–O05 | `homeApi.getWorkQueue` [lib/api/endpoints/home.ts](<../../../apps/web/pms/src/lib/api/endpoints/home.ts>):6 | [hooks/queries/useHomeSummary.ts](<../../../apps/web/pms/src/hooks/queries/useHomeSummary.ts>):17 |
| API011 / O01–O05 | `homeApi.getSummary` [lib/api/endpoints/home.ts](<../../../apps/web/pms/src/lib/api/endpoints/home.ts>):10 | [hooks/queries/useHomeSummary.ts](<../../../apps/web/pms/src/hooks/queries/useHomeSummary.ts>):11 |
| API012 / A01 | `pmsMasterApi.summary` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):110 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):61 |
| API013 / A01 | `pmsMasterApi.sites` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):115 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):69; [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):300 |
| API014 / A01 | `pmsMasterApi.createSite` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):118 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):124 |
| API015 / A01 | `pmsMasterApi.updateSite` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):123 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):134 |
| API016 / A01 | `pmsMasterApi.deactivateSite` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):131 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):146 |
| API017 / A01 | `pmsMasterApi.systemCatalogs` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):136 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):78; [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):305 |
| API018 / A01 | `pmsMasterApi.createSystemCatalog` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):141 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):158 |
| API019 / A01 | `pmsMasterApi.updateSystemCatalog` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):148 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):168 |
| API020 / A01 | `pmsMasterApi.deactivateSystemCatalog` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):159 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):177 |
| API021 / A01 | `pmsMasterApi.systemInstances` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):166 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):87; [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):310 |
| API022 / A01 | `pmsMasterApi.createSystemInstance` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):171 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):186 |
| API023 / A01 | `pmsMasterApi.updateSystemInstance` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):181 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):196 |
| API024 / A01 | `pmsMasterApi.deactivateSystemInstance` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):192 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):205 |
| API025 / A01 | `pmsMasterApi.integrations` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):199 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):96 |
| API026 / A01 | `pmsMasterApi.createIntegration` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):204 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):214 |
| API027 / A01 | `pmsMasterApi.updateIntegration` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):214 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):224 |
| API028 / A01 | `pmsMasterApi.deactivateIntegration` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):225 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):233 |
| API029 / A01 | `pmsMasterApi.importMaster` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):232 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):242 |
| API030 / A01 | `pmsMasterApi.importProfiles` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):239 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):105 |
| API031 / A01 | `pmsMasterApi.createImportProfile` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):249 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):255 |
| API032 / A01 | `pmsMasterApi.importProfileHistory` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):259 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):114 |
| API033 / A01 | `pmsMasterApi.updateImportProfile` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):268 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):267 |
| API034 / A01 | `pmsMasterApi.restoreImportProfile` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):279 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):279 |
| API035 / A01 | `pmsMasterApi.deactivateImportProfile` [lib/api/endpoints/master.ts](<../../../apps/web/pms/src/lib/api/endpoints/master.ts>):290 | [hooks/queries/usePmsMaster.ts](<../../../apps/web/pms/src/hooks/queries/usePmsMaster.ts>):291 |
| API036 / X01 | `menusApi.getMyMenus` [lib/api/endpoints/menus.ts](<../../../apps/web/pms/src/lib/api/endpoints/menus.ts>):42 | [hooks/queries/useMenus.ts](<../../../apps/web/pms/src/hooks/queries/useMenus.ts>):25; [stores/access.store.ts](<../../../apps/web/pms/src/stores/access.store.ts>):42 |
| API037 / X01 | `menusApi.addFavorite` [lib/api/endpoints/menus.ts](<../../../apps/web/pms/src/lib/api/endpoints/menus.ts>):50 | [hooks/queries/useMenus.ts](<../../../apps/web/pms/src/hooks/queries/useMenus.ts>):38; [stores/menu.store.ts](<../../../apps/web/pms/src/stores/menu.store.ts>):164 |
| API038 / X01 | `menusApi.removeFavorite` [lib/api/endpoints/menus.ts](<../../../apps/web/pms/src/lib/api/endpoints/menus.ts>):58 | [hooks/queries/useMenus.ts](<../../../apps/web/pms/src/hooks/queries/useMenus.ts>):52; [stores/menu.store.ts](<../../../apps/web/pms/src/stores/menu.store.ts>):180 |
| API039 / A04 | `menusAdminApi.list` [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>):67 | [hooks/queries/useMenuAdmin.ts](<../../../apps/web/pms/src/hooks/queries/useMenuAdmin.ts>):15 |
| API040 / A04 | `menusAdminApi.getOne` [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>):73 | **직접 참조 없음 — B02 확인** |
| API041 / A04 | `menusAdminApi.create` [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>):79 | [hooks/queries/useMenuAdmin.ts](<../../../apps/web/pms/src/hooks/queries/useMenuAdmin.ts>):23 |
| API042 / A04 | `menusAdminApi.update` [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>):85 | [hooks/queries/useMenuAdmin.ts](<../../../apps/web/pms/src/hooks/queries/useMenuAdmin.ts>):34 |
| API043 / A04 | `menusAdminApi.deactivate` [lib/api/endpoints/menusAdmin.ts](<../../../apps/web/pms/src/lib/api/endpoints/menusAdmin.ts>):91 | [hooks/queries/useMenuAdmin.ts](<../../../apps/web/pms/src/hooks/queries/useMenuAdmin.ts>):44 |
| API044 / O10/F16/X05 | `onboardingApi.businessOrganizations` [lib/api/endpoints/onboarding.ts](<../../../apps/web/pms/src/lib/api/endpoints/onboarding.ts>):7 | [hooks/queries/useBusinessOrganizations.ts](<../../../apps/web/pms/src/hooks/queries/useBusinessOrganizations.ts>):9 |
| API045 / O02/O06–O09/X02 | `projectsApi.list` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1130 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):137 |
| API046 / F01–F19/X02 | `projectsApi.getById` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1171 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):152 |
| API047 / F01–F20/X06 | `projectsApi.getAccess` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1179 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):168 |
| API048 / F02 | `projectsApi.getDashboardSummary` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1187 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):184 |
| API049 / O10 | `projectsApi.create` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1195 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):198 |
| API050 / F01/O10 | `projectsApi.update` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1203 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):214 |
| API051 / F01 | `projectsApi.delete` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1211 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):231 |
| API052 / F02/O10 | `projectsApi.upsertRequestDetail` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1218 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):246 |
| API053 / F02/O10 | `projectsApi.upsertProposalDetail` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1223 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):258 |
| API054 / F02/O10 | `projectsApi.upsertExecutionDetail` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1228 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):270 |
| API055 / F02/O10 | `projectsApi.upsertTransitionDetail` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1233 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):282 |
| API056 / F02/O10 | `projectsApi.getTransitionReadiness` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1240 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):295 |
| API057 / F02/O10 | `projectsApi.advanceStage` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1245 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):305 |
| API058 / F16 | `projectsApi.getHandoffs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1252 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):320 |
| API059 / F16 | `projectsApi.createHandoff` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1257 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):330 |
| API060 / F16 | `projectsApi.updateHandoff` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1265 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):350 |
| API061 / F16 | `projectsApi.getContracts` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1277 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):362 |
| API062 / F16 | `projectsApi.applyBmsContractHandoffSnapshot` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1282 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):377 |
| API063 / F03 | `projectsApi.getMembers` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1295 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):410; [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):417 |
| API064 / F03 | `projectsApi.getMemberUserLookup` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1300 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):430 |
| API065 / F03 | `projectsApi.addMember` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1311 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):562 |
| API066 / F03 | `projectsApi.updateMember` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1316 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):576 |
| API067 / F03 | `projectsApi.removeMember` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1321 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):590 |
| API068 / F01 | `projectsApi.getProjectOrgs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1328 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):440 |
| API069 / F01 | `projectsApi.getProjectOrgLookup` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1335 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):456 |
| API070 / F01 | `projectsApi.createProjectOrg` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1346 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):476 |
| API071 / F01 | `projectsApi.updateProjectOrg` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1357 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):507 |
| API072 / F01 | `projectsApi.removeProjectOrg` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1370 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):495 |
| API073 / F01 | `projectsApi.getProjectRelations` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1383 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):466 |
| API074 / F01 | `projectsApi.createProjectRelation` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1390 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):521 |
| API075 / F01 | `projectsApi.removeProjectRelation` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1401 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):545 |
| API076 / F07 | `projectsApi.getObjectives` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1414 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):609 |
| API077 / F07 | `projectsApi.createObjective` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1419 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):619 |
| API078 / F07 | `projectsApi.updateObjective` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1424 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):639 |
| API079 / F07 | `projectsApi.deleteObjective` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1436 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):652 |
| API080 / F05 | `projectsApi.getWbs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1443 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):668 |
| API081 / F05 | `projectsApi.createWbs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1448 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):678 |
| API082 / F05 | `projectsApi.updateWbs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1453 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):697 |
| API083 / F05 | `projectsApi.deleteWbs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1462 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):709 |
| API084 / F04 | `projectsApi.getTasks` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1469 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):730 |
| API085 / F06 | `projectsApi.getTaskEffortLogs` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1474 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):739 |
| API086 / F06 | `projectsApi.createTaskEffortLog` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1481 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):766 |
| API087 / F06 | `projectsApi.updateTaskEffortLog` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1492 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):787 |
| API088 / F06 | `projectsApi.deleteTaskEffortLog` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1504 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):806 |
| API089 / F04 | `projectsApi.createTask` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1514 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):749 |
| API090 / F04 | `projectsApi.updateTask` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1519 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):820 |
| API091 / F04 | `projectsApi.deleteTask` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1524 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):832 |
| API092 / F08 | `projectsApi.getMilestones` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1531 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):849 |
| API093 / F08 | `projectsApi.createMilestone` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1536 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):859 |
| API094 / F08 | `projectsApi.updateMilestone` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1541 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):871 |
| API095 / F08 | `projectsApi.deleteMilestone` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1546 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):883 |
| API096 / F20 | `projectsApi.getLegacyIssueArchive` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1553 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):899 |
| API097 / F20 | `projectsApi.restoreLegacyIssueArchive` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1555 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):904 |
| API098 / F20 | `projectsApi.getIssues` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1558 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):911 |
| API099 / F20 | `projectsApi.getIssueCleanupSummary` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1563 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):920 |
| API100 / F20 | `projectsApi.archiveTerminalIssues` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1570 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):987 |
| API101 / F20 | `projectsApi.canonicalizePendingIssues` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1577 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1000 |
| API102 / F20 | `projectsApi.updateIssue` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1584 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):930 |
| API103 / F20 | `projectsApi.deleteIssue` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1589 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):974 |
| API104 / F09/F17 | `projectsApi.getControlIssues` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1596 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1021 |
| API105 / F09/F17 | `projectsApi.createProjectIssue` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1603 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1031 |
| API106 / F09/F17 | `projectsApi.updateProjectIssue` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1614 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1051 |
| API107 / F09/F17 | `projectsApi.deleteProjectIssue` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1626 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1064 |
| API108 / F10 | `projectsApi.getRequirements` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1638 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1080 |
| API109 / F10 | `projectsApi.createRequirement` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1645 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1090 |
| API110 / F10 | `projectsApi.updateRequirement` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1656 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1109 |
| API111 / F10 | `projectsApi.deleteRequirement` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1668 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1121 |
| API112 / F11 | `projectsApi.getRisks` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1677 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1136 |
| API113 / F11 | `projectsApi.createRisk` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1684 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1146 |
| API114 / F11 | `projectsApi.updateRisk` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1695 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1158 |
| API115 / F11 | `projectsApi.deleteRisk` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1707 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1170 |
| API116 / F12 | `projectsApi.getChangeRequests` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1716 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1185 |
| API117 / F12 | `projectsApi.createChangeRequest` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1723 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1195 |
| API118 / F12 | `projectsApi.updateChangeRequest` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1734 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1214 |
| API119 / F12 | `projectsApi.deleteChangeRequest` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1746 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1226 |
| API120 / F13/F18/F19 | `projectsApi.getEvents` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1758 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1241 |
| API121 / F13/F18/F19 | `projectsApi.createEvent` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1765 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1251 |
| API122 / F18 | `projectsApi.createReportReservations` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1776 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1263 |
| API123 / F13/F18/F19 | `projectsApi.updateEvent` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1781 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1276 |
| API124 / F13/F18/F19 | `projectsApi.deleteEvent` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1793 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1319 |
| API125 / F14/A02 | `projectsApi.getDeliverables` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1802 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1337 |
| API126 / F14/A02 | `projectsApi.upsertDeliverable` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1809 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1347 |
| API127 / F14/A02 | `projectsApi.applyDeliverableTemplate` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1814 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1361 |
| API128 / F14/A02 | `projectsApi.getDeliverableTemplateGroups` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1819 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1374 |
| API129 / F14/A02 | `projectsApi.upsertDeliverableTemplateGroup` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1824 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1384 |
| API130 / F14/A02 | `projectsApi.updateDeliverableSubmission` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1829 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1393 |
| API131 / F14/A02 | `projectsApi.replaceDeliverableApprovalRoute` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1834 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1416 |
| API132 / F14/A02 | `projectsApi.decideDeliverableApprovalStep` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1847 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1442 |
| API133 / F14/A02 | `projectsApi.deleteDeliverable` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1861 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1457 |
| API134 / F15/A02 | `projectsApi.getCloseConditions` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1868 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1477 |
| API135 / F15/A02 | `projectsApi.upsertCloseCondition` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1875 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1487 |
| API136 / F15/A02 | `projectsApi.applyCloseConditionTemplate` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1880 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1501 |
| API137 / F15/A02 | `projectsApi.getCloseConditionTemplateGroups` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1885 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1514 |
| API138 / F15/A02 | `projectsApi.upsertCloseConditionTemplateGroup` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1890 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1524 |
| API139 / F15/A02 | `projectsApi.toggleCloseCondition` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1895 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1533 |
| API140 / F15/A02 | `projectsApi.replaceCloseConditionApprovalRoute` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1900 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1556 |
| API141 / F15/A02 | `projectsApi.decideCloseConditionApprovalStep` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1913 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1582 |
| API142 / F15/A02 | `projectsApi.deleteCloseCondition` [lib/api/endpoints/projects.ts](<../../../apps/web/pms/src/lib/api/endpoints/projects.ts>):1927 | [hooks/queries/useProjects.ts](<../../../apps/web/pms/src/hooks/queries/useProjects.ts>):1597 |
| API143 / A05 | `rolesApi.list` [lib/api/endpoints/roles.ts](<../../../apps/web/pms/src/lib/api/endpoints/roles.ts>):48 | [hooks/queries/useRoles.ts](<../../../apps/web/pms/src/hooks/queries/useRoles.ts>):17 |
| API144 / A05 | `rolesApi.getMenuPermissions` [lib/api/endpoints/roles.ts](<../../../apps/web/pms/src/lib/api/endpoints/roles.ts>):54 | [hooks/queries/useRoles.ts](<../../../apps/web/pms/src/hooks/queries/useRoles.ts>):25 |
| API145 / A05 | `rolesApi.updateMenuPermissions` [lib/api/endpoints/roles.ts](<../../../apps/web/pms/src/lib/api/endpoints/roles.ts>):64 | [hooks/queries/useRoles.ts](<../../../apps/web/pms/src/hooks/queries/useRoles.ts>):40 |
| API146 / A06/F04 | `pmsSettingsApi.read` [lib/api/endpoints/settings.ts](<../../../apps/web/pms/src/lib/api/endpoints/settings.ts>):6 | [hooks/queries/usePmsSettings.ts](<../../../apps/web/pms/src/hooks/queries/usePmsSettings.ts>):12 |
| API147 / A06/F04 | `pmsSettingsApi.update` [lib/api/endpoints/settings.ts](<../../../apps/web/pms/src/lib/api/endpoints/settings.ts>):7 | [hooks/queries/usePmsSettings.ts](<../../../apps/web/pms/src/hooks/queries/usePmsSettings.ts>):25 |
| API148 / A06/F04 | `pmsSettingsApi.assignees` [lib/api/endpoints/settings.ts](<../../../apps/web/pms/src/lib/api/endpoints/settings.ts>):10 | [hooks/queries/usePmsSettings.ts](<../../../apps/web/pms/src/hooks/queries/usePmsSettings.ts>):37 |
| API149 / A02 | `pmsTemplatesApi.deliverableGroups` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):102 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):30 |
| API150 / A02 | `pmsTemplatesApi.saveDeliverableGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):109 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):48 |
| API151 / A02 | `pmsTemplatesApi.deliverableGroupHistory` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):119 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):38 |
| API152 / A02 | `pmsTemplatesApi.updateDeliverableApproval` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):126 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):63 |
| API153 / A02 | `pmsTemplatesApi.restoreDeliverableGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):137 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):73 |
| API154 / A02 | `pmsTemplatesApi.deactivateDeliverableGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):147 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):82 |
| API155 / A02 | `pmsTemplatesApi.closeConditionGroups` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):154 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):90 |
| API156 / A02 | `pmsTemplatesApi.saveCloseConditionGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):161 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):108 |
| API157 / A02 | `pmsTemplatesApi.closeConditionGroupHistory` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):171 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):98 |
| API158 / A02 | `pmsTemplatesApi.updateCloseConditionApproval` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):178 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):123 |
| API159 / A02 | `pmsTemplatesApi.restoreCloseConditionGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):189 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):133 |
| API160 / A02 | `pmsTemplatesApi.deactivateCloseConditionGroup` [lib/api/endpoints/templates.ts](<../../../apps/web/pms/src/lib/api/endpoints/templates.ts>):199 | [hooks/queries/usePmsTemplates.ts](<../../../apps/web/pms/src/hooks/queries/usePmsTemplates.ts>):142 |

## 7. PMS 서버 HTTP 경로 선언 167개

base와 suffix는 데코레이터 소스 표현이며 `/api` 같은 전역 prefix는 표시하지 않는다. PMS 밖 공통 인증/조직/코드/검색/알림 및 BMS 경로는 8절과 본대장 X04–X07에서 별도 다룬다. 아래 경로 모두가 PMS 화면 버튼을 필요로 하는 것은 아니다.

| ID / 담당 | 위치·메서드 | HTTP / base / suffix |
|---|---|---|
| SRV001 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):30 `findProjectIssues` | GET `'projects/:projectId/control'` / `'issues'` |
| SRV002 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):38 `createProjectIssue` | POST `'projects/:projectId/control'` / `'issues'` |
| SRV003 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):54 `updateProjectIssue` | PUT `'projects/:projectId/control'` / `'issues/:projectIssueId'` |
| SRV004 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):72 `removeProjectIssue` | DELETE `'projects/:projectId/control'` / `'issues/:projectIssueId'` |
| SRV005 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):86 `findRequirements` | GET `'projects/:projectId/control'` / `'requirements'` |
| SRV006 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):94 `createRequirement` | POST `'projects/:projectId/control'` / `'requirements'` |
| SRV007 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):105 `updateRequirement` | PUT `'projects/:projectId/control'` / `'requirements/:requirementId'` |
| SRV008 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):121 `removeRequirement` | DELETE `'projects/:projectId/control'` / `'requirements/:requirementId'` |
| SRV009 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):135 `findRisks` | GET `'projects/:projectId/control'` / `'risks'` |
| SRV010 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):143 `createRisk` | POST `'projects/:projectId/control'` / `'risks'` |
| SRV011 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):151 `updateRisk` | PUT `'projects/:projectId/control'` / `'risks/:riskId'` |
| SRV012 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):163 `removeRisk` | DELETE `'projects/:projectId/control'` / `'risks/:riskId'` |
| SRV013 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):171 `findChangeRequests` | GET `'projects/:projectId/control'` / `'changes'` |
| SRV014 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):179 `createChangeRequest` | POST `'projects/:projectId/control'` / `'changes'` |
| SRV015 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):190 `updateChangeRequest` | PUT `'projects/:projectId/control'` / `'changes/:changeRequestId'` |
| SRV016 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):206 `removeChangeRequest` | DELETE `'projects/:projectId/control'` / `'changes/:changeRequestId'` |
| SRV017 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):220 `findEvents` | GET `'projects/:projectId/control'` / `'events'` |
| SRV018 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):228 `createEvent` | POST `'projects/:projectId/control'` / `'events'` |
| SRV019 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):239 `runPmrPrrWorkflowRollover` | POST `'projects/:projectId/control'` / `'events/pmr-prr-rollover'` |
| SRV020 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):250 `createReportReservations` | POST `'projects/:projectId/control'` / `'events/report-reservations'` |
| SRV021 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):258 `updateEvent` | PUT `'projects/:projectId/control'` / `'events/:eventId'` |
| SRV022 / F09–F13/F17–F19 | [server/control/control.controller.ts](<../../../apps/server/src/modules/pms/control/control.controller.ts>):276 `removeEvent` | DELETE `'projects/:projectId/control'` / `'events/:eventId'` |
| SRV023 / O10/F01/A01/X05 | [server/customer/customer.controller.ts](<../../../apps/server/src/modules/pms/customer/customer.controller.ts>):17 `findAll` | GET `'customers'` / `(root)` |
| SRV024 / O10/F01/A01/X05 | [server/customer/customer.controller.ts](<../../../apps/server/src/modules/pms/customer/customer.controller.ts>):29 `findOne` | GET `'customers'` / `':id'` |
| SRV025 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):36 `findByProject` | GET `'projects/:projectId/close-conditions'` / `(root)` |
| SRV026 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):51 `applyTemplate` | POST `'projects/:projectId/close-conditions'` / `'template'` |
| SRV027 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):66 `findTemplateGroups` | GET `'projects/:projectId/close-conditions'` / `'templates'` |
| SRV028 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):78 `upsertTemplateGroup` | POST `'projects/:projectId/close-conditions'` / `'templates'` |
| SRV029 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):90 `upsert` | POST `'projects/:projectId/close-conditions'` / `(root)` |
| SRV030 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):102 `toggleCheck` | PATCH `'projects/:projectId/close-conditions'` / `':statusCode/:conditionCode/check'` |
| SRV031 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):126 `replaceApprovalRoute` | PUT `'projects/:projectId/close-conditions'` / `':statusCode/:conditionCode/approval-steps'` |
| SRV032 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):153 `decideApprovalStep` | PATCH `'projects/:projectId/close-conditions'` / `':statusCode/:conditionCode/approval-steps/:approvalStepId/decision'` |
| SRV033 / F15/A02 | [server/deliverable/close-condition.controller.ts](<../../../apps/server/src/modules/pms/deliverable/close-condition.controller.ts>):182 `remove` | DELETE `'projects/:projectId/close-conditions'` / `':statusCode/:conditionCode'` |
| SRV034 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):36 `findByProject` | GET `'projects/:projectId/deliverables'` / `(root)` |
| SRV035 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):51 `applyTemplate` | POST `'projects/:projectId/deliverables'` / `'template'` |
| SRV036 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):66 `findTemplateGroups` | GET `'projects/:projectId/deliverables'` / `'templates'` |
| SRV037 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):78 `upsertTemplateGroup` | POST `'projects/:projectId/deliverables'` / `'templates'` |
| SRV038 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):90 `upsert` | POST `'projects/:projectId/deliverables'` / `(root)` |
| SRV039 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):102 `updateSubmission` | PATCH `'projects/:projectId/deliverables'` / `':statusCode/:deliverableCode/submission'` |
| SRV040 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):126 `replaceApprovalRoute` | PUT `'projects/:projectId/deliverables'` / `':statusCode/:deliverableCode/approval-steps'` |
| SRV041 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):153 `decideApprovalStep` | PATCH `'projects/:projectId/deliverables'` / `':statusCode/:deliverableCode/approval-steps/:approvalStepId/decision'` |
| SRV042 / F14/A02 | [server/deliverable/deliverable.controller.ts](<../../../apps/server/src/modules/pms/deliverable/deliverable.controller.ts>):182 `remove` | DELETE `'projects/:projectId/deliverables'` / `':statusCode/:deliverableCode'` |
| SRV043 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):31 `findDeliverableGroups` | GET `'pms/template-groups'` / `'deliverables'` |
| SRV044 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):38 `upsertDeliverableGroup` | POST `'pms/template-groups'` / `'deliverables'` |
| SRV045 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):45 `findDeliverableGroupHistory` | GET `'pms/template-groups'` / `'deliverables/:groupCode/history'` |
| SRV046 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):52 `updateDeliverableGroupApproval` | PATCH `'pms/template-groups'` / `'deliverables/:groupCode/approval'` |
| SRV047 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):68 `restoreDeliverableGroup` | POST `'pms/template-groups'` / `'deliverables/:groupCode/restore/:historySeq'` |
| SRV048 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):78 `deactivateDeliverableGroup` | DELETE `'pms/template-groups'` / `'deliverables/:groupCode'` |
| SRV049 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):86 `findCloseConditionGroups` | GET `'pms/template-groups'` / `'close-conditions'` |
| SRV050 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):93 `upsertCloseConditionGroup` | POST `'pms/template-groups'` / `'close-conditions'` |
| SRV051 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):100 `findCloseConditionGroupHistory` | GET `'pms/template-groups'` / `'close-conditions/:groupCode/history'` |
| SRV052 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):107 `updateCloseConditionGroupApproval` | PATCH `'pms/template-groups'` / `'close-conditions/:groupCode/approval'` |
| SRV053 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):123 `restoreCloseConditionGroup` | POST `'pms/template-groups'` / `'close-conditions/:groupCode/restore/:historySeq'` |
| SRV054 / A02 | [server/deliverable/template-admin.controller.ts](<../../../apps/server/src/modules/pms/deliverable/template-admin.controller.ts>):133 `deactivateCloseConditionGroup` | DELETE `'pms/template-groups'` / `'close-conditions/:groupCode'` |
| SRV055 / O01–O05 | [server/home/home.controller.ts](<../../../apps/server/src/modules/pms/home/home.controller.ts>):24 `getWorkQueue` | GET `'home'` / `'work-queue'` |
| SRV056 / O01–O05 | [server/home/home.controller.ts](<../../../apps/server/src/modules/pms/home/home.controller.ts>):32 `getSummary` | GET `'home'` / `'summary'` |
| SRV057 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):18 `findByProject` | GET `'projects/:projectId/issues'` / `(root)` |
| SRV058 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):30 `getCleanupSummary` | GET `'projects/:projectId/issues'` / `'cleanup-summary'` |
| SRV059 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):38 `archiveTerminalCleanupRows` | POST `'projects/:projectId/issues'` / `'cleanup-terminal/archive'` |
| SRV060 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):46 `canonicalizePendingCleanupRows` | POST `'projects/:projectId/issues'` / `'cleanup-pending/canonicalize'` |
| SRV061 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):54 `canonicalizeOne` | POST `'projects/:projectId/issues'` / `':id/canonicalize'` |
| SRV062 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):60 `findArchive` | GET `'projects/:projectId/issues'` / `'archive'` |
| SRV063 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):66 `restoreArchive` | POST `'projects/:projectId/issues'` / `'archive/:archiveId/restore'` |
| SRV064 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):72 `findOne` | GET `'projects/:projectId/issues'` / `':id'` |
| SRV065 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):80 `create` | POST `'projects/:projectId/issues'` / `(root)` |
| SRV066 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):90 `update` | PUT `'projects/:projectId/issues'` / `':id'` |
| SRV067 / F20/B02 | [server/issue/issue.controller.ts](<../../../apps/server/src/modules/pms/issue/issue.controller.ts>):98 `remove` | DELETE `'projects/:projectId/issues'` / `':id'` |
| SRV068 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):40 `getSummary` | GET `'master'` / `'summary'` |
| SRV069 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):48 `importMaster` | POST `'master'` / `'import'` |
| SRV070 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):60 `findImportProfiles` | GET `'master'` / `'import-profiles'` |
| SRV071 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):68 `findImportProfileHistory` | GET `'master'` / `'import-profiles/:profileId/history'` |
| SRV072 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):77 `createImportProfile` | POST `'master'` / `'import-profiles'` |
| SRV073 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):89 `updateImportProfile` | PUT `'master'` / `'import-profiles/:profileId'` |
| SRV074 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):105 `restoreImportProfile` | POST `'master'` / `'import-profiles/:profileId/restore'` |
| SRV075 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):124 `deactivateImportProfile` | DELETE `'master'` / `'import-profiles/:profileId'` |
| SRV076 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):137 `findSites` | GET `'master'` / `'sites'` |
| SRV077 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):146 `createSite` | POST `'master'` / `'sites'` |
| SRV078 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):158 `updateSite` | PUT `'master'` / `'sites/:siteId'` |
| SRV079 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):171 `deactivateSite` | DELETE `'master'` / `'sites/:siteId'` |
| SRV080 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):184 `findSystemCatalogs` | GET `'master'` / `'system-catalogs'` |
| SRV081 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):193 `createSystemCatalog` | POST `'master'` / `'system-catalogs'` |
| SRV082 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):205 `updateSystemCatalog` | PUT `'master'` / `'system-catalogs/:systemCatalogId'` |
| SRV083 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):221 `deactivateSystemCatalog` | DELETE `'master'` / `'system-catalogs/:systemCatalogId'` |
| SRV084 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):234 `findSystemInstances` | GET `'master'` / `'system-instances'` |
| SRV085 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):243 `createSystemInstance` | POST `'master'` / `'system-instances'` |
| SRV086 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):255 `updateSystemInstance` | PUT `'master'` / `'system-instances/:systemInstanceId'` |
| SRV087 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):271 `deactivateSystemInstance` | DELETE `'master'` / `'system-instances/:systemInstanceId'` |
| SRV088 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):284 `findIntegrations` | GET `'master'` / `'integrations'` |
| SRV089 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):293 `createIntegration` | POST `'master'` / `'integrations'` |
| SRV090 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):305 `updateIntegration` | PUT `'master'` / `'integrations/:integrationId'` |
| SRV091 / A01 | [server/master/master.controller.ts](<../../../apps/server/src/modules/pms/master/master.controller.ts>):321 `deactivateIntegration` | DELETE `'master'` / `'integrations/:integrationId'` |
| SRV092 / F03 | [server/member/member.controller.ts](<../../../apps/server/src/modules/pms/member/member.controller.ts>):24 `findByProject` | GET `'projects/:projectId/members'` / `(root)` |
| SRV093 / F03 | [server/member/member.controller.ts](<../../../apps/server/src/modules/pms/member/member.controller.ts>):36 `findUserLookup` | GET `'projects/:projectId/members'` / `'lookup'` |
| SRV094 / F03 | [server/member/member.controller.ts](<../../../apps/server/src/modules/pms/member/member.controller.ts>):48 `create` | POST `'projects/:projectId/members'` / `(root)` |
| SRV095 / F03 | [server/member/member.controller.ts](<../../../apps/server/src/modules/pms/member/member.controller.ts>):60 `update` | PUT `'projects/:projectId/members'` / `':userId/:roleCode'` |
| SRV096 / F03 | [server/member/member.controller.ts](<../../../apps/server/src/modules/pms/member/member.controller.ts>):77 `remove` | DELETE `'projects/:projectId/members'` / `':userId/:roleCode'` |
| SRV097 / A04 | [server/menu/menu-admin.controller.ts](<../../../apps/server/src/modules/pms/menu/menu-admin.controller.ts>):17 `findAll` | GET `'menus/admin'` / `(root)` |
| SRV098 / A04 | [server/menu/menu-admin.controller.ts](<../../../apps/server/src/modules/pms/menu/menu-admin.controller.ts>):24 `findOne` | GET `'menus/admin'` / `':id'` |
| SRV099 / A04 | [server/menu/menu-admin.controller.ts](<../../../apps/server/src/modules/pms/menu/menu-admin.controller.ts>):31 `create` | POST `'menus/admin'` / `(root)` |
| SRV100 / A04 | [server/menu/menu-admin.controller.ts](<../../../apps/server/src/modules/pms/menu/menu-admin.controller.ts>):38 `update` | PUT `'menus/admin'` / `':id'` |
| SRV101 / A04 | [server/menu/menu-admin.controller.ts](<../../../apps/server/src/modules/pms/menu/menu-admin.controller.ts>):45 `deactivate` | DELETE `'menus/admin'` / `':id'` |
| SRV102 / X01 | [server/menu/menu.controller.ts](<../../../apps/server/src/modules/pms/menu/menu.controller.ts>):24 `getMyMenu` | GET `"menus"` / `"my"` |
| SRV103 / X01 | [server/menu/menu.controller.ts](<../../../apps/server/src/modules/pms/menu/menu.controller.ts>):50 `addFavorite` | POST `"menus"` / `"favorites"` |
| SRV104 / X01 | [server/menu/menu.controller.ts](<../../../apps/server/src/modules/pms/menu/menu.controller.ts>):71 `removeFavorite` | DELETE `"menus"` / `"favorites/:menuId"` |
| SRV105 / A05 | [server/menu/role-permission.controller.ts](<../../../apps/server/src/modules/pms/menu/role-permission.controller.ts>):19 `getRoles` | GET `'roles'` / `(root)` |
| SRV106 / A05 | [server/menu/role-permission.controller.ts](<../../../apps/server/src/modules/pms/menu/role-permission.controller.ts>):26 `getRoleMenuPermissions` | GET `'roles'` / `':roleCode/menus'` |
| SRV107 / A05 | [server/menu/role-permission.controller.ts](<../../../apps/server/src/modules/pms/menu/role-permission.controller.ts>):34 `updateRoleMenuPermissions` | PUT `'roles'` / `':roleCode/menus'` |
| SRV108 / F01 | [server/project/project-org.controller.ts](<../../../apps/server/src/modules/pms/project/project-org.controller.ts>):35 `findByProject` | GET `'projects/:projectId/organizations'` / `(root)` |
| SRV109 / F01 | [server/project/project-org.controller.ts](<../../../apps/server/src/modules/pms/project/project-org.controller.ts>):47 `findOrganizationLookup` | GET `'projects/:projectId/organizations'` / `'lookup'` |
| SRV110 / F01 | [server/project/project-org.controller.ts](<../../../apps/server/src/modules/pms/project/project-org.controller.ts>):59 `create` | POST `'projects/:projectId/organizations'` / `(root)` |
| SRV111 / F01 | [server/project/project-org.controller.ts](<../../../apps/server/src/modules/pms/project/project-org.controller.ts>):71 `update` | PUT `'projects/:projectId/organizations'` / `':organizationId/:roleCode'` |
| SRV112 / F01 | [server/project/project-org.controller.ts](<../../../apps/server/src/modules/pms/project/project-org.controller.ts>):93 `remove` | DELETE `'projects/:projectId/organizations'` / `':organizationId/:roleCode'` |
| SRV113 / F01 | [server/project/project-relation.controller.ts](<../../../apps/server/src/modules/pms/project/project-relation.controller.ts>):26 `findByProject` | GET `'projects/:projectId/relations'` / `(root)` |
| SRV114 / F01 | [server/project/project-relation.controller.ts](<../../../apps/server/src/modules/pms/project/project-relation.controller.ts>):38 `create` | POST `'projects/:projectId/relations'` / `(root)` |
| SRV115 / F01 | [server/project/project-relation.controller.ts](<../../../apps/server/src/modules/pms/project/project-relation.controller.ts>):50 `remove` | DELETE `'projects/:projectId/relations'` / `':targetProjectId/:relationTypeCode'` |
| SRV116 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):56 `findAll` | GET `"projects"` / `(root)` |
| SRV117 / X04/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):87 `queueAiIndexBackfill` | POST `"projects"` / `"ai-index/backfill"` |
| SRV118 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):103 `getAccess` | GET `"projects"` / `":id/access"` |
| SRV119 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):119 `getDashboardSummary` | GET `"projects"` / `":id/dashboard/summary"` |
| SRV120 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):132 `findOne` | GET `"projects"` / `":id"` |
| SRV121 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):148 `create` | POST `"projects"` / `(root)` |
| SRV122 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):162 `update` | PUT `"projects"` / `":id"` |
| SRV123 / O02/O10/F01/X02/X06 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):182 `remove` | DELETE `"projects"` / `":id"` |
| SRV124 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):196 `upsertRequestDetail` | PUT `"projects"` / `":id/request-detail"` |
| SRV125 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):207 `upsertProposalDetail` | PUT `"projects"` / `":id/proposal-detail"` |
| SRV126 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):218 `upsertExecutionDetail` | PUT `"projects"` / `":id/execution-detail"` |
| SRV127 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):229 `upsertTransitionDetail` | PUT `"projects"` / `":id/transition-detail"` |
| SRV128 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):242 `getTransitionReadiness` | GET `"projects"` / `":id/transition-readiness"` |
| SRV129 / F02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):253 `advanceStage` | POST `"projects"` / `":id/advance-stage"` |
| SRV130 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):264 `listHandoffs` | GET `"projects"` / `":id/handoffs"` |
| SRV131 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):273 `createHandoff` | POST `"projects"` / `":id/handoffs"` |
| SRV132 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):290 `updateHandoff` | PUT `"projects"` / `":id/handoffs/:handoffId"` |
| SRV133 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):309 `listContracts` | GET `"projects"` / `":id/contracts"` |
| SRV134 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):318 `createContract` | POST `"projects"` / `":id/contracts"` |
| SRV135 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):327 `applyBmsContractHandoffSnapshot` | POST `"projects"` / `":id/contracts/bms-handoff-snapshot"` |
| SRV136 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):345 `updateContract` | PUT `"projects"` / `":id/contracts/:contractId"` |
| SRV137 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):362 `listContractPayments` | GET `"projects"` / `":id/contracts/:contractId/payments"` |
| SRV138 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):377 `createContractPayment` | POST `"projects"` / `":id/contracts/:contractId/payments"` |
| SRV139 / F16/B02 | [server/project/project.controller.ts](<../../../apps/server/src/modules/pms/project/project.controller.ts>):396 `updateContractPayment` | PUT `"projects"` / `":id/contracts/:contractId/payments/:paymentId"` |
| SRV140 / A06 | [server/settings/settings.controller.ts](<../../../apps/server/src/modules/pms/settings/settings.controller.ts>):30 `read` | GET `'pms/settings'` / `(root)` |
| SRV141 / A06 | [server/settings/settings.controller.ts](<../../../apps/server/src/modules/pms/settings/settings.controller.ts>):36 `update` | PATCH `'pms/settings'` / `(root)` |
| SRV142 / F08 | [server/task/milestone.controller.ts](<../../../apps/server/src/modules/pms/task/milestone.controller.ts>):18 `findByProject` | GET `'projects/:projectId/milestones'` / `(root)` |
| SRV143 / F08 | [server/task/milestone.controller.ts](<../../../apps/server/src/modules/pms/task/milestone.controller.ts>):26 `findOne` | GET `'projects/:projectId/milestones'` / `':id'` |
| SRV144 / F08 | [server/task/milestone.controller.ts](<../../../apps/server/src/modules/pms/task/milestone.controller.ts>):34 `create` | POST `'projects/:projectId/milestones'` / `(root)` |
| SRV145 / F08 | [server/task/milestone.controller.ts](<../../../apps/server/src/modules/pms/task/milestone.controller.ts>):42 `update` | PUT `'projects/:projectId/milestones'` / `':id'` |
| SRV146 / F08 | [server/task/milestone.controller.ts](<../../../apps/server/src/modules/pms/task/milestone.controller.ts>):50 `remove` | DELETE `'projects/:projectId/milestones'` / `':id'` |
| SRV147 / F07 | [server/task/objective.controller.ts](<../../../apps/server/src/modules/pms/task/objective.controller.ts>):18 `findByProject` | GET `'projects/:projectId/objectives'` / `(root)` |
| SRV148 / F07 | [server/task/objective.controller.ts](<../../../apps/server/src/modules/pms/task/objective.controller.ts>):26 `findOne` | GET `'projects/:projectId/objectives'` / `':id'` |
| SRV149 / F07 | [server/task/objective.controller.ts](<../../../apps/server/src/modules/pms/task/objective.controller.ts>):34 `create` | POST `'projects/:projectId/objectives'` / `(root)` |
| SRV150 / F07 | [server/task/objective.controller.ts](<../../../apps/server/src/modules/pms/task/objective.controller.ts>):42 `update` | PUT `'projects/:projectId/objectives'` / `':id'` |
| SRV151 / F07 | [server/task/objective.controller.ts](<../../../apps/server/src/modules/pms/task/objective.controller.ts>):54 `remove` | DELETE `'projects/:projectId/objectives'` / `':id'` |
| SRV152 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):25 `findByProject` | GET `'projects/:projectId/tasks'` / `(root)` |
| SRV153 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):33 `queueAiIndexBackfill` | POST `'projects/:projectId/tasks'` / `'ai-index/backfill'` |
| SRV154 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):44 `findEffortLogs` | GET `'projects/:projectId/tasks'` / `'effort-logs'` |
| SRV155 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):52 `createEffortLog` | POST `'projects/:projectId/tasks'` / `'effort-logs'` |
| SRV156 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):63 `updateEffortLog` | PUT `'projects/:projectId/tasks'` / `'effort-logs/:effortLogId'` |
| SRV157 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):79 `removeEffortLog` | DELETE `'projects/:projectId/tasks'` / `'effort-logs/:effortLogId'` |
| SRV158 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):90 `assignees` | GET `'projects/:projectId/tasks'` / `'assignees'` |
| SRV159 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):97 `findOne` | GET `'projects/:projectId/tasks'` / `':id'` |
| SRV160 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):105 `create` | POST `'projects/:projectId/tasks'` / `(root)` |
| SRV161 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):113 `update` | PUT `'projects/:projectId/tasks'` / `':id'` |
| SRV162 / F04/F06/B02 | [server/task/task.controller.ts](<../../../apps/server/src/modules/pms/task/task.controller.ts>):121 `remove` | DELETE `'projects/:projectId/tasks'` / `':id'` |
| SRV163 / F05 | [server/task/wbs.controller.ts](<../../../apps/server/src/modules/pms/task/wbs.controller.ts>):18 `findByProject` | GET `'projects/:projectId/wbs'` / `(root)` |
| SRV164 / F05 | [server/task/wbs.controller.ts](<../../../apps/server/src/modules/pms/task/wbs.controller.ts>):26 `findOne` | GET `'projects/:projectId/wbs'` / `':id'` |
| SRV165 / F05 | [server/task/wbs.controller.ts](<../../../apps/server/src/modules/pms/task/wbs.controller.ts>):34 `create` | POST `'projects/:projectId/wbs'` / `(root)` |
| SRV166 / F05 | [server/task/wbs.controller.ts](<../../../apps/server/src/modules/pms/task/wbs.controller.ts>):42 `update` | PUT `'projects/:projectId/wbs'` / `':id'` |
| SRV167 / F05 | [server/task/wbs.controller.ts](<../../../apps/server/src/modules/pms/task/wbs.controller.ts>):54 `remove` | DELETE `'projects/:projectId/wbs'` / `':id'` |

## 8. 공유/외부 소유 연결

| PMS 진입 | 공용·외부 소유 / 검수할 분기 |
|---|---|
| X04 프로필·개인 설정 | [packages/web-auth/src/user-surface.tsx](<../../../packages/web-auth/src/user-surface.tsx>): 프로필 조회/편집·게시물/소개·팔로우·반응·북마크·다른 사용자 프로필, 계정 이름/부서/직책/전화/이메일 저장, 표시 이름/이미지/소개/웹 링크 저장, 비밀번호 변경과 다른 세션 회수. 실제 노출·권한별 적용 분기는 공용 처리에서 검수 |
| X04 알림 | [components/layout/HeaderNotifications.tsx](<../../../apps/web/pms/src/components/layout/HeaderNotifications.tsx>): 앱별 필터, 읽음/미읽음/전체 읽음, 양쪽 더 보기, 대상 열기, SSE 재연결 |
| X04 검색 | [components/pages/search/GlobalSearchPage.tsx](<../../../apps/web/pms/src/components/pages/search/GlobalSearchPage.tsx>), [packages/web-shell/src/global-search.tsx](<../../../packages/web-shell/src/global-search.tsx>): 검색어/앱 조건·검색 결과/권한·더 보기·상세 및 sidecar, 공유 기본 기능 중 PMS 연결 여부. assistant 첨부 callback 등 미주입 선택 기능은 PMS 제공 기능으로 주장하지 않음 |
| X05 BMS/조직 | bmsHandoffApi·customersApi·onboardingApi: 계약 후보/preview/원본 이동, 고객/업무 조직 참조. 원장 변경 책임은 BMS/Admin |
| X07 인증/복구 | app(auth)/login, password-reset, recovery, middleware, auth/access store와 공용 web-auth. 로그인 옵션·재설정·세션/권한 실패·로그아웃·목적지 복원 |
| B02 예약·AI 운영 | PMS report rollover scheduler 및 project/task AI backfill 경로. 운영 자동화/관리 앱의 실제 진입·권한·결과와 대조 |

## 9. 정적 수집 한계와 재대조

1. 소스 파일 수, HTTP 경로 수, 메뉴 수, 업무 시나리오 수는 서로 다른 단위다. 같은 숫자로 맞추거나 통과율로 합산하지 않는다.
2. TSX 파일 전체 담당 분류와 API/서버 경로 전체 기록은 정적 누락을 줄이는 장치다. 동적 필드·기능 권한·실제 후보/대상·백엔드 장애는 실화면 검증이 필요하다.
3. 28개 팝업의 공용 확인/편집기 재사용, 인라인 폼, 관련 이동, 서버 전용 경로를 각각 업무 ID와 함께 판정한다.
4. 이번 수집에서는 DB/실제 사용자 데이터·브라우저 새 시나리오를 변경/실행하지 않았다. 구현 착수 시 소스/문서/메뉴와 원본 증거의 차이를 다시 확인한다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-20 | PMS 전체 TS/TSX·정적 메뉴/라우트·팝업·API·서버 경로를 개별 기록하고 업무 담당 ID 및 공용/외부 연결·미검증 한계 명시. |
