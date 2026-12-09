# 공용 그리드 브라우저 회귀 검증

AG Grid Community 기반 공용 그리드의 선택·정렬·필터·열 보기·사용자별 저장·내보내기·키보드·서버 페이지 보호와 데스크톱/모바일 제한 공간 배치를 검사한다. 실제 앱별 권한, 데이터 변경, 이동 동선의 전수 검증은 별도로 수행해야 한다.

`fixture.tsx`는 공용 소스를 직접 번들한다. 배포된 앱에서 가져오는 것은 CSS이며, 이 결과를 새 앱 배포 검증으로 해석하지 않는다. `fixture-check-ag.js`와 `layout-test.js`는 기존 회귀에 새 데스크톱 floating filter 진입을 반영했다. `usability-test.js`는 너비·밀도·높이·자료형을, `review-test.js`는 독립 리뷰에서 발견한 보기 이름·열 제한·날짜·보조 패널·controlled 정렬 회귀를 검증한다. 이전 실행 증거는 유지한다.

## 실행

저장소 루트에서 실행한다. 기존 `localhost:3000` 서비스, 설치된 Chromium 및 playwright-cli를 사용한다. 새 서버·포트·패키지 설치는 필요 없다. `GRID_QA_RUN`은 매 실행 새 디렉터리로 지정한다. 예시 설정 파일은 현재 작업 환경의 기존 설정이며 다른 환경에서는 이미 설치된 Chromium의 실행 경로를 설정한 파일을 지정한다.

```bash
GRID_QA_RUN="output/playwright/platform-grid-$(date +%Y%m%d-%H%M%S)"
GRID_QA_CLI="$HOME/.codex/skills/playwright/scripts/playwright_cli.sh"
GRID_QA_SESSION=gridpms
mkdir -p "$GRID_QA_RUN"

# 현재 lockfile의 esbuild 바이너리를 직접 사용한다.
node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild/bin/esbuild \
  scripts/qa/platform-grid/fixture.tsx --bundle --format=iife --platform=browser \
  --define:process.env.NODE_ENV='"production"' \
  --outfile="$GRID_QA_RUN/fixture.js"

# 해당 세션이 아직 없는 경우에만 연다. 다른 작업의 세션을 재사용하지 않는다.
bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" open http://localhost:3000/login \
  --config output/playwright/functional-access-20261027/browser.json

bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" run-code \
  "async page => ($(cat scripts/qa/platform-grid/fixture-open.js))(page, {runDir: '$GRID_QA_RUN'})" \
  | tee "$GRID_QA_RUN/open.log"
bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" run-code \
  "$(cat scripts/qa/platform-grid/fixture-reset.js)" | tee "$GRID_QA_RUN/reset.log"
bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" run-code \
  "async page => ($(cat scripts/qa/platform-grid/fixture-check-ag.js))(page, {runDir: '$GRID_QA_RUN'})" \
  | tee "$GRID_QA_RUN/check.log"
bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" run-code \
  "$(cat scripts/qa/platform-grid/fixture-reset.js)" | tee "$GRID_QA_RUN/reset-layout.log"
bash "$GRID_QA_CLI" -s="$GRID_QA_SESSION" run-code \
  "async page => ($(cat scripts/qa/platform-grid/layout-test.js))(page, {runDir: '$GRID_QA_RUN'})" \
  | tee "$GRID_QA_RUN/layout.log"
```

`fixture-open.js`는 선택적으로 `baseUrl`도 받는다. 기존 서비스 주소를 지정할 때만 사용한다. 브라우저 요청 가로채기로 해당 세션의 `/__grid_qa`에 fixture를 표시하며 서버 파일이나 업무 데이터를 변경하지 않는다. reset은 QA 사용자 `qa-a`/`qa-b`의 `ssoo:grid:v1:qa-` 저장 보기만 지우고 1440×1000으로 초기화한다. 확인 중에는 작업 세션의 다른 페이지로 이동하지 않는다.

## 판정과 증거

CLI 종료 코드만으로 성공을 판정하지 않는다. `check.log`의 결과 객체에서 **28개 `checks[].ok`가 모두 true**, `layout.log`에서 **14개 `checks[].pass`가 모두 true**, `usability-test.js`의 **17개**, `review-test.js`의 **12개**, `wide-width-test.js`의 **3개**, `modal-test.js`의 **9개**, `native-text-test.js`의 **4개 `checks[].pass`가 모두 true**, 일곱 검사 모두 **`errors`가 빈 배열이고 `failure`가 없음**을 확인한다. 예외를 잡아서 결과로 반환하므로 검사가 실패해도 CLI 종료 코드는 0일 수 있다.

`usability-test.js`, `review-test.js`, `wide-width-test.js`, `modal-test.js`, `native-text-test.js`도 위 `layout-test.js`와 같은 방식으로 파일명만 바꾸어 실행하며, 각 검사 전 reset을 수행한다. 이 추가 검사는 1920/1280 너비, 소량/빈 데이터, 사용자 폭 저장, 기본 보기 복원과 날짜·상태 필터를 포함한다. 큰 폭(800px 초과) 저장·복원과 모달 필터 선택·초기화·Esc·포커스 복귀를 PC/모바일에서 검증한다. native 텍스트의 말줄임·전체 툴팁과 숫자 식별자의 앱 소유 좌측 정렬도 검사한다.

실행 디렉터리에 생성되는 `fixture-export.csv`, `fixture-mobile.png`, `review-constrained-desktop.png`, `review-constrained-mobile.png`를 함께 확인한다. 결과가 부족하거나 실패하면 원인을 수정하고 새 실행 디렉터리에서 다시 검사한다. 반복 횟수나 공용 fixture 통과를 실제 앱 사용성 보장으로 확대하지 않는다.

