# Admin 본문 경계·높이·스크롤 전수 재검수

사용자 확인: 2026-11-23. 비교 기준은 공통코드 관리의 본문 경계와 내부 스크롤이며, 입력 폭 변경이 아니다.

## 원인과 이전 검수의 누락

1. **같은 프레임 안의 다른 스크롤 소유자**: 공통코드는 grid가 외곽·도구·행 스크롤을 소유한다. 인증 정책은 SettingsMainPanel이 전체 문서를 스크롤하고 페이지 안 Section의 테두리·제목·이력 버튼까지 이동했다. 제목 프레임과 최대 폭이 같다는 사실로 본문 계약도 같다고 판단한 것이 잘못이었다.
2. **높이 전달 중단**: 내 소속/내 서비스의 RequestHistory가 Collection의 기본 content 높이를 사용했다. 메일·임베딩 설정의 raw view wrapper와 공용 사용자 화면 wrapper도 높이 전달이 없었다. 개별 공용 컴포넌트 사용률이 높아도 이 조립에서는 화면 높이를 채우지 못한다.
3. **검사 대상 부재를 통과로 처리**: 기존 33개 화면 검사는 DOM에 결과 영역이 있을 때만 남은 높이를 검사했다. 결과 영역을 누락한 내 소속/내 서비스도 통과했다. 강화한 계약을 수정 전 실행 화면에 적용하면 인증 정책·내 소속·내 서비스가 모두 실패한다. `contract-before.json`에 이 실패를 보존한다.

## 공용 계약과 적용

- SsooWorkspaceSection의 scroll 배치는 고정 외곽, 선택적 제목/작업과 하단, 내부 스크롤을 소유한다. 최소 결과 높이는 기존 grid/collection과 같은 공용 상수다. 페이지는 임의 height/overflow/className을 넘기지 않는다.
- SettingsMainPanel과 공용 사용자 화면 wrapper는 flex 열로 남은 높이를 전달한다. AuthPolicy의 로그인 설정·이력, 메일 연결, 임베딩 연결, 역할 권한 편집, 공용 내 설정을 같은 scroll 구역에 조립한다. 업무 데이터, 검증, 저장·실패·초안 처리는 기존 소유자에 보존한다.
- RequestHistory는 workspace 높이를 소유한다. 내 소속/내 서비스의 현재 상태는 content 요약이며, 신청 내역이 나머지 작업 영역을 사용한다. 빈 결과에서도 외곽·조건·건수 위치를 유지한다.
- Admin Collection은 viewport를 반드시 명시한다. 페이지 바로 아래 raw hidden wrapper는 금지하고 공용 Section으로 조립한다.
- `scripts/qa/admin-body-contracts.json`에 33개 화면·보기를 grid/collection/form/overview/search로 명시한다. grid/collection/form의 필수 본문이 없으면 실패하며, overview/search는 예외 사유를 명시한다. 메뉴 경로가 검수표에서 누락되면 정적 검사도 실패한다.
- `scripts/qa/admin-body-browser.mjs`는 검수표에서 playwright-cli 코드를 생성한다. 프레임 치수 외에 필수 본문 존재, 남은 높이, 최소 가용 높이, 폼 내부 스크롤과 스크롤 전후 외곽 고정을 검사한다.

## 전수 범위

Admin TSX 77개를 소스 목록으로 수집하고, 연결된 web-shell과 공용 사용자 설정도 확인했다. 운영 화면 33개 보기의 PC 1920×1080, 좁은 PC 1280×720, 모바일 390×844를 검수한다. 최초 설정·로그인/가입·업무 팝업은 독립 페이지/대화상자 계약을 유지하며 목록처럼 강제로 남은 높이를 채우지 않는다. 대시보드·프로필·복수 권한 명세는 overview, 통합 검색은 별도 공용 분할 화면의 스크롤 계약으로 구분한다.

## 검증 결과

