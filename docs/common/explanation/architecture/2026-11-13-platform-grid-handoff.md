# 플랫폼 공용 그리드 후속 작업 핸드오프

> 기준일: 2026-11-18 · 상태: 사용성 완료 판정 재개방, 후속 수정·재검증 중
> 작업 위치: `/home/a0122024330/src/ssoo` · 브랜치: `launch/rebaseline-20260721`

## 2026-11-18 실제 재부팅 후 인수 확인

사용자의 Windows 재부팅 후 이전 대화의 남은 검증을 이어서 수행했다. Windows 부팅은08:30:52 KST, 로그인 트리거 실행은08:55:23이며09:38까지 예약 실행10회가 모두 종료 코드0이었다.08:58:25~08:58:39 예약 실행 중 Docker 로그에 기존 서버의 `start` 요청이08:58:32에 기록됐고, 컨테이너의 실제 시작 시각과 WSL 시도 파일 갱신 시각도 일치한다. 이 기록은 예약 작업의 기존 서버 시작 복구를 뒷받침한다. 다만 당시 `recovered` 보고서는 후속 `ready`로 덮어써졌고 최초 마운트 오류 원문은 보존된 로그에서 찾지 못했으므로, 실패 조건 전체의 원문 재현까지 증명하지 않는다. 서버 ID는 그대로여서 재생성 분기는 이번 재부팅에서 실행되지 않았다.

현재 서버·5앱·DB는 healthy이며 Windows/WSL 최신 보고서는 `ready`, alert와 열린 시도는 `null`이다. 이전23개 컨테이너의 ID와 실행19·중지4 상태가 모두 일치한다.21개는 이전 Compose 이미지 digest까지 직접 일치하며, 나머지2개는 이전 digest 기록이 없어 동일 컨테이너 ID로 이미지 참조 보존을 확인했다. 등록된 서버 실행 설정·마운트 fingerprint도 예약 점검을 통과했다.09:40 실측 C: 여유는64,543,293,440 bytes(60.11GiB)였다. 이번 확인에서 서버·다른 컨테이너를 수동 시작하거나 재생성하지 않았다.

서버·5앱 인증·업무 조회24개와 실제 Chromium의 Admin 사용자 목록, BMS 영업기회, PMS/DMS/SNS 홈을1440×1000·390×844로 확인했다.10개 최종 원본 캡처에서 한글과 조회 상태를 확인했고 pageerror·API HTTP 실패는0건이다. 최초 검증 브라우저의 한글 글꼴 누락 캡처는 별도로 보존하고, Windows 글꼴을 사용하는 테스트 전용 fontconfig로 재검증했다. 앱 코드는 바꾸지 않았다. 제품 소스75개 및 설치된 Windows 스크립트2개가 기존 기준과 일치했고 preflight·규칙 동기화도 통과했다.

증거는 `output/playwright/reboot-acceptance-20261118/`의 `windows-status.json`, `boot-timeline.json`, `boot-docker-excerpt.log`, `preservation.json`, `runtime-smoke.json`, `browser-check.json`, 앱별 PNG다. 인증 상태·로그의 `*-private.*`는 외부 인계에서 제외한다. 이번 범위는 실제 재부팅 후 자동 점검·기동·인증·조회 확인이다. BMS/PMS의 빈 업무 상태를 데이터 행 검증으로 계산하지 않으며, 전체 데이터 checksum 대조·전 화면 사용성·업무 저장·재생성 fallback의 실제 재부팅 검증은 포함하지 않는다.

## 2026-11-17 후속 자동 점검·제한 복구 적용

사용자 승인으로 저장 공간 유지보수의 WSL 준비 순서를 앞당기고, Windows 사용자 작업 `SSOO-Runtime-Check`를 설치했다. 로그인 시와 로그인 상태의5분 간격으로 로컬 서버·5앱 readiness를 확인한다. 정상 실행물은 변경하지 않으며, 사전에 등록한 엔진·이미지·설정과 일치하는 서버의 알려진 WSL bind mount 실패에만 시작 시도와 동일 이미지의 일회성 재생성을 허용한다. 관리형 `docker:up --no-build` 옵션 충돌도 수정했다.