QA 파일은 `packages/web-shell/tsconfig.json`의 `src` 범위와 앱 소비처 대장 스캔 범위 밖에 있다. 변경 후 아래 검사도 수행한다.

```bash
pnpm --filter @ssoo/web-shell exec tsc --noEmit
node scripts/verify-platform-grid-coverage.mjs
```

## 업무 소유 쿼리 회귀

DMS 회수 후 표시 지연 보완은 공용 그리드와 별도 계약이다. `pnpm --filter web-dms check:grant-revoke-cache`는 실제 QueryClient/MutationObserver에서 서버 성공 전 미변경·정확한 대상 갱신·실패 보존·이전 응답 경합을 검사한다. DMS guard에도 연결되어 있다. 서버 측 목록 읽기·누락 복구·소유자 제한은 `pnpm -C apps/server test --runInBand test/dms/access-request-manageable.spec.ts`로 검사한다. 두 검사는 실제 배포의 PC/모바일 회수·재조회 검증을 대신하지 않는다.

## Changelog

- 2026-12-07: 모바일 카드의 정역 키보드 이동·가상 행 경계와 필터 컨테이너/form 폭 회귀 소스를 추가했다. 아래 격리 검증 절차를 사용하며 실제 앱 인수와 분리한다.

- 2026-11-13: 셀 표현25개·높이 안정성10개·보조 패널 최소 높이를 추가해 기존 기능 회귀는87개가 되었다. 앱별 조회 fixture/동선 및 영향표 대장을 함께 관리한다.

- 2026-11-12: 새 공용 기능과 독립 리뷰 회귀를 추가했다. 총 86개 공용 검사는 앱별 실제 업무 검증과 별도로 판정한다.

- 2026-11-10: 기존 공용 AG Grid 브라우저 회귀 소스 5개를 승격하고 실행별 증거 디렉터리와 재실행 절차를 명시했다.

## 설정 필드의 전체 열 구역 격리 회귀

`node scripts/qa/platform-grid/settings-span-build.cjs output/playwright/<새-run-id>`로 실제 공용 SettingsFields/Field/Region과 현재 CSS를 묶는다. 전용 playwright-cli 세션에서 `settings-span-test.js`에 같은 `{runDir}`를 전달한다. 숫자 필드의 라벨·컨트롤 정렬, 긴 메모·출처의 전체 열, 짧은 설정 폭과 좁은·낮은 창의 마지막 컨트롤 도달을 검사한다. 요청은 `settings-span.invalid`에서만 가로채며 실제 앱 로그인·업무 저장을 수행하지 않는다. full-page 원본은 낮은 창의 최초 화면을 증명하지 않으므로 스크롤·좌표·hit-test 결과와 구분한다. 결과를 저장하고 자기 CLI 세션을 닫는다.

## 카드 키보드와 필터 컨테이너 격리 회귀

`mobile-focus-fixture.tsx`, `collection-filter-fixture.tsx`, `filter-form-fixture.tsx`를 현재 lockfile의 esbuild로 각각 새 `runDir`의 `fixture.js`, `collection-fixture.js`, `form-fixture.js`로 번들한다. CSS는 현재 `packages/web-shell/src/styles/ssoo-global.css`, web-ui Tailwind preset과 공용 소스·세 fixture를 content로 사용해 `fixture.css`로 생성한다. 이전 배포 CSS만 쓰면 새 헤더 숨김·필터 폭 규칙이 빠질 수 있다.

전용 playwright-cli 세션을 `about:blank`에서 열고 `mobile-focus-open.js`에 `{runDir}`를 전달한다. 이어 `mobile-focus-test.js`, `mobile-focus-resize-test.js`, `collection-filter-test.js`, `filter-form-test.js`를 같은 인자로 실행한다. 모든 문서는 그 세션의 `grid-qa.invalid` 요청 가로채기로 제공하고 UTF-8 charset을 명시한다. 실제 앱 로그인·업무 요청·서버 변경은 하지 않는다. Collection/form 검사는 fixture route를 바꾸므로 Grid 검사를 먼저 수행하고 마지막에 자기 세션만 닫는다.

카드의 Tab/Shift+Tab 진입·내부 컨트롤·40개 가상 행 경계·표 밖 복귀, native 입력/체크박스/summary와 행 Enter 동작, Radix 팝업 및 PC 표↔카드 전환을 판정한다. Collection은 단일/다중 필드·작업 버튼·좁은 부모를 조합해 폭과 넘침을 확인한다. 공용 form은 소유 action·currentTarget·숨긴 값·FormData·준비 전 차단·native GET query를 보존하는지 확인한다. 각 runner의 `failure`, `checks[].pass`, `errors`를 직접 읽고 준비 실패 원본도 보존한다. 이 격리 결과를 실제 앱의 권한·업무 저장 또는 전체 사용성 통과로 합산하지 않는다.

## 셀 내부 표현 회귀

`spacing-fixture.tsx`와 `spacing-test.js`는 링크·복합 텍스트·여러 작업·유지 Table 입력을 같은 화면에서 검사한다. fixture bundle 생성 전에 web-ui와 web-shell을 빌드해야 한다. source fixture 내부의 package import가 dist를 참조하므로 이 순서를 생략하면 이전 원자와 새 그리드가 섞인다. Tailwind도 현재 소스의 공용 preset으로 생성한 CSS를 사용한다(`fixture-open.js`의 선택적 `cssPath`).

