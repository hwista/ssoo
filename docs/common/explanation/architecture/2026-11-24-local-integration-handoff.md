# 2026-11-24 로컬 통합 반영 조율

상태: 최신 공용 탭 전체 guard·preflight 통과, 확정 소스의 5웹 이미지 준비 완료.
**로컬 서버와 5웹 교체 완료. 인증된 API 13건 및 3앱 공통 관리 PC/모바일 통과. 5앱 탭 18흐름·BMS 24건·SNS 실제 실행본 확인까지 완료.**
담당: Admin 세션. 대상은 로컬 서버 4000과 Admin/BMS/PMS/DMS/SNS 3000~3004이며,
원격 배포·커밋·푸시는 이 기록의 완료 범위에 포함하지 않는다.

## 11월 25일 탭 목록 상시 문구 제거 — 현재 실행본

사용자가 승인한 후속 변경으로 공용 `mdi-tools.tsx` 한 곳에서 버튼의 상시 문구만
제거하고 아이콘·개수·펼침 표시를 유지했다. `title`과 접근성 이름도 유지한다.
5웹의 실제 실행본에서 15개 탭 검색, 모바일·낮은 높이 접근, 키보드·기존 도구 회귀를
검증한 결과는 모두 통과이며 API·콘솔·런타임 오류 0건이다. 이전 18흐름 검수와
이번 표현 변경의 회귀 범위를 구분한다.

- 현재 이미지: Admin `8c4fb48229c9`, BMS `c9722f3c769c`, PMS `2995915fd7a3`,
  DMS `b8553c7a0a24`, SNS `34fe7f0b06b6`. 인수 시 직접 대조했고 모두 healthy다.
- 서버 `de7aab23e517`과 DB는 유지했으며 직전 5웹 이미지는 보존했다.
- 증거: `output/playwright/shared-tab-icon-20261124/verification.json` 및
  `runtime-health.json`. 폴더명은 작업 시작일이며 최종 검수는 11월 25일(KST)이다.
- 입력 manifest SHA-256:
  `1c02eea8158efba84a8071778af5dc4bf2a5c2e37adae45bbf7bb7beab920b2e`.
  인수 시 파일 해시와 5앱 결과를 확인했다. 커밋·푸시는 수행하지 않았다.

## 11월 24일 후속 탭 UX 반영 이력

최초 통합 이후 사용자 실화면 피드백에 따라 공용 탭 표현과 동선을 다시 보완했다.
당시 웹은 아래 후속 이미지로 교체됐다. 이 문서 아래 최초 통합 이미지 표와
BMS/SNS 자체 검수는 당시 실행본의 이력이며 새 탭 UX 검수로 확대하지 않는다.

- 공용 `web-shell` 3개 파일에서 명확한 `탭 목록` 버튼, 버튼에 붙는 검색 목록,
  대상 탭의 펼침/우클릭 작업 메뉴로 보완했다. 앱별 구현이나 업무 정책 변경은 없다.
- 탭 담당이 실제 5앱에서 API 우회 없이 18흐름을 다시 검수했다. API·콘솔·런타임
  오류 0, DMS 저장 문서 변경 0. 각 흐름의 JSON과 manifest 해시를 인수 시 직접 확인했다.
- 당시 실행 이미지도 직접 대조했다. Admin `875200e5ed88`, BMS `dd1e7fc99b5c`,
  PMS `cca4a35134b7`, DMS `13bb587e4bea`, SNS `0f92f8bc6bf3`이며 모두 healthy다.
  서버는 `de7aab23e517`을 유지한다. 서버/DB 및 직전 복구 이미지는 보존했다.
- SNS 후보의 원래 관리형 빌드는 이미지 생성 뒤 용량 검사 실패로 기록을 보존했다.
  담당이 미사용 캐시 정리·Docker 데이터 압축·기존 컨테이너 복원을 수행한 뒤
  관리형 용량 검사와 5웹 반영을 통과했다. 최초 실패를 빌드 성공으로 바꾸지 않는다.
