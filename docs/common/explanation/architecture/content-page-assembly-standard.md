---
title: Content Page Assembly Standard
owner: platform-team
status: active
lastReviewed: 2026-07-10
---

# Content Page Assembly Standard

이 문서는 SSOO content-area 안쪽에 렌더링되는 내부 페이지의 표준 조립 규칙을 정의한다. 앱 외곽 shell/frame 표준이 아니라, 열린 탭 안에서 보이는 페이지가 어떤 공용 재료와 recipe로 구성되어야 하는지를 다룬다.

## 결정 요약

- DMS 문서 페이지를 SSOO 내부 페이지 조립의 골든 이그잼플로 둔다.
- 최종 도메인 페이지는 각 도메인이 소유한다. 같은 최종 페이지가 여러 앱에서 재사용되기 전까지는 도메인 `pages/**`에 둔다.
- 페이지 template/recipe는 도메인 페이지보다 아래, `web-shell` primitive보다 위에 있는 공용 조합형이다. 도메인 로직 없이 slot을 열고 `web-shell` 재료를 조립하기만 한다면 `packages/web-shell`로 승격한다.
- `web-shell`은 page chrome, content surface, page tone/state, sub-content rail, sidecar, section shell, settings surface 같은 공용 재료와 기본 recipe를 소유한다.
- `web-ui`는 Tailwind preset과 Button/Badge/Card/Input/Table 같은 기본 UI primitive를 소유한다.
- 도메인 앱은 데이터 조회/저장, 권한, 도메인 action, body renderer, custom panel/content slot만 소유한다.

## 조립 계층

```text
apps/*/components/pages/{Feature}Page.tsx
  -> domain final assembly page
  -> data, permission, action, domain body/panel/custom slots

packages/web-shell/src/*PageTemplate*.tsx
  -> platform page recipe
  -> breadcrumb/header/main/sub-content/sidecar/bottom/state slots composition

packages/web-shell/src/page-*.tsx, settings-*.tsx, sectioned-shell.tsx
  -> platform page materials
  -> metrics, surface, section, navigation, panel, state primitives

packages/web-ui/src/*.tsx, packages/web-ui/tailwind-preset.cjs
  -> platform design system primitives
  -> semantic typography, spacing, radius, Button/Badge/Card/Input/Table
```

현재 `packages/web-shell/src/content-page-template.tsx`의 `SsooContentPageTemplate`이 이 구조의 정본 recipe다. DMS `apps/web/dms/src/components/templates/PageTemplate.tsx`는 DMS breadcrumb/header/icon/action adapter로만 유지한다.

## 골든 이그잼플

DMS `DocumentPage`가 표준 최종 형태다.

- `DocumentPage`는 문서 load/save/edit/ACL/collaboration/template/document-assist flow를 소유한다.
- `SsooContentPageTemplate`은 breadcrumb, header, main content slot, optional left/right sub-content slot, optional sidecar slot, optional bottom panel slot, state surface를 조립한다.
- `DocumentPanel`, viewer, editor, diff, inline compose surface는 DMS 도메인 slot이다.
- sidecar 내부의 key-value, chip, text, activity section은 가능한 한 `web-shell` panel section primitive를 사용한다.

이 기준을 만족하는 새 페이지는 도메인 page가 recipe slot에 데이터를 주입한다. recipe를 복사해서 앱별로 새 DOM/class 계층을 만들지 않는다.

## Web-shell 재료

이미 공용화된 재료:

- `SsooPageBreadcrumb`
- `SsooPageHeader`
- `SsooPageChromeStack`
- `SsooContentPageTemplate`
- `SSOO_PAGE_CHROME_METRICS`
- `SSOO_PAGE_CHROME_CLASSES`
- `SSOO_CONTENT_PAGE_METRICS`
- `SSOO_CONTENT_PAGE_TONE_CLASSES`
- `SsooPageIndexRail`
- `SsooSectionedShell`
- `SsooPanelFrame`
- `SsooCollapsibleSection`
- `SsooKeyValueSection`
- `SsooTextSection`
- `SsooChipListSection`
- `SsooActivityListSection`
- `SsooSettingsPage`
- `SsooSettingsSurface`
- `SsooSettingsMainPanel`
- `SsooSettingsBanner`
- `SsooSettingsPendingSummary`
- `SsooWorkspacePage`
- `SsooDataWorkspacePage`
- `SsooDataWorkspaceToolbar`
- `SsooDataWorkspaceContent`
- `SsooDataGrid`
- `SsooDataGridPagination`

Settings page recipe defaults are intentionally minimal: `SsooSettingsPage` does not synthesize a page title/description, and `SsooPageIndexRail` does not synthesize an `항목` header or item meta badges unless the consuming app explicitly opts in.

환경설정류 페이지는 `SsooSettingsPage`를 사용한다. 여기서 설정은 계정 설정, 개인 환경 설정, 시스템 설정, 정책 설정처럼 서비스를 이용하고 관리하기 위한 configuration surface를 뜻하며, 도메인 기능명이 설정인 일반 업무 화면까지 자동으로 포함하지 않는다.

일반 업무/데이터 작업 surface는 `SsooWorkspacePage`를 사용한다. 이 recipe는 breadcrumb, 제목·조건·본문의 공통 폭, 본문 스크롤과 빈 main slot을 소유한다. 도메인 앱은 main slot에 grid, form, chart, summary panel, preview 같은 실제 업무 컴포넌트를 주입한다.