간격 검사는 툴바36px, 행 작업32/40px, 유효 좌우12px, 밀도4/8px, 긴 URL의 실제 텍스트 경계, 작은 목록의 불필요한 스크롤, numeric header/body 정렬, 모바일 target을 검사한다. AG CSS padding11px와 border1px의 합을 기준선12px로 판정한다. 단순 CSS 값만으로 통과시키지 않는다. 좁은 작업 열에서 두 버튼이 줄바꿈되는 조건, 부모 재렌더링, 밀도 변경, 모바일에서 PC로 복귀한 뒤의 실제 셀 상하 여백도 측정한다. radio16×16px와 모바일 입력/선택40px을 별도로 확인한다.

`pms-read-fixtures.js`는 실제 앱에 빈 데이터 분기를 표시하는 읽기 응답 설치기이며, `pms-retained-table-cases.json`은 운영 Table22개와 화면 준비 조건의 대장이다. 이 응답은 서버 데이터나 업무 저장 성공의 증거가 아니다. 검수 전용 브라우저에서만 사용하며 인증 요청을 제외한 업무 쓰기를 차단한다. `/master/import`의 `mode=preview` POST만 브라우저에서 표시용 결과를 반환하고 실제 서버에 전달하지 않는다(`apply`는 차단). 실제 서버 조회 검수는 fixture를 설치하지 않은 별도 페이지에서 먼저 수행한다. 캡처와 결과에도 `read-response-fixture`를 명시하고 실제 API 검증과 구분한다.

정적 공용 경계: `node scripts/verify-grid-presentation.mjs`. 직접 셀만 검사하는 자동화로 helper 전체가 검증된다고 간주하지 않는다. 행 helper 호출 경로도 추적하고 실제 표시 상태를 검사한다.

PMS 전용 `pms-browser-runner.js`는 `__CASES__`/`__WIDTH__`를 채워 CLI `run-code --filename`으로 실행한다. HOME과 현재 검수 탭만 남겨 비활성 MDI 표를 제외하며, 데이터 행·PC 표와 모바일 카드·정렬 기준선·조작 크기·가로 스크롤·오류를 기록한다. `pms-dialog-runner.js`와 `pms-dialog-cases.json`은 기존 처리면 23개의 열기/취소만 검증한다. 저장·승인·삭제 성공은 이 검사 범위가 아니다.

CRM 전용 검수 정본은 `crm-actual-cases.json`(실제 API 26개 경로/보기), `crm-fixture-cases.js`(읽기 응답 21개 조건, 유지 Table 23개 소스 계약), `crm-fixtures.js`와 `crm-browser-runner.js`다. `node scripts/qa/platform-grid/crm-validate-fixtures.cjs`로 현재 CRM DTO와 응답을 대조하고, `node scripts/qa/platform-grid/crm-build-runners.cjs <증거 디렉터리>`로 PC1440×1000·모바일390×844의 3건 단위 CLI runner를 만든다. `crm-generate-schema.cjs`는 타입 변경 시 표시용 필수 필드 기본값을 다시 생성한다. 업무 의미가 있는 값과 조건은 fixture에서 명시한다.

인증한 `gridstandard-crm` 세션을 유지한 채 생성된 `actual-*.js`와 `fixture-*.js`를 각각 `playwright-cli -s=gridstandard-crm run-code --filename=<파일>`로 실행한다. 결과는 같은 이름의 `*-final.log`로 저장하고 `node scripts/qa/platform-grid/crm-summarize-results.cjs <증거 디렉터리>`로 전체 누락·실패·소스 Table별 비어 있지 않은 행과 캡처를 대조한다. 로그인된 최초 페이지의 context에서 매번 새 페이지를 사용하며 storageState를 복제하지 않는다. 상태를 복제한 별도 context에서 refresh cookie가 회전하면 기존 인증을 무효화할 수 있다.

CRM fixture는 실제 앱의 읽기 요청만 해당 페이지에서 가로채고 CRM 업무 쓰기는 차단한다. 청구 자동스플릿의 계산 미리보기 POST만 표시용 응답을 반환하며 서버로 전달하지 않는다. `actual-api`와 `mocked-presentation`을 결과에서 분리하며 저장·승인·삭제·외부 연동 성공으로 해석하지 않는다. 실제 셀 상하 여백, 셀 내 컨트롤 경계, 입력32/40px·라디오16px, 병합표 내부 스크롤, 고정 열, 계약 상세 링크·행 클릭·Enter, 입력 Tab, 이전 차수 펼치기, 재시도 확인 후 취소를 기록한다. 별도 페이지/요청 흐름이 끝난 뒤 페이지를 닫으며, 탐색을 중간에 끊어서 생긴 요청 취소를 제품 실패나 통과로 섞지 않는다.

`height-stability-test.js`는 초기 표시, 밀도 왕복, 부모 재렌더, 모바일 복귀의 10개 상태를 검증한다. 간격 검사는 25개이며, 짧은 목록의 보조 패널 최소 공간은 `review-test.js`에서 추가 확인한다. QA 탭을 전경으로 가져온 뒤 검사해 백그라운드 탭의 rAF 지연을 제품 행 높이 결함으로 오인하지 않는다. SNS에는 그리드가 없지만 공용 Footer 변경의 영향은 `sns-footer-journeys.js`의 실제 3개 Dialog를 PC/모바일에서 열고 취소해 검사한다.

## 2026-11-18 사용성 재검수