- 신규 입력 1,356개 manifest SHA-256:
  `b998171bf9ef62afa087aee479061c2335774e14bafc836ea240efaa159aa558`.
- 최종 증거: `output/playwright/shared-tabs-ux-20261124/verification.json` 및
  [공용 탭 인수 기록](2026-11-24-shared-tab-tools.md). 완료 범위는 공용 탭과 연결 동선이다.
  사용자 인수나 모든 도메인 업무의 사용성 완료를 의미하지 않는다.

## 복구 및 소유 범위

- devmux 2/PMS, 3/SNS, 4/BMS을 각각 기존 대화 ID와 작업 디렉터리로 복구했다.
  중단된 실행은 성공으로 처리하지 않고 담당 세션이 재검증한다.
- Admin은 공통 메뉴·권한, PMS 세션은 공용 탭 및 검수에서 발견한 DMS 초안 잠금,
  SNS는 SNS 업무·공용 프로필 연결, BMS은 BMS 공통 UI 적용을 소유한다.
- 같은 작업트리의 서버에는 공통 메뉴·권한과 SNS 변경이 함께 포함된다.
  SNS만의 배포로 취급하지 않는다. 서버·DB 호환성을 먼저 확인한 뒤 웹을 연결한다.
- 무거운 빌드와 검증은 `/tmp/ssoo-app-runtime.lock` 및 관리형 Docker 명령으로 순차 실행한다.
  다른 세션의 QA 프로세스·복제 DB·검수 증거는 담당 확인 없이 정리하지 않는다.

## 현재 확보한 증거

| 대상 | 확인 내용 | 증거 |
|---|---|---|
| 실행 DB | `ssoo_dev`, migration 26, trigger 92, schema drift 0. 추가 migration 없음 | `/tmp/ssoo-integration-db-before.log` |
| 기존 실행본 | 서버와 5개 웹 모두 healthy, 교체 전 이미지 ID 기록 | `/tmp/ssoo-integration-runtime-before.txt` |
| SNS | 소스 확정, 추가 schema 변경 없음. 서버·5앱 build와 135 suite/1,026 test 통과. 격리 QA에서 업무·프로필 흐름 검증 | `/tmp/sns-platform-guard-complete.log`, [SNS 인수 대장](../../../sns/planning/2026-11-24-maintenance.md) |
| 공용 탭 | 추가 수정 후 DMS 최신 후보에서 설정 이동·동일 사용자 재로드 시 기록 유지, 로그아웃 시 제거 검증 통과. 기본 도구·15개 한도·새 초안/기존 문서 입력 보호도 통과. 최신 전체 guard 통과 | `/tmp/ssoo-tabtools-history-platform.log`, `/tmp/ssoo-tabtools-history-preflight.log`, `output/playwright/shared-tab-tools-20261124/history-r2/` |
| BMS | 서버/DB 변경 없음. 5차 빌드 및 148 보기/해상도(실조회144+청구fixture4), 채움44, 낮은높이14, 설정/회사정보503 복구·취소, 임시 사업연도 등록→재조회→삭제 통과. 제품 소스 확정 | [BMS 인수 대장](../../../bms/planning/2026-11-24-shared-ui-application-review.md), `output/playwright/bms-shared-ui-20261124/verification-summary.json` |
| 통합 서버 | 관리형 빌드 통과. 후보 `sha256:de7aab23e517bbddc1b6dab2eb5cc48c496e724ef3c0cad668c945f85d03a5e0`. 이미지 내 navigation/access·경력 수정/삭제·feed 필터 포함 검사 통과. 실행 서버 교체 및 인증 API 통과 | `/tmp/ssoo-integration-server-build.log`, `/tmp/ssoo-integration-server-image-check.log` |

## 통합 전 보완과 후보 확정