PMS 요청 목록에서 검증한 업무 데이터 화면 패턴은 `SsooDataWorkspacePage`와 `SsooDataGrid`로 `web-shell`에 승격한다. `SsooDataWorkspacePage`는 `SsooWorkspacePage`를 소비하는 데이터 화면 preset이며, 목록 도메인 전용이 아니라 header 내부 action/filter controls, 접힘 필터, data content shell, pagination/second-grid 동작을 제공한다. grid가 기본 소비 형태지만 main slot에는 form, chart, summary panel 같은 데이터 표현 컴포넌트를 주입할 수 있다.

데이터 워크스페이스의 action/filter controls는 page header chrome의 일부다. `contentWidth`는 제목·검색 조건·본문의 공통 프레임에 적용한다. 기본은 기존 `platform`(본문 최대1325px)이며 `standard`는975px, `fluid`는 비교형 화면의 명시적 선택이다. 모든 preset에서 전체 프레임에 같은 정책을 적용하고 외곽 패딩16px를 한 번만 둔다. 공용화 보정을 이유로 기본값을 `fluid`로 바꾸지 않는다. `scrollBody`는 스크롤만 결정하고 테두리·패딩을 추가하지 않는다. 본문 표면은 grid/section이 소유한다.

### Admin 공통 관리 적용

[운영 사용성 개선](2026-11-06-admin-operating-ux.md)은 같은 recipe의 opt-in `compact`와 DataGrid `mobileSummaryColumns`를 사용한다. `compact` 화면의 설명은 ‘사용 안내’로 보존하며 색인은 가로 배치한다. 헤더의 `compact`와 본문 높이는 독립 계약이다. 독립 데이터 화면은 행 수와 무관하게 남은 높이를 사용하고, 내장 요약 표에만 `fitContent`를 명시한다. 모바일 요약은 앱이 지정한 열과 작업을 우선 노출하고 나머지 열은 상세 정보에 보존한다. 별도 모바일 업무 로직이나 화면별 recipe를 복제하지 않는다.

[17개 프로그램 전수 적용표](2026-11-05-admin-page-templates.md)를 기준으로 일반 운영과 설정을 구분한다. `SsooWorkspacePage`의 선택적 `title`/`description`/`headerActions`는 공용 `SsooPageHeader`로 조립하고, `index`는 `SsooPageIndexRail`, `scrollBody`는 업무 본문 내부 스크롤을 사용한다. 데이터 preset도 같은 제목 계약을 따르며 `filterSlot`에 도메인 조건, `statusSlot`에 조회 안내를 주입한다. `SsooDataGrid`의 opt-in `fitViewport`는 화면 높이에 맞춘 행 스크롤과 열 최소 폭을 보존한다. 기존 소비처의 기본 동작은 유지한다.

### 2026-11-20 Admin 템플릿 경계 강화

- 업무·설정·프로필의 외곽 프레임은 `platformContentWidthPx`(1325px)와 좌우16px를 함께 사용한다. 설정 색인 유무로 전체 폭을 바꾸지 않는다. 975px는 문서형 본문 기준이며 설정·프로필의 내부 폭 제한으로 재사용하지 않는다.
- 설정 surface는 스크롤과 구역 간격만 소유한다. 본문 패널 테두리/패딩은 `SsooWorkspaceSection surface="panel"`이 한 번 적용한다. 접힘 패널은 `SsooWorkspaceDisclosure`를 사용한다.
- 카드형 목록은 `SsooWorkspaceCollection`이 조건, 오류·재조회, 로딩, 빈 상태·복구, 레코드 간격, 건수·페이지 이동을 함께 소유한다. Approvals/RequestHistory/MyOrganizations/MyServices가 소비하며 데이터/필터 상태/승인·취소·신청은 소유 화면에 남는다. 페이지 번호·건수를 화면이 중복 렌더하지 않는다.
- `verify:admin-template`는 Admin의 import 별칭/namespace를 해석해 recipe 스타일/폭 재정의·spread, 외부 폭/패딩 래퍼, 패널 surface 재생성, 단독 pagination 소비를 차단한다. 입력 필드·도메인 상세 내부 배치는 허용한다. 루트·Admin 개별/Docker build와 frame 검사에 연결하며 공용 설정 폭/중첩 패딩 회귀도 검사한다. 이 검사는 모든 동적 CSS나 UX를 증명하지 않으며 실제 브라우저 검수가 별도로 필요하다.
- 공용 Workspace API의 기존 override 인자는 다른 앱 호환을 위해 남아 있다. 이번 강제 소비 범위는 Admin이며 다른 앱의 도메인 화면 마이그레이션 완료를 의미하지 않는다.

### 2026-11-19 공용 구조 우선 적용

- 폭의 최종 소유자는 `SsooPageChromeStack`이다. `SsooContentPageTemplate.frameWidth`는 `standard`/`platform`/`fluid` preset을 해석하고 workspace가 이를 소비한다. sidecar 없는 설정·프로필의 제한 폭도 breadcrumb·header·body 공통 프레임에 적용한다. 설정 본문만 따로 중앙 정렬하는 추가 패딩을 두지 않는다.