`prepare-layout-audit.cjs <새 디렉터리>`는 현재 Admin54·CRM96·PMS80·DMS8, 총238 방문의 실행 파일을 생성한다. PMS 작업/WBS/공수, 목표/일정, 통제 종류/이전 기록, 리뷰/보고/일정은 각각 방문한다. 최초216 방문에서 하위 탭의 표가 제외된 이후 확장한 것으로 이전 결과를 새 범위의 통과로 계산하지 않는다. 실행 중 생성 파일을 다시 쓰지 않는다.

`run-layout-audit.sh <앱> <디렉터리> <전용 세션>`은 화면 수집 누락을 탐지한다. 실행 종료 코드나 `coverage.json`의 수집 완료는 사용성 합격이 아니다. 각 결과의 assertion/check 실패, HTTP·console·runtime 오류, 원본 첫 화면 및 휠 후 캡처를 따로 검토한다. `SSOO_GRID_QA_CLI`로 설치된 CLI 실행 경로를 지정할 수 있다.

`scroll-test.js`는 짧은 표의 문서 스크롤과 긴 표의 내부 경계를 구별한다. `catalog-scroll-test.js`는 최초/표 끝/추가 휠의 세 시점에서 높이뿐 아니라 부모 위치도 비교하여 가상화 scroll anchoring을 탐지한다. `mobile-footer-test.js`는 페이지 크기·범위 표시가 단어 중간에서 갈라지는지 검사한다.

CRM 재시도 확인은 주기 갱신을 넘겨 기다리고, 재시도·설정 복원 확인 모두 폭 왕복 후 대상 유지와 취소 포커스를 검사한다. 실행/복원 요청은 보내지 않는다. PMS는 코드 그룹 선택의 폭 왕복과 반입 Dialog 자체 가로 넘침·하단 버튼 접근을 추가 검사한다. 소스 fixture 결과와 배포 앱 결과는 구분하며 최종 판정은 [재검수 대장](../../../docs/common/explanation/architecture/2026-11-18-platform-grid-usability-rework.md)에 남긴다.

CRM 완료 대기는 `networkidle`만 사용하지 않는다. 해당 페이지의 `/api/crm/` 요청을 `requestfinished`까지 추적해 미완료0건·800ms 무요청 구간·최소3초 안정화를 확인한다. 새 페이지는 `bringToFront()`로 활성화해 background 탭의 렌더 지연을 피한다. 계약 이동은 목적 URL과 selected뿐 아니라 대상 form/billing 영역과 표가 표시되는지도 확인한다. 취소된 fetch 중 비API 경로에 RSC=1 또는 Next prefetch=1 헤더가 있는 `ERR_ABORTED`만 `routeCancellations`로 별도 기록한다. API 취소/HTTP 실패/콘솔·런타임 오류는 이 분류에서 제외하며 계속 실패로 판정한다.

금액 검사는 입력의 실제 fontWeight/fontSize/fontFamily로 캔버스 글자 폭을 계산해 입력 가용 폭과 비교한다. CSS font shorthand를 그대로 넣으면 canvas가 기본10px로 돌아가 잘림을 놓칠 수 있다. 넓은 표의 element screenshot은 스크롤 부모 밖 픽셀/인접 영역을 포함할 수 있으므로 읽기 검토에는 별도 `-viewport.png`와 `-end.png`를 사용한다. 각 캡처 전에 표 내부 scrollLeft를 시작/끝으로 명시하고 원위치로 돌린다.

CRM 마지막 시각 회귀는 빈 상태 문구의 시작/끝 가시 범위, 고정 소계 셀의 불투명 배경, 계약기간 한 줄 표시, 영업기회 상세의 원 단위 금액, 모바일 검색 초기화의 글자 경계를 추가로 검사한다. `crm-amount-display-check.cjs`는 기존 저장 parser 기준으로 사업계획 readonly 합계의 음수/0/큰 금액/1원 정밀도를 확인한다. 모바일 코드 관리에서는 상단 생성 권한과 행 수정 권한의 정착 상태를 비교하고 참조·이력/정보 수정 창을 열고 닫아 AG full-width renderer의 오래된 권한 캡처를 검출한다. 스크린샷은 CSS 진입 애니메이션 완료 프레임을 사용하며 원본 PNG 시각 검토 대장은 수치 검사 결과와 별도로 남긴다.

`live-context-fixture.tsx`와 `live-context-test.js`의21개 검사는 실제 AG 렌더러에서 권한 부여/회수, 부모의 실행 함수 교체, 모바일 펼침 보존을 확인한다. 넓은 유지 Table의 빈 안내와 작업도 좌/우 끝에서 viewport 안에 남는지 검사한다. `defaultPinned:null`인 업무 데이터 열과 기본 오른쪽 고정 작업 열을 구별한다. AG36의 실제 고정 셀 DOM은 `.ag-grid-pinned-right-cells`이며 과거 버전의 header 선택자를 사용하지 않는다. 공용 기능87·간격25·높이10과 합쳐143개 검사이며, 앱의 실제 권한·업무 저장 검증을 대체하지 않는다.

## Admin 최종 공유 변경 후 전수 재검수

`admin-browser-cases.json`의 실제22개 화면/보기와 읽기 fixture5개를1440·390px에서 실행하면54개 상태가 된다. `admin-browser-runner.js`는 헤더/셀 기준선·실제 콘텐츠 여백·컨트롤 경계·모바일40px target·조회 완료 뒤 주 작업 활성 상태와 콘솔/HTTP/runtime/request 오류를 기록한다. 진단의 실제 빈 응답2개는 그리드가 없는 상태로 구분한다. `admin-journeys.js`는 실제 이동/필터/이력 비교와 읽기 fixture 편집 취소10개 동선을 추가한다. 이력 상세는 실제 패널 높이와 Table 헤더/행 노출도 확인한다.