공간 부족, 유지보수·배포 잠금, 원본 경로 누락, 설정 변경과 이전 복구 실패는 자동 변경을 차단한다. 일반 오류·수동 중지에 재시작을 강제하지 않는다. 실패한 시도는 디스크에 기록하고 서버와 전체 readiness가 확인될 때까지 반복하지 않는다. 중단·재등록·보고서 위치는 [실행 복구 가이드](../../guides/storage-maintenance.md)의「로컬 서버 기동 준비와 제한된 자동 복구」절을 따른다.

저장 공간·복구 검사56개와 실제 PowerShell의 복원 순서·기동 실패·예약 점검 차단 검사를 통과했다. 실제 예약 실행 종료 코드0,6개 readiness 확인, 설치본 일시 중지·복귀를 확인했으며 이미지 고정 재생성 명령은 dry-run으로 검증했다. 이 단계에서 정상 서버·다른 컨테이너를 재시작하지 않았다. 증거는 `output/checkpoints/runtime-prevention-20261117/`이다. 실제 Windows 재부팅과 그 직후 마운트 실패의 자동 복구는 아직 미검증이며, 무중단 단위 실패주입이나 정상 상태 점검을 재부팅 인수 성공으로 확대하지 않는다.

최종13:19 KST 예약 실행도 종료 코드0·`ready`였고 C: 실측63,455,268,864 bytes(약59.10GiB)로 실행 최소8GiB를 충족했다.60GiB 유지보수 목표에는 미달하지만 이번 실행에 추가 삭제·압축은 필요하지 않았다. 플랫폼 guard의 서버·5웹 빌드와 서버902테스트, preflight·문서·규칙 동기화가 통과했다.23개 컨테이너의 ID·이미지·실행 상태 보존과 Windows 설치본2개의 소스 해시 일치를 확인했다. 예약 작업과 달리 수동 PowerShell 호출에서 실행 정책 옵션을 빠뜨려 실패한 로그도 보존하며, 최종 예약 작업 실행 성공과 구분한다.

## 2026-11-17 실행 상태 재점검과 서버 복구

제품 소스75개를 최종 manifest와 다시 대조해 모두 일치했고 HEAD도 `bb783855`로 유지됐다. preflight, 규칙 동기화, 그리드 검사, 문서 산출물 검사와 diff 공백 검사가 통과했다. 아래11월13일 구현·검증 범위는 그대로 유지한다.

재점검 당시 웹5개와 PostgreSQL은 healthy였지만 공통 서버는09:12 KST 종료 기록과 Docker Desktop의 WSL bind mount 경로 오류로 중단돼4000번 readiness에 연결되지 않았다. 원본 마운트 파일·디렉터리는 존재했다. 기존 컨테이너의 단순 시작도 TLS CA 마운트 오류로 실패하여 서버만 재생성했다. 이미지 `sha256:e5f6600c478016f36da2aaaf4f10dba08cacf74042192bb31e664db3a320a91a`와 Compose 환경값은 기존과 일치하며, DB 초기화·migration·새 이미지 빌드를 실행하지 않았다. 전체23개 중 서버 컨테이너만 교체됐고 나머지22개의 ID·이미지·실행 상태를 보존했다.

시작 전 실제 C: 여유 공간은65,081,290,752 bytes(60.61GiB)로 유지보수 목표60GiB를 충족했다. 관리형 `docker:up`은 사전 정리·용량 검사를 통과했으나 강제 `--build`와 전달한 `--no-build`의 충돌로 실패했다. 캐시 정리 보고량은0B였다. 이후 공통 잠금과 Windows 유지보수 marker 검사를 유지하고 Compose `up --no-build --no-deps --force-recreate --wait server`로 동일 이미지의 마운트를 복원했다. 기존 실패 로그는 성공으로 덮어쓰지 않았다. 복구 후 실측은65,075,351,552 bytes(60.61GiB)이며 추가 삭제·디스크 압축은 필요하지 않았다.