- `SsooDataGrid`가 목록의 테두리·도구·행 영역·페이지와 필터 입력줄 상태를 소유한다. 열 필터 기능과 입력줄 노출을 구분해 기본 접힘으로 제공하며, 활성 조건·초기화는 접힌 상태에도 남는다.
- `SsooGridColumnDef.actions`의 `single`/`group`이 작업 열의 공용 폭을 선택한다. Admin은 임의 작업 폭·고정 폭/resize 차단 대신 이 계약을 소비한다. `SsooGridActions`에 화면별 grid/flex 배치를 다시 붙이지 않는다.
- 카드 전환은 모바일 viewport와 실제 목록 가용 폭을 함께 따른다. 사이드바를 펼쳐 본문이 좁아진 경우에도 같은 공용 판단을 적용하며, 카드의 데이터·주 작업은 기존 열 renderer를 재사용한다.
- 독립 데이터 화면은 DataWorkspace가 남은 높이를 분배하고 grid fill이 행 스크롤을 소유한다. Section의 workspace 배치와 Results 슬롯은 사용자 정의 본문의 중간 구역에도 같은 높이를 전달한다. 빈 결과·소량 결과에서도 결과 영역과 페이지 이동 위치를 유지한다. 내장 요약 표의 content/bounded는 내용 높이를 사용하며 독립 목록의 기본값이 아니다. 최소 작업 영역과 제어부가 짧은 화면을 초과할 때만 바깥 본문을 스크롤할 수 있다. 빈 status slot은 간격을 만들지 않는다.
- `SsooWorkspaceSection`은 제목·설명·작업·본문 구역, `SsooWorkspaceSummary`는 반응형 지표 목록을 소유한다. Admin 홈·권한 명세·메일·AI·원본 사용자 보기에서 로컬 요약 카드와 중첩 목록 패딩을 대체한다. API·권한·업무 동작을 공용부에 넣지 않는다.
- `verify-grid-presentation`은 Admin 작업 열의 공용 계약과 공용 작업/요약/구역 배치 우회를 검사한다. 정적 검사는 실제 브라우저 사용성 검증을 대체하지 않는다.

### 2026-11-23 본문 경계와 스크롤 소유권

- 외곽 프레임 일치와 본문 일치는 별도 검증한다. 폼형 주 본문은 `SsooWorkspaceSection layout="scroll"`이 외곽·제목·선택적 하단을 고정하고 내부 본문만 스크롤한다. `SettingsMainPanel`과 중간 Section workspace는 이 구역까지 남은 높이를 전달한다. 페이지별 height/overflow 재정의를 두지 않는다.
- 현재 상태 요약과 신청 내역이 함께 있는 화면은 요약 content, 주 신청 내역 workspace로 역할을 명시한다. Admin Collection의 viewport 생략과 페이지 바로 아래 raw hidden view wrapper는 경계 검사에서 실패한다.
- 모든 운영 보기의 본문 역할은 `scripts/qa/admin-body-contracts.json`에 명시한다. primary가 없으면 검사를 건너뛰지 않고 실패한다. overview와 검색의 고유 배치는 사유를 기록하고 별도 계약을 검사한다. [2026-11-23 전수 재검수](2026-11-23-admin-body-boundary-audit.md)를 참조한다.

## Web-ui 재료

이미 공용화된 재료:

- `@ssoo/web-ui/tailwind-preset`
- `Button`
- `Badge`
- `Card`
- `Input`
- `NativeSelect`
- `Table`
- `Textarea`

내부 페이지는 이 기본 primitive를 직접 소비하거나, 기존 앱 import 호환이 필요하면 앱 local `components/ui/*` thin re-export를 통해 소비한다. 새 페이지에서 같은 primitive를 앱 로컬에 다시 구현하면 공용화 누수로 본다.

현재 하드 게이트 대상은 `apps/web`, `packages/web-shell`, `packages/web-auth`의 TSX surface 전체다.

위 경로에서는 원시 `button/input/textarea/select/table/thead/tbody/tfoot/tr/th/td`를 직접 렌더링하지 않고 `@ssoo/web-ui` primitive 또는 앱 thin adapter를 소비한다. 상태 토큰/칩은 Badge를 사용한다. `verify:ui-consumption`이 이 기준을 오류로 검증한다.

전역 디자인 경험 표준은 공유 패키지 소비 여부만으로 완료되지 않는다. app `globals.css`, 공용 원자 UI/페이지 템플릿/auth surface와 각 도메인 앱의 `components/templates`, `components/common/{page,datagrid,form}`, DMS settings surface처럼 반복 사용되는 로컬 표준 surface, 그리고 `apps/web/*/src/components/pages/**` 최종 페이지 내부까지 모두 플랫폼 표준 대상이다. 이 계층은 도메인 데이터/action/slot adapter만 소유하고, font/theme token, Tailwind theme recipe, raw Tailwind 색상/arbitrary/hex visual token을 재정의하지 않는다. raw `white`/`black`도 semantic surface, primary foreground, foreground token으로 표현해야 한다. `verify:ui-style-boundary`가 이 기준을 `build`, `codex:preflight`, `codex:push-guard`에서 실패 처리한다.

승격 대상 재료:

- settings field/card primitives: 여러 앱에서 structured settings field를 공유하기 시작하는 시점에 승격

## Recipe 승격 기준

아래 조건을 모두 만족하면 recipe는 `web-shell`로 올린다.

- 도메인 API, store, route path parser, permission check를 import하지 않는다.
- body/sidecar/header action/breadcrumb item/sub-content/bottom-panel item을 slot 또는 data prop으로만 받는다.
- layout metric, surface class, panel toggle, loading/error/empty surface처럼 페이지 구조 반복을 소유한다.
- 앱별 visual override 없이 theme token과 semantic utility만 사용한다.
- danger/warning/success 같은 상태 표현은 raw red/amber/emerald 계열 class가 아니라 `ssoo-tone-*` semantic utility 또는 `@ssoo/web-ui` primitive variant로 표현한다.
- DMS 외 페이지가 같은 구조를 재사용할 수 있다.

