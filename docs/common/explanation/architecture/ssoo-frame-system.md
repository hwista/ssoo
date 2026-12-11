---
title: SSOO Frame System
owner: platform-team
status: active
lastReviewed: 2026-09-22
---

# SSOO Frame System

SSOO 서비스 shell은 특정 서비스 화면을 다른 서비스가 복사하는 방식이 아니라, `packages/web-shell`의 공용 frame primitive와 `packages/web-ui`의 공용 디자인 토큰/UI primitive를 소비하는 방식으로 정본화한다.

## 핵심 원칙

- shell/frame/page recipe 공용 컴포넌트는 `web-shell`이 소유하고, Tailwind preset과 원자 UI primitive inventory는 `web-ui`가 소유한다.
- 도메인 서비스는 메뉴, 검색, 액션, 탭, 본문 같은 서비스별 바인딩을 slot/data로 주입한다.
- 5개 앱(PMS/BMS/DMS/SNS/Admin)의 sidebar는 하나의 동작으로 통일한다. 토글로 접기/펼치기를 전환하고, 접힌 상태에서는 rail을 보이다가 마우스 hover 시 전체 sidebar가 펼쳐진다.
- sidebar 동작 차이를 서비스별 optional mode로 만들지 않는다. 도메인 차이는 slot/data로만 표현한다.
- 5개 앱의 sidebar 표현/동작 계층은 `SsooSidebarSurface`가 소유한다. 앱은 공용 visible identity의 brand title, brand action icon/event, search value/change/clear handler, refresh action, section 정의, tree node data, item click action만 주입한다.
- mobile breakpoint에서는 Admin/BMS/PMS/SNS가 `useSsooMobileViewport`와 `SsooMobileSidebarOverlay`를 사용해 같은 modal sidebar 계약을 따른다. overlay는 backdrop 클릭과 Escape 닫기, `dialog`/`aria-modal` 시맨틱, body scroll lock을 소유하고 앱은 열림 상태와 sidebar content만 주입한다. 현재 DMS도 AppLayout의 mobileSidebar/Header/Content 진입을 제공하므로 다섯 앱 모두 390px 팝업·복귀 검수 대상이다. 아래 변경 이력의 과거 모바일 준비 안내는 당시 상태이며 현재 지원 제외 근거가 아니다.
- 전역 CSS/token 정본은 `packages/web-shell/src/styles/ssoo-global.css`이며, 앱별 theme token도 `body[data-ssoo-theme]` 기준으로 이 파일이 소유한다. 각 앱의 `globals.css`는 Tailwind directive/공통 utility를 복제하지 않고, 도메인 전용 CSS 또는 theme token이 공용 CSS에서 제공된다는 짧은 표식만 둔다.
- Tailwind theme extension 정본은 `@ssoo/web-ui/tailwind-preset`이다. 5개 웹 앱은 앱별 `tailwind.config.*`에 typography/spacing/radius/color extension을 재선언하지 않고, preset과 content scan 대상만 선언한다.
- 내부 페이지 primitive 적용은 `apps/web`, `packages/web-shell`, `packages/web-auth` 전역 TSX surface 기준으로 강제한다. 원시 `button/input/textarea/select/table/thead/tbody/tfoot/tr/th/td` 소비는 `verify:ui-consumption`에서 실패한다.
- 검색 입력의 목적·autofill 경계는 `packages/web-shell/src/search-input.tsx`의 `SsooSearchInput`이 소유한다. 공용 `Input`은 목적 중립으로 유지하고, header/sidebar/DataGrid/viewer와 5앱 화면별 검색·filter·lookup은 안정적인 `id/name`, accessible label, `type="search"`, intent marker와 non-credential autofill hint를 공용 계약에서 받는다. 앱은 기존 query state, GET query, API, Enter, clear, 선택 로직을 그대로 소유한다.
- `SsooSearchInput`의 2차 guard는 앱 source와 다른 native-autofill 값만, 실제 텍스트 입력 의도가 없을 때 거부한다. 따라서 URL·persisted 초기값과 사용자가 직접 입력·paste·drop·IME로 넣은 `admin`은 보존한다. 비제어 field의 `defaultValue`가 URL·탭 상태 변경으로 바뀌면 DOM과 guard 기준값도 함께 동기화한다. 구조상 검색 시설인 header/sidebar/독립 검색 페이지만 고유 label의 search landmark를 사용하고, 화면 내부 조건·lookup에는 새 form/landmark를 만들지 않는다. PMS page filter가 위임하는 공용 DataWorkspace 동적 text renderer와 공용 개체 검색 조립으로 모은 현행 43개 inventory와 신규 raw 검색 우회는 `verify:input-intent`가 강제한다.
- DMS의 통합 검색은 루트 `AppLayout`을 유지한 채 header 또는 홈 `AI 검색` 액션으로 여는 MDI 탭이다. 브라우저 회귀는 direct page navigation으로 이 상태를 대체하지 않고 실제 UI 액션을 사용하며, 입력 계약 변경이 DMS route/MDI 소유권을 함께 바꾸지 않게 한다.
- 원자 UI inventory 정본은 `packages/web-ui/primitive-inventory.json`이다. inventory에 등록된 모든 원자는 `platform` 상태여야 하며, `verify:ui-primitives`는 inventory 밖 앱 로컬 primitive 추가, 중간/local-only 상태, 앱 로컬 재정의를 preflight/build/push guard에서 차단한다. 두 gate의 자세한 기준은 [UI Primitive Inventory](ui-primitive-inventory.md)를 따른다.
- 전역 디자인 경험 표준은 `web-shell`/`web-ui`에 한정하지 않는다. app `globals.css`, 공용 원자 UI, 페이지 템플릿, shared auth surface와 도메인 앱이 보유한 `components/templates`, `components/common/{page,datagrid,form}`, DMS settings surface 같은 재사용 surface, 그리고 `apps/web/*/src/components/pages/**` 최종 페이지 내부와 주요 App Router page/error surface도 같은 표준 대상이다. 공용/도메인 surface 및 최종 페이지 style drift, raw `white`/`black` visual token 직접 사용은 `verify:ui-style-boundary`가 build/preflight/push guard에서 차단한다.
- 제어 가능한 editor/viewer/export renderer는 플랫폼 font token(`--font-sans`, `--font-mono`)과 semantic class를 소비해야 한다. 제어 불가능한 third-party 내부/shadow/native style만 명시 예외로 남길 수 있다.
- shell metric 정본은 `packages/web-shell/src/shell-metrics.ts`의 `SSOO_SHELL_METRICS`다. sidebar width, header height, tabbar height/min/max, overlay inset/panel width, desktop/mobile breakpoint 같은 frame 표현 수치는 앱 상수로 재선언하지 않는다.
- theme preset 정본은 `packages/web-shell/src/theme.ts`의 `SSOO_THEME_PRESETS`와 `SSOO_APP_DEFAULT_THEME_KEYS`다. 앱은 기본 theme key를 `body[data-ssoo-theme]`로 선택하고, 색상 token 값과 light/dark 변형은 `web-shell`이 소유한다. BMS theme은 확정 전까지 `bms` preset의 임시 Business Blue 기준을 사용한다.
- 향후 Admin이 플랫폼 기본 theme을 설정하거나 사용자가 앱별 개인 설정에서 theme을 바꾸는 경우에도 저장/권한/선택 UI는 앱/Admin이 소유하고, 저장값은 `SsooThemePresetKey`만 참조한다. 새 색상 세트는 앱 CSS가 아니라 `SSOO_THEME_PRESETS`와 `ssoo-global.css` preset block에 추가한다.
- 전 앱 Next config 정본은 `packages/web-shell/next-config.cjs` 이다. 이 factory가 standalone/output tracing, 공통 transpile package, 전역 Gravatar image remote pattern, `packages/web-shell/next-security-headers.cjs` 보안 헤더를 소유한다. Admin/BMS/PMS/DMS/SNS `next.config.*` 는 factory를 소비하고, 앱별로 CSP/frame/MIME/referrer/permissions header를 복제하지 않는다.
- DMS의 `@napi-rs/canvas`, `pdfjs-dist` 같은 문서/PDF 런타임 전용 `serverExternalPackages` 는 공통 factory override로만 선언한다.
- 전 앱 route middleware의 허용 경로/복구 결정은 `@ssoo/web-shell/route-policy`의 순수 helper를 사용한다. 앱은 허용 route data와 redirect/rewrite mode만 소유한다. 단, Next middleware `config.matcher`는 정적 분석 가능한 리터럴이어야 하므로 각 앱 middleware에 같은 리터럴 matcher를 둔다.
- 표면 제품명은 확정 전까지 `SSOT`를 사용한다. 내부 프로젝트/문서 맥락의 SSOO 명칭과 달리 브라우저 제목 표시줄, 탭 아이콘, 사이드바 브랜드, footer 같은 사용자 노출 surface는 SSOT로 통일한다. 브라우저 제목 표시줄과 5개 앱 main sidebar brand title은 `packages/web-shell/src/app-identity.ts`가 소유하고, 탭 아이콘 SVG와 route 응답은 `packages/web-shell/src/app-icon.ts`가 소유하며 Docker/runtime HTML까지 검증 대상이다.
- 브라우저 제목 표시줄은 `SSOT {서비스명}` 형식을 기준으로 한다. 현재 5개 앱 표기는 `SSOT Platform`, `SSOOT Business`, `SSOT Project`, `SSOT Document`, `SSOT Connect`이다.
- 브라우저 탭 아이콘은 5개 앱 모두 같은 `/ssot-icon.svg` route를 사용한다. 앱은 개별 `src/app/icon.svg`를 두지 않고, route handler에서 `getSsooAppIconResponse('{app}', request)`만 재노출한다. `/favicon.ico` 요청은 공용 Next rewrite로 `/ssot-icon.svg`에 연결해 기본 브라우저 탐색에서도 404를 남기지 않는다. favicon accent는 앱 기본 theme의 `ssooPrimary`와 런타임 `--ssoo-primary` 값을 기준으로 `packages/web-shell/src/app-icon.ts`가 생성하고, root layout의 `SsooFaviconSync`가 사용자 커스텀 theme 반영 시 favicon link를 `accent` 쿼리로 갱신한다.
- 5개 앱의 main sidebar brand는 같은 `SSOT {서비스명}` 단일 줄만 노출하고, 도메인 설명 보조 문구는 sidebar brand subtitle으로 반복하지 않는다. 도메인 설명은 metadata description, 메뉴/페이지 문맥, 문서 설명에만 둔다.
- 앱별 색상 theme은 의도된 식별 장치다. 공용화 대상은 색 자체의 단일화가 아니라 theme preset registry, header/sidebar/tabbar/content primitive의 형태, slot 구조, 직접 상호작용 계약이다.
- 눈으로 다른 shell surface가 남아 있으면 공용화 미완료로 본다. `SsooAppFrame`을 사용하는 것만으로는 완료가 아니며, header/sidebar/tabbar 표면은 실제 shared primitive를 소비해야 한다.
- 공용 shell primitive의 `ResizeObserver` 콜백은 React 상태를 직접 바꾸지 않고 다음 animation frame으로 묶어 갱신한다(첫 측정은 즉시, cleanup 시 frame 취소). 관찰 전달 중 상태 변경은 대기 중인 다른 렌더를 전달 도중 커밋시켜 `ResizeObserver loop` 오류를 만든다. 스크롤 위치만 바꾸는 콜백은 대상이 아니다. 회귀 검사는 `scripts/verify-tabbar-resize-delivery.test.mjs`, `scripts/verify-observer-state-delivery.test.mjs`다.
- 5개 앱의 header entrypoint는 `SsooAppHeader`다. 앱 메인 header는 검색/새로 만들기/알림/사용자 메뉴 surface를 같은 순서와 크기로 노출한다. header 검색 placeholder는 `SSOO_HEADER_SEARCH_PLACEHOLDER`/`SSOO_GLOBAL_SEARCH_PLACEHOLDER`의 “무엇이든 찾아드릴게요! 무엇이 필요하신가요?”로 통일한다. header 검색의 입력 상태, Enter submit 처리, `/ssoo/search?q=` 경로 생성, 검색 아이콘 주입은 `packages/web-shell/src/global-header-search.tsx`의 `useSsooGlobalHeaderSearch`가 소유한다. 앱은 검색 가능 여부와 통합 검색 탭을 여는 navigation adapter만 주입한다. header 내부 button/input/icon size, action spacing, 사용자 메뉴 폭 측정, notification trigger/badge shape를 직접 소유하지 않는다.
- header 검색 submit은 공용 `/ssoo/search` 통합 검색 탭으로 연결한다. 검색 실행 query와 결과 내 재검색 분리, toolbar, 결과 panel, blocked source summary, 결과 card renderer slot, 기존 DMS AI 검색의 sidecar/검색 기록/인기 검색어/AI 첨부 표면은 `@ssoo/web-shell`의 `SsooAiSearchPage` 계열 공용 모듈이 소유한다. 통합 검색 표면인 `SsooGlobalSearchPage`는 새 화면 복제가 아니라 이 공통 `SsooAiSearchPage`를 소비하면서 source-app filter chip과 전역 검색 adapter만 주입한다. DMS 검색 진입점은 `/ssoo/search` 하나이며 `/ai/search` 호환 alias를 유지하지 않는다. 기본 검색 요청에는 `sourceApp`을 넣지 않고 모든 provider를 대상으로 검색하며, source filter chip을 선택한 경우에만 `sourceApp` query와 요청 filter를 적용한다. 앱은 `@ssoo/web-auth`의 `useCommonGlobalSearchAdapter`에 현재 앱, 탭 path, 앱별 결과 열기 action만 주입하고 API 호출, API base URL, cross-app app URL map, 초기 query/source filter parsing, cross-app URL routing을 다시 구현하지 않는다.
- 서버 `/api/search`는 앱별 검색 provider registry를 조합하는 platform endpoint다. common search service/module은 DMS `SearchService`, BMS opportunity service, PMS/SNS/Admin 도메인 DB 조회를 직접 import하지 않는다. DMS provider는 DMS DB를 직접 keyword 조회하지 않고 기존 DMS `SearchService`를 재사용해 semantic/vector 시도, keyword fallback, ACL/redaction, read request state, blocked source summary를 유지한다. BMS provider는 BMS `OpportunityService`를 재사용해 영업기회 결과를 등록한다. PMS provider는 owner/member project만, SNS provider는 public/own post만, Admin provider는 `system.override` access foundation 권한이 있는 사용자에게만 결과를 반환한다. 응답 capability는 `keyword`, `metadata`, `semantic`, `vector`, `ragContext`를 분리해 표시하며, `ragReady`는 `ragContext` 조립까지 제공되는 경우에만 true로 둔다.
- 공통 검색 결과 카드 표시(2026-09-22 승인): `global-search-presentation`에서 결과 종류별 업무 명칭·선별 메타정보를 구성하고 원본 결과/이동/권한 계약은 보존한다. 내부 식별번호는 숨기고 이동 주소는 서비스 이름으로 표시하며 문서 실제 위치는 유지한다. 미확인 코드·자유 본문을 임의 번역하지 않는다. 서비스 선택 탭과 DMS 전용 문서 카드는 변경하지 않는다. [적용·검증 핸드오프](2026-09-22-search-results-handoff.md).
- AI 검색 공용화 이후의 vector DB, embedding, RAG context, AI 대화, domain task adapter 공용화는 [AI/RAG Platform Roadmap](ai-rag-platform-roadmap.md)을 따른다. 현재 `/api/search`와 `SsooGlobalSearchPage`는 통합 검색 표면 기준선이며, 플랫폼 공용 RAG data plane 완료로 간주하지 않는다.
- Header 알림센터는 5개 앱 모두 `SsooHeaderNotificationCenter`/`SsooNotificationPanel`을 소비한다. 패널 문구, dim/backdrop, source-app 카테고리, 상단 `전체`/앱별 filter chip과 unread badge, read/unread, 모두 읽음, pagination, 열기/확인 action, typography 표면은 공용이고, 앱은 현재 앱 chip 우선순위, notification source/query/mutation과 action data/handler만 주입한다.
- 수신 알림 toast의 제목·본문 미리보기는 `SsooNotificationToastTitle`/`SsooNotificationToastDescription`의 각2줄 표현을 소비한다. 알림 원문·수신자·권한·참조는 도메인에 유지하며 일반 작업 오류 toast를 일괄 축소하지 않는다. 공용 알림센터의 `전체 내용`/`내용 접기`는 제목·본문을 원문 그대로 펼치고 패널 스크롤로 끝까지 읽게 한다. 펼침은 읽음 처리나 대상 이동과 별도이며 기존 열기/확인·읽음 action을 유지한다. 수신 toast 미사용 앱에 자동 toast를 새로 도입하지 않는다.
- DMS settings context는 앱 상단 header slot을 유지하되 `SsooAppHeader` shell 내부 content를 비우고, 설정 sidebar brand 영역의 뒤로가기 action과 `설정` title만 노출한다. 설정 검색은 header가 아니라 settings sidebar 검색 슬롯에서만 처리한다.
- 메뉴/프로젝트/문서/사용자 같은 실제 데이터와 클릭 시 주입되는 도메인 action 함수는 각 앱이 소유한다. 데이터 차이나 action 구현 차이는 공용 component를 fork하는 사유가 아니다.
- tabbar는 full MDI 탭바가 유일한 목적이다. 5개 앱 tabbar는 모두 `SsooMdiTabBar` full MDI 탭바를 사용한다. route/static/none 같은 tabbar mode를 만들지 않고, route-backed section 이동이나 단일 home tab adapter도 별도 표현으로 두지 않는다. route 진입은 탭을 여는 입력이고, 화면 표면은 열린 탭 목록/active tab/close/reorder를 가진 같은 MDI 탭바여야 한다.
- 탭 action/status/icon 표면은 `SsooTabBarItem`과 tabbar 보조 primitive가 소유한다. 앱은 icon 종류, status tone, action handler만 주입하고 close/minimize 버튼 크기, hover reveal, dirty dot, icon size/color class를 직접 소유하지 않는다.
- 탭 item 전체 hit-area는 클릭 시 활성 탭 전환을 수행하고, 같은 hit-area에서 실제 drag가 시작된 경우에만 reorder를 수행한다. icon/text/status/빈 padding 영역별로 activate와 drag target을 나누지 않으며, cursor는 앱별로 `grab`/pointer가 섞이지 않도록 공용 tab item에서 통일한다.