복구 후 공통·앱별 readiness, 서버 인증,5앱 인증 프록시와 업무 조회24개를 통과했다. 실제 Chromium에서 Admin 사용자 목록, BMS 영업기회, PMS/DMS/SNS 홈을1440×1000·390×844로 확인하고10개 원본 캡처를 읽었다. 해당 구간의 pageerror와 API HTTP 실패는0건이다. BMS/PMS의 실제 빈 업무 상태를 데이터 행 검증으로 계산하지 않는다. 이는 실행 복구 확인이며 전 화면 사용성·저장·승인·삭제 또는 외부 SMTP/AI의 새 인수 검증이 아니다. 런타임 SHA는 `local-development`이므로 새 immutable release 검증으로도 해석하지 않는다.

증거는 `output/playwright/server-recovery-20261117/`의 `storage-before.json`, `recreate.log`, `recovery-compose.log`, `readiness.json`, `runtime-smoke.json`, `browser-check.json`, `runtime-final.json`과 앱별 PNG다. 로그인 관련 비밀 로그는 외부 인계 대상에서 제외한다. 이 시점에는 기동 실패 복구만 수행했으며, 후속 자동 점검·복원 순서 보완은 위 절에 별도로 기록한다.

## 다음 작업자가 먼저 알아야 할 상태

11월13일의 완료 판정은 현재 사용성 완료의 근거가 아니다. 11월18일 사용자 지적을 실제 화면에서 재현하여 [사용성 재검수·수정 대장](2026-11-18-platform-grid-usability-rework.md)으로 다시 열었다. 바깥 스크롤 이동, 모바일 배치, 작업 열, 반입 창 넘침 등을 수정 중이며 마지막 수정 이후 배포·전수 회귀가 남아 있다. 아래의 과거 통과 기록은 당시 범위의 이력으로 보존한다. 최신 중단점과 미완료 항목은 위 대장을 먼저 따른다.

현재 실행 중인 앱은 로컬 Docker 배포본이다. 소스 수정만으로 배포 화면이 바뀌지 않는다. Admin3000, BMS3001, PMS3002, DMS3003, SNS3004, 서버4000, PostgreSQL5432를 사용한다. 완료 시 서버·5개 앱 모두 healthy였으며 포트를 추가하지 않았다. 재개 시에는 현재 실행 상태를 다시 확인한다.

문서 작성 시 HEAD는 `bb7838558d8809932141320ec8818906e7b1933a`이며, **완료한 소스는 HEAD만이 아니라 미커밋 작업 트리에 포함되어 있다.** 이번 공용화 작업과 핸드오프 작성에서 커밋·푸시는 하지 않았다. 앞선 변경과 이번 변경이 함께 있으므로 `git reset/restore/clean`이나 전체 변경 일괄 폐기를 하지 않는다. `git status --short`의 항목 수는 파일 수나 이번 작업 범위를 뜻하지 않는다.

## 계속 유지할 사용자 확정 기준

원본은 저장소 루트 `AGENTS.md`의 역할·경계·사용성 합의다.

- 공용 컴포넌트는 배치·표현·조작 규격을 소유한다. 데이터, 권한 판단, API, 변경 함수는 담당 프로그램이 소유한다.
- 프로그램별 핵심 작업을 명시적인 글자 버튼으로 드러낸다. 편의를 이유로 다른 프로그램의 편집 기능을 흡수하거나 새 시나리오별 화면을 만들지 않는다.
- 관련 이동은 목적지와 대상을 명시하고 ID·필터·선택 문맥을 유지한다. 사용 안내를 늘려 불명확한 구조를 덮지 않는다.
- 공통 Admin과 각 앱의 도메인 설정 경계를 유지한다. 전문 입력·병합·계층 표를 모두 AG Grid로 바꾸지 않는다.
- 대표 화면 통과를 전수 통과로 확대하지 않는다. 실제 대상 찾기→상태 판단→작업 선택→결과 확인과 모바일 가시성을 별도로 검토한다.
- 사용자 저장 보기·열 순서·너비·고정 설정, 오류·빈 상태·재시도·권한 제한을 보존한다. 기능 제거·숨김을 정리 완료로 계산하지 않는다.