기존 로컬 Admin에 로그인한 전용 Playwright CLI 세션을 사용한다. 브라우저 시작 시 `--config output/playwright/functional-access-20261027/browser.json`을 지정해 저장소의 한글 `FONTCONFIG_FILE` 설정을 사용한다. 한글이 □로 보이는 캡처는 시각 증거에서 제외한다. 인증/토큰 파일을 복제하거나 제품 데이터를 준비하기 위한 쓰기를 하지 않는다. 아래 명령에서 실행 디렉터리와 세션을 해당 검수에 맞춰 지정한다.

`admin-state-journeys.js`는 같은 인증 context의 별도 페이지에서 열 너비·순서·고정·숨김을 저장한 뒤 새로고침 복원, 필터의 PC/모바일 왕복, 사용자·조직·코드 편집 초안의 폭 변경·취소를 검사한다. 예외 내역의 기본 현재 기록 → 비활성 포함 → 현재 기록 복귀도 두 폭에서 실제 응답의 조회 조건과 대조한다. 인증 외 업무 API 쓰기를 차단하고, 검수 전 해당 그리드의 브라우저 저장값을 보관했다가 종료 시 복원한다. `{ runDir }`를 전달해 새 증거 디렉터리에서 실행하며 실패 캡처·각 case 결과와 오류 배열을 함께 판정한다. 저장 취소 검증을 업무 데이터 저장 성공으로 해석하지 않는다.

현재 예외가 없는 경우에는 정확한 빈 안내와 비활성 포함 해제 상태를 함께 확인한다. 2026-11-19 실행의 실제 빈 상태는 진단2개·예외 내역2개이며, 예외의 과거 기록 표는 위 별도 동선으로 확인했다. `catalog-scroll-test.js`는 가변 행 높이와 최대 스크롤이 안정된 실제 끝에 도달한 뒤 추가 휠을 입력한다. 최초·끝·추가 휠의 부모 위치와 표 높이가 유지되는지 검사하며, 일반 문서에서 다른 섹션으로 이동하는 스크롤과 구별한다.

```bash
node scripts/qa/platform-grid/admin-build-runner.cjs --mode actual --width 1440 --start 0 --count 5 --run-dir output/playwright/admin-review
playwright-cli -s=gridstandard-admin run-code --filename output/playwright/admin-review/admin-actual-1440-0.js
node scripts/qa/platform-grid/admin-build-runner.cjs --mode fixture --width 390 --start 0 --count 5 --run-dir output/playwright/admin-review
playwright-cli -s=gridstandard-admin run-code --filename output/playwright/admin-review/admin-fixture-390-0.js
node scripts/qa/platform-grid/admin-build-runner.cjs --mode journeys --run-dir output/playwright/admin-review
playwright-cli -s=gridstandard-admin run-code --filename output/playwright/admin-review/admin-journeys-both.js
```

실제 mode는 각 너비에서 `--start 0/5/10/15/20 --count 5`로 전부 실행하고 fixture는 각 너비5개를 실행한다. generator는 출력 경로를 `output/playwright` 아래로 제한하고 만든 JavaScript를 실행 전에 구문 검사한다. fixture는 동일 인증 context의 별도 page에 정확한 GET 응답만 설치하고 종료 시 닫는다. 모바일에서도 검색 조건을 펼쳐 전체 기록을 선택한 뒤 접어 종료/회수 분기를 포함한다. 각 결과에서 failed/blocked가 없고 모든 `checks[].pass`가 true인지 확인한다. console/runtime/HTTP 및 비SSE 요청 실패는 통과로 무시하지 않는다. 탐색에 따른 `/api/notifications/events`의 `ERR_ABORTED`는 별도 기록한다. CLI 종료0만으로 통과를 선언하지 않는다.

부모에게서 넘어온 최신 권한/콜백이 행에 반영됐는지 실제 활성 버튼을 확인하며, 별도 공용 `live-context-test.js`가 권한 부여/회수와 콜백 교체를 검사한다. screenshots와 fixture를 실제 저장/승인 성공 또는 첫 프레임 전체 사용성 보장으로 확대하지 않는다. 기존 실행 증거를 덮어쓰지 말고 새 실행 디렉터리에 기록한다.

마지막 owner 보완 검수는 builder가 생성하는 `owner-actual-{1440,390}.js`(빈 실제 작업공간)와 `owner-fixture-{1440,390}.js`(작업공간·이전 차수·자동분할) 8건이다. 새 증거 디렉터리에 실행 로그를 `*-final.log`로 저장한 뒤 `crm-summarize-results.cjs <전수 증거 디렉터리> final <owner 증거 디렉터리>`로 합산한다. 원래94건 로그는 보존하고 같은 경로/폭/증거유형8건만 최신 결과로 대체하며 누락/중복 follow-up은 실패한다. 모바일 목록은2행/이전 차수3행에서 실제 Table 높이를 따르는지 검사하고, 선택한 상세의 수정 입력을 연 뒤 저장하지 않고 취소한다. `check-pinning.js`와 `check-ams-paint.js`는 기본 배치 전환 및 고정 식별자의 실제 화면 재확인용 별도 보조 검사다.


## 숨김 scrollbar·필터 작업 정렬 추가 회귀