## 현재 공용 primitive

- `@ssoo/web-ui/tailwind-preset`
  - SSOO semantic typography, control height, icon size, radius, theme token color alias를 공통 Tailwind preset으로 제공한다.
  - `cn()` class merge 정본은 SSOO custom typography token을 font-size로 인식해 `text-body-sm text-ssoo-primary` 같은 typography/color 조합을 동시에 보존한다.
  - Admin/BMS/PMS/DMS/SNS는 이 preset을 소비하고, 앱별 Tailwind config에서 같은 fontSize/spacing/colors/borderRadius map을 복제하지 않는다.
  - DMS 문서 prose/editor처럼 도메인 콘텐츠 해석에 필요한 CSS는 앱 local CSS에 남길 수 있지만, Button/Input/Table 같은 기본 UI token은 preset을 따른다.

- `Button`, `Badge`, `Card`, `Input`, `NativeSelect`, `Table`, `Textarea`
  - 반복 primitive의 variant, size, typography, radius, focus ring, control height를 `@ssoo/web-ui`가 소유한다.
  - DMS 문서 페이지 header action의 현재 렌더 리듬(36px control height, 12px horizontal padding, 13px medium label)은 Button `pageAction` 역할 size 기준선이며, 공용 page header/data workspace/settings header action은 이 role size를 소비한다.
  - 공용 auth input의 trailing visibility action은 Button `authIcon` 역할 size(44×44px)를 소비하며 raw button이나 사용처 height/width recipe로 되돌리지 않는다.
  - inventory에 등록된 원자는 모두 `platform` 원자이며 중간/local-only 원자는 허용하지 않는다.
  - `Badge`는 inline token으로 취급해 `span`으로 렌더링한다. 버튼/링크/테이블 셀 안의 상태 표시도 별도 span class recipe 대신 공용 Badge를 사용한다.
  - 앱 local `components/ui/*` 파일은 기존 import 호환을 위한 thin re-export adapter로 유지할 수 있다.
  - 앱은 도메인 action, label, icon, disabled/loading 여부를 주입하고 primitive의 class recipe를 fork하지 않는다.
  - 앱/web-shell/web-auth TSX surface에서는 원시 `button/input/textarea/select/table/thead/tbody/tfoot/tr/th/td`를 직접 렌더링하지 않는다.

- `SSOO_SHELL_METRICS`
  - SSOO frame의 숫자 표현 기준이다.
  - sidebar expanded/collapsed width, header height, tabbar item/container/min/max, overlay inset/panel width, mobile/desktop breakpoint를 소유한다.
  - 앱은 모바일 판정, toast/overlay top offset, sidebar main offset, tabbar 너비 계산에 같은 metric을 소비하고 `LAYOUT_SIZES`, `SNS_SHELL_SIZES` 같은 앱별 shell metric 상수를 두지 않는다.

- `SSOO_THEME_PRESETS`, `SSOO_APP_DEFAULT_THEME_KEYS`, `SsooThemePresetKey`
  - PMS/BMS/DMS/SNS/Admin과 여분 theme preset의 light/dark token registry다.
  - 앱 root layout은 `body[data-ssoo-theme]`로 preset key만 선택한다.
  - app `globals.css`는 `--background`, `--foreground`, `--ssoo-primary` 같은 shell theme token 값을 직접 소유하지 않는다.
  - Admin 기본 설정이나 사용자별 앱 theme preference는 preset key를 저장하는 domain/application state이며, 실제 token 값과 dark-mode 변형은 `web-shell` registry가 소유한다.

- `SsooAppFrame`
  - 앱 전체 shell.
  - `mode`로 workbench/document/social/content-only 성격을 표시한다.
  - `sidebarMode`, `sidebarExpanded`를 받아 `SSOO_SHELL_METRICS` 기준으로 main offset을 공통 계산한다.
  - header/tabbar/sidebar/content를 slot으로 받는다.
  - `reserveFloatingActionSpace`는 기본값이 `false`인 하단 작업 공간 계약이다. 켜면 main 밖의 형제 영역에 `SSOO_SHELL_METRICS.floatingAction.buttonSize + edgeInset`만큼 공간을 확보해 기본 위치의 떠 있는 작업 버튼이 본문을 가리지 않게 한다. 버튼 표시와 공간 활성화의 업무 조건은 앱이 같은 판정으로 연결하며, 화면별 임의 여백으로 대신하지 않는다. DMS는 기존 AI 버튼의 크기·가장자리 간격과 드래그 동작을 유지한 채 이 계약을 소비한다.
  - `theme` prop 또는 앱 root의 `body[data-ssoo-theme]`로 theme preset key를 전달할 수 있다. 앱은 frame root/background/content `<main>` class나 inline style을 직접 주입하지 않는다.

- `useSsooMobileViewport`, `SsooMobileSidebarOverlay`
  - `SSOO_SHELL_METRICS.breakpoint.mobile`을 기준으로 mobile viewport를 판정하고, hydration-safe external store 구독을 제공한다.
  - mobile sidebar의 modal wrapper, backdrop, Escape dismiss, body scroll lock, dialog accessibility contract를 공용화한다.
  - 앱은 overlay DOM/keyboard listener를 복제하지 않고 `id`, accessible label, dismiss action, 기존 `SsooSidebarSurface` consumer만 주입한다.

- `SsooAppHeader`
  - 5개 앱의 header slot entrypoint다.
  - 검색 영역, primary/secondary action, notification trigger 또는 panel slot, 사용자 메뉴 slot을 같은 순서와 spacing으로 배치한다.
  - 2026-09-22 사용자 승인 범위로, 별도 leading/center slot 없이 검색을 제공하는 데스크톱 header는 768~1023px에서 action 위·검색 아래의 두 줄 배치를 사용한다. 기본 60px 대신 36px 두 줄·8px 간격·상하 12px 여백으로 104px가 되며 검색은 좌우 16px를 제외한 폭을 사용한다. 1024px 이상과 검색 없는 설정·모바일 header는 기존 한 줄 기준을 유지한다.
  - PMS 데스크톱은 검색 앞의 중복 제목을 주입하지 않고 기존 탭·본문에서 화면 이름을 표시한다. 모바일 leading 제목은 유지한다. 키보드 탐색의 기존 DOM 순서는 변경하지 않는다.
  - 공용 알림 panel은 열릴 때와 header 크기가 바뀔 때 실제 header 하단 위치를 관측해 그 아래에 배치한다. 두 줄 검색 영역을 고정 60px 위치의 panel이 덮지 않도록 한다.
  - 사용자 메뉴 dropdown 폭은 공용 header의 `SSOO_HEADER_USER_MENU_DROPDOWN_WIDTH`가 소유하고, 앱은 사용자 메뉴 렌더러에 전달된 `dropdownWidth`를 그대로 넘긴다.
  - header primary CTA 최소 폭은 공용 header의 `SSOO_HEADER_PRIMARY_ACTION_MIN_WIDTH`가 소유하며, 현재 5개 앱의 최대 label인 `새 프로젝트` 기준으로 맞춘다.
  - 앱 메인 header 검색은 `useSsooGlobalHeaderSearch`가 만든 controlled search config를 소비해야 하며, 앱은 검색 가능 여부와 통합 검색 탭 open action만 주입한다.
  - 앱 메인 header primary CTA는 새 프로젝트, 새 게시물, 새 기회, 새 사용자처럼 도메인 생성 진입점이어야 하며, 새로고침이나 disabled status chip으로 대체하지 않는다.
  - 앱은 버튼 클릭 action, notification count/panel, 사용자 세션만 주입한다.