아래 조건 중 하나라도 해당하면 도메인에 남긴다.

- 문서, 프로젝트, 고객, 게시글처럼 특정 도메인 명사를 직접 알고 있다.
- 특정 API 응답, Zustand store, 권한 capability를 직접 읽는다.
- renderer/editor/viewer처럼 도메인 콘텐츠 해석을 수행한다.
- 한 앱에서만 의미 있는 custom slot 구현이다.

## 스타일 책임

`web-shell` 책임:

- page chrome 높이, gap, padding, min-height
- content page slot의 폭, gap, padding, border, background, radius, overflow
- constrained content surface의 문서형 최대 폭과 가운데 정렬
- page tone/background와 loading/error/empty/denied state surface
- 문서형 main content 기본 폭 975px; 업무·설정·프로필 외곽 프레임1325px
- left/right sub-content rail 기본 폭 340px
- sidecar 기본 폭 340px
- settings/page index rail의 header, item, meta chip 표현
- sidecar lane/toggle/overlay 상태
- bottom panel 높이와 접힘/펼침 frame
- section shell의 toolbar/body/footer frame
- settings surface, banner, pending summary, view-mode tabs
- page loading/error/empty state surface

도메인 책임:

- 문서 prose, editor, diff, viewer 본문 스타일
- 도메인 form field의 의미와 validation copy
- 도메인 custom slot의 데이터 배치
- 도메인 아이콘 선택과 action handler
- API/runtime/권한 상태에 따른 표시 여부

도메인이 소유하는 최종 페이지 내부라도 raw Tailwind 색상, arbitrary typography, hex 색상을 직접 선언하지 않는다. 필요한 강조/상태/중립 표현은 `@ssoo/web-ui` Tailwind preset의 semantic token, `ssoo-tone-*` utility, 또는 새 플랫폼 token으로 추가한 뒤 소비한다.

SSOO 커스텀 typography token은 color token과 같이 쓰이는 것이 기본이다. `cn()` 병합은 `@ssoo/web-ui` 정본을 재사용하며, DMS 문서 페이지 header action의 현재 36px control rhythm과 13px medium action label은 Button `pageAction` 역할 size 기준선으로 둔다. page header/data workspace/settings header action은 사용처 className에서 height/spacing/typography를 다시 조합하지 않는다.

page tone과 state surface는 `SsooContentPageTemplate`의 `pageTone` 의미 prop과 `ssoo-content-page-tone-*`/`ssoo-content-page-state-tone-*` CSS 클래스가 정본이다. `bg-ssoo-content-bg/30`, `bg-ssoo-primary/15`, `text-ssoo-primary/70`처럼 CSS variable 색상에 Tailwind slash opacity를 직접 붙이는 방식은 빌드 CSS 생성이 보장되지 않으므로 page recipe 재료에서 금지한다.

앱 로컬에서 `rounded-*`, `border-*`, `bg-white`, `px-*`, `py-*`를 반복해 page recipe surface를 만들거나 `contentMaxWidth={null}` 같은 raw opt-out으로 표준 폭을 끄면 공용화 누수로 본다. full-width가 필요한 비교형 화면은 `pageVariant="fluid"`, main-only 자율 캔버스형 화면은 `pageVariant="canvas"` 같은 공용 recipe variant로 표현한다. 단, 도메인 콘텐츠 내부의 카드/행/본문 표현은 그 도메인에서 소유할 수 있다.

## Settings page 위치

Settings page는 문서 페이지와 같은 내부 페이지 조립 표준을 따른다. 다만 settings 자체가 골든 예제는 아니고, 문서 페이지 recipe 위에 settings 전용 재료를 얹는 파생 사례다.

- 완성 settings page recipe는 `packages/web-shell`의 `SsooSettingsPage`가 소유한다. 앱이나 도메인은 `PageTemplate` 복사본으로 설정 page chrome/index/body shell을 다시 조립하지 않는다.
- breadcrumb/header/main content slot은 `SsooSettingsPage`가 `SsooContentPageTemplate` 위에서 조립한다.
- `SsooSettingsPage`는 page title/description을 기본 생성하지 않는다. 앱/도메인이 명시적으로 전달한 header action과 breadcrumb만 page chrome에 배치한다.
- 설정 본문 내부 색인은 `leftSubContentSlot`으로 주입한다. 이는 접히는 보조 패널이 아니라 설정 본문을 탐색하기 위한 필수 sub-content rail이다.
- 색인 rail의 header/item/meta chip 표면은 `SsooSettingsPage` 내부의 `SsooPageIndexRail`을 사용하고, 도메인 settings page가 nav/button/chip class를 직접 소유하지 않는다.
- settings 본문 shell은 `SsooSettingsPage` 내부의 `SsooSettingsSurface`와 `SsooSettingsMainPanel`을 사용한다.
- 저장 예정 요약, 상태 banner, view-mode segmented control은 `SsooSettings*` primitive 또는 `SsooSettingsPage` slot으로 배치한다.
- 설정 schema, persistence API, 권한, validation, JSON/diff renderer, custom slot은 도메인이 소유한다.

## Framework gate

신규 내부 페이지는 아래 순서로 판단한다.