## 구현 위치와 책임

| 위치 | 완료한 책임 | 후속 수정 시 주의 |
| --- | --- | --- |
| `packages/web-ui/src/{button,input,native-select,select,badge,table}.tsx` | gridTool/gridAction/gridLink/gridIcon/gridCell 규격, 상태 표현, 표 밀도와 빈 상태 | 앱별 높이·패딩 recipe를 다시 작성하지 않는다. radio/checkbox는 텍스트 입력용 gridCell을 쓰지 않는다 |
| `packages/web-ui/src/{dialog,alert-dialog}.tsx` | Footer 버튼 간격8px, 모바일 배치 | 앱별 취소 버튼 margin으로 재보정하지 않는다 |
| `packages/web-shell/src/data-grid/presentation.tsx` | SsooGridActions/Text/Link 조립 | 업무 실행 분기·API를 넣지 않는다 |
| `packages/web-shell/src/data-grid/rhythm.ts` | 좌우12px, 밀도별 상하4/8px, 헤더·필터40px 등 공통 수치 | 화면마다 별도 행 높이 계산을 추가하지 않는다 |
| `packages/web-shell/src/data-grid/grid.tsx`, `mobile.tsx`, `types.ts` | AG 높이·정렬·고정·모바일 표시 계약 | 최신 권한 전달·초기 고정·행 높이 회귀를 함께 확인한다 |
| `apps/web/*`의 기존 페이지·열·helper | 열 폭·업무 의미·버튼 이름·권한·콜백 | 표시 조립은 공유하되 업무 처리 소유자는 유지한다 |
| `scripts/verify-grid-presentation.mjs` 및 `verify-platform-grid*.mjs` | 직접 셀·Table·소비 범위 정적 회귀 검사 | helper와 조건부 행의 실제 가시성은 브라우저 검사를 병행한다 |
| `scripts/qa/platform-grid/` | 공용 및 앱별 브라우저 QA 정본 | [실행 README](../../../../scripts/qa/platform-grid/README.md)를 먼저 읽는다 |

현재 그리드는 AG Grid Community 기반이다. 이 작업은 상용 라이선스 기능을 추가한 것이 아니며 유료 기능 사용을 전제하지 않는다. 정확한 공용 수치와 예외는 [표현 계약](2026-11-13-platform-grid-presentation-standard.md)을 따른다.

### 되돌리면 재발하는 핵심 수정

1. AG 외곽 셀 대신 내부 `.ag-cell-value`가 상하 패딩을 소유한다. ResizeObserver가 실제 내용 높이를 관찰하도록 유지한다. 구조 옵션을 매 렌더마다 새로 만들거나 데스크톱 행 높이를 강제 초기화하면 잘림·재배치가 재발한다.
2. `mobile.tsx`의 `SsooGridMobileContextBridge`와 `grid.tsx`의 Provider는 최신 권한·콜백을 전달한다. AG 초기 full-width 인자만 읽으면 비동기 권한 조회 후 버튼이 계속 비활성으로 남는다. 행을 강제 재생성하는 해결은 펼침·입력 상태를 잃을 수 있다.
3. `types.ts`의 `defaultPinned: null`은 업무 데이터 열 이름이 action인 경우 초기 자동 고정만 해제한다. 실제 작업 열 기본 고정과 사용자 저장 고정을 유지한다. 열 ID를 바꾸거나 pinned를 매번 강제 덮어쓰지 않는다.
4. Table 빈 상태는 표 viewport 기준 폭과 sticky 요소로 안내·작업을 양쪽 스크롤 끝에서 읽게 한다. `containerType: inline-size`와 `layout="empty"` 조립을 임의 제거하지 않는다.
5. 짧은 그리드의 열린 보조 상세는 본문 최소360px을 확보하고 닫으면 정상 목록 높이로 돌아간다. PMS 반입 결과의 별도 바깥 높이 제한·스크롤을 복원하면 마지막 행이 잘린다.
6. BMS 최종 보완은 `ContractUpsertPanel.tsx` 자동 분할 월 최소80px·한 줄 표시와 `OpportunityWorkspaceClient.tsx` 모바일 목록 높이 자동화다. 데스크톱560px은 유지한다. 금액 표시는 기존 정수 원 저장 파서와 맞추며 입력 초안·저장 로직을 별도로 바꾸지 않는다.