- `SsooHeader`
  - SSOO header height/background/action alignment를 공통화하는 low-level primitive다.
  - 검색, 좌측, 중앙, 액션 영역은 slot으로 받는다.
  - 앱별 header adapter가 직접 조립하는 기본 entrypoint가 아니라 `SsooAppHeader` 내부에서 소비하는 공용 shell이다.

- `SsooHeaderSearchBox`
  - 공통 header 검색 입력 primitive.
  - placeholder 문구는 공용 기본값을 사용한다.
  - 자동완성 시각 처리는 `web-shell`의 `data-ssoo-header-search`와 공용 CSS가 소유한다. 브라우저 자동완성 배경은 테마의 헤더색과 전경색 10%를 합성한 불투명 inset shadow로 덮고, 테두리는 그 배경에 전경색 20%를 합성해 원래 반투명 테두리의 외형을 유지한다. 입력 글자·커서·placeholder 색상과 기존 focus ring을 보존하며, 앱별 예외나 범용 Input/로그인 입력 스타일 변경 없이 기존 검색 값 복구와 분리한다.
  - 실제 입력 상태, Enter submit, 검색 path/title 생성은 `useSsooGlobalHeaderSearch`가 소유하고, 각 서비스 adapter는 통합 검색 탭 open action만 소유한다.

- `SsooAiSearchPage`, `SsooGlobalSearchPage`, `SsooGlobalSearchResultCard`, `SsooSourceFilterBar`
  - 검색 content page 조립, toolbar, 결과 내 재검색, 결과 panel, blocked source summary, loading/empty/error 표면은 `SsooAiSearchPage` 계열 공용 모듈이 소유한다.
  - SSOO 통합 검색 화면은 `SsooGlobalSearchPage`가 `SsooAiSearchPage`를 소비하는 adapter로 제공한다. source-app filter chip은 main content slot의 toolbar 아래 결과 영역 첫 상단에 `SsooSourceFilterBar`로 주입하고, source filter 선택 전 기본 검색 범위는 모든 provider다.
  - 검색 보조 영역은 `sidecarNarrowBehavior` 선택값을 기존 content page에 전달한다. 기본값은 `overlay`로 유지하며, 사용자 승인-16(BMS)·승인-17(Admin/PMS/SNS/DMS)에 따라 다섯 앱의 통합 검색 화면이 명시적으로 `auto-close`를 선택해 작업공간이 부족하면 결과를 우선 표시한다. 기존 패널 열기/닫기·충분히 넓은 화면의 나란히 배치와 문서 본문 패널은 보존한다. 공용 기본값 자체는 바꾸지 않는다.
  - 앱별 `/ssoo/search` 페이지는 `useCommonGlobalSearchAdapter`만 소비한다. 앱은 현재 앱 탭 열기 action만 주입하고 `createCommonSearchApi`, API base URL, app URL config, `resolveCommonSearchResultHref`, query/source filter parsing을 페이지 안에서 반복하지 않는다.
  - 승인-18에 따라 PMS/DMS의 공식 `/ssoo/search` 진입점은 기존 보호 레이아웃 안에서 앱의 기존 화면 틀을 렌더한다. 직접 검색 주소에서 헤더 재검색·필터 선택은 주소와 탭 경로를 맞추고, 루트 주소에서 시작한 기존 검색은 주소를 고정한다. DMS는 루트 새로고침 시 홈 활성화·저장 검색 탭 재선택 동작을 보존한다. PMS는 같은 사용자 저장 검색 탭을 복원하며 사용자 변경·로그아웃 상태 정리는 유지한다.
  - DMS 문서 결과처럼 도메인 특화 card가 이미 존재하는 경우 앱은 `renderResult` slot으로 자기 카드만 주입한다. 공용 recipe는 renderer slot을 제공하고, 앱은 새 page shell을 만들지 않는다.
  - 현재 전역 endpoint는 provider registry의 keyword/metadata 검색과 DMS hybrid 검색을 조합한다. 공용 타입은 `ranker`, `capabilities`, `blockedSources`를 포함하며, `capabilities`는 provider별 `keyword`/`metadata`/`semantic`/`vector`/`ragContext` 준비 수준을 구분한다. `ragReady`는 하위 호환 필드이며 RAG context assembly가 실제 제공되는 경우에만 true로 둔다.

- `SsooHeaderActionButton`, `SsooHeaderIconButton`, `SsooHeaderNotificationButton`
  - header action button, icon button, notification trigger/badge의 hit-area, hover, icon size, disabled 상태, badge 위치/크기를 공통화한다.
  - 알림센터 패널은 별도 공용화 대상이지만, header에 노출되는 알림 trigger 표면은 이 primitive를 통해 통일한다.

- `SsooHeaderNotificationCenter`, `SsooNotificationPanel`
  - header notification trigger, popover positioning, backdrop, empty/loading/read/unread group, mark read/unread, primary/secondary action, icon sizing/spinner, show-more control을 공통화한다.
  - 앱은 알림 query/mutation/event stream, unread/read item 배열, category/action label/icon data, click handler만 주입한다.
  - 패널 `style`, `className`, backdrop DOM, outside-click/escape handling, icon size class, loading spinner class, font/typography class는 앱이 소유하지 않는다.
  - 공용 panel/content primitive는 앱-local Tailwind typography extension에 의존하지 않는다. 필요한 semantic text utility는 `packages/web-shell/src/styles/ssoo-global.css`가 5개 앱 공용으로 보장한다.

- `SsooMdiTabBar`
  - 5개 앱의 full MDI tabbar entrypoint다.
  - 스크롤 버튼, home tab, 일반 tab, drag reorder, close/minimize action hit-area, active/dirty/status/icon 양식을 공통화한다.
  - 앱은 열린 탭 배열, active tab id, icon/status/action 데이터, activate/close/reorder handler만 주입한다.
  - tabbar container height, shell class, scroll area class는 공용 metric/style로 고정하며 앱별 override prop을 제공하지 않는다.
  - 크기 관찰 콜백은 React 상태 변경과 active tab reveal을 다음 animation frame으로 미룬다. 관찰 전달 중 상태 변경은 지연 로드된 MDI 페이지 같은 대기 중 동기 렌더를 전달 도중 커밋시켜 `ResizeObserver loop completed with undelivered notifications` 오류를 만든다. 바깥 폭 변경 시 active tab reveal, 안쪽 폭 변경 시 스크롤 버튼 갱신과 탐색 위치 보존은 유지한다. 회귀 검사는 `scripts/verify-tabbar-resize-delivery.test.mjs`다.
  - PMS/DMS/SNS/BMS/Admin은 `SsooTabBarShell`과 `SsooTabBarItem`을 직접 조립하지 않고 이 컴포넌트를 통해 full MDI 표면을 소비한다.

- `SsooTabBarShell`
  - `SsooMdiTabBar`가 내부에서 사용하는 MDI tabbar container primitive다.
  - root public API로 export하지 않고, 앱 tabbar adapter가 직접 소비해 route strip/static/no-tabbar 형태를 만들지 않는다.

- `SsooTabBarHomeButton`, `SsooTabBarItem`, `SsooTabBarControlButton`
  - home tab, 일반 tab, 좌우 control hit-area/active styling을 공통화한다.

- `SsooTabBarIcon`, `SsooTabBarCloseButton`, `SsooTabBarStatusDot`
  - tab icon sizing/color, close/minimize hit-area, dirty/edit status dot을 공통화한다.
  - 앱 tabbar는 `closeSlot` 같은 arbitrary action markup을 조립하지 않고, `SsooTabBarItem`의 `statusTone`, `actionIconSlot`, `onActionClick` 같은 데이터/action prop으로 표현한다.
  - `SsooTabBarItem` public API는 `closeSlot` 같은 arbitrary action slot을 제공하지 않는다. action surface는 `actionIconSlot`과 `onActionClick`을 통해서만 소비한다.
  - SNS 같은 route-backed section 이동도 별도 route tabbar mode나 route-specific primitive가 아니라 `SsooMdiTabBar`에 열린 탭 데이터와 domain action을 주입해 표현한다.

- `SsooRegisteredMdiContentArea`, `SsooMdiContentArea`, `SsooMdiContentPane`, `SsooContentAreaSurface`, `SsooContentAreaEmptyState`, `SsooContentAreaState`
  - 열린 탭 목록 기반 keep-alive MDI content mapper, active/hidden pane, route/admin/workspace content surface, empty state layout을 공통화한다.
  - 앱 ContentArea는 `SsooRegisteredMdiContentArea`와 `defineSsooMdiPageRegistry`만 root public API로 소비한다. 저수준 `SsooMdiTabbedContentArea`는 `web-shell` 내부 구현으로 남기고 root public API로 export하지 않는다.
  - 앱 TS/TSX 소스 전체에서 저수준 `SsooMdiContentArea`, `SsooMdiContentPane`, `SsooMdiTabbedContentArea` 직접 소비를 금지한다. 이 우회는 `verify:ssoo-frame`가 앱 소스 전역 스캔으로 차단한다.
  - 5개 앱은 content slot을 route `children` fallback이나 local `<main>` 중첩으로 처리하지 않고, 열린 탭 배열과 registry를 기준으로 `SsooRegisteredMdiContentArea`를 소비해 공용 MDI pane을 간접 소비한다.
  - page route는 `contentPage`만 사용한다. `contentPage`는 `SsooContentPageTemplate` 또는 이를 감싼 domain/shared-surface/settings/handoff adapter를 거쳐야 하고, 공용 user profile/settings surface도 `@ssoo/web-auth`의 `createSsooUserSurfaceRouteContentPageElement()`를 통해 `contentPage`로 렌더링한다. 이 route-level user-surface helper는 profile route를 shared-surface content page helper로, account settings route를 `SsooSettingsPage` content page helper로 분기하므로 앱 ContentArea가 user-surface body, profile/settings tab path, page description, page tone을 직접 조립하지 않는다. profile shared-surface adapter는 기본 constrained 폭을 유지하고 `contentSurface="plain"`으로 `profile` page tone을 노출한다. account settings는 `SsooSettingsPage`가 `settings` page tone, settings index rail, settings body shell을 소유하고 `SsooUserSurfacePage`는 계정 설정 필드 body만 주입한다. `mainContentLayout`, `mainContentMaxWidth`, `mainContentSurface` 같은 raw opt-out을 사용하지 않는다. shared user profile/settings 내부 root도 `max-w-*`/`mx-auto`로 폭을 다시 정의하거나 page-level `h1`/description을 중복 렌더링하지 않는다. 저장/편집/취소 같은 page-level action은 profile route에서는 `useSsooSharedSurfacePageHeaderActions()`, account settings route에서는 `useSsooSettingsPageHeaderActions()`로 header action bridge에 등록하고, 본문 내부 page action button으로 다시 렌더링하지 않는다. canonical `/__user/*` path는 `SSOO_SHARED_USER_SURFACE_PATH_PREFIX` route-policy 상수와 5앱 middleware rewrite로 루트 셸에 연결하고, 실제 렌더링은 각 앱 ContentArea registry가 수행한다. `@ssoo/web-auth` account center resolver의 기본 profile/settings href도 `/__user/profile/me`, `/__user/settings`를 사용하고 `/profile/*`, `/settings` 입력은 `normalizeSsooUserSurfaceRouteEntryPath()`/`parseSsooUserSurfaceRouteEntry()` shared route-entry helper boundary에서 canonical path로 정규화한다. legacy `/profile/*`, `/settings` direct entry redirect는 SNS compatibility boundary에 한정하며, Admin/BMS/PMS/DMS middleware가 `/settings` 같은 도메인 route를 공용 사용자 표면으로 가로채면 안 된다. direct `/__user/*` browser entry는 각 앱 layout bootstrap에서 `parseSsooUserSurfaceRouteEntry()`/`getSsooUserSurfaceTabId()`로 canonical user-surface MDI tab을 열어야 하며, PMS/DMS 같은 탭 전용 앱도 홈/local adapter tab을 active로 유지하면 안 된다. stale route redirect는 `routeHandoffPage` adapter boundary를 통과하는 `contentPage`로만 허용한다. `legacyException` route kind는 public page assembly contract가 아니다. `shellPage` route kind와 `ShellPageContainer`는 public page assembly contract가 아니다.
  - `contentPage.render`는 임의 `ReactNode`를 반환하지 않고 branded `SsooMdiContentPageElement`를 반환한다. 직접 recipe는 `createSsooContentPageTemplateElement()`, 승인된 domain adapter는 `SSOO_CONTENT_PAGE_ADAPTER_NAMES`에 등록된 `adapterName`과 `createSsooContentPageAdapterElement()`를 사용한다.
  - 앱은 page registry, tab context/provider, route path를 탭 옵션으로 바꾸는 adapter만 소유하고 pane positioning/display/overflow/background/hidden 처리는 `web-shell` primitive가 소유한다.
  - 저수준 MDI mapper는 앱별 `paneClassName`/`paneScroll`/`paneTone` 같은 format override를 받지 않는다. 페이지 여백, 폭, 세부 스크롤은 content pane 밖의 frame 형식이 아니라 각 page/template component가 소유한다.
  - 비활성 MDI pane은 `SsooMdiContentPane`의 inline `display: none` guard로 숨김을 보장한다. 앱은 active tab 계산만 주입하고 숨김 구현이나 pane display class를 재정의하지 않는다.
  - loading/empty/notice/error 같은 content area 상태 표면은 `SsooContentAreaState`를 소비한다. 앱은 메시지와 variant만 주입하고 중앙 정렬, spinner, typography, background token을 직접 소유하지 않는다.