1. DMS 문서 페이지 골든 구조와 같은 recipe로 표현 가능한가?
2. 가능하면 `web-shell` recipe를 사용한다.
3. recipe에 필요한 neutral slot/material이 없으면 `web-shell`에 추가한다.
4. 도메인 의미가 있는 본문/패널/custom slot은 도메인에 둔다.
5. recipe 복사본을 앱 로컬에 만들려면 문서에 예외 사유와 제거 조건을 남긴다.
6. Button/Badge/Card/Input/NativeSelect/Table/Textarea 등 원자 UI가 필요한 화면이면 `@ssoo/web-ui` primitive 또는 앱 thin adapter를 사용하고, 필요한 primitive가 없으면 로컬 class recipe를 만들기 전에 `@ssoo/web-ui` inventory 원자로 추가한다.
7. 도메인 reusable surface와 최종 페이지 내부는 앱 globals/Tailwind/font/theme/visual token 재정의를 만들지 않는다. 필요한 표현 token은 `web-shell`/`web-ui`에 추가하고, 제어 가능한 third-party/editor/export renderer도 플랫폼 font token과 semantic color token을 소비한다.

## Typed route registry

content-area에 탭이 바인딩되는 경로는 앱 `ContentArea`에서 임의 `renderTab(): ReactNode`로 처리하지 않는다. 앱은 `SsooRegisteredMdiContentArea`에 `defineSsooMdiPageRegistry()`로 만든 route registry를 주입한다. `SsooMdiTabbedContentArea`는 `web-shell` 내부 구현이며 root public API로 앱에 노출하지 않는다. 앱 TS/TSX 소스는 `SsooMdiContentArea`, `SsooMdiContentPane`, `SsooMdiTabbedContentArea`를 직접 소비하지 않고, 저수준 MDI content primitive 우회는 `verify:ssoo-frame`에서 실패 처리한다.

route registry의 route는 `contentPage`만 사용한다.

- `contentPage`: 표준 내부 페이지 조립 대상. `SsooContentPageTemplate` 또는 이를 감싼 승인 domain/shared-surface/handoff adapter를 통해 breadcrumb/header/main/sub-content/sidecar/bottom/state 구조를 사용해야 한다.
- stale route redirect는 화면 recipe 예외가 아니라 `routeHandoffPage` adapter boundary를 통과하는 `contentPage`다.

`shellPage` route kind와 `ShellPageContainer`는 public page assembly contract가 아니다. main-only 화면은 별도 route kind를 만들지 않고 `SsooContentPageTemplate`의 `pageVariant="main-only"` 또는 `pageVariant="canvas"`로 표현한다. 공용 사용자 profile/settings surface도 `@ssoo/web-auth`의 `createSsooUserSurfaceRouteContentPageElement()`를 통해 `contentPage`로 등록한다. 이 route-level user-surface helper는 내부에서 `createSsooUserSurfaceContentPageElement()`와 `SsooUserSurfacePage`를 함께 소유하므로 앱 ContentArea가 `SsooUserSurfacePage`, profile tab path, page description, page tone을 직접 조립하지 않는다. 하위 content-page helper는 `createSsooSharedSurfaceContentPageElement()`를 감싸 `SsooContentPageTemplate`의 설정·프로필 platform 프레임 폭을 유지하고, 유저 표면 내부 카드가 실제 surface를 소유하도록 `contentSurface="plain"`을 고정하며, title/description/surfaceId/page tone을 중앙에서 결정한다. 사용자 프로필은 `pageTone="profile"`을 사용하고 계정 설정은 `pageTone="settings"`를 사용해 두 표면의 의미를 분리하되, 둘 다 플랫폼 content-page 배경 톤을 따른다. shared user profile/settings는 `mainContentLayout`, `mainContentMaxWidth`, `mainContentSurface` override로 표준을 끄지 않고, 내부 root도 `max-w-*`/`mx-auto`로 별도 page 폭을 재정의하지 않는다. page title, description, breadcrumb, header action은 shared-surface content page helper가 소유하므로 `SsooUserSurfacePage` 내부에서 `내 설정` 같은 page-level `h1`/description을 다시 렌더링하지 않는다. profile/settings의 저장/편집/취소 같은 page-level action은 `useSsooSharedSurfacePageHeaderActions()`로 shared header action bridge에 등록하며 본문 안에 별도 page action button을 렌더링하지 않는다. Admin/BMS/PMS/DMS/SNS는 canonical `/__user/profile/:userId`와 `/__user/settings` route-entry를 동일하게 허용해야 하며, App Router 물리 page를 만들지 않고 `SSOO_SHARED_USER_SURFACE_PATH_PREFIX` 기반 route-policy rewrite로 루트 셸을 렌더링한다. `@ssoo/web-auth` account center resolver의 기본 profile/settings href도 canonical `/__user/profile/me`, `/__user/settings`이고, legacy `/profile/*`, `/settings` 입력은 `normalizeSsooUserSurfaceRouteEntryPath()`/`parseSsooUserSurfaceRouteEntry()` shared helper boundary에서 canonical path로 정규화한다. legacy `/profile/*`, `/settings` direct entry redirect는 SNS compatibility boundary에 한정하며, Admin/BMS/PMS/DMS middleware는 `/settings` 같은 도메인 route를 공용 사용자 표면으로 가로채지 않는다. 각 앱 layout의 direct URL bootstrap도 `parseSsooUserSurfaceRouteEntry()`/`getSsooUserSurfaceTabId()`로 canonical user-surface MDI tab을 열어야 하며, 홈/도메인 local page tab을 active로 둔 채 ContentArea registry에 도달하게 해서는 안 된다. 실제 surface 렌더링은 browser URL의 canonical pathname을 읽은 ContentArea route registry가 맡는다.