## 전수 적용 및 최종 검증 범위

일반 그리드46개 계열, 유지 운영 Table46개를 조사·적용했다. Storybook 표와 native 예시는 운영 프로그램 수에서 제외한다. SNS 운영 그리드는0개이며 공용 Footer의 영향 Dialog를 확인했다.

| 앱 | 그리드 / 유지 표 | 최종 브라우저 근거 |
| --- | --- | --- |
| Admin | 19 / 1 | 54상태(실제44·조회 대체10), 연결·필터·이력·취소10동선, 권한 정착32검사. 실제 빈 진단2상태는 데이터 행 검증과 구별 |
| BMS | 11 / 23 | 실제52·조회 대체42로94/94. 마지막 소유 화면 수정 영향8건을 최신 결과로 대체 집계. 별도 고정 열·표 렌더 보조2건 통과 |
| PMS | 14 / 22 | 고유60상태·추가20방문, Dialog46회와 권한 콜백 보조2회, 권한14검사, MDI2검사, 반입4상태 양 해상도 마지막 행 접근 |
| DMS | 2 / 0 | 실제4·조회 대체4상태, 재시도 확인창 취소·마지막 행 접근4동선 |
| SNS | 0 / 0 | 실제 홈2폭, Dialog3개×2폭 열기·취소 |

공용 브라우저143개는 기능·배치87, 간격25, 높이 안정성10, 최신 권한·빈 표·초기 고정21로 구성된다. 서버117묶음902테스트, 5개 앱 production build, lint11작업, 정적 표현 검사, 규칙 동기화가 통과했다. 마지막 BMS 소유 화면2곳의 수정은 전체 플랫폼 검사 이후 별도 BMS production build·타입·lint와 영향8건 브라우저 검사를 통과했다. 이 순서를 전체 플랫폼 검사를 마지막 수정 후 다시 실행한 것으로 바꾸어 기록하지 않는다.

## 최종 증거를 찾는 방법

모든 아래 상대 경로의 기준은 `output/playwright/platform-grid-standard-20261113/`이다.

| 파일·디렉터리 | 용도 |
| --- | --- |
| `final-verification.json` | 최종 채택 결과·앱별 범위·배포·제한 사항 집계 |
| `final-source-manifest.json` | 제품 파일75개 SHA-256. 완료 시 전부 재대조하여 변경 없음 확인 |
| `runtime-final.ndjson`, `deploy-{admin,bms,pms,dms,sns}.json` | 완료 시 기존 컨테이너 상태·관리형 배포 영수증 |
| `shared-final-admin/summary.json`, `visual-ledger.json` | 최신 Admin54상태·10동선·시각 검수 |
| `bms-final-verified/bms-final-summary.json`, `BMS-REPORT.md` | 최신94건. `bms-last-owner/`의 마지막8건을 반영 |
| `bms-final-verified/root-mobile-table-visual.json`, `bms-visual-contract-ledger.json` | 유지 표·최신 모바일 직접 시각 검수 |
| `pms/shared-final/final-coverage-summary.json`, `visual-review.json` | 최신60+20방문 및128개 원본 이미지 검토 |
| `dms-sns-final-summary.json`, `dms-sns-visual-ledger.json` | DMS/SNS 최종 앱·Dialog·직접 이미지 검토 |
| `independent-final-review.json`, `common-final-independent-review-pms.json`, `bms-amount-independent-review.json` | 소유 경계·공용 구조·금액 회귀 독립 검토. 후속 보완 항목도 읽는다 |
| `platform-guard-shared-final.log`, `lint-final.log`, `static-contracts-final.log`, `docs-strict-final.log`, `sync-final.log` | 제품 작업 완료 시 검사 로그 |