- `SsooSidebarShell`
  - `collapsible` mode가 유일한 앱 sidebar 동작의 low-level shell이다.
  - `expanded=true`면 expanded width를 main offset에 반영한다.
  - `expanded=false`면 collapsed width를 main offset에 반영하고, sidebar hover 시 expanded width로 커져 full content를 보여준다.
  - header/search/rail/content/footer는 slot으로 받는다.

- `SsooSidebarSurface`
  - 5개 앱의 main sidebar entrypoint다.
  - brand header, collapse toggle, collapsed rail, hover reveal, search toolbar, refresh affordance, section header, section chevron, footer의 표현/동작 계층을 소유한다.
  - 5개 앱 main sidebar의 brand title은 `packages/web-shell/src/app-identity.ts`의 shared identity를 사용하고, brand subtitle은 비워 둔다. 설정 컨텍스트처럼 앱 브랜드가 아닌 보조 surface는 별도 title/subtitle을 주입할 수 있다.
  - brand 영역에 닫기/뒤로가기 같은 action이 필요하면 앱은 `brandAction`의 icon/event만 주입하고, button 크기/색/hover/disabled 양식은 공용 surface가 소유한다.
  - sidebar 검색 입력의 placeholder는 `SSOO_SIDEBAR_SEARCH_PLACEHOLDER`의 “목록 내 검색..”으로 통일한다. 좌측 아이콘, clear 버튼 위치/크기/hover 상태와 rail/clear label 기본값은 공용 surface가 소유하고, 앱은 검색값, 변경/초기화 handler만 주입한다.
  - 앱은 section id/title/icon/expanded/onToggle/children, search value/onChange/onClear, refresh onClick, item click action 같은 도메인 바인딩만 주입한다.
  - 앱 main sidebar에서 `SsooSidebarShell`, `SsooSidebarBrandHeader`, `SsooSidebarToolbarAction`, `SsooSidebarSearchBox`, `SsooSidebarSectionChevron`, `SsooSidebarFooter`, `SsooCollapsedRailButton`을 직접 조립하지 않는다.

- `SsooSidebarBrandHeader`, `SsooSidebarToolbar`, `SsooSidebarToolbarAction`, `SsooSidebarSearchBox`, `SsooSidebarSection`, `SsooSidebarSectionChevron`, `SsooSidebarFooter`
  - sidebar의 브랜드, 검색/도구, toolbar action, section header/collapse affordance, footer shape를 공통화하는 low-level primitive다.
  - collapsed 상태의 label/footer reveal은 공용 prop으로 표현하고 앱별 DOM fork로 만들지 않는다.

- `SsooSidebarTree`, `SsooSidebarSearchableTree`, `filterSsooSidebarTree`
  - main sidebar section content의 flat row, route row, favorite/open-tab row, menu tree, file tree 렌더링을 하나의 tree 경로로 공통화한다.
  - flat row도 leaf node로 표현하며, section header 아래 항목은 tree child처럼 한 단계 들여 그린다.
  - row height, indentation, active/disabled/hover 상태, trailing action group spacing은 공용 tree가 소유한다.
  - main sidebar tree는 `indentStep`, `rowClassName`, `buttonClassName` 같은 format override를 공개하지 않는다.
  - `SsooSidebarSearchableTree`는 `SsooSidebarSurface`의 검색 context를 읽어 각 section 내부 항목을 같은 규칙으로 필터링한다. 검색 중 폴더 node는 자동 확장하고, 검색 0건 상태 문구는 공용 기본값을 사용한다.
  - 앱은 section 정의, 데이터 바인딩, item click action, search text adapter, 필요한 경우 자식 node clone adapter만 소유한다.
  - PMS 메뉴 트리와 DMS 파일 트리처럼 데이터 모델이 달라도 row/section/search/refresh UX는 같은 primitive를 소비해야 한다.
  - `SsooSidebarList`, `SsooSidebarListItem`, `SsooSidebarItem`은 root public API에서 제거하고, 5개 앱 main sidebar content adapter는 `SsooSidebarTree`만 사용한다.

- `SsooSidebarTreeActionButton`, `SsooSidebarTreeNodeIcon`, `SsooSidebarTreeStatusBadge`
  - main sidebar tree row의 후행 action 버튼, node icon 크기/색상, status badge typography를 공통화한다.
  - 앱은 어떤 icon을 쓸지, 어떤 tone/active 상태인지, 클릭 시 어떤 도메인 action을 실행할지만 주입한다.
  - main sidebar content adapter가 직접 `h-control-h-sm`, `group-hover:opacity-*`, `text-[10px]` 같은 row 표현 class를 소유하지 않는다.

- `SsooSidebarState`, `SsooSidebarEmptyState`, `SsooSidebarSectionNote`
  - sidebar section 안의 empty/loading/error/note spacing과 typography를 공통화한다.
  - 앱은 메시지와 상태 종류만 주입하고, 빈 상태/로딩/오류/설명문 layout class를 직접 지정하지 않는다.

- `SsooSettingsPage`, `createSsooSettingsPageContentPageElement`, `useSsooSettingsPageHeaderActions`
  - SSOO 전체 앱 설정 화면의 완성 content-page recipe를 공통화한다.
  - breadcrumb/header/settings tone, left sub-content index rail, settings body shell, state surface, header action bridge는 `web-shell`이 소유한다.
  - 설정 page recipe는 기본 page title/description을 자동 생성하지 않는다. 소비 앱이 명시적으로 주입한 title/description만 header에 노출한다.
  - 도메인 앱은 section/group/item 데이터, 저장/검증/권한 바인딩, field/custom slot body만 주입한다.
  - 선택적 `headerSlot`은 제목·주 작업 아래, 독립 스크롤하는 설정 본문 밖에 작업 결과·오류·복구 표면을 주입한다. 직접 컴포넌트와 MDI content-page helper는 같은 조립 함수를 사용한다. 기존 `bannerSlot`/`pendingSummarySlot`/`topSlot`은 본문 위치를 유지한다. 업무 메시지·권한·재시도는 소비 모듈 소유이며, 이 슬롯이 외곽 스크롤에서도 항상 고정된다는 보장은 없다. 작은 창에서 결과 인지와 본문 재도달을 실제 검수한다.

- `SsooSettingsSurface`, `SsooSettingsMainPanel`
  - `SsooSettingsPage` 내부에서 설정 본문 layout을 공통화한다.
  - 도메인 앱은 이 surface/main panel을 직접 조립하지 않고 `SsooSettingsPage`의 body slot에 도메인 콘텐츠를 주입한다.

- `SsooSettingsBanner`, `SsooSettingsPendingSummary`
  - 설정 화면의 오류/성공 상태와 저장 예정 요약을 공통화한다.
  - 실제 메시지, 변경 항목 계산, field/custom renderer는 소비 앱이 소유한다.

- `createSsooSettingsSidebarSections`
  - settings mode sidebar의 검색 결과 section과 설정 메뉴 tree section 렌더링을 공통화한다.
  - 앱은 setting registry, access predicate, active section 판정, section open action, refresh action만 소유한다.
  - 검색 결과 row, optional section/field status badge, empty state, menu group tree 표현은 `web-shell` factory가 `SsooSidebarSurface`/`SsooSidebarTree` 계층으로 만든다. active row는 배경/폰트 상태로 표현하고 `열림` 같은 중복 상태 badge를 기본으로 만들지 않는다.

- `SsooPageBreadcrumb`, `SsooPageHeader`, `SsooPageChromeStack`, `SsooContentPageTemplate`, `SsooPageIndexRail`
  - 문서 페이지, 설정 페이지, Admin 운영 페이지처럼 도메인 목적이 분명한 page surface의 경로 표시, CTA header, 상단 stack gap/padding, content page slot layout을 공통화한다.
  - 공용 컴포넌트는 item/action/icon slot만 받으며, file path parsing, 저장/삭제/검증 같은 도메인 action은 소비 앱이 소유한다.
  - breadcrumb/header/top-stack과 content page slot의 폭, gap, padding, border, overflow, page tone/state는 `web-shell`이 소유한다. `SSOO_PAGE_CHROME_METRICS`, `SSOO_PAGE_CHROME_CLASSES`, `SSOO_CONTENT_PAGE_METRICS`, `SSOO_CONTENT_PAGE_TONE_CLASSES`가 플랫폼 전역 page render metric source다.
  - page tone/state/header/index/panel 보조 색은 `packages/web-shell/src/styles/ssoo-global.css`의 `ssoo-content-page-tone-*`, `ssoo-content-page-state-tone-*`, `ssoo-sectioned-shell-toolbar-tone`, `ssoo-settings-subtle-surface` 같은 CSS-backed class를 사용한다. page recipe 재료에서 `bg-ssoo-content-bg/30`, `bg-ssoo-primary/15`, `text-ssoo-primary/70` 같은 CSS-variable slash opacity utility를 쓰지 않는다.
  - 문서형 main content 폭은 975px이며 업무·설정·프로필 외곽 프레임은 공용1325px, left/right sub-content rail과 sidecar 폭은 340px로 맞춘다. raw `contentMaxWidth={null}` 대신 비교형 화면은 `pageVariant="fluid"`, main-only 자율 캔버스형 화면은 `pageVariant="canvas"` recipe variant를 사용한다.
  - Breadcrumb row는 24px, page header는 54px 기준으로 시작해 문서 페이지와 설정 페이지의 상단 위치를 맞춘다. 소비 앱이 설정 색인 rail, 문서 sidecar, 본문 surface에 별도 `min-h-*`, `px-*`, `py-*`, `border-*`, `bg-*` page recipe class를 직접 두지 않는다.
  - 설정 본문 내부 색인이나 페이지 목차형 필수 rail은 `SsooPageIndexRail`을 사용하고, 앱 page가 nav/button/meta chip surface class를 다시 정의하지 않는다. rail header와 item meta chip은 opt-in이며 기본 설정 화면에서는 field/custom anchor label만 노출한다.

- `SsooWorkspacePage`, `SsooDataWorkspacePage`, `SsooDataGrid`
  - `SsooWorkspacePage`는 일반 업무/데이터 작업 surface의 범용 page recipe다. breadcrumb, 제목·조건·본문의 공통 폭과 본문 스크롤, 빈 main slot을 소유한다. `contentWidth` 기본값은 `platform`(1325px)이며 제목·조건·본문 전체에 같은 제한 폭과 외곽16px 패딩을 적용한다. `fluid`는 명시적으로 선택한 비교형 화면에만 적용한다. `scrollBody`는 별도 테두리·패딩을 만들지 않는다. 구역/요약/접힘은 `SsooWorkspaceSection`/`SsooWorkspaceSummary`/`SsooWorkspaceDisclosure`, 카드형 목록 조립은 `SsooWorkspaceCollection`, 목록 표면과 작업 열·필터 기본 상태는 `SsooDataGrid`가 소유한다.
  - `SsooDataWorkspacePage`는 `SsooWorkspacePage` 위에 얹는 데이터/grid preset이다. header 내부 action/filter controls, 접힘 필터, data content shell, grid/pagination/second-grid 조립을 제공하되 도메인 데이터와 action은 소비 앱이 주입한다.
  - `SsooDataGrid`는 AG Grid Community 36.3.0(MIT)의 정렬·필터·가상화·열 조작을 사용하는 공용 어댑터다. 앱은 독립 `SsooGridColumnDef`, 업무 ID, 사용자/조회 범위, 기존 업무 셀과 동작을 주입한다. 서버 페이지의 정렬·검색과 업무 변경은 앱 소유이며, 병합·계층·붙여넣기 업무 시트를 평면 목록으로 대체하지 않는다. [그리드 설계와 적용 기준](2026-11-10-platform-grid-design.md), [전수 대장](2026-11-10-platform-grid-inventory.json), [검증 기록](2026-11-10-platform-grid-verification.md)을 함께 관리한다. 셀 안의 작업·링크·보조 문구·상태, 입력 표, 밀도와 실제 여백은 [그리드 표현 공용 계약](2026-11-13-platform-grid-presentation-standard.md)을 따른다. 엔진 재사용만으로 표현 표준화 완료를 선언하지 않으며 직접 셀 밖의 helper와 조건부 표도 검수한다.
  - 열의 `flex`·`dataType`·`filterValues`·`wrapText`와 목록의 `heightMode`·`density`·`dataScopeLabel`로 폭·조건·높이·범위를 명시한다. 내용 맞춤은 측정한 폭을 유지하고 화면 맞춤/기본 보기는 가변 배분을 복원한다. 사용자 저장 폭과 보기 이름은 분리해 보존하며, 서버 페이지 내부 필터로 전체 검색을 대신하지 않는다. [사용성 계약과 검증 계획](2026-11-12-platform-grid-usability-plan.md)을 따른다.
  - 업무 화면의 main slot에는 grid뿐 아니라 form, chart, summary panel, preview 같은 컴포넌트를 넣을 수 있다. `contentWidth`는 breadcrumb·header·조건·본문을 포함한 전체 frame에 적용한다. 본문만 별도 폭으로 제한하지 않는다.