`contentPage` route의 `render`는 임의 `ReactNode`를 반환하지 않는다. `SsooContentPageTemplate`을 직접 쓰는 page는 `createSsooContentPageTemplateElement()`를 반환하고, DMS처럼 도메인 breadcrumb/header adapter가 필요한 page는 `SSOO_CONTENT_PAGE_ADAPTER_NAMES`에 등록된 `adapterName`을 명시한 뒤 `createSsooContentPageAdapterElement()`를 반환한다. 이 helper가 반환하는 branded `SsooMdiContentPageElement`가 타입 계약이므로, 새 `contentPage`는 공용 recipe 또는 승인된 domain adapter boundary를 통과하지 않으면 빌드되지 않아야 한다.

DMS 기준 분류:

- 문서 페이지, 설정 페이지, AI 대화, 전역 검색은 `contentPage`다.
- 검색 page body, toolbar, results panel, search utility는 `@ssoo/web-shell`의 `SsooAiSearchPage` 계열 공용 모듈이 소유한다. 앱은 전역 검색 API adapter와 결과 열기 action만 주입한다.
- 전역 검색은 `SsooGlobalSearchPage` adapter를 통해 같은 `SsooAiSearchPage` 공용 모듈을 소비하는 `contentPage`다. DMS 검색 진입점은 `/ssoo/search` 하나이며 `/ai/search` 호환 alias를 유지하지 않는다. source filter chip을 선택한 경우에만 `sourceApp` filter가 적용되며, 기본 검색 범위는 모든 provider다. 기존 DMS AI 검색의 sidecar/검색 기록/인기 검색어/AI 첨부 표면은 공용 `SsooAiSearchPage` 경로에서 그대로 유지한다.
- 사용자 profile surface는 공용 shared-surface content page helper를 통과하고, 사용자 account settings surface는 `SsooSettingsPage` content page helper를 통과하는 `contentPage`다. 둘 다 `@ssoo/web-auth`의 `createSsooUserSurfaceRouteContentPageElement()` 경계에서 중앙 조립한다.
- stale `/settings`, `/access-requests/me` handoff는 `routeHandoffPage` adapter를 통과하는 `contentPage`이며 설정 page route로 제거될 호환 경로다.
- DMS 홈은 `DMS PageTemplate` adapter를 통과하는 `contentPage`다.
- PMS/BMS/SNS/Admin 로컬 화면은 기존 화면 외형을 보존하는 앱별 local page adapter를 통과하는 `contentPage`다. 화면을 개별 개선할 때는 이 adapter 내부의 도메인 page를 `SsooContentPageTemplate` 직접 recipe 또는 더 좁은 domain recipe로 점진 분리한다.

## Migration plan

1. DMS `PageTemplate`의 도메인 중립 부분을 `SsooContentPageTemplate`으로 추출한다.
2. DMS `Header`/`Breadcrumb`는 도메인 icon/action/path adapter로 축소한다.
3. `PageTemplate`의 content surface, page tone, sidecar lane/toggle, loading/error/empty/denied state surface class를 `web-shell` 재료로 이전한다.
4. DMS `DocumentPage`는 새 recipe를 소비하는 골든 예제로 고정한다.
5. `SettingsPage` 완성 recipe는 `SsooSettingsPage`로 `web-shell`에 승격하고, DMS에는 `SETTING_SECTIONS`, store/API, validation, JSON/diff/custom slot adapter만 남긴다.
6. 5개 앱 `ContentArea`는 `SsooRegisteredMdiContentArea`와 typed route registry만 소비하게 전환한다.
7. PMS/SNS/BMS/Admin 내부 페이지는 앱별 local page adapter를 통과하는 `contentPage`로 일괄 승격한다.
8. `verify:ssoo-frame`가 app-local recipe clone, page surface class 누수, `legacyException` route kind 재유입, 앱 전역 저수준 MDI content primitive 직접 소비를 탐지하도록 유지한다.

## Changelog