`output/`은 Git ignore 대상이다. **이 문서만 원격으로 옮겨도 원본 이미지·대장이 함께 전달되지는 않는다.** 다른 머신에 인계할 때 이 증거 디렉터리와 QA 브라우저/폰트 설정의 보존 여부를 확인한다. 토큰·쿠키·환경변수·인증 파일을 문서나 저장소에 복사하지 않는다. 로컬 증거가 없다면 상세 검증을 실행했다는 주장에 사용할 수 없으며 QA 정본으로 새 증거를 만든다.

이전 `bms-final-ready/` 등의 실패, 한글 폰트 누락 진단, 로딩·애니메이션 중 캡처는 보존되어 있다. 최신 판정은 위 대장을 사용한다. 과거 `root-verification-summary.json`과 초기 독립 리뷰의 숫자를 최신143개 및 최신 앱별 대장보다 우선하지 않는다. [수정 전 감사](2026-11-13-platform-grid-spacing-audit.md)는 역사이며 현재 미완료 목록이 아니다.

## 재개 순서와 검증 방법

1. `AGENTS.md`와 경로별 지침, 이 문서, 표현 계약을 읽는다. `git status --short`, 현재 브랜치·HEAD와 컨테이너를 확인해 위 스냅샷 이후 변경을 구별한다.
2. 요청된 후속 문제를 실제 배포 화면에서 재현한다. 공용 표현의 결함인지 앱 소유 열·데이터·권한 문제인지 먼저 판별한다. 이미 완료한 전수 작업을 근거 없이 처음부터 다시 설계하지 않는다.
3. 공용 수정이면 모든 소비 앱과 유지 Table·Dialog까지 영향 목록을 만든다. 필요한 검사를 계획하고 기존 QA를 재사용한다. 새로운 실행은 새 증거 디렉터리에 남긴다.
4. 아래 저장소 검사를 적용한다. 코드/공용 패키지 변경 시 영향 빌드와 실제 배포 브라우저 검수를 진행한다. 문서만 수정할 때 불필요한 재배포를 하지 않는다.

```bash
pnpm run codex:preflight
pnpm run codex:verify-sync
pnpm run verify:platform-grid
pnpm run lint:docs
pnpm run docs:verify
git diff --check

# 플랫폼 코드 변경 시
pnpm run codex:platform-guard

# 사용자가 커밋·푸시를 요청한 경우, 푸시 전
pnpm run codex:push-guard
```

브라우저 검사는 [QA README](../../../../scripts/qa/platform-grid/README.md)의 runner 생성·실행·집계 절차를 따른다. 기준 해상도는1440×1000과390×844이며 실제 Chromium에서 원본 PNG도 읽는다. 기존 환경의 `output/playwright/functional-access-20261027/browser.json`은 설치된 Chromium과 한글 `FONTCONFIG_FILE`을 지정한다. 폰트 설정은 `output/playwright/ops-s01-implemented-20261026/fonts.conf`다. 경로가 사라졌으면 현재 환경에 맞게 구성하고 한글 □ 캡처를 통과 증거로 쓰지 않는다.