- `SsooSectionedShell`, `SsooPanelFrame`, `SsooCollapsibleSection`
  - page 본문 toolbar/body/footer 구획, 우측 panel frame, panel section 접기/펼치기 동작을 공통화한다.
  - 하위 UI 조각을 공용화한 뒤, 도메인 중립 page template/recipe는 [Content Page Assembly Standard](content-page-assembly-standard.md)에 따라 `web-shell` recipe로 승격한다.

- `SsooKeyValueSection`, `SsooTextSection`, `SsooChipListSection`, `SsooActivityListSection`
  - sidecar 또는 page 보조 패널 안에서 반복되는 key-value, 설명문, chip list, activity list section 양식을 공통화한다.
  - 최종 도메인 페이지는 소비 앱이 소유하지만, 도메인 로직 없이 slot만 조립하는 페이지 template/recipe는 `web-shell` 소유로 승격한다. DMS `PageTemplate`은 이 승격의 기준 구현이다.

## 설정/제어/운영 UI 표준

설정/제어/운영 표준은 앱 frame primitive를 유지한 채 설정 컨텍스트로 전환하고, 각 slot에 설정용 데이터를 주입하는 구조를 기준으로 한다.

- App frame: `SsooAppFrame`/`SsooWorkbenchShell` 같은 기존 frame primitive를 유지한다. 별도 SettingsShell 컴포넌트 세트를 만들지 않는다.
- Header: 앱별 main header slot은 같은 `SsooAppHeader` entrypoint를 사용한다. 앱 메인 header는 검색/새로 만들기/알림/사용자 메뉴 surface를 같은 순서와 크기로 노출한다. 설정 컨텍스트는 앱 상단 header slot을 유지하되 header 내부 content를 비우고, 설정 sidebar brand 영역의 뒤로가기 action과 `설정` title만 노출한다.
- Sidebar: 설정 진입 시 sidebar slot은 같은 `SsooSidebarSurface` 소비 컴포넌트에 설정 메뉴 트리/검색 데이터를 주입한다. 설정 검색 결과 section과 설정 메뉴 tree section은 `createSsooSettingsSidebarSections`가 만들고, 설정 전용 shell sidebar primitive를 새로 만들지 않는다.
- Settings page tabs: 설정 메뉴 클릭은 frame tabbar slot의 기존 `TabBar`에 설정 페이지 탭을 연다. `TabBar`는 workspace/settings로 탭 데이터를 분리하지 않고 전체 열린 탭 배열을 `SsooMdiTabBar`에 넘긴다.
- Settings mode invariant: 설정 모드가 활성화되면 활성 content tab도 반드시 `/settings/{surface}/{sectionId}` 경로여야 한다. shell만 settings variant이고 active content tab이 문서 탭이면 문서 본문/문서 패널이 설정 화면에 남으므로, frame coordinator는 non-settings active tab을 감지하면 settings mode를 해제하고 `ContentArea`는 공용 MDI의 기본 active-tab 규칙만 따른다.
- Settings mode source of truth: DMS의 settings mode는 독립적으로 오래 살아 있는 flag가 아니라 active tab path에서 파생된다. active tab이 `/settings/{surface}/{sectionId}`이면 settings mode를 켜고, 홈/문서/AI 같은 non-settings tab이 active가 되면 tab store 변경 시점에 settings mode를 즉시 해제한다. 저장 snapshot scope(`system`/`personal`)와 tab path surface(`operations`/`system-settings`/`management`/`personal-settings`)는 분리한다.
- Main content: 설정 본문은 `ContentArea` keep-alive tab 안에서 `SsooSettingsPage`를 소비한다. `SsooSettingsPage`가 `SsooContentPageTemplate`, `SsooPageIndexRail`, `SsooSettingsSurface`, `SsooSettingsMainPanel`, 상태 surface, header action bridge를 조립하고, field/custom slot 같은 실제 본문은 도메인 앱이 소유한다.
- 설정 본문 내부 색인은 `leftSubContentSlot`으로 주입한다. 색인은 현재 section의 field anchor와 section metadata의 `indexItems`로 정의한 custom slot anchor처럼 본문 내부 탐색에 한정한다. 이는 접히는 보조 패널이 아니라 설정 본문을 구성하는 필수 sub-content rail이며, rail 폭/패딩/border/overflow는 `SsooContentPageTemplate`이 소유하고 header/item/meta chip 표면은 `SsooPageIndexRail`이 소유한다. 기본 색인 rail은 `항목` 같은 title, section 설명, scope/status badge를 자동으로 노출하지 않는다.

이 표준은 DMS 설정 화면에 먼저 적용하고, 이후 Admin의 설정/제어/운영성 화면에도 같은 경계를 적용한다. Admin 앱 메인 header는 운영 앱이어도 5개 앱 메인 header 기준에 포함되므로 검색, 새 사용자 CTA, 알림, 사용자 메뉴 surface를 유지한다.

## PMS 100% 기준

PMS는 SSOO 플랫폼의 workbench 기준 앱이다. 여기서 말하는 100%는 기능 수량이 아니라, 이후 BMS/SNS/Admin/DMS가 따라올 수 있는 `공용 frame + 도메인 slot/data` 계약이 소스와 런타임에서 동시에 성립한 상태를 뜻한다.

### 100% 완료 조건

1. 외곽 frame은 `@ssoo/web-shell`이 소유한다.
   - PMS 앱 layout은 `SsooWorkbenchShell`을 사용한다.
   - sidebar/header/tabbar/content는 앱 내부 DOM 복사본이 아니라 slot으로 주입한다.
   - frame width, content offset, header/tabbar 위치 계산은 서비스별 재구현을 금지한다.
2. sidebar는 workbench IA의 기준 동작을 제공한다.
   - main sidebar는 `SsooSidebarSurface`를 사용한다.
   - 펼침 상태는 검색, 즐겨찾기, 현재 열린 페이지, 전체 메뉴, 관리자/보조 섹션을 가진다.
   - 접힘 상태는 rail을 제공하고, hover 시 floating panel이 아니라 전체 sidebar가 expanded width로 펼쳐진다.
   - 실제 메뉴/권한/favorite/open-tab 데이터는 PMS store/API가 소유한다.
   - 검색 입력/clear 버튼, refresh action, section chevron, footer, collapsed rail은 `SsooSidebarSurface`가 소유하고, 즐겨찾기/열린 탭 flat row와 전체 메뉴/관리자 recursive row는 모두 앱이 `SsooSidebarTree` node adapter로 주입한다.
   - tree row의 action 버튼/icon/status/state/note 표현은 `SsooSidebarTreeActionButton`, `SsooSidebarTreeNodeIcon`, `SsooSidebarTreeStatusBadge`, `SsooSidebarState`, `SsooSidebarSectionNote`가 소유한다.
3. header는 공용 표면과 도메인 action을 분리한다.
   - 앱 header adapter는 `SsooAppHeader`를 사용한다.
   - 검색 input, primary action, notification trigger/badge, 사용자 메뉴 dropdown 폭의 shape와 검색 placeholder는 공용이고, 검색 상태/submit action/알림 수/사용자 세션은 PMS가 소유한다.
   - 앱 메인 header의 주요 도메인 CTA는 실제 생성 동작으로 연결되어야 하며 장식 버튼, 새로고침, disabled status chip으로 남기지 않는다.
4. tabbar는 MDI workbench 기준 동작을 제공한다.
   - 상태 전이는 `mdi-lifecycle.ts`의 `createSsooMdiActions`, 확인창은 `mdi-prompt.tsx`, 노출·스크롤은 `SsooMdiTabBar`가 단독 소유한다. 홈 포함 16개 한도에서 기존 탭은 재선택하고, 신규 화면은 닫을 탭을 명시적으로 선택한 뒤 원자적으로 교체한다. 취소 시 탭·활성 화면·입력을 유지한다. 미저장 정보는 담당 앱에서 주입하며 일반 닫기와 교체 모두 공통 확인을 따른다.
   - 같은 탭의 다른 대상으로 명시 이동하면서 미저장 폐기를 확정한 경우, 경로와 `refreshVersion`을 함께 갱신해 해당 pane의 편집 범위만 재생성한다. 취소·동일 대상 재선택·clean 이동·초안 보존 보기 전환은 재생성하지 않는다. 같은 대상에서 진행하던 이전 새로고침의 늦은 완료는 이동 후 pane을 초기화할 수 없으며 다른 탭의 새로고침은 유지한다.
   - 앱은 도메인 탭 식별·파라미터·권한·URL 연결·저장 키를 소유한다. 앱별 한도 처리, 가장 오래된 탭 자동 닫기, 별도 확인창, 스크롤 복제를 금지한다. 상세 검수: [공통 탭 수명주기](2026-11-23-shared-mdi-lifecycle.md).
   - 앱 tabbar adapter는 `SsooMdiTabBar`를 사용한다.
   - 홈 탭은 고정이고, 업무 탭은 열기/활성화/닫기/순서변경/스크롤 컨트롤이 동작한다.
   - tab icon, close action, dirty/status affordance는 `SsooMdiTabBar` 내부 보조 primitive가 소유하고 PMS는 icon 종류와 click action만 주입한다.
5. content area는 keep-alive MDI 계약을 제공한다.
   - 앱 keep-alive entrypoint는 `SsooRegisteredMdiContentArea`이며, pane surface는 `web-shell` 내부의 `SsooMdiContentPane`과 `SsooContentAreaEmptyState`가 담당한다.
   - 열린 탭의 컴포넌트를 동시에 마운트하고 비활성 탭은 숨김 처리하여 state를 보존한다.
   - 비활성 pane의 숨김은 Tailwind `hidden` class와 소비 앱 display class의 CSS 순서에 의존하지 않고, 공용 `SsooMdiContentPane`의 inline display guard가 보장한다.
   - route/page registry는 PMS가 소유하되, 앱 ContentArea는 `SsooRegisteredMdiContentArea`를 통해 registry를 주입하고 등록되지 않은 path는 명시적인 준비 상태로 표시한다.
   - 탭 context를 통해 현재 탭의 title/path/params를 페이지에 제공한다.
6. PMS 메뉴 IA는 기준 업무 진입점으로 정리한다.
   - 1차 기준 메뉴: 홈, 내 프로젝트, 조치 필요, 종료/전환, 전체 운영 현황.
   - request/proposal/execution/transition 및 admin/status route는 전환 안정성을 위해 routable legacy/status entry로 유지할 수 있지만, 기준 좌측 메뉴의 중심은 업무 큐다.
7. 설정/관리 경계는 플랫폼 공용화 원칙을 따른다.
   - SSOO 공통 설정/권한/조직/사용자 운영은 Admin이 owning한다.
   - PMS는 프로젝트 실행/인계/closeout에 필요한 도메인 컨텐츠와 액션을 owning한다.
   - 도메인별 system settings가 필요하면 공용 settings surface/slot 위에 PMS content adapter로 얹는다.
8. 검증은 소스, 빌드, 런타임, Docker 반영까지 닫는다.
   - 소스 계약: `pnpm run verify:ssoo-frame -- --skip-runtime`.
   - PMS readiness: `pnpm run verify:pms-launch -- --skip-runtime`.
   - 빌드: `pnpm --filter @ssoo/web-shell build`, `pnpm --filter @ssoo/web-auth build`, `pnpm --filter web-pms build`.
   - 레포 하네스: `pnpm run codex:preflight`, `pnpm run codex:push-guard`가 `verify:ssoo-frame` 소스 계약을 포함한다.
   - 턴 종료 전 affected Docker 서비스를 rebuild/up 하고 HTTP status를 확인한다.

## 서비스 적용 기준

### PMS

- `SsooWorkbenchShell sidebarMode="collapsible"`를 사용한다.
- PMS sidebar store, open tabs, favorites, section 확장 상태는 PMS가 소유한다.
- PMS main sidebar는 `SsooSidebarSurface`를 사용하고, favorites/open tabs/menu/admin tree node data와 action/search text만 주입한다. 검색 placeholder, clear 버튼, tree filtering, tree row action/icon, empty state 양식은 `web-shell` primitive가 소유한다.
- header와 MDI tabbar의 frame/shape는 `SsooAppHeader`, `SsooMdiTabBar`를 소비한다.
- `ContentArea`는 `SsooRegisteredMdiContentArea`를 소비하는 keep-alive MDI 기준 구현이며 PMS가 SSOO workbench 앱의 100% 기준이다.