| 날짜 | 변경 내용 |
| --- | --- |
| 2026-11-20 | 설정·프로필/업무 외곽 폭 통일, 공용 collection/section/disclosure 본문 조립과 Admin 재정의 차단 검사 추가 |
| 2026-11-20 | workspace 기본 platform 폭 복원, 본문 경계 기준 그리드 높이, 빈 status 간격과 shared profile 이중 패딩 제거 |
| 2026-11-19 | 사용자 지시에 따라 workspace 공통 폭·스크롤/표면 분리, 그리드 필터 기본 접힘·실제 폭 카드 전환·작업 열, 요약/구역 재사용 계약으로 수정 |
| 2026-11-06 | Admin 17개 프로그램별 책임·인수 기준 연결. 공용 second panel의 높이를 위치 기준 부모에 제한하고 내부 스크롤을 유지해 긴 상세의 버튼 가림을 해소 |
| 2026-07-10 | `SsooWorkspacePage`를 범용 업무/데이터 작업 surface recipe로 추가하고, `SsooDataWorkspacePage`를 이 recipe 위의 데이터/grid preset으로 분리 |
| 2026-07-08 | app globals와 최종 페이지 내부 raw visual token 및 raw `white`/`black` token도 `verify:ui-style-boundary` 기준에 포함하고 도메인 책임/스타일 책임 경계를 보강 |
| 2026-07-07 | 공용 원자/페이지 템플릿/auth surface와 도메인 reusable surface까지 전역 디자인 경험 표준 대상으로 명시하고 `verify:ui-style-boundary` gate를 추가 |
| 2026-07-07 | 데이터 워크스페이스 action/filter controls 를 별도 toolbar card 가 아니라 full-width page header chrome 내부에 배치하도록 기준을 고정 |
| 2026-07-07 | PMS 요청 목록 기준선을 `SsooDataWorkspacePage`/`SsooDataGrid` 공용 데이터 화면 recipe로 승격하고 Admin 사용자/조직 관리의 첫 소비 기준을 추가 |
| 2026-06-23 | 완성 settings page recipe를 `SsooSettingsPage`로 `web-shell`에 승격하고, DMS 설정과 공용 account settings가 domain adapter만 주입하도록 content-page 조립 기준을 강화 |
| 2026-06-23 | 공용 user profile/settings surface의 page tone을 `profile`/`settings`로 분리하고, 프로필이 `neutral` 배경으로 회귀하지 않도록 content-page tone 검증을 강화 |
| 2026-06-22 | 5개 앱 direct user-surface URL bootstrap을 `@ssoo/web-auth` route-entry helper로 고정하고 canonical `/__user/*` route-policy rewrite와 layout bootstrap을 검증 기준으로 강화 |
| 2026-06-22 | SNS middleware가 route-only `@ssoo/web-auth/user-surface-routing` helper로 legacy `/profile/*`, `/settings` direct entry를 canonical `/__user/*`로 redirect하도록 content page 접근 경로 gate를 강화 |
| 2026-06-22 | 공용 account center resolver 기본 profile/settings href를 canonical `/__user/profile/me`, `/__user/settings`로 고정하고 legacy `/profile/*`, `/settings` 입력을 shared resolver boundary에서 정규화하도록 content page 접근 경로 표준과 검증을 보강 |
| 2026-06-22 | SNS legacy `/profile/*`, `/settings` handoff parsing을 `@ssoo/web-auth` shared route-entry helper로 이동해 앱 layout이 user-surface route construction을 중복하지 않도록 content page 접근 경로 gate를 강화 |
| 2026-06-22 | 공용 user profile/settings page-level action을 `useSsooSharedSurfacePageHeaderActions()` 기반 shared header action bridge에 등록하고, user-surface route/content/body 조립을 `@ssoo/web-auth` `createSsooUserSurfaceRouteContentPageElement()`로 중앙화해 앱별 `SsooUserSurfacePage` 직접 렌더링과 page metadata 조립 회귀를 `verify:ssoo-frame`/`verify:auth-commonization`에서 차단 |
| 2026-06-22 | `verify:ssoo-frame`를 preflight/push guard/PR validation에 연결하고, 앱 전역 저수준 MDI content primitive 직접 소비 금지 기준을 추가 |
| 2026-06-19 | `contentPage` 단일 route 계약 전환 후 Docker stack 재빌드/기동, 5개 웹 앱 HTTP 응답, access smoke/admin/DMS, PMS launch readiness 검증을 완료하고 후속 운영/설정/제어 작업 핸드오프 기준으로 고정 |
| 2026-06-19 | 공용 user profile/settings surface 내부에서 page-level title/description과 별도 `max-w-*`/`mx-auto` 폭을 재정의하지 못하도록 shared-surface 표준과 검증 기준을 강화하고, 5앱 canonical `__user` route-entry를 route-policy rewrite 계약으로 추가 |
| 2026-06-19 | PMS/CRM/SNS/Admin 로컬 페이지와 DMS 홈/stale handoff를 승인된 contentPage adapter로 승격하고 route registry를 `contentPage` 단일 기준으로 잠금 |
| 2026-06-18 | Web-ui primitive raw 태그 소비 하드 게이트를 앱/web-shell/web-auth 전역으로 확장 |
| 2026-06-22 | DMS `/ai/search` 별도 화면과 호환 alias를 제거하고 `/ssoo/search` 단일 진입점으로 고정, 기존 DMS AI 검색 sidecar/기록/AI 첨부 표면은 공용 검색 모듈에서 유지 |
| 2026-06-18 | 기존 DMS AI 검색 화면 본체를 `SsooAiSearchPage` 계열 공용 모듈로 물리 승격하고, 전역 검색 route를 그 공용 모듈을 소비하는 `SsooGlobalSearchPage` adapter 기반 `contentPage`로 승격 |
| 2026-06-18 | `contentPage.render`를 branded `SsooMdiContentPageElement` 반환 계약으로 강화하고, `createSsooContentPageTemplateElement`/`createSsooContentPageAdapterElement` helper를 framework gate에 추가 |
| 2026-06-18 | `shellPage` route kind와 `ShellPageContainer` public export를 제거하고, main-only/canvas 화면은 `contentPage`의 `pageVariant` recipe로 표현하도록 정본화 |
| 2026-06-18 | `SsooRegisteredMdiContentArea`와 typed page route registry를 framework gate 기준으로 추가하고, `contentPage`/`legacyException` 분류 및 DMS 예외 정책을 정본화 |
| 2026-06-17 | DMS access/settings와 PMS DataGrid/request를 선별 UI primitive 하드 게이트 대상으로 추가 |
| 2026-06-18 | page tone/state, 975px main width, 340px sub-content/sidecar width, `SsooPageIndexRail`, `pageVariant="fluid"`/`pageVariant="canvas"` opt-out 규칙을 web-shell recipe 책임으로 정본화 |
| 2026-06-17 | `SsooContentPageTemplate`을 `@ssoo/web-shell` recipe 정본으로 추가하고, DMS `PageTemplate`을 breadcrumb/header adapter로 축소 |
| 2026-06-17 | `@ssoo/web-ui`의 Tailwind preset과 기본 UI primitive를 내부 페이지 조립 재료 계층에 추가 |
| 2026-06-17 | DMS 문서 페이지를 content-area 내부 페이지 조립 골든 이그잼플로 정하고, PageTemplate 계층을 web-shell recipe 승격 대상으로 정의 |