`prepare-control-regressions.cjs <new-run-dir>`는 실제 공용 소스를 번들하고 현재 Tailwind CSS 및 독립 CLI 실행 파일 6개를 만든다. 기존 `filter-form-fixture.tsx`와 `collection-filter-fixture.tsx`를 그대로 소비한다. `mobile-focus-fixture.tsx`는 `?regression=decorative-scroll`일 때만 재마운트·가로 넘침 조절 및 실제 helper 노출을 추가한다. query 없는 기존 검수 화면은 유지한다. 새 `filter-action-fixture.tsx`는 direct/slot/중첩 Fragment와 hint/error/pending 조합만 담당한다.

준비기는 설치된 저장소 esbuild만 사용하며 설치·Next·Docker·API·브라우저 실행을 하지 않는다. `@ssoo/web-ui`는 `src/index.ts`로 alias하여 fixture Button과 동일 모듈을 소비하고, 번들별 metafile에서 dist 혼입 및 Button source 단일성을 확인한다. 과거 격리 조건처럼 grid 번들은 development/React.StrictMode, 필터 3번들은 production으로 만든다. StrictMode의 실제 effect 호출 횟수는 계측하지 않았으며 helper의 명시 setup/cleanup 재실행과 구분한다. CSS는 공용 원본·preset·실제 fixture를 content로 새로 생성한다. `--emit-only`는 번들/CSS를 만들지 않고 runner 구문·경로 점검용 파일만 생성한다. 빈 `runDir`를 요구하며 과거 증거를 덮어쓰지 않는다.

```bash
node scripts/qa/platform-grid/prepare-control-regressions.cjs output/playwright/control-regressions-NEW
playwright-cli -s=control-regressions-NEW open about:blank --config /path/to/local-korean-browser-config.json
playwright-cli -s=control-regressions-NEW run-code --filename output/playwright/control-regressions-NEW/filter-action.js
playwright-cli -s=control-regressions-NEW run-code --filename output/playwright/control-regressions-NEW/filter-contracts.js
playwright-cli -s=control-regressions-NEW run-code --filename output/playwright/control-regressions-NEW/decorative-keyboard.js
playwright-cli -s=control-regressions-NEW run-code --filename output/playwright/control-regressions-NEW/decorative-helper.js
playwright-cli -s=control-regressions-NEW run-code --filename output/playwright/control-regressions-NEW/decorative-wheel.js
playwright-cli -s=control-regressions-NEW close
```

브라우저 config/실행 바이너리는 각 환경에서 지정한다. 설치된 한글 폰트를 연결하고 안정 원본을 직접 읽는다. 개인 홈·CLI 캐시 경로·고정 세션·특정 과거 output 경로를 실행소스에 내장하지 않는다. 각 runner는 원래 CLI 페이지를 건드리지 않고 새 context를 만들며, 서비스워커를 차단하고 `grid-qa.invalid`의 정확한 합성 GET만 응답한다. 실제 앱/API·인증·업무 요청은 허용하지 않는다. 결과/원실패/로그를 새 `runDir`에 저장하고 `source.json`과 연결한다. 결과별 오류 배열을 보존하며 오류를 지워 통과시키지 않는다. finally에서 about:blank/finite pending/context 종료를 기록하고 새 context의 console/runtime/request 실패가 있으면 통과하지 않는다.

- `filter-action.js`: 16조건×1440×1000/390×844/390×600의 기하144 + direct/slot/Fragment Enter·원click·FormData·pending6. 긴 라벨·줄바꿈·280px 조건·wide/dategroup을 포함한다.
- `filter-contracts.js`: 기존 form의 hidden 소유값·준비 guard·native GET6과 collection 두 배치의 reset/범위4. 전체 기존 collection 회귀를 반복하거나 대체하지 않는다.
- `decorative-keyboard.js`: 실제 두 scrollbar tabindex, 3행→실제 외부 버튼/역방향, 재마운트·resize12. BODY 도착만으로 성공하지 않는다.
- `decorative-helper.js`: 실제 helper의 독립 DOM6. nested grid 제외·원래 null/0 복구·새 owner 값 보존·setup/cleanup 재실행이다. 중첩 SsooDataGrid 전체 기능 또는 개발모드 StrictMode effect 실행 횟수를 증명하지 않는다.
- `decorative-wheel.js`: desktop 양축 넘침·수직 wheel2 + 수평 wheel·모바일40행 가상화/마지막행 경계5. 실제 가로넘침 전제를 먼저 검증한다.
- `decorative-pointer-diagnostic.js`는 **선택적 진단**이다. 같은 격리 조건에서 tabindex -1/null의 native pointer 이동·hit·복원을 기록한다. `isolationPassed`나 속성 복원 성공을 pointer 성공으로 해석하지 않는다. 과거 실행에서 두 상태 모두 이동0이었으므로 pointer 미검증 한계를 유지한다. 자동 pass 회귀 분모에 합산하지 않는다.

이관 시에는 AST/경로/SHA만 점검했으며 이관된 runner를 새로 브라우저 실행한 것으로 주장하지 않는다. 기존 기능·시각 증거는 원 output에 보존한다. 실제 앱 배포·권한·API/로그인 검수는 이 소스 fixture 인수와 별도다.


### EntityPicker bounded height allocation

The optional `picker-height.js` runner emitted by `prepare-control-regressions.cjs`
uses `picker-height-fixture.tsx` and the actual EntityPicker, Dialog and DataGrid.
It covers basic and nested dialogs at 1440×1000, 390×844 and 390×600;
empty→24 and short results; current selection; asynchronous page-20/total-24
results and page-two four rows; dynamic description/footer error/trailing action;
wheel, resize return and three settled height samples. This is synthetic owner
data, not business eligibility or an original SNS defect reproduction.