### BMS

- 2026-09-30 [홈/좌측 탐색 공용 계약](2026-09-30-home-navigation-review.md): `web-shell`의 `defineSsooHomeEntry`, `isSsooHomeEntry`, `isSsooSidebarDestination`, `normalizeSsooHomeTabs`로 앱별 고정 홈 하나와 기본 좌측 업무 메뉴를 구분한다. 홈은 닫기·복제·재정렬 대상이 아니며 저장된 별칭만 병합하고 업무 탭/편집 상태는 보존한다. BMS 홈 `/`는 대시보드, 영업기회 작업공간은 `/opportunities`다. 메뉴 데이터와 권한 판정은 각 서비스 소유이며 홈 제외를 권한 삭제로 구현하지 않는다. 회귀 게이트는 `verify:home-navigation`과 이를 포함하는 `verify:ssoo-frame`이다.
- `SsooWorkbenchShell sidebarMode="collapsible"`를 사용한다.
- BMS은 opportunity/quote/contract/billing/PMS handoff 메뉴 데이터를 slot으로 바인딩한다.
- collapse toggle, collapsed rail, search toolbar, refresh affordance, section chevron은 `SsooSidebarSurface`를 통해 PMS/Admin/SNS/DMS와 같은 공용 동작을 따른다.
- 전체 메뉴 row/tree 렌더링은 BMS content adapter가 `SsooSidebarSearchableTree`로 주입한다.
- header/tabbar는 PMS 복사본이 아니라 같은 `SsooAppHeader`/`SsooMdiTabBar` primitive를 소비한다.
- BMS header primary CTA는 새 기회/새 프로젝트 계열의 생성 진입점이어야 하며, 목록 새로고침은 header primary CTA로 쓰지 않는다.
- tabbar는 `useTabStore`의 열린 탭 배열과 `SsooMdiTabBar`를 사용한다. BMS 화면이 현재 영업기회 중심이어도 단일 static/home adapter를 두지 않고 full MDI 탭 store/activate/close/reorder 계약을 유지한다.
- content는 route `children` fallback이 아니라 `SsooRegisteredMdiContentArea`를 통해 frame content slot에 명시 주입하고, 페이지 컴포넌트가 frame-level `<main>`/padding/scroll ownership을 다시 소유하지 않는다.

### DMS

- `SsooAppFrame mode="document" sidebarMode="collapsible"` 위에서 workspace/settings context를 전환한다.
- 설정 진입은 `/settings` workspace tab이 아니라 `useSettingsPageNavigationStore.isActive` 기반 설정 모드다. stale `/settings` tab은 `LegacySettingsRedirect`가 설정 모드로 handoff한다.
- 기본 workspace header는 `SsooAppHeader`를 소비한다. 설정 모드에서는 앱 상단 header slot과 `SsooAppHeader` shell은 유지하되 내부 content를 비워 검색/새 문서/알림/사용자 메뉴/설정 보조문구를 노출하지 않는다.
- DMS 알림 패널은 `SsooHeaderNotificationCenter`와 `SsooNotificationPanel`을 소비한다. DMS는 notification stream/query/mutation, 현재 앱 chip 우선순위, document open/access request/publish retry 같은 action만 소유하고, 패널 위치/backdrop/empty/loading/filter chip/read/unread/action button/icon spinner 표면은 `web-shell`이 소유한다.
- 문서 main sidebar는 `SsooSidebarSurface`를 사용하고, 책갈피/현재 열린 페이지/전체 파일/publish 복구 section과 content만 DMS가 주입한다.
- 설정 sidebar도 같은 `Sidebar` adapter의 settings variant로 렌더링하며, brand 영역은 뒤로가기 action과 `설정` title만 표시하고 `SETTING_SECTIONS` registry의 group/section 트리와 검색 결과만 `SsooSidebarSurface`에 주입한다.
- 설정 sidebar의 collapse toggle, collapsed rail, search toolbar, refresh affordance, section chevron, group tree expand/collapse는 문서 main sidebar와 같은 `SsooSidebarSurface`/`SsooSidebarTree` 동작을 따른다. 설정 모드라고 section collapse나 refresh surface를 제거하지 않는다.
- 설정 메뉴 클릭은 `useSettingsPageNavigationStore.openSection()`과 설정 탭 열기를 함께 수행하지만, frame tabbar slot의 `TabBar`는 settings/workspace로 열린 탭 배열을 필터링하지 않고 전체 열린 탭을 같은 `SsooMdiTabBar`에 넘긴다.
- 설정 모드 활성 상태는 settings path를 가진 active MDI tab과 동기화한다. `ContentArea`는 설정 모드 fallback active pane을 만들지 않고 `activeTabId` 하나로 공용 `SsooRegisteredMdiContentArea`의 active pane을 결정한다.
- settings mode는 `useSettingsPageNavigationStore`가 `useTabStore` active tab path를 구독해 동기화한다. 문서 생성/파일 열기/통합 검색처럼 non-settings 탭을 여는 workspace action은 settings mode를 즉시 종료해야 하며, settings mode가 다시 해당 action을 설정 화면으로 되돌려서는 안 된다.
- 문서 파일 트리, 책갈피, 현재 열린 페이지, publish 복구 항목은 데이터와 열기/북마크/retry action만 DMS가 소유하고, row/action/icon/status/state/note 렌더링은 `SsooSidebarTree` 및 sidebar tree/state primitives가 소유한다.
- 설정 페이지 내부는 `PageTemplate` breadcrumb/header, `leftSubContentSlot` 내부 색인, 본문 shell, 상태 banner, 저장 예정 요약, 보기 모드 toggle을 맡는다. section navigation과 내부 색인은 목적이 다르므로 section navigation은 sidebar menu + main tabbar, 내부 색인은 sub-content rail로 분리한다.
- 문서 탭바는 `SsooMdiTabBar`를 소비하고, DMS의 저장/편집/AI 최소화 상태는 데이터/action prop으로 표현한다.
- 문서 content는 `SsooRegisteredMdiContentArea`를 소비하고, DMS는 typed page route registry, tab instance provider, stale route redirect action만 소유한다. DMS registry에서 문서/설정/AI 대화/전역 검색/사용자 surface/DMS 홈은 `contentPage`이고, stale `/settings`, `/access-requests/me` redirect도 `routeHandoffPage` adapter를 통과하는 `contentPage`다. DMS 검색은 `/ssoo/search` 전역 검색 contentPage로만 렌더링하며 `/ai/search` 별도 alias를 두지 않는다.
- settings tab과 document tab이 동시에 mount되어도 비활성 document pane은 공용 `SsooMdiContentPane` inline display guard로 숨겨져야 하며, DMS는 pane layout/display class를 주입하지 않는다.
- DMS `PageTemplate`은 문서/설정/AI 대화 page 조립의 DMS adapter이고 정본 recipe는 `@ssoo/web-shell`의 `SsooContentPageTemplate`이다. DMS에 남는 책임은 breadcrumb path/icon adapter, domain header action adapter, document body/sidecar/custom slot이며, neutral content surface, sidecar lane/toggle, page state surface는 `web-shell`이 소유한다. DMS 검색은 공용 `/ssoo/search` 통합 검색으로만 연결한다.
- DMS 도메인 전용 dark CSS는 editor/prose/document content selector로 제한한다. `.dms-shell` scope 안이라도 shared shell surface의 `.bg-white`, `.bg-gray-*`, `.border*`, `.text-gray-*`, `.shadow*` utility를 재정의하지 않는다.
- DMS toast/assistant panel처럼 도메인 overlay가 header/tabbar offset에 의존하는 경우에도 offset/breakpoint/inset/panel width는 `SSOO_SHELL_METRICS`를 소비한다. overlay의 데이터, 열림 상태, 입력/대화 내용은 DMS가 소유한다.
- DMS sidebar header의 dev/wiki 선택기는 제거한다. 필요해지면 sidebar header control이 아니라 도메인 메뉴 entry로 제공한다.
- 문서 권한/저장소/Git 상태 데이터는 DMS slot/data adapter가 소유한다.

### SNS

- route 기반 social shell도 `SsooAppFrame mode="social" sidebarMode="collapsible"`을 기준으로 한다.
- header는 `SsooAppHeader`를 소비하고, 검색 route/게시물 작성/알림 데이터는 SNS가 소유한다.
- collapsed hover reveal은 별도 SNS 전용 mode가 아니라 공통 collapsible sidebar의 collapsed 상태 동작이다.
- sidebar 내부 검색/refresh affordance와 section 접기/펼치기는 `SsooSidebarSurface`가 소유하고, route 목록은 SNS content adapter가 `SsooSidebarSearchableTree` leaf node로 주입한다.
- SNS tabbar slot은 route strip이 아니라 `useTabStore`의 열린 탭 배열과 `SsooMdiTabBar`를 소비하는 full MDI tabbar다.
- SNS route 진입과 sidebar 메뉴 클릭은 `getSnsShellTabOptions()`를 통해 탭을 열고, route href/active/disabled/access 데이터와 navigation action만 SNS가 소유한다.
- SNS route content는 route `children` fallback이 아니라 `SsooRegisteredMdiContentArea` pane 안에서 `SsooContentAreaSurface`를 소비한다. `ShellPageContainer`는 public page assembly primitive가 아니며, SNS local page와 stale user-surface redirect는 각각 `snsLocalPage`/`routeHandoffPage` adapter를 통과하는 `contentPage`다.

### Admin / Account / Auth

- Admin은 `SsooWorkbenchShell sidebarMode="collapsible"`을 사용한다.
- Admin sidebar 검색/refresh affordance와 section 접기/펼치기는 `SsooSidebarSurface`가 소유하고, navigation row 목록은 Admin content adapter가 `SsooSidebarSearchableTree` leaf node로 주입한다.
- Admin도 tabbar slot에는 `useTabStore`의 열린 탭 배열과 `SsooMdiTabBar`를 소비하는 full MDI tabbar를 주입하고, content slot은 `SsooRegisteredMdiContentArea`를 소비해 shared frame `<main>` 안에 로컬 `<main>`을 중첩하지 않는다.
- Admin header도 `SsooAppHeader`를 소비하고, 사용자 검색, 새 사용자 CTA, 알림 slot, 사용자 메뉴 데이터만 주입한다. Admin은 알림센터 적용 대상에 포함되며 same-origin notification proxy와 공용 알림 hook/panel surface를 사용한다.
- 계정/조직/권한/설정/AI Admin은 같은 frame 위에 얹되, 도메인별 메뉴와 권한 바인딩은 Admin/Auth 쪽이 소유한다.

## 검증 기준

공용 shell 변경 후에는 최소한 다음을 확인한다.

- `pnpm --filter @ssoo/web-shell build`
- `pnpm --filter @ssoo/web-auth build`
- 변경 소비 앱 build, 예: `pnpm --filter web-pms build`, `pnpm --filter web-bms build`, `pnpm --filter web-sns build`, `pnpm --filter web-admin build`, `pnpm --filter web-dms build`
- source contract: `pnpm run verify:ssoo-frame -- --skip-runtime`
- repo preflight/push guard: `pnpm run codex:preflight`, `pnpm run codex:push-guard`
- shared `web-shell` 변경이 런타임에 영향을 주면 affected Docker web surface를 함께 rebuild/restart하고 HTTP status를 확인한다.

## 금지 패턴

```tsx
<SsooSidebar app="pms" />
<SsooSidebar app="bms" />
```

서비스명을 `app` prop으로 받아 자체 분기하는 공용 sidebar primitive는 금지한다. 사용자 노출 서비스명은 `packages/web-shell/src/app-identity.ts`의 visible identity registry가 소유하고, sidebar primitive는 앱이 주입한 title/slot/data만 렌더링한다. 서비스별 의미/권한/데이터는 앱이 소유하고, `web-shell`의 shell primitive는 mode/slot/primitive invariant만 소유한다.

## 플랫폼의 개인 업무와 관리 기능

2026-10-27 기능별 접근 관리 재설계는 Admin의 기존 `SsooWorkbenchShell`과 MDI registry 안에서 `/my-organizations`, `/my-services`, `/approvals`를 독립 기능으로 제공한다. 조직·계정 관리는 기존 메뉴를 유지하고 승인 위임은 `/roles?tab=approval-authorities`에 둔다. 시나리오 전용 대시보드 카드나 단계별 통합 화면을 두지 않는다. [설계와 검증 대장](2026-10-27-functional-access-management.md)을 참조한다.

`SharedPlatformAccessBoundary`는 5앱의 참여·서비스 접근 상태와 재조회만 소유한다. 미승인 서비스에서는 이유와 개인 메뉴 이동·재시도·로그아웃을 제공하며 업무 폼은 렌더하지 않는다. Admin에서는 개인 기능과 관리 기능을 화면별로 구분한다. 비관리자는 개인 메뉴와 위임받은 승인함을 사용할 수 있지만 관리 메뉴·새 사용자 액션·저장된 관리 탭·관리 컴포넌트를 노출하지 않는다. 관리 API의 서버 인가는 유지한다. 공용 사용자 메뉴는 개인 기능의 Admin 정본 주소로 이동한다.