기존 QA 이미지는 공용 프로필·BMS 최종 수정과 최근 닫은 탭 보완보다 먼저 만들어져
최종 후보로 재사용하지 않았다. 각 담당의 소스 확정과 최신 전체 guard 성공 후
5개 웹을 다시 순차 빌드했다.

Admin Docker 빌드에서는 `workspace-template-contract.mjs` 복사 누락으로
`ERR_MODULE_NOT_FOUND`가 재현됐다. Dockerfile의 기존 검사 파일 COPY 목록에
해당 공통 모듈을 추가한 뒤 최종 빌드가 통과했다. 실패 로그는
`/tmp/ssoo-integration-admin-build-missing-contract.log`에 보존한다.

추가 최근 기록 수정은 `recentTabsOwnerId`와 실제 사용자 scope 변경을 기준으로 정리한다.
일반 navigation 등록 해제는 기록을 보존한다. 후속 preflight에서 새 사용자 scope 포트를
빠뜨린 검사 loader 두 곳(`verify-home-navigation.mjs`, `verify-admin-program-navigation.mjs`)을
담당 세션이 수정했으며, `/tmp/ssoo-tabtools-history-preflight.log`는 다시 통과했다.
제품 alias 오류와 검사 fixture 누락을 구별한다.

최종 5웹 빌드 작업은 최신 history-platform guard 및 preflight의 성공을 먼저 확인한다.
그 뒤 `output/playwright/local-integration-20261124/web-source-manifest.json`에 입력 파일의
SHA-256을 저장하고 앱별 빌드 뒤 같은 파일 집합인지 확인한다. 로그는
`/tmp/ssoo-integration-final-webs.log`, 앱별 로그는 `/tmp/ssoo-integration-final-{app}-build.log`다.
입력 소스가 바뀌면 성공 후보로 간주하지 않고 작업을 중단한다.

SNS QA 웹 3404는 서버 4404와 복제 DB를 사용한다. 브라우저의 4000 API 요청도
검수 도구에서 실제 4404로 전달하므로 일반 브라우저용 배포 주소로 안내하지 않는다.
QA 검수 통과와 원래 실행 포트의 반영·검증을 구분한다.

## 반영 전후 확인

1. 각 담당의 제품 소스 확정과 최종 빌드/실화면 결과를 확보한다. 기존 QA 이미지가
   마지막 공용 프로필·탭 변경을 포함하는지 확인하고, BMS은 최종 보완 이후 빌드를 사용한다.
2. 통합 서버 이미지에 공통 navigation/access와 SNS profile/feed 변경이 모두 포함됐는지
   확인한다. migration은 이미 적용된 계약과 일치하며 bootstrap seed를 다시 실행하지 않는다.
3. 기존 이미지 ID를 보존한 상태에서 서버를 먼저 교체하고 건강 상태와 인증된 공통
   메뉴·권한 API를 확인한다. navigation 404 또는 관련 API 실패가 나면 웹 교체를 진행하지 않는다.
4. 확정된 웹 이미지를 연결하고 각 원래 포트에서 로그인·탐색·공통 관리·프로필 및
   담당 변경 흐름을 재확인한다. 빌드 성공만으로 실행본 검수를 대체하지 않는다.
5. 실패 시 확인된 이전 이미지로 해당 실행본을 복구한다. 이번 반영은 schema 변경이
   없으므로 실패 대응을 이유로 실행 DB를 초기화하거나 다른 작업 변경을 되돌리지 않는다.

## 실제 실행본 검수

서버를 먼저 교체하고 건강 상태 및 정상 로그인 후 API 13건의 200 응답을 확인했다.
기존 브라우저 인증이 유효하지 않은 상태에서는 검수를 중단하고 정상 로그인으로
다시 실행했다. 이후 5웹을 교체했고 모두 healthy이며 확정 이미지 ID와 일치한다.

- Admin/PMS/BMS의 공통 역할·메뉴 화면: 1440×1000 및 390×844 조회·탐색 통과.
  관련 API 및 pageerror 0, 모바일 문서 가로 넘침 0. 캡처도 직접 확인했다.