Use the same dedicated CLI and emitted runner procedure above; `runDir` owns
bundles, CSS, captures and reports. No fixed output/personal CLI path is embedded.
The source fixture combines the two historical owners with `scenario=transitions`
for dynamic behavior. The historical checks were 98 basic (product r2) and 48
transitions (r3); promotion itself was static/bundle checked without a browser rerun.
Original before/transitional evidence remains under its run directory.

Known historical Radix description warnings (12 basic / 3 transition) are **not
suppressed**. `functionalPassed` describes geometry/action checks. The existing
shared runner still fails strict `isolationPassed`/final `passed` if console
warnings remain, and includes their complete observation array. Do not call this
console-clean from historical geometry results alone.


The picker-height regression also rejects **scrolling data rows with unused dialog
capacity**: settled row demand (`scrollHeight - clientHeight > 4 CSS px`) and
unused computed dialog maximum (`maxHeight - height > 4 CSS px`) must not coexist.
Empty/short results without scroll demand may remain compact; a low viewport at
its maximum may still scroll to preserve a complete minimum card. The 4px slack
covers integer/fractional measurement rounding and the existing 1px update / 2px
stability thresholds, not font size. Missing geometry fails closed.

The same source predicate is read-evaluated against the preserved after geometry
and the original SNS initial/settled 205px viewport defect. These are additional
saved-geometry checks, **not** new browser execution or additions to the original
98/48 browser totals. Prior source and evidence remain frozen in the r1 snapshot.


The description-contract follow-up uses the same unfiltered strict monitor. The
outer fixture explicitly omits a description reference when none exists, and
`noDescription` passes `undefined` to the actual EntityPicker. A narrow 19-check
PC/mobile run on product r6 verified the real linked description text, trigger
controls, nested cancel/outer close focus, absent-description behavior and one
capacity sample with no console/runtime/request errors. The earlier r4 19-check
run is preserved separately; r5 preparation stopped on source drift before bundling.
The historical 146 geometry/action checks were not rerun. The canonical combined
runner now includes this description contract, but that entire combined runner
has not been executed again. Historical 15 warnings remain in their original logs.


A separate `?form` fixture preserves canonical Content → Header + Form →
Body(picker)/Footer ownership. Its 26-check source-level follow-up on product r6
covered PC24 rows, long footer reallocation, two-row compaction, 390×844/390×600
and PC return, three-time stable measurements, footer focus/reach, native required
validation, exactly one owner submission per Enter/click, ancestor submit isolation
and close focus. It used only synthetic GETs and the same unfiltered strict monitor.
The low screenshot exposes the footer actions while the long feedback itself
scrolls; it does not claim the entire body/tail/feedback is simultaneously visible.
This function is included in the future combined runner; the full combined runner
was not rerun during promotion. The original 146, description19 and form26 remain
separate evidence groups. No new file or application handler is introduced.

A separate six-check low-height continuation uses real mouse wheels in the body
padding lane and feedback lane, checks the tail button's clip and actual focus,
reaches the feedback text end and retains the footer action. No direct scrollTop
assignment substitutes for user input. This Form fixture uses a two-column table
at 390px; it is not a mobile-card exhaustive verification. The 26 form checks and
6 scroll checks stay separate, with fresh synthetic contexts and strict monitors.

### Desktop measured first-row minimum

`row-minimum.js` uses `row-minimum-fixture.tsx` / `row-minimum-test.js` with the
same synthetic setup and unfiltered strict monitor. The fixture retains the
DMS-style `overflow-x-auto` wrapper (1066px maximum content width), actual
SsooDataGrid/SsooGridText/actions, automatic wrapped row heights and a cancel
button. It changes no application row height or container height; only the fill
control has an explicit 440px allocation.

The after gate requires the measured first current-page row plus header to fit
inside the grid viewport in content/bounded modes, including after cancel focus,
empty/short/replaced rows and real column resizing. A 12-row page fixture compares
page-one short rows and page-two long rows. Returning to page one proves the
current first-row identity and complete display, not viewport shrinkage: the
observed viewport stayed 130px while the row changed 89→50px. Separate single-row
short data compacted to 91px. Mobile-card and fill samples are narrow unchanged
controls, not their complete regression suites.

An extreme content row is created by actual wrapping text, not a fixed row height.
Its measured row can exceed the content-mode 800px preference; the test requires
real outer wheel movement and cancel-button focus/reach. This proves sequential
access, not simultaneous visibility of the entire row on a low viewport.

Historical before evidence remains separate: full-width initial preparation did
not reproduce clipping; matching the DMS content width with two rows reproduced
125px viewport versus 41px header + 89px row. The original DMS observation used
one 82px row and a 99px viewport. Do not equate these numeric scenarios. An extra
single-row before bundle was prepared but not executed. The new after run had
25 checks, no console/runtime/request errors and complete context cleanup. This
is source-component QA, not runtime DMS workflow or permission verification.

### Automatic pin recovery

`grid-pinning.js` uses the actual `SsooDataGrid`, Grid Tools and public AG Grid
callbacks. Run the existing preparation command with a fresh run directory.
The fixture covers repeated PC–390–PC transitions, insufficient desktop width,
explicit no-pin while automatically unpinned, saved views/defaults, user-only
preference scope, API/program/schema replacement and the short-content control.
No application login/API or business writes are used. Synthetic request isolation
and strict console/runtime checks remain enabled.