## Admin 프로그램별 설계와 기능 인수

17개 공통 프로그램의 데이터·처리 책임과 연결 기준은 [프로그램별 설계](2026-11-06-admin-program-design.md), 실제 처리와 회귀 기준은 [인수 테스트](2026-11-06-admin-program-test-spec.md)를 따른다. 사용자·조직 상세에는 관계 요약과 담당 화면 링크만 배치하며 다른 프로그램의 편집을 중첩하지 않는다.


## Admin 본문 조립 계약 보강 (2026-11-20)

외곽 프레임 사용만으로 공용화를 완료했다고 판단하지 않는다. [본문 계약 전수 대장](2026-11-20-admin-body-contract-audit.md)을 함께 검수한다.

- 페이지 내부 보기 전환은 `WorkspacePage.index`를 사용한다. `DataWorkspacePage`도 같은 index 계약을 전달한다. 조회·저장·추가 같은 명령과 보기 선택을 한 actions 배열로 합치지 않는다.
- 검색 조건의 줄바꿈·폭·레이블 배치는 `SsooWorkspaceFilters`/`SsooWorkspaceFilterField` 또는 선언형 `toolbar.filters`가 소유한다. 기본 폭은 standard 12rem, wide 20rem이며 가용 폭을 넘지 않는다. 도메인은 값·조회 시점·권한·초기화 의미를 결정한다. 개별 pixel 폭과 flex-1 확장은 Admin에서 금지한다. 업무 편집 양식의 의미상 필드 묶음은 이 검색 계약과 구분한다.
- 선택 후보의 행 배치·선택 버튼·스크롤·빈 상태·로딩·오류·건수·페이지 이동은 `SsooWorkspacePicker`가 소유한다. 사용자 이름, 자격, 선택 가능 여부와 API는 도메인이 전달한다. 편집 화면 내부의 후보 선택은 choices(최대 24rem/50dvh), 첫 대상 선택처럼 그 자체가 주 작업인 목록은 workspace로 남은 높이를 사용한다. Picker 항목은 일반 업무 record와 구분해 PC에서는 이름·식별자·상태를 가로로 배치한다. Disclosure workspace가 높이를 전달하며 중복 외곽 패널을 만들지 않는다.
- 일반 카드 목록은 `SsooWorkspaceCollection`, 표형 목록은 `SsooDataGrid`가 상태를 포함해 표시한다. 빈 결과에서 목록 컨테이너를 제거하고 화면마다 다른 높이의 빈 상자를 만들지 않는다.
- Admin의 18개 업무 팝업 선언은 `SsooWorkspaceDialogContent`를 사용한다. form/detail/workspace 목적별 폭과 가용 화면의 90dvh 스크롤을 공용화한다. 저장·회수·취소·실패 복구와 양식의 필드 순서는 도메인이 소유한다.
- 구역의 제목·설명·작업은 Section의 title/description/actions 슬롯을 우선 사용한다. 데이터 카드 내부의 세부 제목, 원인별 안내, 업무상 의미가 다른 편집 필드까지 한 종류의 거대 폼으로 만들지 않는다.
- 독립 목록의 남은 높이는 DataWorkspace 또는 `SsooWorkspaceSection layout="workspace"` → `SsooWorkspaceResults`가 소유한다. 카드 목록은 `SsooWorkspaceCollection viewport="workspace"`를 사용한다. 헤더 compact를 본문 fitContent/scrollBody에 연결하지 않는다. 공유 최소 작업 높이는 desktop 16rem/mobile 20rem이며, 그보다 공간이 넓으면 하단까지 늘어난다. 좁고 낮은 화면에서는 제어부를 숨기거나 행을 붕괴시키지 않는다. Workspace/Settings가 사용하는 `preserveBodyViewport`는 상단 제어부가 최소 본문 높이를 침범하면 프레임 전체를 스크롤해 제어부를 위로 보낼 수 있게 한다. 본문 안의 긴 구역은 본문이 스크롤한다. 내장 요약 content/bounded와 후보 선택 choices는 독립 목록과 구별한다.

정적 검사는 프레임·필터 폭·팝업 재정의와 표면 소유 경계의 재발을 차단한다. API 결과, 업무 판단, 모든 상태의 실제 사용성을 증명하지 않으므로 브라우저 검수 대장을 별도로 유지한다.

## 설정 필드 폭과 실화면 판정 보강 (2026-11-20)

인증·메일·임베딩 설정과 승인 담당자 편집은 `SsooSettingsFields`의 short/standard/wide(12/20/32rem)를 사용한다. 필드 묶음의 의미, 값과 검증은 도메인이 소유하고, 가용 폭에 따른 줄바꿈과 입력 폭은 공용 recipe가 소유한다. 최대 너비를 바꾸거나 모든 필드를 1fr로 확장하는 페이지별 보정은 하지 않는다. 별도 팝업과 업무 record의 배치를 이 설정 규칙으로 일괄 변경하지 않는다.

검수에서 초기 빈/소량/다량 결과의 높이, 실제 표시 항목 수와 행 밀도, 숫자·식별자·긴 주소의 입력 폭, 선택 전후 상태, 낮은 화면에서 휠로 마지막 작업에 도달하는지 확인한다. 넘침 없음과 자동 검사 통과를 사용성 완료로 확대하지 않는다. [완료 판정 정정](2026-11-20-admin-layout-reopened.md)을 함께 확인한다.