공용 로그아웃은 쿠키 세션을 확인한 뒤 반환된 Access Token으로 서버 세션을 회수하고 로컬 인증 상태를 정리한다. 30분 비활동 종료도 같은 명령을 사용한다. 쿠키 세션이 없더라도 로컬 Access Token이 있으면 그 토큰의 서버 세션 회수를 요청한다. 쿠키 세션과 로컬 토큰이 모두 없는 경우에만 서버 회수 요청을 생략한다. 세션 확인이나 서버 회수가 실패하면 기존 로그인 상태와 수동 복구 동선을 유지하고 `sessionError`를 표시한다. 비활동 콜백은 이 실패를 처리해 미처리 Promise 예외를 남기지 않는다. 다른 로그인 작업이 시작된 뒤 돌아온 오래된 로그아웃 응답은 새 인증 상태를 변경하지 않는다.

공통 탭 도구의 검색·일괄 정리·고정·최근 화면·키보드·새로고침 소유권과 인수 시나리오는 [공통 탭 작업 도구](2026-11-24-shared-tab-tools.md)를 따른다.

## 편집 종료·필드·가상화 행의 소유 계약

- `useSsooEditorExit({ scopeKey, dirty, busy, confirmation? })`는 로컬 창 닫기·목록 복귀·대상 이동의 확인과 최신 대상/busy 재검사를 소유한다. `requestExit(callback)`은 비동기 콜백 완료를 기다리고 실행 결과를 반환한다. 초안·기준선·저장·reset은 업무 모듈에 남긴다. 닫힌 편집기는 scopeKey를 null로 두고, MDI/브라우저 이탈에는 같은 dirty/busy를 `useSsooUnsavedChanges`로 등록한다. 저장 성공 뒤 종료는 해당 요청과 대상이 유효한지 업무 소유부가 확인한다.
- 호출 버튼이 가상화로 재생성될 수 있으면 `SsooWorkspaceDialogContent.returnFocus`에서 최신 동일 대상 버튼을 반환한다. 표시·inert·비활성 및 새 팝업의 초점 우선권은 공용 복원 정책에 맡긴다. `SsooWorkspaceAlertDialogContent.returnFocus`는 Radix trigger 없이 여는 확인창의 같은 계약이다. 선택적 resolver가 null을 반환하면 원래 trigger로의 자동 fallback도 막으며, 호출자가 새 요청·계정/대상 수명 무효화를 소유한다. 미지정 확인창은 기존 Radix 복귀를 유지한다.
- `SsooField`는 직접 Input/NativeSelect/Textarea의 기존 이름·설명 연결을 유지한다. RHF Controller나 복합 선택기는 `children={(controlProps) => ...}`로 id/aria-labelledby/aria-describedby/required/aria-required/aria-invalid를 실제 입력·trigger에 전달한다. `required` 표시와 접근성 속성은 업무 검증을 대신하지 않으며, 복합 Select의 제출 검증은 Select/RHF 소유부에 유지한다. 여러 입력 그룹에는 group 계약을 사용한다.
- `SsooGridColumnDef.cell`은 render callback이며 함수 identity를 React 컴포넌트 identity로 사용하지 않는다. Hook이 필요하면 반환하는 별도 컴포넌트에서 사용한다. 같은 행의 조회·열 재구성으로 불필요한 재마운트를 만들지 않지만 가상화·모바일 전환은 셀을 정상적으로 unmount할 수 있다. 편집 대상·초안·pending·장기 Dialog는 행 밖의 업무 소유부가 유지하고 셀은 안정된 대상 키로 편집을 요청한다.
- 미저장 훅은 clean/idle 상태를 불필요하게 등록하지 않으며, dirty/busy 종료·unmount 시 자기 등록만 해제한다. 이 구조의 코드·후보 증거와 앱별 미검증 범위는 [공용 UX 적용 대장](2026-11-26-pms-bms-sns-ux-rollout.md)에 기록한다. 공용 사용 자체를 실제 편집 보존의 증명으로 보지 않는다.

### 제목의 현재 상태와 일반 도움말

`SsooPageHeader`와 `SsooWorkspacePage`의 `status?: ReactNode`는 현재 단계·진행 상태처럼 판단에 필요한 짧은 상태를 제목 아래에 항상 표시한다. `compact`에서도 이 영역은 숨기거나 말줄임하지 않는다. 일반 사용 설명은 기존 `description`을 통해 compact 도움말로 제공한다. 업무 값과 배지는 소비 모듈이 소유하며, 상태 슬롯에 관련 편집 기능이나 장문 설명을 중첩하지 않는다. 상태/권한 경고를 도움말로 옮겨 본문 높이를 확보하는 방식은 허용하지 않는다.

## Changelog

- 2026-11-27: BMS CustomerOwnerField의 entity-lookup을 포함해 입력 inventory49개 및 Codex/GitHub 동기화 계약을 갱신했다. 신규 소비부의 후보 검수와 공용 제품 계약 변경을 구분한다.