The promoted driver combines two independently executed groups (24 + 6 checks);
the combined 30-check runner has not been re-executed. Original bundles and results
are preserved under `output/playwright/grid-pinning-recovery-20261208`.
Width, sort, visibility, filter and row selection comparisons are by column ID.
Column order reset was also reproduced with the frozen pre-fix source and remains
an existing limitation; this suite does not claim order preservation. Actual
`viewportSizeFeature` events prove automatic unpinning; no private Grid API is used.
The callback viewport width was 304px, equal to `.ag-grid-viewport.clientWidth`.
A legacy-selector width assertion failure and the first order-sensitive after
failure are retained separately from the final passing groups.

### Mobile row reset ordering

`mobile-row-reset.js` runs the actual Grid at PC1440×1000/390×844, two roundtrips,
density change, virtual row70 entry and a fresh mobile mount. It compares actual
card/AG row rectangles and preserves a local input draft/focus across resize.
The frozen-before fixture measured181px matching rows; it did **not** reproduce
the runtime240→133 stale-height observation. After10 is a narrow regression
comparison, not proof that the original application's symptom is resolved.
The prepare selector timeout and earlier emitted-driver syntax error remain in
the output evidence. Public `getGridApi` targets the actual `.ag-root-wrapper`.

Density correction: the original row-reset fixture button changed only the
initial-density prop, so its historical density claim is withdrawn. The canonical
driver now uses the actual Grid Tools `행 간격` select and asserts the internal
`data-grid-density`. A separate comfortable→compact real-UI check is linked in
the follow-up evidence; the original full before/after runs are not repeated.

A separate long-content condition renders the real text on PC first, then switches
to390: actual card381/AG row381, next row begins at the first row bottom, and the
first primary button is hit-testable and invokes its owner once. Fresh-mobile5
and transition5 runs are separate evidence; only the latter is the reset-order
regression. This remains an isolated fixture, not the actual Admin overlap fix.

### Secondary Grid layout and scroll ownership

`second-grid.js` uses real primary/nested `SsooDataGrid`, Button and anchor
controls, a controlled detail owner and a236px small host (closed Grid body166px; the open footer uses normal flow and reduces the allocated body). The two executed groups are basic37 and nested10;
the promoted combined47 runner is emitted/AST-checked, not a repeated run.
The frozen-before6 checks are observation procedures: the opened panel covered
focused primary Button/anchor centers on both1100×700 and390×600. Closing restored
their hit targets. A first incomplete-CSS preparation is excluded and retained.

After coverage includes native Tab/ShiftTab from an explicitly focused starting
button, independent center hit-test and actual click, default66%/explicit420px/80%
height with360px minimum, fill/content/bounded, resize/close/reopen, selected
identity change, long first and larger second row, actual wheel chaining into the
owner body, nested Grid's own scroll end (historical r2 used contain; final canonical supplementary lanes use auto as described below).
The inner/outer end paths use real wheel coordinates; no scrollTop assignment or
private AG API substitutes for those checks. Native scrollbar dragging is not a
separate proven denominator. Outer body scrollTop0 on close does not imply reset
of the primary/nested Grid's own retained scroll position. Complete main+detail
content is not simultaneously visible in a166px body; sequential access is tested.

When preparing an historical source overlay, include its exact source text in
Tailwind raw content as well as esbuild input. Scanning only current source can
omit classes removed by an in-progress change and invalidates the before layout.

Final footer correction evidence is separate: r3 first12 basic checks passed
before a deliberately undersized236px host with pagination+selection left only
18px body and failed full40px button containment. Preserve that whole-false15
result as an explicit host/chrome-capacity limit. The same footer assembly at
344px host keeps closed166/open126 body and passes7 edge/restore checks.
The actual `SsooDataWorkspaceContent` minimum is also exercised with PMS request
props (comfortable/no selection/no sorting/filter; server pagination; content
detail Grid) under a100px outer flex constraint: its own result minimum remains
256px desktop/320px mobile. Those14 checks use actual layout components, but no
PMS page/auth/API and synthetic columns/data. Native scrollbar pointer dragging
remains outside the proven denominator. The combined promoted driver includes
these groups but is only AST/emit checked; historical groups retain their exact
source/bundle and are not silently relabeled as a final whole-suite execution.

Final same-pointer chaining revision: only a Grid inside the canonical second
panel→owning Grid body→parent Grid boundary uses `overscroll-behavior-y:auto`.
The dedicated six-check group holds the pointer at the nested viewport center
through its end, verifies subsequent wheel movement reaches the owning body,
and reverses at the identical pointer back to nested/outer start. The measured
parent Grid outside that supplementary boundary retains `contain` when closed.
This is a narrow supplementary-lane contract; unrelated popup coverage is source
review only. Historical r2 contain observations and47 checks remain preserved,
not rewritten as r4 results. The new combined canonical runner is AST/emit-only;
only the six-check follow-up was freshly executed.

### Mobile row model-height event contract

The mobile-row-height-event suite reuses the actual mobile-row-reset fixture with opt-in ?height-events. Its controls hide/unmount only the fixture. A fixture-local RowNode wrapper records synthetic setRowHeight calls and other writes, restored in finally. The exact contract is model === Math.max(48, Math.ceil(cardRect.height)); DOM row geometry and animation are separate observations.

This injection does not reproduce the historical DMS8783 cause. Before settled181 receives synthetic240 and stays mismatched. After covers recovery, equal estimated values, batched events, hidden zero geometry, desktop ownership, remount/virtual rows, unmounted node, and real long text. Original batch-per-evaluate and transitional virtual-DOM failures remain in output. Exact virtual-node geometry is a separate one-condition run; the combined promoted driver has not been browser-repeated. No actual app/API is used.