- Admin 소스 77개: 프레임·표현 소유권 검사 통과, 회귀 테스트 **38/38**.
- Admin 타입 검사와 ESLint, web-shell/web-auth 타입 빌드, 문서 출력/계약 검사, Codex/GitHub 규칙 동기화 통과.
- 마지막 공용 wrapper 수정 후 `pnpm run codex:platform-guard` 통과: 서버와 Admin/BMS/PMS/DMS/SNS production build, 서버 **130 suites / 951 tests** 통과. 다른 앱의 전체 브라우저 사용성 검수를 의미하지 않는다.
- 관리형 Admin build/up 완료, 컨테이너 healthy. 실제 검수 이미지: `sha256:1762ae09c51b9a2cd0afcb8b6d3f796e2b44c518b92a4d8a10da879e3d9a955a`.
- 정상 로그인한 playwright-cli 세션으로 **33개 보기 × 3개 크기 = 99건** 검증. 누락 0, 실패 0, 관련 HTTP/console/runtime/request 오류 0. 생성된 캡처 99장을 크기별로 직접 대조했다.
- 별도 실제 조작: 인증 정책, 내 소속, 서비스 이용, 메일 연결, 임베딩 연결, 내 설정, 역할 편집 **7개 화면 / 26개 스크롤 상태** 통과. PC 1280×720 및 낮은 창 1280×540, 모바일 390×640에서 휠로 끝까지 이동하고 외곽 좌표 고정·하단 도달을 확인했다. 인증 정책 마지막 입력과 이력 이동, 소속/서비스 상태 필터와 신청 창, SMTP/Graph/local 및 Azure/local 전환을 포함한다. 저장·발송·재색인·권한 변경은 실행하지 않았다.
- 폼/카드 목록 10개 보기의 세 크기에서 실제 높이가 `max(공용 최소 높이, 남은 가용 높이)`와 일치하는지도 별도 검증했다. 남은 공간보다 내용이 과도하게 늘어난 상태를 단순히 '채웠다'고 통과시키지 않는다.
- 최소 작업 높이(PC 256px, 모바일 320px)보다 창의 가용 영역이 작으면 공용 바깥 본문을 스크롤해 하단에 접근한다. 폼 자체의 외곽과 제목/하단은 내부 스크롤에서 유지한다. 짧은 창에서 모든 요약을 한 번에 노출한다는 의미는 아니다.

작업 전 preflight는 기존 PMS 문자열 개수 검사에서 `3 !== 2`로 실패했다. 이후 해당 검사가 별도 작업에서 개별 handler 검증으로 수정된 것을 확인했고, 다시 실행한 `pnpm run codex:preflight`도 최종 통과했다. 이 작업은 PMS 업무 코드/검사를 수정하지 않았다.

### 증거와 검수 이력

증거 루트: `output/playwright/admin-template-20261123/`.

- `contract-before.json`: 이전 실행 이미지의 인증 정책·내 소속·내 서비스에서 필수 본문 누락을 검출한 실패 기록.
- `final-browser-summary.json`: 33개 보기/99건의 결과, 계약별 필수 본문·폭·높이·스크롤, 누락 및 오류 집계. 상세 실행은 `final-sweep-0.json`, `final-sweep-1a.json`, `final-sweep-1b.json`, `final-sweep-2.json`.
- `focused-final.json`: 7개 화면의 실제 조작 결과. 최초 메일/AI 검사에서 label 선택자 불일치가 있었고, 실제 스냅샷의 combobox 이름으로 재검수한 `focused-providers.json`을 반영했다. 실패 실행도 보존했다.
- `review-gallery.html`: 초기 화면, 하단 도달, 실제 조작 캡처의 원본 갤러리. `review-sheet-*-*.jpg` 9개 비교 시트를 직접 검토하고 변경된 폼·모바일 하단은 원본으로 확대 확인했다.
- `runtime-image.txt`, `final-source-digests.json`: 실행 이미지와 검수 소스 기록. 검수 중 UI 소스 변경 없음.
- 첫 `final-sweep-1`은 캡처 후 프로세스가 종료되어 결과가 없으므로 통과에서 제외했다. 작은 묶음 1a/1b를 새로 실행해 결과를 확보했다. 재사용 생성기도 한 번에 6개 보기로 제한했다.

이번 완료 범위는 Admin 본문 경계·높이·스크롤과 변경 영향 동선이다. 로그인/가입/최초 설정의 업무 처리, 저장/발송/승인/권한 변경의 전체 조합, 다른 4개 앱의 화면 사용성까지 전수 통과했다고 확대하지 않는다.

## 브라우저 재현 절차

정상 로그인한 작업 전용 playwright-cli 세션을 사용한다. 다음 생성기를 part 0부터 5까지 실행한 뒤 생성한 함수를 `playwright-cli run-code`에 전달한다. 한 번에 6개 보기씩 나누어 결과 반환 시간 제한을 피한다. 결과 JSON의 passed와 events를 확인하고 실제 캡처를 대조한다. 기록된 테스트 횟수는 사용성 보장의 근거가 아니다.

```bash
node scripts/qa/admin-body-browser.mjs 0 output/playwright/admin-template-20261123
```

## Changelog

- 2026-11-23: 사용자 확인 기준과 전수 범위, 공용 본문 계약·검사 누락 원인 기록.