| 날짜 | 변경 내용 |
|------|-----------|
| 2026-12-11 | 위 관찰 콜백 수정을 5웹 실행본에 반영. 실제 실행본 5앱 목록 카드/표·페이지 템플릿·사용자 메뉴·알림 패널 65개 값과 탭바 25개 값이 교체 전과 같고 오류 0 |
| 2026-12-10 | `SsooDataGrid`·`SsooContentPageTemplate`·`SsooAppHeader`·`SsooHeaderNotificationCenter`의 크기 관찰 콜백도 React 상태 변경을 다음 animation frame으로 미룸(첫 측정은 즉시, cleanup 시 취소). 회귀 `scripts/verify-observer-state-delivery.test.mjs`를 `verify:ssoo-frame`에 연결. |
| 2026-12-10 | 탭바 관찰 콜백 지연 수정을 5웹 실행본에 반영. 실제 실행본에서 PMS 수행 상세 전환 오류 일반 0/10·trace 0/3, Admin·BMS·PMS·DMS·SNS 탭 스크롤 버튼·active 노출·화면 크기 왕복·탭 전환 판정이 교체 전 기준선과 동일 |
| 2026-12-09 | PMS 수행 목록→상세에서 발생한 ResizeObserver 오류 알림의 원인을 탭바 크기 관찰 콜백의 동기 상태 변경으로 확정해 다음 frame으로 미룸. 브라우저 trace 4/4에서 탭바 콜백 직후 대기 중 상세 렌더가 관찰 전달 중 커밋됨을 확인했고, 같은 로컬 빌드 경로 비교에서 수정 전 trace 6/6·일반 3/10 재현, 수정 후 0/6·0/10. 탭 스크롤 버튼·active reveal 값은 기존 실행본과 6지점 동일. 5앱 공용 변경이며 실행본 반영은 별도 승인 |
| 2026-12-07 | 떠 있는 작업 버튼의 기본 위치가 본문 주 작업을 가리지 않도록 선택적 공용 하단 공간과 floatingAction 크기 정본 추가. 기본값 off와 기존 AI 드래그·진입을 보존하며 실제 낮은 높이 검수는 별도 인수 |
| 2026-11-27 | 설정 화면의 본문 스크롤 밖 결과·복구 표면을 위한 선택적 headerSlot 추가, 기존 본문 슬롯·변경 소유 유지 |
| 2026-11-27 | MDI 명시 이동의 미저장 폐기 시 대상 pane 초기화 및 이전 새로고침 완료 무효화 계약 기록 |
| 2026-11-26 | 공용 프로필의 삭제 확정 이벤트 소비와 조회 실패 시 초안을 유지하는 읽기 복구 계약 추가 |
| 2026-11-26 | 편집 종료와 복합 필드 메타데이터, 가상화 행 밖의 편집 소유 및 제목의 현재 상태·일반 도움말 분리 계약 추가 |
| 2026-11-20 | 설정·프로필 외곽 폭을 업무 프레임과 통일하고 Admin 카드형 목록·구역 조립과 정적 경계 검사를 공용화 |
| 2026-11-20 | Workspace 기본 platform1325px 복원, 프레임 공통 여백과 본문 경계 기반 높이 계약 정정 |
| 2026-11-05 | 공용 로그아웃의 쿠키 세션 확인·서버 회수 순서와 비활동 종료 실패 시 복구 안내 계약 추가 |
| 2026-09-22 | 사용자 승인에 따라 다섯 서비스 좁은 데스크톱의 상단 검색을 두 줄로 배치하고 PMS 중복 제목을 정리. 알림 panel은 실제 header 하단에 맞추며 모바일·검색 없는 설정 상단은 기존 기준 유지 |
| 2026-07-16 | Admin/CRM/PMS/SNS 모바일 sidebar를 `useSsooMobileViewport` + `SsooMobileSidebarOverlay` 계약으로 통합하고 390px 실제 브라우저에서 메뉴 열기/Escape 닫기/가로 overflow 없음 기준을 검증. DMS 모바일 준비 안내는 기존 지원 게이트로 유지 |
| 2026-07-10 | `SsooWorkspacePage`를 일반 업무/데이터 작업 surface recipe로 추가하고, `SsooDataWorkspacePage`를 데이터/grid preset 계층으로 분리 |
| 2026-07-08 | 전역 디자인 경험 표준 범위를 모든 웹 앱 최종 페이지 내부와 주요 App Router page/error surface까지 확장 |
| 2026-07-07 | 전역 디자인 경험 표준 범위를 도메인 reusable surface까지 확장하고 `verify:ui-style-boundary`를 build/preflight/push guard에 연결 |
| 2026-06-23 | 완성 settings page recipe를 `SsooSettingsPage`로 `web-shell`에 승격하고, DMS 설정 page와 공용 account settings route가 domain body만 주입하도록 `verify:ssoo-frame` 기준을 강화 |
| 2026-06-23 | 공용 user profile/settings content-page tone을 `profile`/`settings`로 분리하고 프로필이 `neutral` 배경으로 렌더링되는 회귀를 `verify:ssoo-frame`에서 차단 |
| 2026-06-23 | `/api/search` 통합 검색 기준선과 별도로 AI/RAG platform roadmap을 정본화하고, 공용 `cm_ai_*` data plane과 DMS reference adapter를 후속 RAG 기준선으로 분리 |
| 2026-06-22 | 5개 앱 direct user-surface URL bootstrap을 `@ssoo/web-auth` route-entry helper로 고정하고 canonical `/__user/*` route-policy rewrite와 layout bootstrap을 검증 기준으로 강화 |
| 2026-06-22 | SNS middleware에서 legacy `/profile/*`, `/settings` direct entry를 route-only `@ssoo/web-auth/user-surface-routing` helper로 canonical `/__user/*`로 redirect하도록 frame route gate와 검증을 강화 |
| 2026-06-22 | `@ssoo/web-auth` account center resolver 기본 profile/settings href를 canonical `/__user/profile/me`, `/__user/settings`로 고정하고 legacy `/profile/*`, `/settings` 입력은 resolver boundary에서 정규화하도록 `verify:ssoo-frame` 회귀 검증에 추가 |
| 2026-06-22 | SNS legacy `/profile/*`, `/settings` handoff parsing을 `@ssoo/web-auth` `normalizeSsooUserSurfaceRouteEntryPath()`/`parseSsooUserSurfaceRouteEntry()`로 중앙화하고 SNS layout의 앱 로컬 legacy path construction을 `verify:ssoo-frame`에서 차단 |
| 2026-06-22 | 공용 user profile/settings의 page action을 shared header action bridge에 등록하고 user-surface route/content/body 조립을 `@ssoo/web-auth` `createSsooUserSurfaceRouteContentPageElement()`로 중앙화해 앱별 `SsooUserSurfacePage` 직접 렌더링과 page metadata 조립 회귀를 `verify:ssoo-frame`에서 차단 |
| 2026-06-22 | `verify:ssoo-frame`를 preflight/push guard/PR validation에 연결하고, 앱 TS/TSX 전역의 저수준 MDI content primitive 직접 소비를 차단하는 강제 기준을 추가 |
| 2026-06-19 | `contentPage` 단일 route contract와 UI primitive consumption gate 적용 후 Docker stack 재빌드/기동, HTTP health, access smoke/admin/DMS, PMS launch readiness 검증을 완료하고 `platform-content-page-runtime-handoff.md`를 후속 운영/설정/제어 작업 진입점으로 추가 |
| 2026-06-18 | 원자 UI raw 태그 소비를 `apps/web`, `web-shell`, `web-auth` 전역에서 금지하는 `verify:ui-consumption` 추가 |
| 2026-06-18 | 원자 UI inventory 중간 상태를 제거하고 모든 등록 원자를 `platform` 단일 상태로 정리 |
| 2026-06-18 | 원자 UI inventory 정본과 `verify:ui-primitives` 강제 게이트를 frame system 기준에 추가 |
| 2026-06-18 | `contentPage.render`를 branded `SsooMdiContentPageElement` 반환 계약으로 강화하고, template/helper 또는 승인된 domain adapter helper를 거치도록 frame gate를 보강 |
| 2026-06-18 | `shellPage` route kind와 `ShellPageContainer` public export를 제거하고, `contentPage`의 `pageVariant="main-only"`/`pageVariant="canvas"` recipe가 main-only/canvas 화면을 담당하도록 정정 |
| 2026-06-18 | 앱 ContentArea 진입점을 `SsooRegisteredMdiContentArea` + `defineSsooMdiPageRegistry`로 전환하고, page route를 `contentPage`/`legacyException`으로 분류하는 타입 게이트 기준을 추가 |
| 2026-06-19 | PMS/CRM/SNS/Admin 로컬 페이지와 DMS 홈/stale handoff를 승인된 contentPage adapter로 일괄 승격하고 `legacyException` route kind를 public registry 계약에서 제거 |
| 2026-06-19 | 공용 user profile/settings surface 내부의 별도 폭 재정의와 page-level title 중복을 금지하고 5앱 canonical `__user` route-policy rewrite 및 SNS legacy profile/settings handoff를 검증 기준에 추가 |
| 2026-06-17 | DMS access/settings와 PMS DataGrid/request를 선별 UI 기준선으로 정의하고 `selected-web-ui-primitives` 검증 기준 추가 |
| 2026-06-17 | `SsooContentPageTemplate`을 `web-shell` recipe 정본으로 추가하고 content page main/sub-content/sidecar/bottom/state slot 스타일 책임을 공용화 |
| 2026-06-17 | `@ssoo/web-ui`를 Tailwind preset과 기본 UI primitive 공용 경계로 추가하고 `web-shell`의 frame/page recipe 책임과 분리 |
| 2026-06-22 | DMS `/ai/search` 별도 화면과 호환 alias를 제거하고 `/ssoo/search` 단일 진입점으로 고정, 기존 DMS AI 검색 sidecar/기록/AI 첨부 표면은 공용 검색 모듈에서 유지 |
| 2026-06-18 | 기존 DMS AI 검색 화면 본체를 `SsooAiSearchPage` 계열 공용 모듈로 물리 승격하고, `SsooGlobalSearchPage`를 그 공통 모듈의 전역 검색 adapter로 정리해 5개 앱 `/ssoo/search` route를 `contentPage`로 승격 |
| 2026-06-17 | header/sidebar 검색 문구와 검색 표면을 공용화하고, sidebar 내부 필터링은 `SsooSidebarSearchableTree`, header 통합 검색은 DMS 검색 기준을 반영한 `SsooGlobalSearchPage` adapter + 서버 `/api/search` provider 조합으로 5개 앱에 적용 |
| 2026-06-17 | `ShellFrame` root public export와 frame/tabbar metric override prop을 제거하고, `SsooTabBarShell`을 `SsooMdiTabBar` 내부 primitive로 고정 |
| 2026-06-17 | content-area 내부 페이지 조립 정본을 별도 표준 문서로 분리하고, DMS PageTemplate을 web-shell recipe 승격 기준 구현으로 정정 |
| 2026-06-17 | 알림센터 typography를 공용 `web-shell` 표면으로 고정하고 앱-local text token 의존을 제거 |
| 2026-06-17 | 5개 앱 header primary CTA 폭을 `새 프로젝트` 기준 공용 metric으로 고정 |
| 2026-06-17 | shell metric/theme preset 정본을 `SSOO_SHELL_METRICS`/`SSOO_THEME_PRESETS`로 고정하고, 5개 앱 theme token/width/breakpoint/panel style 소유를 `web-shell`로 이관 |
| 2026-06-17 | `SsooHeaderNotificationCenter`/`SsooNotificationPanel`과 `SsooContentAreaState`를 5개 앱 shell 표현 계약에 포함하고 DMS 알림 패널/backdrop/loading/action icon spinner를 공용화 |
| 2026-06-17 | 탭 item 전체 hit-area가 클릭 활성화와 drag reorder를 함께 담당하도록 tabbar interaction 계약을 보강 |
| 2026-06-16 | `SsooMdiTabbedContentArea`의 앱별 pane format override를 제거하고 5개 앱 content pane 형식/overflow/background를 `web-shell` 기본값으로 고정 |
| 2026-06-16 | 5개 앱 메인 header 검색/생성 CTA/알림 slot/사용자 메뉴 dropdown 폭을 공용 표면 계약으로 고정하고, Admin 알림 slot과 notification proxy를 적용 |
| 2026-06-16 | 5개 앱 header entrypoint를 `SsooAppHeader`로 정렬하고 action/search/notification trigger/user-menu sizing 표면을 공용화 |
| 2026-06-16 | DMS settings mode source of truth를 active tab path로 고정하고 non-settings tab 활성화 시 settings mode를 즉시 해제하는 상태 전이 계약 추가 |
| 2026-06-16 | CRM/SNS/Admin의 단일 home/route strip 표현을 제거하고 5개 앱 모두 `SsooMdiTabBar` + `SsooMdiTabbedContentArea` full MDI 탭/컨텐트 흐름으로 정렬 |
| 2026-06-16 | MDI 비활성 pane 숨김을 Tailwind `hidden` class가 아니라 `SsooMdiContentPane` inline display guard로 보장해 소비 앱 display class와 충돌하지 않도록 고정 |
| 2026-06-16 | Tabbar public API에서 route/static/none mode와 route-specific primitive를 제거하고 MDI-only tabbar surface로 정렬 |
| 2026-06-15 | DMS settings mode와 active content tab 불일치로 문서 panel이 설정 화면에 남는 혼합 상태를 차단하는 frame invariant를 추가 |
| 2026-06-15 | `SsooTabBarItem` public API에서 arbitrary `closeSlot` escape hatch를 제거해 tab action surface를 데이터/action prop 계약으로 고정 |
| 2026-06-15 | DMS settings sidebar의 refresh affordance, section collapse, group tree expand/collapse를 main sidebar와 같은 공용 동작 계약으로 고정 |
| 2026-06-15 | Tabbar action/status/icon과 MDI/content surface를 `web-shell` primitive로 승격하고 PMS/DMS/SNS/CRM/Admin content slot 표면을 정렬 |
| 2026-06-15 | DMS 설정 화면 기준을 메인 frame 4슬롯 유지, settings sidebar 메뉴 트리, 기존 `TabBar` 설정 페이지 탭, `leftSubContentSlot` 내부 색인으로 재정렬 |
| 2026-06-12 | DMS 설정 화면을 `ContentArea`의 일반 `/settings` 탭이 아니라 공유 frame primitive 위의 설정 모드로 재정렬하고, 설정 section navigation은 frame tabbar slot의 내부 탭으로 정리 |
| 2026-06-12 | Admin/CRM/PMS/DMS/SNS route middleware를 `@ssoo/web-shell/route-policy` helper로 정렬하고, Next 정적 분석 제약상 matcher만 앱별 리터럴로 유지. Admin route constants 및 CRM middleware를 추가해 route policy drift를 제거 |
| 2026-06-12 | 5앱 Next config를 `packages/web-shell/next-config.cjs` factory로 승격하고, 공통 security headers/transpile/standalone/output tracing 및 전역 Gravatar image remote pattern을 중앙화. DMS PDF/canvas 외부 패키지는 factory override로 유지 |
| 2026-06-12 | 설정 본문 보조 sidebar를 section 전환 navigation이 아닌 현재 section 내부 색인으로 정의 |
| 2026-06-12 | Admin/SNS 검색 0건 상태와 DMS 설정 sidebar brand/clear action을 `SsooSidebarSurface`/state 계약으로 흡수해 앱별 sidebar 양식 편차를 제거 |
| 2026-06-12 | 5앱 Next security headers를 `packages/web-shell/next-security-headers.cjs` 로 공용화하고, frame-ancestors/base-uri/object-src CSP baseline 및 nosniff/referrer/frame/permissions headers를 앱별 config drift 없이 소비하도록 정렬 |
| 2026-06-12 | 설정/제어/운영 UI 표준을 공유 frame context 전환 + settings sidebar data variant + settings tabbar/content surface 조합으로 정리 |
| 2026-06-12 | main sidebar 검색 clear, tree row action/icon/status, empty/loading/error/note 양식을 `web-shell` primitive로 승격해 앱별 className 주입을 차단 |
| 2026-06-12 | 5개 앱 main sidebar section content를 flat list/file tree/menu tree 구분 없이 `SsooSidebarTree` leaf/tree node adapter로 통일 |
| 2026-06-12 | 5개 앱 main sidebar의 표현/동작 계층을 `SsooSidebarSurface`로 통일하고 앱은 도메인 section/content/action만 주입하는 기준으로 정리 |
| 2026-06-11 | Admin/SNS sidebar도 검색 toolbar, refresh affordance, collapsible section, section chevron까지 5앱 공통 내부 구조에 맞추도록 기준 보강 |
| 2026-06-11 | sidebar 내부 공용화 범위를 PMS/DMS에서 5개 앱 전체로 확장하고 CRM/Admin/SNS의 search/refresh/list/tree row도 `SsooSidebar*` primitive 소비 기준으로 정렬 |
| 2026-06-11 | sidebar 내부 검색/toolbar action/section chevron/flat list/tree/filter primitive를 `web-shell`로 공용화하고 PMS/DMS 소비 기준 반영 |
| 2026-06-11 | 설정 화면 공통 양식을 `SsooSettings*` primitives로 추가하고 DMS 설정 페이지 내부 layout/status/view-mode 소비 기준 반영 |
| 2026-06-11 | 5개 앱 sidebar를 toggle + collapsed hover expand 단일 contract로 통일하고 DMS dev/wiki selector 제거 기준 추가 |
| 2026-06-09 | slot+mode 기반 SSOO frame system 정본 문서 추가 |

| 2026-09-14 | 승인-16 고객관리 검색만 기존 좁은 화면 접기 동작 선택. 공용 검색 기본값과 다른 앱 동작 보존 |

| 2026-09-14 | 승인-17로 나머지 네 앱 통합 검색도 기존 접기 선택값 지정. 공용 기본값·문서 본문·검색 및 저장 계약 보존 |

| 2026-09-15 | 승인-18 PMS/DMS 검색 직접 진입·필터/주소 정합 및 PMS 사용자별 탭 복원 경계 반영 |


## SNS 정비 공용 계약 (2026-11-24)

- `SsooActivityLayout`은 가용 본문 폭으로 선택적 보조 영역을 배치한다. 피드·게시판 데이터는 SNS가 소유하며 앱별 미디어 분기로 최소 본문 폭을 덮어쓰지 않는다.
- `useSsooUnsavedChanges`는 도메인이 계산한 변경 여부를 브라우저 이탈과 MDI 닫기 보호에 연결한다. `SsooRegisteredMdiContentArea.registerModifiedTabs`가 탭별 범위를 제공하고, 여러 폼의 등록·해제는 서로의 보호를 제거하지 않는다.
- `SsooMobileSidebarOverlay.navigationKey`는 성공한 이동 후 메뉴를 닫는다. SNS는 같은 목적지 재선택도 이동 시각으로 구분한다.
- 공용 개인 프로필의 기술·경력 편집은 SNS API를 사용한다. 기술 사전 등록, 게시판·게시물·공유 승인은 SNS 도메인에 남는다. 공용 프로필은 게시물 추가 조회와 SNS 상세 목적지를 제공하며 다른 앱의 게시물 편집기를 복제하지 않는다.
- 게시물 삭제가 확정되면 SNS 소유부는 기존 `sns.feed.changed`의 선택적 `deleted: true`와 `postId`를 전달한다. 공용 프로필은 로컬/SSE 이벤트에서 그 ID만 제외하고 조회 revision을 무효화한다. 일반 변경 이벤트나 삭제 실패를 삭제 확정으로 해석하지 않으며, 뒤늦은 이전 응답·재조회 실패가 삭제 카드를 복원하지 않게 한다. 다른 카드·커서·편집 초안과 조회 오류는 보존한다. 프로필 조회 오류의 `프로필 다시 조회`는 기존 공용 오류 actions로 읽기만 재시도하며 저장 오류의 재전송과 구별한다. 후속 후보와 실제 적용 검증은 [공용 UX 적용 대장](2026-11-26-pms-bms-sns-ux-rollout.md)에 기록한다.
- 적용 범위와 브라우저 증거는 [SNS 정비 대장](../../../sns/planning/2026-11-24-maintenance.md)에 기록한다.

## 팝업 구조와 검색 선택의 공용 계약

2026-12-03 사용자 요청의 목적별 크기, 명시 영역, 제출·초점·복구와 5앱 적용 기준은 [팝업 표준화 정본](2026-12-03-popup-standardization.md)을 따른다. 데이터와 업무 변경은 각 앱에 남고 외형·가용 높이·작업 배치만 공용 recipe가 소유한다.