- 실행 DB 재검사: migration 26, trigger 92, schema drift 0. 이번 통합에서 추가
  migration·bootstrap seed 실행 및 운영 업무 데이터 변경은 하지 않았다.
- 자체 검수 결과: `output/playwright/local-integration-20261124/integration-verification.json`.
  최종 소스 manifest와 앱별 전체 이미지 ID, PC/모바일 캡처도 같은 폴더에 보존한다.
- 공용 탭: 실제 3000~3004에서 도구·한도·기록 15흐름 및 DMS 입력 보호 3흐름,
  총 18흐름 통과. API·console·runtime 오류 0. 설정 이동·복귀·동일 사용자 재로드 시
  기록 유지, 로그아웃 시 제거를 5앱에서 확인했다. DMS 문서 저장 요청과 임시 초안
  협업 요청은 0건. 전후 이미지 ID 및 공용 소스 25개 해시 일치.
  증거: `output/playwright/shared-tab-tools-20261124/runtime/`.
- BMS: 실제 3001 주요 12보기 × PC/모바일 24건 통과. API·console·runtime 오류 0.
  UI 프록시·fixture·오류 주입 없이 고객 목록과 영업기회/계약 배치, 설정 스크롤 확인.
  증거: `output/playwright/bms-shared-ui-20261124/deployed-3001/summary.json`.
- SNS: 실제 3004/4000 새 브라우저 정상 로그인, 피드·저장 목록·프로필·기술 조회 및
  1440px/390px 화면 확인 통과. API 우회·토큰 주입 없음, API·console·runtime 오류 0.
  증거: `output/playwright/sns-live-20261124/results.json`.
- 실제 실행본 확인은 업무 데이터 저장·삭제 없이 수행했다. 변경 기능의 저장 검수는
  앞선 담당별 QA 근거를 따른다. 이번 통합 검수를 모든 역할·모든 업무 시나리오의
  전수 사용성 검수로 확대하지 않는다. 원격 반영·커밋·푸시는 수행하지 않았다.

| 실행본 | 이미지 ID 접두사 |
|---|---|
| 서버 4000 | `de7aab23e517` |
| Admin 3000 | `6dd81f0759ef` |
| BMS 3001 | `9aa419e35a54` |
| PMS 3002 | `7eb7486b2ac7` |
| DMS 3003 | `d1a4dfc320a9` |
| SNS 3004 | `17fe29f691ea` |

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-24 | 복구된 세 세션의 검증·소스 확정 상태, 로컬 DB 호환성, 통합 서버 후보와 실행 반영 순서 기록 |
| 2026-11-24 | 공용 프로필과 QA 이미지 생성 시점 차이, Admin Docker 검사 모듈 복사 누락 및 재빌드 근거 기록 |
| 2026-11-24 | Admin/PMS 빌드 통과 후 추가 발견된 일반 이동·최근 닫은 탭 기록 소실 회귀로 웹 반영 보류 |
| 2026-11-24 | CRM 최종 인수와 공용 최근 기록 실화면 검증·loader 수정 인계, 소스 해시 고정과 5웹 순차 빌드 준비 |
| 2026-11-24 | 최종 5웹 소스 해시 일치, 서버 우선 반영·API 13건, 웹 교체 및 공통 관리 PC/모바일·DB 재검사 통과 |
| 2026-11-24 | 실제 5앱 탭 18흐름·CRM PC/모바일 24건·SNS 읽기/모바일 검수 통과, 로컬 통합 완료 |
| 2026-11-24 | 사용자 피드백 후 탭 UX 재작업의 5웹 실행 이미지·18흐름·용량 복구 증거 인수, 최초 통합 이력과 구분 |
| 2026-11-25 | 승인된 탭 목록 상시 문구 제거의 최신 5웹 이미지·실화면 회귀·소스 해시 인수 |