현재 작업 전용 `gridstandard`, `gridheight`, `gridstandard-admin`, `gridstandard-bms`, `gridstandard-pms` 세션은 종료했다. 다음 검사는 전용 세션을 새로 열고 인증한 동일 context를 사용한다. 인증 storageState를 복제하면 refresh cookie 회전으로 기존 인증이 무효화될 수 있다. 계정 비밀값은 이 문서에 남기지 않는다.

검사 시 탭을 전경으로 가져오고 실제 조회·권한 정착·애니메이션 완료를 기다린다. SSE 때문에 networkidle만 기다리지 않는다. 화면 이동으로 닫힌 알림 SSE와 명확한 비API 사전 로드 취소는 별도 기록하되, API·콘솔·런타임 실패를 포괄적으로 무시하지 않는다. CLI 종료0 외에 결과 JSON, 누락·중복, 데이터 행, 원본 이미지를 모두 확인한다.

배포가 필요한 후속 변경은 기존 `pnpm docker:up --no-deps <app>` 관리형 경로와 저장 공간 게이트를 사용한다. 공용 변경은5개 앱 모두 영향 대상이다. 다른 프로젝트 Docker·WSL을 임의 종료하거나 저장 공간 기준을 우회하지 않는다. 과거 `/tmp/` 배포 스크립트의 WSL_INTEROP 값·머신 경로는 세션별 값이므로 그대로 복사하지 않는다.

## 미검증 범위와 후속 작업의 시작점

- 이번 완료 판정은 그리드 표현·읽기·입력창 열기/취소·이동·선택·권한 갱신에 해당한다. 표시용 조회 대체를 실제 DB 저장·승인·삭제 성공으로 계산하지 않았다. 실제 인증 과정의 세션·감사 기록까지 무변경이라고 주장하지 않는다.
- 실제 데이터가 없는 조건은 조회 응답 대체로 검증했다. 모든 미래 데이터·권한 조합과 운영 시나리오100%를 보장하지 않는다.
- 브라우저 기준은 Chromium과 위 두 해상도다. 별도 브라우저·추가 폭·초기 모든 프레임의 픽셀 안정성은 미검증이다.
- 외부 SMTP의 실제 전달, 임베딩 배포·외부 제공자 준비 상태는 이 UI 작업의 검증 대상이 아니다. 과거 예산 제약을 유지하며 유료 자원을 생성하지 않는다.
- 미해결 차단 결함을 다음 작업자에게 넘기는 상태는 아니다. 사용자의 후속 운영 시나리오 또는 새 화면 피드백이 있으면 위 기준으로 재현·영향 분석 후 진행한다. 업무 저장 검증은 실제 데이터와 실행 범위를 정한 별도 검증으로 다룬다.

## 다음 세션에 전달할 문장

> `docs/common/explanation/architecture/2026-11-13-platform-grid-handoff.md`와 연결된 표현 계약·최종 증거를 먼저 읽고 현재 작업 트리를 기준으로 이어서 작업해. 공용 그리드46개 계열·유지 표46개 전파와 로컬 배포는 완료되어 있다. 공용 표현과 앱 업무 처리의 소유 경계를 유지하고, 후속 변경의 영향 화면 전체를 실제 브라우저와 원본 이미지로 확인해. 이전 실패 기록을 최신 결과로 오인하거나 미커밋 변경을 버리지 마.

## Changelog

| 날짜 | 변경 |
| --- | --- |
| 2026-11-18 | 실제 Windows 재부팅 후 예약 실행·기존 서버 시작·24개 연동·10개 화면 확인 및 원문 로그·재생성 검증 한계 기록 |
| 2026-11-17 | 후속 WSL 선행 복원·제한된 자동 복구 설치와 검증, 실제 재부팅 미검증 범위 추가 |
| 2026-11-17 | 동일 소스 확인, 공간 사전 검사, 서버 bind mount 복구와24개 연동·10개 브라우저 상태 검증 기록 |
| 2026-11-13 | 완료 소스·배포·최종 검증 대장, 핵심 회귀 방지와 재개 절차 인계 |
