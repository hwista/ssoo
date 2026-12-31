# Changelog

## 2026-12-31 — CI 준운영 배포: 멈춘 서버가 있어도 배포 전 백업을 할 수 있게 수정

- **fix(ci):** 파이프라인 254 준운영 배포가 배포 전 백업 단계에서 바로 실패했다. 백업이 재시작을 반복하는 253 서버 컨테이너에 `docker exec`로 DMS 문서 파일을 읽으려 해서, 고장 난 서버를 배포로 교체할 수 없는 상태였다.
- `scripts/ci/release-job.sh`의 `server_runtime_sh`: 서버가 정상 실행 중이면 지금처럼 `docker exec`, 멈췄거나 재시작 중이면 같은 이미지의 일회용 컨테이너(`--volumes-from`, 네트워크 없음, DMS 경로 3개만 전달)로 같은 볼륨을 읽는다. 백업 내용과 크기 추정 방식은 그대로다.
- 시험: `scripts/verify-server-runtime-user.test.mjs`에 백업이 실행 중인 서버를 요구하지 않는지 검사 추가(수정 전 스크립트에서 실패). 로컬에서 재시작을 반복하는 임시 컨테이너로 크기 추정과 압축 백업이 되는지 확인.
- 후속: 파이프라인 255 verify에서 CI 배포 시험(`automation/tests/ci/release-job.test.mjs`)의 가짜 docker가 새 상태 조회를 몰라 7건 실패했다(이 시험은 커밋 전 검사가 아닌 `verify:gitlab-pipeline`에서만 돈다). 가짜 docker에 상태·환경 조회와 볼륨 읽기를 더하고 멈춘 서버 시나리오 시험을 추가했다(수정 전 스크립트에서 실패). 로컬 `verify:gitlab-pipeline` 200건 통과.

## 2026-12-31 — 서버 이미지: node 사용자가 읽을 수 없는 파일 권한 수정(준운영 배포 실패)

- **fix(server):** 파이프라인 253 준운영 배포에서 새 서버가 `Cannot find package '@ssoo/database/index.js'`로 기동하지 못했다. CI는 umask 077 작업 디렉토리(`scripts/ci/run-app-job.sh`)에서 이미지를 빌드해 소스 파일이 600으로 들어가고, #13으로 node 사용자로 바뀐 서버가 `packages/database/package.json`을 읽지 못했다. 로컬 교체 도구는 644 사본으로 빌드해 드러나지 않았다.
- builder 단계 끝에 `RUN chmod -R a+rX /app`을 두어 runner로 복사하기 전에 읽기 권한을 맞춘다. 쓰기 권한은 바뀌지 않고 builder 층은 배포 이미지에 들어가지 않는다.
- 시험: `scripts/verify-server-runtime-user.test.mjs`에 builder 권한 정리 검사 추가(수정 전 Dockerfile에서 실패). 모든 파일을 600으로 만든 소스 사본으로 빌드한 이미지에서 node 사용자로 `@ssoo/database`를 불러오는지 확인.

## 2026-12-31 — GitLab verify: 오류 복구 검사의 공용 패키지 빌드 순서 수정

- **fix(platform):** `verify:error-recovery`가 web-shell·web-auth만 빌드하고 그 의존인 types·web-ui는 빌드하지 않았다. 로컬에는 이전 빌드 결과물이 남아 통과했지만, 빌드 결과물이 없는 GitLab CI에서는 web-shell `tsc`가 web-ui 타입을 찾지 못해 verify가 실패했다(파이프라인 252, 12-30 이 검사를 preflight에 연결한 뒤 첫 push). `pnpm --filter "@ssoo/web-auth..." build`로 의존 패키지까지 순서대로 빌드한다. 공용 패키지 빌드 결과물을 모두 치운 상태에서 실패를 재현하고, 수정 뒤 preflight 전체가 통과하는 것을 확인했다.

## 2026-12-31 — Admin 화면 데이터 계층 정리(G-06 닫힘)

- **refactor(web-admin):** 대시보드 '서비스 운영 상태'가 Admin 자체 route를 같은 출처 공용 클라이언트(`appRouteClient`)로 부른다. 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다.
- 최초 관리자 설정(로그인 전)의 호출은 `lib/api/endpoints/initialSetup.ts`로 옮기고 동작은 그대로 둔다. 공용 클라이언트를 쓰면 서버의 설치 안내(설치 코드 미준비·기준정보 미준비, 503)가 일반 문구로 바뀌므로, 사유를 적은 lint 예외로 남긴다.
- Admin `CORE-API-02` 기준선 3건 → 0건. 웹앱 5개 모두 0건이다.

## 2026-12-31 — BMS 운영·보고서·설정 화면 전환 완료(G-06), 게이트 범위 검사 보강(G-08)

- **refactor(web-bms):** 운영 출시 상태(권한·개요·시도 목록·출시 준비, 시도 재시도), 운영 기준 미리보기, 사업 보고(조회·확정·확정 해제), BMS 설정(개요·이력 조회, 저장), 조직 매핑(조회·사업부 지정), 공통코드 관리(조회·등록·수정·비활성·영구 삭제·참조 확인)가 `lib/api/endpoints/operations.ts`·`reports.ts`·`codes.ts`를 거친다. 여러 조회를 함께 하는 화면은 모두 끝난 뒤 전환 전과 같은 순서로 첫 실패를 알린다. BMS 화면의 `CORE-API-02` 기준선이 0건이 됐다.
- 달라진 점: 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다. 서버 문구가 없는 오류는 상태별 공용 문구로 보인다.
- BMS 담당자 재확인 대상: 운영 > 출시 운영 상태(새로고침·시도 재시도), 운영 기준 미리보기, 사업 보고 조회·확정·확정 해제, BMS 설정 저장·이력, 조직 매핑 저장, 공통코드 관리 전체 동작.
- **ci(platform):** `verify:test-gate-coverage`가 게이트에서 실제로 실행하는 경로(package.json 명령, 셸 파일)만 연결로 센다. 다른 검사의 문자열에 이름만 있던 25개가 드러났다. `verify-openapi-contract`와 `verify-bms-production-runtime-contract`를 `verify:static-contracts`에 연결했다. 뒤의 검사는 12-02 CRM→BMS 전환 뒤 옛 코드 문자열을 기대하며 실패하고 있었고, 동작(사이드바·탭 닫기 시 주소 동기화, 홈 탭 복원)은 공용 탭 생명주기가 맡고 있어 검사를 그 구조로 고쳤다. 나머지 22개는 실행 환경이 필요해 `RUNTIME_VERIFY`에 실행 방법과 함께 등록했다.

## 2026-12-31 — BMS 사업계획 화면 데이터 계층 전환(B4 2단계, 결함 대장 G-06)

- **refactor(web-bms):** 사업계획 화면(미리보기·차수 목록, 최초 차수 생성·전년 이월·확정/해제·차수 추가·최신 차수 삭제, 행 저장·삭제·확정 후 WBS 저장), 이월 계약 후보, 엑셀 양식 받기·파일 검증·등록, 사업계획대비실적 조회·직접 실적 저장이 직접 `fetch`·`Authorization` 대신 `lib/api/endpoints/businessPlan.ts`를 거친다. 파일 업로드는 공용 클라이언트가 multipart로 보낸다. 작업 소유권·범위 키·응답 대상 확인은 그대로다.
- 달라진 점: 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다. 서버 문구가 없는 오류는 상태별 공용 문구로 보인다.
- 기준선 43건 → 21건(파일 6개).
- BMS 담당자 재확인 대상: 사업계획 조회·필터, 차수 생성·이월·추가·삭제·확정·해제, 행 편집 저장·삭제·WBS 저장, 이월 계약 불러오기, 엑셀 양식 받기·검증·등록, 사업계획대비실적 조회·직접 실적 저장.

## 2026-12-31 — BMS 원가계획 화면 데이터 계층 전환(B4 2단계, 결함 대장 G-06)

- **refactor(web-bms):** 원가계획 화면(원가/AMS 미리보기·회계 지급 미리보기, 원본 호환 내부원가 저장, AMS 공급업체 추가·삭제·WBS 연결·연간 외부원가 저장, 내부원가·AMS 외부원가 월별 입력과 확정/해제, AMS 업체-WBS 매핑, 회계·지급 인계 기록·시험 실행)이 직접 `fetch`·`Authorization` 대신 `lib/api/endpoints/costPlan.ts`를 거친다. 작업 소유권·범위 키·늦은 응답 처리는 그대로다. 내부원가 월별 입력이 보내는 지역 값도 전환 전과 같다.
- 달라진 점: 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다. 서버 문구가 없는 오류는 상태별 공용 문구로 보인다.
- 기준선 62건 → 43건(파일 10개). `verify-ai-rag-platform`의 원가계획 검사는 화면의 호출과 엔드포인트 모듈의 경로를 함께 확인한다.
- BMS 담당자 재확인 대상: 원가계획 조회·필터, 원본 호환 내부원가·AMS 외부원가 그리드 저장, AMS 공급업체 추가·삭제·WBS 연결, 내부원가·AMS 외부원가 월별 입력 저장·확정·해제, AMS 업체 매핑, 회계·지급 인계 기록·시험 실행.

## 2026-12-31 — BMS 계약 화면 데이터 계층 전환(B4 2단계, 결함 대장 G-06)

- **refactor(web-bms):** 계약 원장(목록·단건·확정/해제·청구실적 조회·저장·PMS 인계 후보·DMS 문서 미리보기·초안·산출·Word/PDF 다운로드), 계약 등록 패널(담당자 후보·청구계획 자동분할 미리보기·저장·삭제), 계약 결재(대기함·요청·후보·결정·스냅샷), 계약대비실적 조회가 직접 `fetch`·`Authorization` 대신 `lib/api/endpoints/contracts.ts`를 거친다. 늦은 응답을 거르는 요청 번호·소유권 확인과, 선택 계약이 403·404일 때의 "찾을 수 없거나 조회 권한이 없습니다" 안내는 그대로다.
- 달라진 점: 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다. 서버 문구가 없는 오류는 상태별 공용 문구로 보인다.
- 기준선 89건 → 62건(파일 11개).
- BMS 담당자 재확인 대상: 계약 목록·원천 목록·상세, 계약 등록·수정·삭제(담당자 선택, 청구계획 자동분할 포함), 계약 확정·확정 해제, 청구실적 조회·저장, PMS 인계 후보, DMS 초안·산출·Word/PDF 다운로드, 계약 결재 요청·승인·반려·대기함, 계약대비실적.

## 2026-12-31 — 게이트 밖 검사 스크립트 연결과 새 의존성 권고 해소(결함 대장 G-08, #12)

- **ci:** GitLab verify가 실행하지 않던 `scripts/verify-*.mjs` 중 소스만 읽는 검사 17개를 `verify:static-contracts`로 묶어 preflight에 연결했다. 실행 중인 앱·네트워크·배포 파일이 필요한 11개는 `scripts/verify-test-gate-coverage.mjs`의 `RUNTIME_VERIFY`에 실행 방법과 함께 적었다. `verify:test-gate-coverage`(`CORE-GATE-06`)가 검사 스크립트까지 확인해 새 검사를 연결하지 않으면 실패한다.
- **fix:** 게이트 밖이라 계속 실패하던 `verify-search-result-presentation`이 BMS 서비스 이름을 옛 CRM 이름('영업관리')으로 기대하던 것을 현재 이름('사업관리')으로 고쳤다. 화면 문구는 바뀌지 않는다.
- **build(deps):** 운영 의존성에 새로 공개된 high 권고 3건(ws 메모리 고갈·프레임 파싱 오류 DoS, js-yaml 자원 소비)을 기존 고정 버전을 패치 버전으로 올려 해소했다(ws 8.23.2, js-yaml 4.3.3). ws는 서버 socket.io 경로에도 쓰인다. 의존성 감사 기준선은 13건 그대로다.

## 2026-12-31 — BMS 영업기회·견적 설정 화면 데이터 계층 전환(B4 2단계, 결함 대장 G-06)

- **refactor(web-bms):** 영업기회 화면(목록·홈 요약·상세·권한·차수·이력·견적 후보·담당자 후보·저장·확정/해제/계약 회수·차수 추가·계약 전환·삭제·견적 상태·DMS 초안·DMS 산출), 영업기회 계약서 카드(미리보기·초안·DOCX 생성·다운로드), 견적 설정 화면(조회·저장·CI/직인 업로드)이 직접 `fetch`·`Authorization` 대신 `lib/api/endpoints/opportunities.ts`·`quoteSellerProfile.ts`를 거친다. 늦은 응답을 거르는 요청 번호·범위 키·소유권 확인은 그대로 두었다.
- 달라진 점: 토큰이 만료되면 세션을 복원한 뒤 다시 시도한다(이전에는 바로 오류). 서버 문구가 없는 오류는 상태별 공용 문구로 보인다.
- 기준선 138건 → 89건(파일 15개). 화면 문자열을 검사하던 `verify-bms-launch-readiness`·`verify-ai-rag-platform`은 화면과 엔드포인트 모듈을 함께 보도록 고쳤다.
- BMS 담당자 재확인 대상: 영업기회 목록·상세·등록/수정·확정·확정 해제·계약 회수·차수 추가·계약 전환·삭제, 견적 후보(인쇄 미리보기의 CI·직인 포함)·견적 상태 저장·DMS 초안/산출, 계약서 미리보기·DOCX 생성·샘플 다운로드, 견적 설정(회사 정보 저장, CI·직인 업로드), BMS 홈 요약.

## 2026-12-31 — 공용 API client 오류 문구 보강

- **fix(web-auth):** 파일로 받는 요청(`responseType: 'blob'`)이 실패하면 오류 본문도 Blob이라 서버 문구와 오류 코드를 읽지 못했다. 공용 client가 JSON Blob 오류 본문을 읽어 서버 문구를 그대로 보인다.
- **fix(web-auth):** 서버 문구가 없는 4xx 오류에서 axios 영문 문구(`Request failed with status code 404`)가 사용자에게 보이던 것을 상태별 공용 문구(권한 없음·찾을 수 없음 등)로 바꿨다. 응답이 없는 네트워크·시간 초과 오류는 그대로 네트워크 안내를 쓴다. 5앱 모두 해당한다.

## 2026-12-30 — 공용 API client의 파일 업로드 처리(결함 대장 G-09, G-08 일부)

- **fix(web-auth):** 공용 API client가 `FormData` 본문이면 기본 JSON `Content-Type`을 지운다. 지우지 않으면 axios가 파일을 JSON 문자열로 바꿔 서버에 파일이 가지 않는다. B4 2단계-1에서 공용 client로 옮긴 BMS 업체 견적서 불러오기가 이 때문에 실패하는 상태였다(미배포). SNS 게시물 이미지처럼 호출마다 헤더를 지정하던 우회는 그대로 동작한다.
- **ci(platform):** 이 회귀 검사가 들어 있는 `verify:error-recovery`를 preflight에 연결했다(약 40초). 게이트 밖 verify 스크립트 33개는 결함 대장 G-08로 이어서 정리한다.

## 2026-12-30 — DMS 문서 이력의 무변경 기록 중단·서버 빌드에서 시험 제외(결함 대장 N10·N12)

- **fix(database):** `dms.dm_document_h` 트리거가 `last_scanned_at`·`last_reconciled_at`과 감사 컬럼만 바뀐 갱신은 기록하지 않는다. ACL 동기화가 주기마다 모든 문서의 확인 시각을 갱신해 이력의 약 85%가 무변경 행이었다. 업무 값이나 `last_synced_at`이 바뀌면 그대로 기록한다. launch migration `20261230120000_dms_document_history_skip_scan_only`로 함수만 교체하며 기존 이력은 지우지 않는다.
- **build(server):** `apps/server/tsconfig.build.json`을 추가해 `nest build`가 `src/**/*.spec.ts`를 컴파일하지 않는다. 서버 이미지에 들어가던 시험 코드 108개가 빠진다. 타입 검사와 Jest 실행은 바뀌지 않는다.

## 2026-12-30 — 로컬 배포 전 DB 백업·게이트 밖 시험 차단(결함 대장 R5-D2·G-07, R5-D3 오판)

- **fix(platform):** 관리형 로컬 `docker:up`·`docker:local-test:up`이 compose를 올리기 전(db-init이 DB를 바꾸기 전) 실행 중인 postgres를 `pg_dump -Fc`로 백업하고 `pg_restore --list`로 읽히는지 확인한다. 실패하면 배포하지 않는다. 백업은 `~/.local/state/ssoo/storage/<scope>/db-backups/`에 권한 600으로 두고 자동 삭제하지 않는다. production 프로필은 CI release job의 백업을 그대로 쓴다.
- **ci(platform):** 게이트가 실행하지 않던 스크립트 시험 6개(DMS 2, BMS 3, DMS 문서 진입 1)를 `verify:script-tests`로 preflight에 연결하고, 저장소의 스크립트 시험이 GitLab verify 경로에서 실행되는지 검사하는 `verify:test-gate-coverage`(`CORE-GATE-06`)를 추가했다. Docker가 필요한 `--run` 수동 시험 2개만 예외.
- R5-D3(재설정·저장소 시험이 CI 밖)은 `verify:gitlab-pipeline`이 이미 실행하고 있어 오판으로 닫았다.

## 2026-12-30 — 서버 non-root 실행·DB 마이그레이션 2건(결함 대장 #13·R5-S11·#10, #6 오판)

- **fix(server):** 서버 프로세스를 `node`(UID 1000)로 실행한다. 엔트리포인트가 root로 시작해 runtime 경로·DMS 협업 상태 파일 소유권과 Git 자격 증명 사본을 준비한 뒤 `setpriv`로 권한을 내린다. 이전 root 실행이 만든 파일은 첫 기동 때 UID 1000 소유가 된다. 고정 시험 `pnpm run verify:server-runtime-user`(preflight). OpenAPI 공개는 유지한다.
- **fix(database):** launch migration `20261230100000_bms_business_code_filters`가 BMS 사업계획·회계 인계에 저장된 사업구분·계열 필터를 확정 코드값으로 바꾼다(겹치는 회계 인계 활성 행은 최근 행만 남김). 대응표 일치 시험 TC-DB-15.
- **fix(database,server):** DMS 임베딩 테이블을 launch migration `20261230110000_dms_document_embeddings`로 만들고, 서버는 기동 중 DDL 없이 테이블 존재만 확인한다.
- #6(원천 목록 합계)은 원천 동등성 확정(9-30 LIST-01·02)에 따른 의도된 동작이라 오판으로 닫았다. 함께 짚은 미사용 계산 함수 2개를 지웠다.
- **test(server):** N9의 PMS 목록 상한 상수 때문에 깨졌던 PMS 선택 조회 시험(`verify:pms-picker-query`)을 고치고 상한 시험을 더했다. 이 시험은 조건부 push 검사에만 있어 커밋 때 드러나지 않았으므로 preflight에 연결했다.
- 새로 발견: SNS 이미지 기본 저장 경로가 컨테이너 안이라 서버 교체 때 사라짐(N11), 서버 시험 108개가 `src/`에 있어 빌드 결과에 포함(N12).

## 2026-12-30 — 권한·데이터 결함 수정(결함 대장 #1·N1·N2·R4-S1·R4-S2·R4-S3·R5-S2·R5-W1·#3)

- **fix(server,web-pms):** PMS 인계는 받는 사람만 수락·반려한다(받는 사람이 없으면 편집 권한자). 화면은 받는 사람에게만 버튼을 보인다. 프로젝트 소유자 변경은 멤버 관리 권한과 활성 멤버가 필요하다. 종료 승인 경로에 요청자 본인을 지정할 수 없고 화면 후보에서도 뺀다.
- **fix(server):** BMS 계약에 원천 영업기회를 직접 연결하려면 그 영업기회 조회 권한이 필요하고, 독립 계약에 원천을 처음 연결하면 계약 자체 실행 팀을 해제한다. 자료 공유·실행 팀 관리는 자료 편집 기능 권한도 필요하다. 직인 원본 조회를 로그로 남긴다.
- **fix(web-bms):** 업체 견적 품목 중 수량·단가가 빠진 행은 수량 1 × 견적 금액으로 넘겨 0원 저장을 막는다(`lib/vendorQuoteLines.ts`).
- **fix(server,web-auth):** 웹 프록시가 클라이언트 주소를 전달하고 서버가 내부망 프록시만 신뢰해, 요청 IP 기준 한도가 사용자별로 동작한다.
- #6(원천 목록 합계)은 기존 원천 동등성 확정과 충돌해 손대지 않고 확인 대기로 둔다. 서버 시험 164묶음 1,386건 통과.

## 2026-12-30 — 결정 없이 고칠 수 있는 결함 수정(결함 대장 R5-S1·R5-S4·R5-S5·#8·R4-D7·#10·N9·R3-1)

- **fix(server):** 문서 추출기에 글자 전용 모드·zip 해제 전 크기 상한(100MB)·PDF 렌더 픽셀 상한을 넣었다. 견적 추출은 글자만 읽고, 옛 `.xls`를 읽는다. 견적 추출 AI 호출은 사용자별 10분 10회로 제한한다(초과 429, 안내 문구).
- **fix(server):** 전역 예외 필터가 5xx(비밀값 가림, 스택 포함)와 403·429를 로그로 남긴다. 응답 본문은 그대로다. 컨테이너 중지 때 종료 훅을 실행하고(`enableShutdownHooks`, compose `init: true`) DMS 협업 상태가 저장된다.
- **fix(server):** DMS 검색 이력의 실행 중 DDL을 지웠다(테이블은 마이그레이션 소유). PMS 고객·기준정보 목록의 page·limit를 검증하고 limit를 100으로 제한한다(초과·소수·0은 400). 영업기회 담당자 사용자 ID는 활성 사용자만 받는다.
- 근거는 결함 대장 각 행에 적었다. 서버 시험 163묶음 1,375건 통과.

## 2026-12-30 — 결함 대장 신설

- **docs(docs):** 두 5차 진단서(결함 추적서·코어 플랫폼 강제 환경)를 합친 결함 대장 `docs/common/explanation/architecture/defect-register.md`를 만들었다. 결함을 고치는 커밋이 같은 커밋에서 상태·닫은 커밋·근거를 갱신한다. 열린 보안 결함의 재현 위치는 로컬 비공개 기록에만 둔다. HANDOFF 첫 절에 열린 결함 요약을 둔다.
- 12-29~30 커밋 근거를 매핑했다: 닫힘 DMS #2·N3·#4·#4-b·#5, 장치 N4·R5-P5·R4-P6·G-02·G-03·G-07, 오판 #11(트리거 누락 판정), 기준선 #12·G-01·G-05·G-06.

## 2026-12-30 — BMS 고객 화면 호출 경로 전환(B4 2단계-2)

- **refactor(web-bms):** 고객 화면(`CustomerWorkspaceClient`, `CustomerOwnerField`)의 직접 호출 11곳을 고객 엔드포인트(`lib/api/endpoints/customers.ts`)로 옮겼다. 목록·단건·권한·저장·활동 등록·담당자 후보가 공용 클라이언트를 거친다. 화면의 경합 방지 상태 처리(요청 번호·조건 키·완료 소유 확인)는 그대로 두었다. 선택 고객 403·404의 안내 문구와 결과 불일치 검사도 유지했다.
- **차이:** 토큰 만료 시 세션 복원 후 다시 시도한다. 5xx 오류는 서버 원문 대신 공용 안내 문구로 보인다.
- **영향 화면:** 고객·활동(목록, 상세, 고객 저장, 활동 등록, 고객·활동 담당자 선택).
- **lint:** BMS 기준선 149건(20개 파일) → 138건(18개 파일).

## 2026-12-30 — BMS 공통 lib·컴포넌트 데이터 계층 전환(B4 2단계-1)

- **refactor(web-bms):** 공통 lib·컴포넌트 7개 파일의 직접 호출을 표준 구조(엔드포인트 → Query 훅)로 옮겼다. 공통코드 `hooks/queries/useCommonCodes.ts`(옛 `lib/bmsCommonCodeOptions.ts`), 도메인 권한 `useDomainAccess.ts`(옛 `lib/useBmsDomainAccess.ts`), 노무단가 `useLaborUnitPrices.ts`(옛 `lib/laborUnitPrices.ts`·`lib/useBmsLaborUnitPriceLookup.ts`), 사업부·실행 팀 `useOrganizations.ts`, 자료 공유 `useRecordAccess.ts`, 견적 불러오기 `useVendorQuotes.ts`. 훅 이름·반환값은 그대로라 화면 코드는 import 경로만 바뀌었다(노무단가 관리 화면은 목록·저장을 Query로 전환).
- **동작:** 화면 진입·창 포커스·변경 때 다시 읽는 기존 동작과 고정 오류 문구, 다시 시도 중 '확인 중' 표시를 유지했다. window 변경 이벤트(`bms-common-codes-changed`, 노무단가 변경)는 Query 무효화로 바꿨다. 차이: 토큰이 갱신돼도 다시 조회하지 않고 같은 결과를 새 토큰 키로 다시 알린다(이전에는 토큰 갱신마다 다시 조회하며 잠시 '확인 중'으로 돌아갔고, 자료 공유 추가 중 선택이 지워질 수 있었다). 조회 실패 시 한 번 다시 시도한다.
- **영향 화면(BMS 담당자 시나리오 재확인 대상):** 공통코드를 쓰는 영업기회·계약·사업계획·사업계획 실적·계약 실적·원가계획·보고서·고객 화면, 권한 확인을 쓰는 사업연도·노무단가·원가계획·보고서·사업계획·견적 설정·계약·코드 관리, 사업부 필터·등록 필드와 실행 팀(영업기회·계약 등록), 노무단가 관리와 등급 선택 시 단가 적용, 자료 공유 패널, 업체 견적서 불러오기.
- **lint:** BMS 기준선 163건(27개 파일) → 149건(20개 파일).

## 2026-12-29 — BMS 데이터 계층 표준 기반 마련(B4 1단계)

- **feat(web-bms):** BMS에 공용 axios 클라이언트(`src/lib/api/client.ts`, `createSharedAxiosApiClient` baseURL `/api`, 시간 제한 없음)와 응답 봉투 해제 `bmsRequest`, QueryClientProvider(Admin·PMS·SNS·DMS와 같은 기본값), 사용자 전환 시 조회 캐시 초기화(`useBmsUserScopeQueryCacheReset`)를 추가했다. 의존성 `@tanstack/react-query`·`axios`를 추가했다(lockfile에서 snowflake-sdk가 쓰던 axios 1.18.1이 1.20.0으로 합쳐짐, 감사 기준선 13건 그대로).
- **refactor(web-bms):** 시범으로 사업연도를 표준 구조로 옮겼다. `lib/api/endpoints/businessYears.ts` → `hooks/queries/useBusinessYears.ts`(`businessYearsKeys`). 화면 진입·창 포커스·변경 때 다시 조회하는 기존 동작을 유지하고, window 변경 이벤트는 Query 무효화로 바꿨다. 영향 화면: 사업연도 관리, 연도 선택을 쓰는 노무단가·원가계획·보고서·사업계획·사업계획 실적·운영·계약 실적.
- **차이:** 조회 실패 시 공용 기본값대로 한 번 다시 시도한 뒤 오류를 보인다(이전에는 바로 표시). 오류 문구는 공용 규칙(`getSsooErrorMessage`)으로 정리된다.
- **build(eslint-config):** 새 규칙 `CORE-API-02` — 웹앱 화면 코드(`src/app/api` 밖)에서 `/api` 직접 `fetch`와 `Authorization` 직접 지정을 금지한다(`WEB_CLIENT_RESTRICTED_SYNTAX`, 공용 next-app 프리셋). 기존 위반은 기준선으로 묶었다: BMS 163건(27개 파일), Admin 3건(2개 파일). 새 위반과 해소 후 남은 기준선 모두 실패하는 것을 확인했다.
- **build(web-shell):** Next 빌드 내장 lint를 껐다(`eslint.ignoreDuringBuilds`). 내장 lint는 기준선 파일을 읽지 못해 기준선으로 묶은 위반으로 빌드를 막는다. lint 게이트는 커밋 전 검사와 `verify:core`의 ESLint CLI다.
- **docs:** `.github/instructions/bms.instructions.md`(정본)와 `.codex` 미러를 새로 만들었다. `CLAUDE.md`·copilot·project 인스트럭션 경로 표를 연결했다.

## 2026-12-29 — DMS 첨부 sandbox CSP가 웹에서 덮어써지던 문제 수정

- **fix(web-shell, web-dms):** 로컬 실행본 화면 확인에서 서버는 첨부에 sandbox CSP를 붙이지만 DMS 웹을 거친 응답에는 공용 CSP(`frame-ancestors 'none'…`)가 남는 것을 확인했다. 프록시는 헤더를 전달했지만 Next 설정 헤더(`/:path*`)가 route 응답의 같은 키를 덮어썼다. 공용 보안 헤더를 `createSsooSecurityHeaders({ upstreamCspPaths })`로 바꿔 지정 경로에서만 공용 CSP를 빼고 나머지 헤더는 유지한다. DMS만 `/api/file/serve-attachment`를 지정한다. 다른 앱 4개의 헤더는 그대로다.
- **test:** `scripts/verify-next-security-headers.test.mjs`(12건, `CORE-SEC-03`)가 5앱 설정이 경로별로 내보내는 헤더를 `next build`와 같은 정규식으로 계산해 검사한다. preflight에 연결했다. DMS 옵션을 빼면 실패하는 것을 확인했다.
- **fix(ci):** `verify-auth-product-hardening`의 DMS 파일 컨트롤러 검사가 12-29 문구 변경(`SVG/HTML/XML`)을 따라가지 못해 실패하던 것을 고쳤다. 이 스크립트는 어떤 게이트에도 연결돼 있지 않으며, DMS middleware matcher 검사는 이번 변경과 별개로 이전부터 실패한다.

## 2026-12-29 — 인증·보안 검사 묶음을 preflight에 연결

- **ci:** `verify:auth-commonization`(인증 공통화·제품 보안 강화·return path·DMS Markdown 보안·익명 세션 검사 5종)은 어떤 게이트에도 연결돼 있지 않아 실패가 드러나지 않았다. preflight에 연결하고 `CORE-SEC-03` 강제 장치로 등록했다.
- **fix(ci):** DMS middleware matcher 검사가 이전부터 실패하던 원인은 검사 쪽이었다. DMS 문서 주소(`/doc/<경로>.md`)는 점을 포함해 정적 파일 제외 패턴에 걸리므로 `'/doc/:path*'`를 앞에 두는 것이 의도된 설계다(`a7ab6562`). 검사가 DMS에만 이 matcher를 허용하도록 고쳤고, 이 matcher를 빼면 실패하는 것을 확인했다.

## 2026-12-29 — Admin 앱 규칙 문서 신설(P1 보완)

- **docs:** `.github/instructions/admin.instructions.md`(정본)와 `.codex` 미러를 새로 만들었다. 지금까지 Admin은 전용 문서 없이 PMS 규칙을 준용했다. 실제 코드 기준으로 관리 권한(활성 플랫폼 관리자), 폴더 구조, 데이터 계층(공용 axios 클라이언트 → Query 훅), 페이지 추가 시 세 등록 지점(페이지·`ContentArea.tsx`·`navigation.ts`), 빌드 시 템플릿 검사 3종, 금지 사항을 정리했다. `CLAUDE.md`·copilot·project 인스트럭션 경로 표를 새 문서로 연결했다.

## 2026-12-29 — 공용 웹 패키지 규칙 문서 신설(P1)

- **docs:** `.github/instructions/web-packages.instructions.md`(정본)와 `.codex` 미러를 새로 만들었다. web-auth·web-shell·web-ui의 소유 범위, 공개 진입점(`exports`), 의존 방향(`web-auth → web-shell → web-ui`), 패키지에 둘 것과 앱에 남길 것, 금지 사항(규칙 ID 연결), 변경 시 영향 확인 방법을 실제 코드 근거로 정리했다. 코드끼리 어긋난 곳 5건은 `[정리 대상]`으로 표시했다(앱의 `exports` 밖 상대경로 import 2종, 원자 UI stories가 PMS에 있음, web-shell 미사용 의존성, web-auth `axios` 이중 선언, web-auth의 Radix 직접 import).
- **docs:** `CLAUDE.md`·copilot·project 인스트럭션 경로 표에 세 패키지와 BMS 행을 새 문서로 연결했다. BMS 전용 규칙은 BMS 담당자 소유로 남긴다.

## 2026-12-29 — 서버 아키텍처 시험(P2 1차)

- **test(server):** `apps/server/test/architecture/core-architecture.spec.ts`를 추가했다. 소스 정적 검사로 다음을 막는다.
  - `CORE-PROH-15` Controller의 `DatabaseService`·Prisma 직접 사용(현재 0건, 미강제 → 강제)
  - `CORE-PROH-17` 공유 타입·서버 DTO에서 ID를 `number`·`bigint`로 선언, 경로 파라미터 `ParseIntPipe`(현재 0건, 미강제 → 강제)
  - `CORE-SEC-02` 인증 예외 `@Public()` 라우트 10곳을 검토 목록으로 고정
  - `CORE-API-01` `@Body()` 본문이 class DTO가 아니어서 전역 `ValidationPipe` 검증·whitelist를 건너뛰는 곳. 도입 시점 74건(PMS 44·DMS 23·common 7)은 `body-dto-baseline.json` 기준선으로 두고 줄어들기만 한다. 고친 뒤 `BODY_DTO_BASELINE_PRUNE=1`로 시험을 돌리면 기준선이 줄어든다.
- 위반 코드를 임시로 넣어 각 시험이 실패하는 것, 기준선 잔존 시 실패와 prune 동작을 확인했다.

## 2026-12-29 — 규칙 문서와 코드 불일치 정정(P1), 문서 링크 검사 도입

- **docs:** DMS 문서 세 곳(`.github`·`.codex` 인스트럭션, `apps/web/dms/CLAUDE.md`)과 루트 `CLAUDE.md`의 "route → server/handlers → server/services" 3계층 서술을 실제 구조(웹 route는 `_shared/serverApiProxy` 프록시, 로직은 NestJS `modules/dms`)로 바꿨다. DMS 폴더 구조에서 없는 `server/`를 지우고 `features/`·`middleware.ts`를 넣었다.
- **docs:** 레이어 방향을 실제 측정값(웹앱 5개 모두 `lib/api`→`stores` 0건, `stores`→`lib/api` 13건)에 맞춰 `hooks → stores → lib/api`로 정정했다(8개 문서).
- **docs:** Node·pnpm 요구 버전(22.13+, pnpm 11), BMS 누락(모듈·스키마·패키지·타입), 서버 예시 코드(`PrismaService`→`DatabaseService`, 컨트롤러별 `JwtAuthGuard`→전역 `APP_GUARD` + `@Public()`), DB 접두사 표(중복 `common` 행 제거, `bms_`·`sns_` 추가, `cm_customer_m` 예외), 테스트 구조(없는 `tests/unit|integration|e2e` → 실제 `apps/server/test`·`automation/tests`), development-standards의 깨진 헬퍼 경로와 거꾸로 적힌 모듈 경계 서술, 옛 이름(CRM)·옛 개인 경로를 정정했다.
- **docs:** 규칙·안내 문서의 깨진 상대 링크를 실제 위치로 고쳤다(인스트럭션·에이전트·프롬프트·README 등 약 40건).
- **ci:** `scripts/verify-doc-links.mjs`(`pnpm docs:links:verify`, `CORE-HYG-04`)를 추가하고 preflight에 연결했다. 대상 존재는 `git ls-files` 기준으로 판정해 로컬과 CI 결과가 같다. 로컬 증거 폴더 `output/`, `_archive`, `.github/templates`는 제외한다. 도메인 문서·CHANGELOG 이력에 남은 68건은 기준선으로 두고 줄어들기만 하게 했다.

## 2026-12-29 — DMS Git 조회 권한 보완

- **server(dms):** Git 변경 목록(`GET /api/dms/git`, `status` 액션)이 읽기 권한 없는 문서의 경로까지 돌려주던 것을, 읽을 수 있는 문서만 돌려주도록 바꿨다. 이름 변경은 이전·새 경로를 모두 읽을 수 있어야 보인다.
- **server(dms):** 저장소 전체 이력(`history` 액션)은 커밋 메시지·작성자를 문서별 권한으로 거를 수 없어 DMS 설정 관리자(`canManageSettings`)만 보도록 제한했다. 파일별 이력(`fileHistory`)은 기존대로 해당 문서 읽기 권한으로 판정한다. DMS 화면은 두 조회를 쓰지 않아 화면 영향이 없다.
- **web-dms:** 서버가 무시하는 커밋 작성자(`author`) 인자를 Git API·스토어에서 제거했다.
- **test:** 변경 목록 필터와 이력 관리자 제한 시험 2건 추가.

## 2026-12-29 — DMS 보안 4건 보완(제공 전 필수분)

- **server(dms):** ACL 캐시에 메타데이터가 없는 문서(동기화 실패·동기화 전 새 파일)를 "legacy-open"으로 보고 로그인 사용자 모두에게 쓰기·관리까지 열던 것을 읽기만 허용하도록 바꿨다. 정상 동기화된 문서는 DB에 소유자가 항상 있어 영향이 없다. 읽기까지 막는 것은 동기화 실패 건수 노출과 함께 P4에서 한다(사용자 결정).
- **server(dms):** Git 일괄 커밋(`commit`)·일괄 폐기(`discardAll`)가 파일별 권한 없이 모든 변경을 처리하던 것을, 변경된 문서(이름변경 원본·삭제 포함) 전부에 쓰기 권한이 있을 때만 실행하도록 바꿨다. 커밋 작성자는 요청 본문 대신 로그인 사용자로 고정했다. DMS 화면에는 두 기능을 부르는 버튼이 없어 화면 영향은 없다.
- **server(dms), web-auth:** `.xml` 첨부를 새 탭 inline 대신 다운로드로 제공한다. 첨부 응답에 `Content-Security-Policy: sandbox; default-src 'none'`을 붙이고(PDF는 브라우저 뷰어 때문에 제외), 웹 프록시가 이 헤더를 전달하도록 했다. 서버 Helmet CSP도 켰다(API는 HTML을 제공하지 않음).
- **test:** 회귀 시험 추가 — Git 컨트롤러 일괄 작업 ACL·작성자 5건(수정 전 코드에서 4건 실패 확인), ACL 쓰기·관리 거부 2건, 첨부 처리 방식·CSP 4묶음. 남은 같은 계열 결함: 저장소 이력 조회가 읽을 수 없는 문서의 경로·메시지를 보여 준다.

## 2026-12-29 — 스키마 간 FK 규칙 정정, 미사용 Prisma Extension 삭제, 돌지 않던 GitHub 워크플로 삭제

- **database, docs:** `CORE-PROH-19`를 실제 설계에 맞췄다. 기존 FK 24건은 모두 도메인 → `common`(pms 17, dms 5, bms 1, sns 1)이고 도메인끼리는 0건이다. 규칙을 "도메인 스키마 사이 FK 금지, 도메인 → common만 허용"으로 고치고 DB 계약 시험 TC-DB-14로 강제한다(미강제 → 강제).
- **database:** 적용된 곳이 없던 `softDeleteExtension`·`activeFilterExtension`과 보조 함수를 삭제했다. 문서는 "적용된다"고 적고 있었다. 이 확장에만 있던 `any` 2건이 사라져 `packages/database`의 lint 기준선 파일도 없앴다.
- **ci:** PR 전용이라 한 번도 실행되지 않은 `.github/workflows/pr-validation.yml`을 삭제했다. 이 파일을 근거로 "CI에 연결됨"을 단언하던 검사 두 곳을 고쳤다: TC-DB-07은 GitLab 배포 job(`scripts/ci/release-job.sh`)의 `db:runtime:verify`를 확인하고, BMS 출시 준비 검사는 같은 self-test를 확인하는 preflight 단언만 남겼다.

## 2026-12-29 — Git 원격 교통 정리: 사외에서는 GitHub 백업만, 사내에서 GitLab 반영

- **ci, docs:** `codex:workspace-publish`가 장소에 따라 동작을 나눈다. GitLab(사내망 전용)에 닿으면 지금처럼 GitHub·GitLab을 모두 push하고 일치를 확인한다. 닿지 않으면 GitHub만 push하고, 마지막 GitLab 반영 이후 CI를 거치지 않은 대기 커밋 수를 출력한다. 전에는 사외에서 GitLab 인증 단계에서 멈춰 GitHub 백업도 할 수 없었다.
- **ci:** GitLab에 닿는데 인증·권한 등으로 실패하면 백업 모드로 넘어가지 않고 실패한다. `WORKSPACE_PUBLISH_REQUIRE_GITLAB=1`이면 닿지 않을 때도 실패한다.
- **ci:** publish 첫 단계에서 GitHub 브랜치에 로컬에 없는 커밋(다른 PC에서 사외 백업한 것)이 있으면 중단하고 `git pull --ff-only`를 안내한다. 덮어쓰기 push 실패를 미리 알린다.
- **ci:** GitLab 동기화 머지 메시지의 scope를 `workspace`에서 `platform`으로 바꿨다. 오늘 scope 목록을 16종으로 고정하면서 기존 메시지가 commitlint에 걸리게 된 것을 맞췄다(직접 확인).
- **docs:** 원격별 역할과 사외·사내 흐름을 `docs/common/guides/git-remotes.md`에 정리하고 규칙 `CORE-GATE-05`로 등록했다.

## 2026-12-29 — 규칙 레지스트리를 원칙·금지·코어 규칙의 정본으로

- **docs, ci:** `.github/standards/rules.json`을 원칙(12)·금지(20)·코어 규칙(18)의 정본으로 두었다. 규칙마다 ID(`CORE-*`), 강제 수준(강제·부분·리뷰·미강제), 강제 장치(ESLint 규칙, 루트 script, 시험 파일, 훅 파일)를 기록한다. 현재 판정 대상 38건은 강제 18 · 부분 8 · 리뷰 9 · 미강제 3이다.
- **docs:** `CLAUDE.md`, `.codex/instructions/codex-instructions.md`, `.github/copilot-instructions.md`의 원칙·금지 절은 이제 레지스트리에서 생성한다(`pnpm rules:write`, 표식 `ssoo-rules:*`). 세 문서가 금지 사항을 14·13·12개로 서로 다르게 적던 것을 하나로 합쳤고, copilot에만 있던 항목(Controller의 Prisma 직접 사용, 공용 패키지로 흡수 가능한 기능의 중복 구현, BigInt를 number로 다루기, PMS 페이지 매핑 누락, 스키마 간 FK, 동기화 검사 누락)도 잃지 않도록 함께 넣었다.
- **ci:** `pnpm rules:verify`는 생성 블록이 레지스트리와 같은지, 강제·부분 규칙의 장치가 실제로 있는지(설정에 ESLint 규칙, `package.json`에 script, 시험 파일에 규칙 ID)를 검사한다. 이전 동기화 검사는 단어가 있는지만 봐서 원칙 6개와 12개처럼 내용이 달라도 통과했다. `rules:verify`와 `verify:lint-presets`를 preflight의 항상 실행 단계에 넣었다.
- **docs:** CLAUDE.md의 CI 설명(PR 시 GitHub 워크플로 실행)을 실제 흐름으로 고쳤다: 정식 게이트는 GitLab `verify:core`, GitHub는 개인 백업 push 전용. 커밋 scope 목록, 동기화 순서, 검증 명령 표, AGENTS.md 정본 계층, 동기화 체크리스트도 같이 고쳤다.

## 2026-12-29 — 정식 게이트를 GitLab `verify:core` 하나로, push·감사·커밋 규칙 정비

- **ci:** 정식 CI는 GitLab `development` 하나다(GitHub는 개인 백업 push 전용이라 워크플로를 트리거하지 않는다). GitLab verify가 실행하던 명령 4개(pipeline 계약·preflight·lint·서버 시험)를 `pnpm verify:core` 한 명령으로 바꿨다. `verify:core`는 preflight, `verify:lint-presets`, 전체 lint, 전체 `typecheck`, 서버 시험, DB 계약 시험, `docs:verify`를 실행한다. 그동안 GitHub CI에만 있어 실제로는 돌지 않던 타입 검사·DB 계약 시험·문서 검증이 정식 게이트로 들어왔다.
- **ci:** push-guard의 조건부 검사(빌드 6종, DB 계약, AI/RAG 등)가 작업 트리 변경만 보고 판단해, 커밋을 마친 깨끗한 트리에서 push하면 전부 건너뛰던 문제를 고쳤다. 이제 git pre-push가 넘겨주는 push 커밋 범위의 변경 파일을 기준으로 판단한다. GitHub(origin) push 전에 GitLab 배포 표시를 확인하는 가드도 변경 파일 유무와 상관없이 먼저 실행한다.
- **ci:** prod 의존성 감사를 기준선 방식으로 바꿨다(`pnpm security:audit:baseline`, 기준선 `.github/standards/audit-baseline.json`). 현재 high·critical 권고 13건(prod 감사 기준 high 16·critical 1)은 그동안 GitHub CI에만 걸려 있어 아무것도 막지 않았다. 이제 lockfile이 바뀌는 push마다 기준선과 대조해, 새 권고나 해소됐는데 기준선에 남은 권고가 있으면 실패한다. 감사 API 접근이 필요해 GitLab 러너가 아니라 로컬 push 시점에 실행한다.
- **ci:** 커밋 scope를 워크스페이스 단위 16개로 고정하고 scope 생략을 막았다(`commitlint` `scope-enum`·`scope-empty`). `web-crm`, `dms`, `workspace` 같은 옛 이름이나 모호한 이름은 더 이상 통과하지 않는다.
- **database:** 트리거 설치 목록 일치 시험(TC-DB-13)을 `db:contract:test`에 추가했다. `apply-triggers.ts`는 모든 트리거 파일을, `apply_all_triggers.sql`은 launch 마이그레이션이 직접 만드는 트리거(84·85 연동 설정·91·92·93)를 뺀 나머지를 설치해야 한다. 이전 진단(4차 #11)이 이 5건을 "누락"으로 판정했지만 설계상 맞게 빠진 것이며, 넣으면 중복 정의로 계약 시험이 실패한다.

## 2026-12-29 — lint가 실제로 전체를 검사하도록 정비, 공용 ESLint 프리셋 도입

- **build:** 서버 `pnpm lint`가 따옴표 glob 때문에 622개 파일 중 3개(`main.ts`, `app.module.ts`, `test/infra.spec.ts`)만 검사하고 통과하던 문제를 고쳤다. 대상은 디렉토리(`eslint src test --max-warnings 0`)로 지정한다. 드러난 오류 2건(불필요한 정규식 이스케이프, rest로 필드를 빼는 형제 변수)을 고쳤고, 그 설정 변경으로 쓸모없어진 `eslint-disable` 주석 7개를 지웠다.
- **build:** 서버 모듈 경계 규칙을 바로잡았다. 이전 설정은 허용 방향(pms→common)을 막도록 쓰여 있었고, TS import resolver가 없어 `.js` import를 해석하지 못해 위반을 하나도 잡지 못했다. 이제 common→도메인과 도메인↔도메인 참조를 금지한다. 드러난 기존 위반 51건(bms→dms 40, pms→bms 6, dms→bms 3, common→dms 2)은 `apps/server/eslint-suppressions.json` 기준선에 기록했다. 기준선은 줄어들기만 한다. 고친 위반을 기준선에서 지우지 않으면 ESLint가 exit 2로, 새 위반이 생기면 오류로 실패한다.
- **build:** 공용 ESLint 프리셋 `@ssoo/eslint-config`(`core-rules`, `next-app`, `library`)를 추가했다. 웹앱 5개는 프리셋 호출만 하고 앱별 규칙을 덧붙이지 않는다. 이에 따라 BMS에도 다른 앱과 같은 `next/typescript`·any 금지·`export *` 금지·`no-console`이 적용된다. 서버는 경계 규칙 때문에 자체 설정을 유지하지만 코어 규칙은 프리셋에서 가져온다. 사용되지 않던 웹앱 `.eslintrc.json` 5개를 지웠다.
- **build:** 공용 패키지 5개(`database`, `types`, `web-auth`, `web-shell`, `web-ui`)를 lint 대상에 넣었다. 제어문자를 거부하는 보안 정규식 3곳은 사유를 적은 예외 주석으로 남겼다. 사용처가 없는 soft delete 확장의 `as any` 2건은 정책을 정할 때까지 `packages/database/eslint-suppressions.json` 기준선에 둔다.
- **scripts:** `verify-ai-rag-platform`이 12-17 통합 이후 바뀐 BMS 사업계획 붙여넣기 안내 문구를 옛 문구로 찾아 실패하던 단언을 현재 문구로 고쳤다. 이 검사는 `package.json`이 바뀔 때만 실행돼 그동안 드러나지 않았다.
- **build:** 모든 워크스페이스에 `typecheck`(`tsc --noEmit`)와 turbo 작업을 추가했다. `pnpm verify:lint-presets`는 워크스페이스마다 디렉토리 대상 lint, typecheck, 프리셋 사용, 앱별 규칙 추가 금지를 검사한다.

## 2026-12-18 — 준운영 1회 데이터 보정 경로와 조직 정리

- **ci(server):** 준운영 배포에 검토된 1회 데이터 보정 단계(`scripts/ci/staging-data-fixes/`)를 추가했다. `db_check`는 DB 사본에 2회 실행하고(2회째 건너뜀), `deploy_dev`는 백업·DB 단계 뒤 앱 교체 전에 한 트랜잭션으로 한 번만 실행하며 `public._ssoo_staging_data_fixes`에 기록한다. 정식 `apply` 경로는 실행하지 않는다. 회귀 시험 7건 추가([배포 가이드](dms/guides/deployment.md)).
- **data:** 첫 보정 `20261218-org-reset-to-division.sql` — 회사/조직을 `전선/기계ITO사업부` 하나로 정리하고 모든 조직 참조·BMS 사업부 매핑을 옮긴 뒤 나머지 조직을 삭제한다(사용자 결정 2026-12-18, [조직·계정 데이터](common/guides/org-account-data.md)). 로컬 DB에 같은 내용을 먼저 반영했다(조직 12개 → `ORG-000013` 1개).

## 2026-12-18 — Ubuntu 디스크 압축과 복원 대조의 DNS 표기 오탐 수정

- **scripts, docs:** Ubuntu VHD 압축 뒤 복원 대조에서 다른 프로젝트 컨테이너 2개가 설정이 바뀐 것으로 잘못 판정됐다. Docker 엔진은 재시작할 때 미설정 `HostConfig.Dns`·`DnsOptions`·`DnsSearch`를 `null`에서 `[]`로 다시 쓰는데, 이 표기 차이를 설정 변경으로 본 것이다. 비교 코드를 실행 폴더 사본에서 `scripts/storage/windows/runtime-read.py`로 옮기고, 세 필드의 `null`/`[]` 차이만 같은 설정으로 인정하도록 고쳤다.
  - 정확한 해시는 이전과 같아서 이전 실행의 기준 파일도 비교할 수 있다. DNS 서버 추가, DNS 키 삭제, 다른 필드의 변경은 계속 실패한다.
  - 시험 6건을 `pnpm verify:storage`에 추가했다. 실제 12-18 기준으로 비교하면 이전 사본은 실패하고 새 모듈은 통과한다.
- **storage:** 같은 날 두 번째 Docker 전용 압축(C: 39.12→53.02GiB)과 Ubuntu VHD 압축(VHDX 204.1→142.2GB, C: 51.30→112.72GiB)을 실행했다. 복원 중 `ssoo-server` 시작 실패는 Recover로, 남은 표시 파일은 정기 예약 작업의 복원 우선 경로로 정리했다. [저장 공간 관리](common/guides/storage-maintenance.md#2026-12-18-docker-두-번째-압축ubuntu-vhd-압축과-복원-대조-오탐).

## 2026-12-18 — 로컬 개발 PC는 이전 배포를 보관하지 않음

- **scripts, docs:** 로컬 개발 PC(`local`, `local-test`)는 잘못된 배포를 되돌리지 않고 고쳐서 다시 배포하므로 이전 이미지 조합을 보관하지 않는다(`localPreviousSuccessfulReleases: 0`). 원격 CI 배포와 운영 호스트(`production`)는 현재+이전 3개를 유지한다. DB 변경 전 백업은 계속한다. 저장소 시험 83건(로컬 반복 배포·로컬 교체 등록·운영 호스트 보관), CI 릴리스 시험 85건 통과. [저장 공간 관리](common/guides/storage-maintenance.md).

## 2026-12-17 — BMS 업체 견적서 불러오기와 원가 라인 메모

- 영업기회 등록·수정의 예상원가와 계약 등록·수정의 원가 영역에 '업체 견적서 불러오기' 버튼을 추가했다. 매입 업체 견적서(PDF·Word(docx)·Excel(xlsx·xls)·CSV, 10MB 이하)를 올리면 서버가 글자를 뽑고 사내 Azure AI가 품목·수량·단가·금액·공급업체·견적일자·합계를 정리한다.
- 결과는 미리보기 표로 보여 준다. 사용자는 품목마다 상품원가/외부용역원가를 고르고, 품목명·수량·단가·금액을 고치거나 품목을 빼고 '원가에 추가'를 누른다. 선택 품목 합계와 견적서 합계(VAT 별도)가 다르거나 할인(음수) 행을 뺐으면 안내 문구를 보여 준다. 원가 라인은 화면의 '저장'을 눌러야 저장된다.
- 서버는 견적서를 저장하지 않는다: `POST /api/bms/opportunities/vendor-quote-extract`(`canCreateOpportunity`), `POST /api/bms/contracts/vendor-quote-extract`(`canWriteContract`)가 multipart `file`을 받아 품목 후보만 돌려준다(`VendorQuoteExtractService`, 글자 추출은 DMS `extractTextFromFile` 재사용). 보안이 적용된 문서, 글자가 없는 스캔본·사진, AI 연결 실패는 각각 안내 오류로 돌려준다. 견적서 안의 지시문은 따르지 않도록 AI에 지시한다.
- 원가 라인에 메모를 추가했다. 불러온 품목은 메모에 `업체 견적서: {공급업체} · {파일명}`을 채우고, 영업기회·계약 원가 표의 '메모' 칸에서 보고 고칠 수 있다. API 라인 타입(`BmsOpportunityLine`·`BmsContractLine`·upsert line)에 `memo`(500자 이하)를 추가했고, 기존 `bms_opportunity_line_d`·`bms_contract_line_d.memo` 컬럼을 쓰므로 DB 마이그레이션은 없다.
- GitLab CRM 작업 `f73d7723`을 BMS 경로로 다시 적용했다(통합 인수인계 3절 대응표). 계약 원가 불러오기도 행 추가와 같이 계약일자를 먼저 요구한다.
- 로컬 확인: 견적서 대화상자·미리보기·원가에 추가 흐름과 메모 저장·조회를 확인했다. 로컬 `.env`의 Azure 자격 증명으로는 AI 토큰을 받을 수 없어 실제 AI 정리 결과는 운영(또는 자격 증명이 있는 환경)에서 확인해야 한다.
## 2026-12-18 — 로그인 조직 처리 서버를 로컬 실행본에 반영

- **docs:** 로그인·사용자 동기화가 기존 조직에만 소속을 잇는 서버 코드(HEAD `542ba767`)를 로컬 실행본에 반영했다. 서버 컨테이너만 바꿨고 마이그레이션은 없다. 교체 중 DB를 백업하고 복원을 증명했으며 표 변경은 0이다. 웹 5개와 db-init은 그대로이고 이전 서버는 정지 상태로 보존했다. [조직·계정 실데이터 가이드](common/guides/org-account-data.md)와 HANDOFF에 기록했다.

## 2026-12-17 — 검사 스크립트 4개 기대값 정비

- **scripts, docs:** 계정과 상관없이 실패하던 `verify-access-smoke`, `verify-access-dms`, `verify-bms-core-runtime`, `verify-bms-domain-access-runtime`의 기대값을 현재 서버 계약(프로필 `roleCode`, 견적 작업 지원, DMS `local-test` 숨김 규칙, BMS 소유 조직 지정·확정 시 상태 보존·기능 18개·AMS 코드)에 맞췄다. 격리 실행본에서 네 개 모두 통과했다. 근거는 [조직·계정 실데이터 가이드](common/guides/org-account-data.md) 검증 기록.

## 2026-12-17 — 로컬 실행본에 실제 조직·계정 반영, 데모 계정 비활성화

- **docs:** 로컬 실행본 DB에 조직 9개·운영/검증 계정 4개를 반영하고, 운영자 전환 후 데모 `admin`·`test.id`·데모 계정과 데모 조직을 비활성화했다(백업 2회, 사용자 승인). 결과를 [조직·계정 실데이터 가이드](common/guides/org-account-data.md)와 HANDOFF에 기록했다.

## 2026-12-17 — 조직·계정 결정 구현: 운영·검증 계정, 데모 관리자 비활성화, 로그인 조직 자동 생성 중단

- **server:** `UserService.syncOrganizationFoundation`이 레거시 부서·고객사 코드로 조직을 만들지 않고, 같은 연계 키의 활성 조직이 있을 때만 소속을 잇는다(팀원 `87dd0dd6`의 해당 부분, 사용자 결정). 시험 `test/common/user-organization-sync.spec.ts` 추가.
- **database:** 개발·데모 DB용 검증 전용 조직·계정 시드 `23_demo_verification_accounts.sql`(`qa.viewer`·`qa.pm`·`qa.am`, 교체한 데모 계정과 같은 역할·권한). `61_demo_accounts_deactivate.sql`이 데모 `admin`·`ADMIN`·`test.id`도 비활성화하고, 로그인 기록이 있는 운영 관리자를 `-v operator_verified`로 받아야 실행된다. 변환기의 데모 조직 키에 `ADMIN` 추가.
- **ci/scripts:** 접근·BMS·DMS 검증 스크립트와 DMS e2e의 기본 계정을 검증 계정으로 바꾸고, 관리자 로그인ID 환경변수를 추가했다.
- **docs:** [조직·계정 실데이터 가이드](common/guides/org-account-data.md)에 운영자 전환 순서, GitLab 전용 보관(`private/org-data`), 두 격리 환경의 검증 기록을 남겼다. 접근 검증 runbook·getting-started·DMS 운영·auth-system·database README·통합 인수인계를 갱신했다.
- 검증: 격리 데모 DB에서 데모·검증 계정 쌍의 권한·메뉴·BMS 자료 목록이 같고, 검사 스크립트 결과도 계정과 상관없이 같다(기존 기대값 문제 4건은 둘 다 실패). 실제 DB 사본에서 계정 SQL 2회(2회째 변경 0)·운영자 전환·61 거부 3종·반영 2회를 확인했다. 실제 DB에는 반영하지 않았다.

## 2026-12-17 — 통합 인수인계 2절 보강

- **docs:** [GitLab CRM → BMS 통합 인수인계](bms/guides/gitlab-crm-integration-handover.md) 2절을 고쳤다. 로컬 작업이 없으면 `git pull --ff-only`로 받고(팀원 커밋은 통합본 이력에 포함), 있으면 보관 후 원격에 맞춘다. 개발 DB는 `pnpm db:setup`으로 새로 만들고, 로그인·조직 시드 변경은 조율하며, 준운영 로그인은 데모 계정임을 추가했다.

## 2026-12-17 — 준운영 DB 초기화·통합 BMS 배포 완료

- **ci, docs:** 파이프라인 #234에서 준운영 1회 DB 초기화와 통합 BMS 배포가 성공했다(server·5웹 200, `releaseSha=acd9ee0a`). 사용이 끝난 마커 `scripts/ci/staging-db-reset-from`을 지웠다. [배포 가이드](dms/guides/deployment.md)·[통합 인수인계](bms/guides/gitlab-crm-integration-handover.md)·HANDOFF에 결과를 기록했다.

## 2026-12-17 — 조직·계정 실데이터 반영 전 결정 확정

- **docs:** [조직·계정 실데이터 가이드](common/guides/org-account-data.md)의 결정 항목을 사용자 확정으로 바꿨다: 공용 운영 계정 `ssoo.admin`(LS ITC 소속, 데모 `admin`·`ADMIN` 비활성화), `test.id` 비활성화, 검증 전용 계정·조직 신설과 검증 스크립트 기본 계정 교체, 로그인 시 조직 자동 생성·개명 중단(팀원 `87dd0dd6`의 해당 부분), 실제 계정 SQL은 사내 GitLab 전용(공개 GitHub 제외, 12-11 결정 변경). [BMS 조직 범위 설계](bms/planning/2026-12-11-organization-scope-design.md) 3단계 매출 배분은 계약별 금액을 기본으로 모든 형태를 지원하는 방향으로 기록했다. 구현은 아직이다.

## 2026-12-17 — 준운영 CRM→BMS 전환: 1회 DB 초기화와 이전 이름 release 기록

- **ci, docs:** 사내 준운영(팀원 CRM release `231-b5894b23…`)을 통합 BMS 버전으로 옮기기 위한 CI 처리(사용자 결정 "DB 전체 새로 구성"):
  - `scripts/ci/release-state.mjs`: 개명 전 release 기록(`services.crm`, 이미지 `app-crm:<sha>`)을 `normalizeManifest`로 `bms`로 읽는다. retention이 `app-crm:*` 이미지도 다루고, 새 계획은 이전 이름 이미지를 재사용하지 않는다. `db-check.json`에 `mode`(`upgrade`/`reset`)를 기록하고 deploy는 같은 모드만 받는다.
  - `scripts/ci/release-job.sh`: 검토된 마커 `scripts/ci/staging-db-reset-from`이 마지막 성공 release와 같을 때만 1회 초기화한다. `db_check`는 빈 DB에 demo 시드 구성 + strict 업그레이드를 리허설한다. `deploy_dev`는 백업 → demo 시드 허용 대상 확인(아무것도 멈추기 전) → 앱·이전 `crm` 컨테이너 정지 → DB 재생성 → db-init(launch-managed, 런타임 계약 확인) → 앱 교체 순이다. 첫 성공 배포 뒤 마커는 무효가 된다. 일반 staging 배포도 BMS 시작 전에 이전 `crm` 컨테이너를 지운다.
  - 진단 스크립트의 release 기록 출력은 호스트에 Node가 없어 node 이미지로 실행한다.
  - 테스트: release-state 38개, release-job 47개(초기화 순서·모드 불일치 거부·무효/잘못된 마커·apply 경로 무시·정책 거부 시 무정지·실패 시 복구 필요·이전 이름 기록 배포), GitLab pipeline 계약 통과.
  - [배포 가이드](dms/guides/deployment.md), [통합 인수인계](bms/guides/gitlab-crm-integration-handover.md) 7절을 갱신했다.

## 2026-12-17 — CI 진단에 CRM→BMS 전환 확인용 읽기 전용 DB 형태 추가

- **ci, docs:** `scripts/ci/diagnose-runtime.sh`가 새 `scripts/ci/diagnose-database-state.sql`을 읽기 전용 세션으로 실행해 compat launch 이력(`public._ssoo_compat_launch_migrations`), crm/bms table 행 수와 예상 계약일자·계약일자·고객사·직인·등급 열 유무, 저장된 사업구분·계열·수금조건·등급 값 분포, 사업 코드 목록, 조직 유형별 수와 사용자 소속 수를 trace에 남긴다. 마지막 성공 release 기록(`last-successful.json`)의 서비스 이름도 출력한다. 이름·계정·자유 텍스트는 출력하지 않는다. 사내 스테이징이 팀원 CRM 버전에서 통합 BMS 버전으로 넘어갈 때 필요한 전환 절차를 정하기 위한 조사이며, 진단은 컨테이너·이미지·볼륨·DB를 바꾸지 않는다. [배포 가이드](dms/guides/deployment.md)를 갱신했다.

## 2026-12-17 — GitLab CRM 작업 BMS 통합 인수인계 문서

- **docs:** [GitLab CRM 작업 → BMS 통합 인수인계](bms/guides/gitlab-crm-integration-handover.md)를 추가했다. 팀원 CRM 커밋 23개가 BMS의 어느 커밋·경로로 옮겨졌는지(또는 왜 반영하지 않았는지), CRM↔BMS 이름·마이그레이션 대응표, 사용자 확정 사항 4건, 통합된 `development`에서 이어 작업하는 방법, 사내 스테이징 전환 상태를 정리했다. 병합 커밋 메시지와 HANDOFF의 "26개"는 23개로 바로잡았다. `87dd0dd6`의 로그인 조직 처리 변경은 사용자 결정 전까지 보류로 기록했다.

## 2026-12-17 — GitLab CRM 작업 BMS 통합 (BMS 화면: 사업계획·실적, Admin)

- 사업계획 등록 그리드(원천 호환) 원 단위 입력과 엑셀 붙여넣기 보완(사용자 결정):
  - 금액 입력 단위를 억원에서 원으로 바꿨다. 천 단위 구분 기호로 표시하고, 합계·손익은 저장과 같은 정수 원(BigInt)으로 계산한다. 조회·실적·보고 화면의 억원 표시는 그대로다. 원천 화면의 억원 소수 입력(BPLAN-02)과 달라지는 의도된 변경이다.
  - 사업구분·계열구분·고객사·국내/해외·사업명·WBS코드 칸에서도 엑셀 범위를 붙여 넣는다. 화면 열 순서대로 금액 칸까지 채우고 행이 모자라면 추가한다. 사업구분·계열구분은 코드값과 코드명(공백·대소문자 무시)을 받고, WBS코드는 WBS 입력 권한이 있을 때만 채운다.
  - 금액 붙여넣기에서 엑셀 회계 서식 0(`₩ -`), 유니코드 마이너스(`−`), 따옴표로 감싼 값, 폭 없는 문자를 정리해 읽는다.
  - 반영하지 못한 셀은 `3행 1월 매출("#N/A"): 숫자 아님`처럼 행·칸·원래 값·사유로 안내한다. 일반 보기 그리드는 원 단위·구분 기호 없는 표시를 유지하고 같은 붙여넣기 안내를 쓴다.
  - QA 스크립트 `bms-exact-won-check.mjs`·`bms-amount-display-check.cjs`의 억원 사례를 같은 금액의 원 사례로 바꾸고 붙여넣기 검사를 추가했다. 원가 화면 공용 틀 변경은 이미 반영돼 가져오지 않았다.
- 사업계획 등록 그리드(원천 호환)에 고객사 열을 계열구분과 국내/해외 사이에 추가했다. 선택 입력(최대 200자)이며 행마다 저장되고, 차수 추가·이월과 이월 계약 후보의 고객사를 그대로 보여 준다. 일반 보기 그리드는 열을 추가하지 않고 저장 시 기존 고객사를 유지한다. XLSX 일괄 등록 양식은 그대로이며 가져온 행의 고객사는 빈 값이다([임포트 문서](bms/planning/2026-12-07-business-plan-xlsx-import.md)).
- 사업계획 등록 저장 검증: 금액 칸 오류를 'N번째 금액 셀은 숫자로 입력해 주세요' 대신 칸 이름과 사유로 안내한다(예: `3행: 3월 매출: 숫자로 입력해 주세요.`, `2027년 외부원가: 값이 너무 큽니다.`). 억원 단위 환산 안내는 원 단위 전환(위 항목)으로 뺐다. 해석·저장 값과 붙여넣기는 그대로다.
- 사업계획대비실적(월별) 원천 호환 그리드: 앞쪽 고정 열(사업구분·계열구분·국내/해외·사업명·WBS코드)을 계획·실적·차이 세 줄에 걸쳐 한 칸으로 합친다(이전에는 계획 줄에만 값). 합계 묶음은 고정 열 다섯 칸을 '합계' 한 칸으로 합쳤다. 구분 열·금액 열·정렬·조회 조건과 확장 모드 화면은 그대로다.
- Admin 코드 관리 원천 호환 전체 목록에 인력등급(`labor_grade`)을 추가해 BMS 네 그룹을 함께 표시한다. 운영 이력에서 `labor_grade` 코드 변경을 고르면 다른 BMS 코드와 같이 BMS 업무 코드 설정으로 이동한다.

## 2026-12-17 — GitLab CRM 작업 BMS 통합 (BMS 화면: 영업기회·계약·단가·견적)

- 코드명 표시: 영업기회 상세의 수금조건, 계약 상세의 사업구분·계열/산업·수금조건, 계약청구실적 목록·입력 머리글의 사업구분, 계약서 생성 대상 영업기회 목록의 사업구분이 저장된 코드값 대신 코드명을 보여 준다(`useBmsCodeLabel`, 코드에 없는 이전 값은 그대로). 영업기회 수금조건 선택지는 공통코드를 쓰고, 예전 고정 목록은 코드 조회에 실패했을 때만 쓴다.
- 예상 계약일자·계약일자 입력: 영업기회 등록·수정(원천 양식은 국내/해외 다음, 작업공간 양식은 예상 시작 앞)에 '예상 계약일자 *', 계약 등록·수정에 '계약일자 *'를 `SsooField` 날짜 입력으로 추가했다. 비어 있으면 저장 전에 "예상 계약일자는 필수입니다." / "계약일자는 필수입니다."를 보여 주고, 저장 요청에 `expectedContractDate`/`contractDate`를 보낸다. 기존 자료는 다음 수정 저장 때 입력해야 한다. `scripts/verify-bms-source-form.mjs`가 저장 요청의 예상 계약일자를 확인한다.
- 인력등급 선택과 내부인력 단가: 영업기회·계약 라인의 '등급'을 `labor_grade` 코드 선택(`LaborGradeSelect`, 표 셀 컨트롤)으로 바꿨다. 목록에 없는 기존 등급 값은 그대로 보인다. BMS 업무 코드 관리에 '인력등급' 유형을 추가했다.
  - 새 화면 '내부인력 단가'(`/labor-unit-prices`, `SsooWorkspacePage`·`SsooDataGrid`): 사업연도 선택, 등급별 표준원가/SI판가 추가·수정(대화상자, 미저장 확인)·삭제(확인). 관리 권한이 없으면 조회 전용이다. 웹 프록시 `/api/bms/labor-unit-prices`, 탭 경로를 등록했다. 사이드바 메뉴 행(`common.cm_menu_m`)은 아직 없어 별도 등록이 필요하다.
  - 등급을 고르면 기준일(예상 계약일자/계약일자) 연도의 단가를 채운다(내부용역원가 단가←표준원가·매출단가←SI판가, 내부 용역매출 단가←SI판가). 단가가 없으면 안내만 보여 준다. 기준일이 없으면 라인 추가 전에 "예상 계약일자(계약일자)를 먼저 작성해야 합니다." 오류 안내를 띄운다.
  - 양식·그리드 목록(`2026-12-04-form-layout-inventory.json`, `2026-11-10-platform-grid-inventory.json`)에 새 화면을 등록했다. 상세: [기능 계약](bms/reference/labor-unit-price.md).
- 영업기회·계약 원본 양식 화면 정리:
  - 원가 행의 매출 연동이 매출 행을 만들므로 원가(예상원가/원가)를 매출(예상매출액/매출액)보다 먼저 보여 준다. 작업공간 양식의 순서는 그대로다.
  - 원가·매출 영역은 구분 세그먼트 탭(행 수 배지, 금액)으로 한 구분씩 보여 주고, 선택한 구분에 '행 추가'를 둔다. 내부·외부 용역원가 탭에서는 탭이 구분을 나누므로 '구분' 열을 숨긴다. 영업기회 조회 전용 화면은 탭 없이 모든 구분을 펼친다. 화면 폭(공용 1325px)은 그대로다.
  - 머리글의 '… 현황으로 돌아가기' 링크를 없애고 '취소' 버튼 이름을 '목록'으로 바꿨다. 미저장 변경 확인은 그대로다. 영업기회 양식을 열 수 없을 때만 돌아가기 링크를 남긴다.
  - 영업기회 저장·확정·확정취소·계약 회수·차수 추가·계약 전환·삭제, 견적 상태 저장·DMS 초안·산출을 수락하면 `bms-opportunities-changed` 창 이벤트를 보내, 열려 있는 다른 활성 영업기회 탭이 목록·현황을 다시 읽는다(비활성 탭은 기존대로 활성화될 때 다시 읽는다).
  - 계약 원본 양식의 새 구분별 입력표 2개를 그리드 목록(`2026-11-10-platform-grid-inventory.json`)에 등록했다.
- 견적서 회사 양식과 직인:
  - 영업기회 견적 미리보기·인쇄 창을 회사 견적서(見積書) 양식으로 바꿨다. '{고객사} 貴中', 번호 붙은 조건(제목·견적금액·지급조건·견적일자·유효기간·고객사명·계약기간), CI·주소·회사명·대표이사(직인)·담당 연락처, 8열 표(내용/구분/상세업무/등급/수량(M/M)/단가/견적금액/비고, 인건비·상품 구간, 같은 소속 비고 병합), 합계·Special DC·견적금액 행, 견적 메모(없으면 기본 유효기간·VAT 안내)를 담은 기타 사항 상자. 금액은 '원' 없이 숫자로, 견적일자는 YYYY-MM-DD로 보인다.
  - 저장소 참조로 된 CI·직인 이미지는 인증 요청으로 받아 data URL로 넣어 인쇄 창과 DMS 문서에도 보이게 한다. 직인 조회에 실패하면 CI와 같이 오류 안내를 보여 준다.
  - 견적 설정에 '직인' 패널(저장소 참조, 이미지 업로드, 안내)을, 원본 호환 회사 정보 화면에 '직인 이미지' 업로드를 추가했다. 업로드 후 저장해야 적용된다. 웹 프록시 `/api/bms/quote-seller-profile/seal`을 추가했다.
  - `scripts/verify-bms-quote-parity.mjs`의 미리보기 기대 문구를 새 양식으로, `scripts/verify-bms-launch-readiness.mjs`의 이미지 hydration·직인 프록시 확인을 바꿨다. 양식 목록의 견적 설정 `SsooFormGrid` 수를 3으로 갱신했다.
- 나머지 화면 코드명 표시: 사업계획대비실적(필터·원본 양식 표), 사업계획(요약 필터·조회 표, 편집 입력표는 그대로), 계약실적(필터·원본 양식 표·모바일 요약), 원가계획(필터·회계·지급 인계·원가 상세 표), 고객(목록·상세의 계열), 보고(필터·사업구분 집계 행)가 사업구분·계열구분을 저장된 코드값 대신 코드명으로 보여 준다(`useBmsCodeLabel`). 필터 선택값은 코드값 그대로다.

## 2026-12-17 — GitLab CRM 작업 BMS 통합 (서버·DB)

- 데모 시드 `62_bms_demo_org_units.sql`: 시드로 만든 데모 내부 사업 조직(SM·DEV·PM·ADMIN·SALES·AM)을 각자 BMS 사업부로 매핑한다. BMS 조직 범위 마이그레이션(12-11)은 실행 시점의 조직만 매핑하므로, 새로 시드한 DB(`pnpm db:setup`, BMS Ralph 격리 실행)에서는 사업부가 없어 BMS 등록이 막혔다. `apply_all_seeds.sql`·`db-seed.sh`에 59 다음으로 등록했고 실제 조직 입력 양식 경로에는 쓰지 않는다.
- BMS 사이드바 '내부인력 단가' 메뉴: Launch migration `20261217150000_bms_labor_unit_price_menu`와 시드 41이 `bms.labor-unit-price` 메뉴(`/labor-unit-prices`, 필요 권한 `bms.labor-unit-price.read`)를 '사업계획대비실적 Preview' 다음, '내부원가 등록' 앞(sort_order 20, 기존 메뉴 순서 변경 없음)에 추가한다.
- 생성 문서 갱신: `pnpm docs:openapi`(BMS 142 operations, 내부인력 단가·직인·조직 범위·사업계획 임포트 포함), `pnpm docs:db`(BMS 단가·조직 매핑·자료 공유 테이블). OpenAPI 생성기는 `apps/server/dist`를 읽으므로 Prisma client 생성·서버 빌드 뒤에 실행해야 한다.
- BMS 업무 코드 확정 목록: 수금조건 A~U(21), 사업구분 A AMS·SI SI/대내·SO SI/대외·M 유지보수·G 상품, 계열구분 A 전선계열·B 엠트론계열·Z 기타계열, 인력등급 초급·중급·고급·특2급·특1급.
  - Launch migration `20261217100000_bms_business_codes`가 저장된 사업구분·계열·수금조건 값을 먼저 코드값으로 바꾼다(예: SI 구축→SI, NET30→G, 목록 밖 계열→Z). 대응이 없는 사업구분·수금조건이 남으면 중단한다. 그 뒤 목록 밖 코드를 지운다. 이력 테이블의 기존 행은 고치지 않는다.
  - 시드 57은 원장 값 수집 대신 같은 목록을 넣고, 58은 데모 코드를 등록하지 않는다. 데모 전용 시드 59가 데모 거래 값을 바꾼다.
  - 서버: 원가계획 AMS 대상 판단을 코드값 `A`로, 계약서 변수 '사업구분'과 통합검색 요약은 코드명을 쓴다. `labor_grade` 코드를 BMS 소유로 분류했다.
  - `pnpm db:bms-transaction-reset`: BMS 거래 데이터 초기화(dry-run 기본, 대상 확인값 필요). BMS 조직 매핑은 남기고 자료별 실행 팀·공유는 거래와 함께 지운다.
- BMS 내부인력 단가(서버·DB): 사업연도·인력등급별 표준원가/SI판가(원/M·M).
  - Launch migration `20261217110000_bms_labor_unit_prices`가 `bms.bms_labor_unit_price_m`/`_h`, 이력 트리거(파일 `93_bms_labor_unit_price_h_trigger.sql`), 권한 `bms.labor-unit-price.read`(admin·manager·user·viewer)/`manage`(admin)를 만든다. 시드 18에도 같은 권한을 넣었다.
  - 서버 `/api/bms/labor-unit-prices`(GET `?year=`, POST, PUT, DELETE), 도메인 권한 feature `canReadLaborUnitPrice`/`canManageLaborUnitPrice`, 공용 타입 `BmsLaborUnitPrice*`. 웹 화면은 아직 없다. [기능 계약](bms/reference/labor-unit-price.md).
- BMS 예상 계약일자·계약일자(서버·DB): 내부인력 단가를 적용할 연도의 기준일.
  - Launch migration `20261217120000_bms_contract_dates`가 영업기회 `expected_contract_date`, 계약 `contract_date`(DATE)를 마스터·이력에 추가하고 두 이력 함수에 반영한다. 기존 자료는 비어 있다.
  - 영업기회·계약 등록·수정 API는 YYYY-MM-DD 날짜를 필수로 받는다. 기존 자료는 다음 수정 저장 때 입력해야 한다. 영업기회를 계약으로 전환하면 계약일자는 비어 있고, 영업기회 차수 추가는 예상 계약일자를 이어받는다.
  - 공용 타입 `BmsOpportunity.expectedContractDate`, `BmsContract.contractDate`와 각 upsert 요청 필드. 웹 입력란은 아직 없어 현재 BMS 웹의 등록·수정 저장은 이 필드를 보내기 전까지 400이 된다. `scripts/verify-bms-core-runtime.mjs` 요청에도 두 날짜를 넣었다.
- BMS 사업계획 행 고객사(서버·DB): 선택 입력, 최대 200자.
  - Launch migration `20261217130000_bms_business_plan_customer_name`이 `bms.bms_business_plan_line_d.customer_name`(기본 빈 값)을 추가한다.
  - 사업계획 행 API 요청·응답에 `customerName`을 넣고, 차수 추가·이월 시 복사하고, 이월 계약 후보 행에는 계약의 고객사를 채운다. XLSX 일괄 등록 양식은 바꾸지 않았고 가져온 행의 고객사는 빈 값이다. 웹 입력 열은 아직 없다.
- BMS 견적서 공급자 직인(서버·DB): CI 이미지와 같은 방식으로 직인 이미지를 저장한다.
  - Launch migration `20261217140000_bms_quote_seller_seal`이 `seal_storage_ref`를 견적 공급자 마스터·이력에 추가하고 이력 함수에 반영한다. 기존 공급자 정보는 직인이 비어 있다.
  - 서버 `GET/POST /api/bms/quote-seller-profile/seal`(조회 권한 `canReadQuoteSettings`, 업로드 `canManageQuoteSettings`, PNG·JPEG·GIF·WEBP 5MB, DMS 저장 경로 `bms/company-seal`), 공급자 정보 저장의 `sealStorageRef`. CI 조회·업로드는 같은 검증 함수를 공유하도록 정리했고 동작은 그대로다. 견적서 양식·직인 업로드 화면은 아직 없다.
- 개발 도구: 연결된 작업 트리(git worktree)에서 커밋하면 pre-commit의 `scripts/repository-worktree-identity.mjs --self-test`가 훅이 넘긴 저장소 변수(GIT_DIR, GIT_INDEX_FILE)를 그대로 써서 임시 저장소 대신 작업 중인 저장소에 "self-test baseline" 커밋을 만들던 문제를 고쳤다. git 호출에서 저장소 위치 변수를 빼고 지정한 경로 기준으로 동작한다.

## 2026-12-17 — BMS 조직 범위 1단계 실행본 반영

- 로컬 실제 DB에 launch migration `20261211120000_bms_organization_scope`를 적용했다. 적용 전 백업은 복원 리허설에서 237개 테이블 지문이 같았다.
- 서버·BMS·Admin을 교체했다(release `bmsscope-20261217`). PMS·DMS·SNS는 그대로다.
- 서버 컨테이너 레이어에 있던 DMS 협업 상태 파일은 새 서버로 그대로 옮겼다.
- 교체 전·후 화면(PC·390px) 비교:
  - BMS 설정의 조직 매핑과 영업기회 등록의 실행 팀이 생겼다.
  - 사업계획·원가 첫 조회에 사업부 조건이 붙는다.
  - Admin 소속 변경에서 직책을 고를 수 있다.
- 상세는 [설계](bms/planning/2026-12-11-organization-scope-design.md)의 "1단계 실행본 반영".

## 2026-12-11 — BMS 조직 범위 1단계: 화면·직책 선택·입력 양식 v3와 격리 검증

- BMS
  - 등록 화면에 사업부 선택(여러 사업부를 쓸 수 있을 때)과 실행 팀 입력을 추가했다.
  - 영업기회·계약 상세에 자료 공유 영역(실행 팀 변경, 참여 조직/할당 직원 조회·수정 공유, 해제)을 추가했다.
  - BMS 설정에 조직 매핑을 추가했다.
- Admin: 소속의 "조직 내 직책"을 `ORG_DUTY` 목록에서 고른다. 서버도 새 값이나 바뀐 값을 검증한다. 목록에 없는 기존 값은 그대로 둔다.
- 조직·계정 입력 양식 v3(`SSOO-ORG-ACCOUNT-3`): 조직 "BMS 사업부 키", 계정 "직책"을 추가했다. v2 입력도 받는다.
- 수정
  - 자료별 권한 판정은 그 자료에 닿은 소속 조직의 승인으로 한다. 이전에는 팀·상위 조직 소속자의 조회·수정이 막혔다(격리 통합 확인에서 발견).
  - 사업부 자신은 실행 팀 후보가 아니다.
- 검증
  - 서버 시험 1298건과 이후 추가 시험 통과. 변환기 시험 10건 통과. BMS·Admin 형식 검사·린트 통과.
  - 격리 사본에서 계정 9종·공유 단계별 통합 확인 6건을 통과했고, PC·390px 화면을 확인했다.
  - 공용 폼 인벤토리에 `RecordAccessPanel`(일반 폼, 그리드 2)을 분류해 기록했다(`2026-12-04-form-layout-inventory.json`).
  - 표·그리드 원장에 BMS 조직 매핑 그리드(`bms-organization-units`)를 분류해 기록했다(`2026-11-10-platform-grid-inventory.json`). 화면에서 저장하는 흐름은 검수하지 않았다.
  - 실행본·실제 DB에는 반영하지 않았다.
- 상세는 [설계](bms/planning/2026-12-11-organization-scope-design.md)와 [조직·계정 데이터 안내](common/guides/org-account-data.md).

## 2026-12-11 — BMS 조직 범위 1단계: 서버·DB

- BMS 조직 매핑과 자료별 공유 테이블(이력 포함), 직책 코드 `ORG_DUTY/AM`을 추가했다(launch migration `20261211120000_bms_organization_scope`).
- BMS 조회·작성 범위를 승인된 설계로 바꿨다.
  - 팀원은 실행 팀이 본인 팀인 영업기회·계약을 다룬다. 사업부 단위 자료와 고객은 조회한다.
  - AM·조직장은 사업부 전체를 다룬다. 상위 조직장은 하위 사업부를 조회만 한다.
  - 참여 조직의 AM과 할당 직원은 공유받은 수준(조회/수정)으로 다룬다.
- 배포 호환: 이전 BMS 승인 조직과 자료 소유 조직은 자기 자신을 사업부로 매핑한다.
- 실행 팀·공유·조직 매핑·사업부 선택 API를 추가했다. 화면과 입력 양식 v3는 이어서 반영한다.
- 검증
  - 서버 전체 시험(154 묶음, 1296건 통과).
  - 격리 DB(dev 복원)에서 마이그레이션 적용, `db:runtime:verify`(31 마이그레이션, 트리거 95, 차이 0), `db:baseline:verify` 통과.
  - 실제 DB에는 반영하지 않았다.
- 상세는 [설계](bms/planning/2026-12-11-organization-scope-design.md).

## 2026-12-11 — BMS 조직 매핑·직책 기반 조회 범위 설계안 (구현 전)

- 사용자 결정을 반영한 설계안을 작성했다. 조직별로 BMS 사업부를 명시해 매핑한다. AM·조직장은 사업부 전체를, 팀원은 본인 팀과 목표를 보고, 본부장·대표는 조회만 한다.
- 업무 권한 신청·허용은 기존 권한 예외와 신청 흐름을 재사용한다. 승인자는 플랫폼 관리자와 대상·상위 조직의 조직장이다.
- 같은 날 정정:
  - 소유는 사업부로 유지하고, 팀은 영업기회·계약의 실행 팀이다.
  - 자료별 공유는 PMS 멤버 패턴을 따른다. 참여 조직은 그 조직의 AM만, 할당 직원은 본인만 본다.
  - 매출 배분만 3단계로 남겼다.
- 승인 전이며 코드는 바꾸지 않았다. 상세는 [설계안](bms/planning/2026-12-11-organization-scope-design.md).

## 2026-12-11 — 조직·계정 양식 v2: 조직코드는 DB 발급

- 양식의 "조직코드" 열을 "조직 키"로 바꿨다(엑셀·텍스트판, 버전 `SSOO-ORG-ACCOUNT-2`).
  - 영구 조직코드는 기존 설계대로 DB가 `ORG-000001`부터 발급한다.
  - 양식 키는 비공개 연계 키 `source_code`로만 저장한다.
  - 데모 조직 키(`SM` 등)는 거절한다.
- 조직 갱신과 신규 등록을 분리했다.
  - 격리 사본 검증 중, upsert가 재실행마다 시퀀스 번호를 소비하는 것을 발견했다(6→12).
  - 분리 후 재실행에서 시퀀스는 6에 머물렀고, 이력 증가는 0이다.
  - 실제 DB에는 반영하지 않았다.
- 보안 정책상 WSL 경로에 저장할 수 없어, 편집 위치를 `C:\dev\ssoo-org-accounts-input`으로 옮겼다. 상세는 [실제 조직·계정 데이터 반영](common/guides/org-account-data.md).

## 2026-12-11 — 조직·계정 입력 양식 텍스트판(CSV 폴더)

- 오피스가 없는 PC에서도 채울 수 있도록 같은 양식의 텍스트판 `packages/database/prisma/seeds/input/org-accounts-csv/`를 추가했다. 구성은 `안내.md`·`조직.csv`·`직위.csv`·`계정.csv`(UTF-8)와 `작성예시/`이다.
- `pnpm db:org-accounts`가 엑셀 파일과 폴더를 모두 받고, 같은 규칙으로 검증한다. 겸직 조직 구분자로 `;`도 받는다.
- 시험 8건이 모두 통과했다. 텍스트판과 엑셀은 같은 행에서 결과가 같고, 커밋한 작성예시는 유효한 입력이다. 인코딩·따옴표·파일 누락·버전 오류도 확인했다. 실제 데이터는 아직 반영하지 않았다.

## 2026-12-11 — 실제 조직·계정 입력 양식과 데이터 SQL 변환기 (반영 전)

- 입력 양식 `packages/database/prisma/seeds/input/org-accounts-input-template.xlsx`(조직·직위·계정)과 변환기 `apps/server/scripts/org-accounts-seed.mjs`(`pnpm db:org-accounts`)를 추가했다. 변환기는 행 단위로 검증하고(중복·상위 코드·순환·내부/외부·관리자 존재 등) 한 트랜잭션의 데이터 SQL을 만든다. 같은 양식으로 다시 실행하면 바뀌는 것이 없다. 비밀번호는 쓰지 않는다. 커밋 전에 관리자 존재와 주 소속 1개를 확인한다.
- 데모 계정 9개·데모 내부 조직 6개를 비활성화하는 `61_demo_accounts_deactivate.sql`을 추가했다(삭제 없음). `admin`/`ADMIN`, 관리 화면에서 만든 `test.id`, 고객사는 결정 전까지 제외했다. 두 SQL은 새 DB 구성(시드 목록)에 넣지 않았다.
- 격리 PostgreSQL 사본에서 가상 예시 데이터로 두 SQL을 각 2회 반영했다(2회째 변화 0). 실제 서비스로 승인·플랫폼 관리자·BMS 사업부를 확인했고, 관리자가 없어지는 변형은 전부 되돌려졌다. 실제 DB에는 반영하지 않았다. 절차와 결정 항목은 [실제 조직·계정 데이터 반영](common/guides/org-account-data.md).

## 2026-12-11 — BMS 사업계획 임포트 실제 DB 동시성·롤백 검증 (격리 사본)

- 개발 DB를 읽기 전용으로 덤프해 임시 PostgreSQL(tmpfs, 로컬 전용 포트)에 복원하고 사업계획 임포트 서비스를 직접 호출했다. 빈 계획 하나에 같은 파일을 3건 동시에 임포트한 3회 모두 1건만 등록됐다(라인 9, 연도별 합계 정확). 라인 4개를 쓴 뒤 다음 쓰기를 실패시키면 라인·원장 합계·이력이 실패 전과 같고, 실패 주입을 제거하면 재임포트가 정상 등록된다. 공유 DB 쓰기는 없었고 임시 DB는 삭제했다. 상세는 [사업계획 엑셀 임포트](bms/planning/2026-12-07-business-plan-xlsx-import.md).

## 2026-12-11 — BMS 사업계획·원가 첫 조회에 기본 사업부 반영 (실행본 미반영)

- 사업계획 등록·사업계획·원가/AMS 화면은 사업부 칸에 로그인 계정의 사업부를 보여 주면서도 첫 조회는 사업부 없이(전체 조직) 보냈고, `조회`를 눌러야 맞춰졌다. 이제 경로에 사업부가 없으면 기본 사업부 확인까지 첫 조회를 미루고 경로에 넣어 조회한다(`BusinessOrganizationField.tsx`의 `useBmsDivisionQueryDefault`). 사업부를 확인할 수 없으면 이전처럼 조회하고 기존 오류·재시도 표시를 유지한다.
- 로컬 BMS 빌드(3011, 브라우저 origin 3001 유지, 쓰기 차단)에서 4개 진입 모두 무범위 요청 0건이다. 같은 검사에서 교체 전 실행본은 10건이었다. 명시 사업부 경로는 그대로이고, 탭 중복·화면 오류는 없으며 정상 로그아웃했다. web-bms 타입·린트를 통과했다. 실행본에는 아직 반영하지 않았다.

## 2026-12-11 — BMS 사업계획 표준 엑셀 임포트 실행본 반영 (서버+BMS)

- Docker 디스크만 압축해 C: 여유를 13.8GiB에서 39.8GiB로 확보했다(Docker VHDX 94.6GB→65.3GB, Ubuntu 유지, 컨테이너 36개·실행 19개 복원, health 200). 압축 전 미사용 빌드 캐시 32GB를 정리했다.
- 사업계획 표준 양식 받기·파일 검증(저장 안 함)·원자적 임포트 API와 BMS 화면·프록시, 사업계획 그리드 원 단위 정확 계산을 서버·BMS 실행본에 반영했다. 다른 4웹과 DB는 그대로다(db-init·마이그레이션 없음). 이전 서버·BMS는 정지 보존했으며, 이전 서버는 마운트가 있어 자동 만료 대상에서 제외했다.
- 실제 실행본에서 BMS 사업계획 화면(1280/390)이 교체 전과 같고 오류가 없다. 새 경로는 없는 계획 ID에 대해 교체 전에는 웹 404였고, 교체 후에는 서버의 "계획 없음" 응답(404)을 받는다. 서버 교체에 따른 5앱 공용 화면 회귀 65개 값은 교체 전과 같다(같은 글꼴 조건). 이어서 사용자 승인 테스트 데이터로 실제 임포트 흐름을 검수했다.
  - 빈 2026년 계획을 만들었고, 양식은 대상 계획에 바인딩됐다.
  - 국내외 값 오류와 수식 셀은 거절되고 저장되지 않았다. 파일 검증은 저장하지 않으며 390px에서도 넘침이 없다.
  - 3행이 등록되고 연도별 합계가 원 단위로 정확히 맞았다. 두 번째 임포트는 거절됐다.
  - 검수 후 `최신 차수 삭제`로 정리해 사업계획 원장·라인은 0이다.
- 동결본 서버 빌드 1차는 동결본에 `.env`가 없어 CA 경로가 빠졌고, 사내 TLS 중계 때문에 xlsx 패키지 다운로드가 실패했다. 원본 `.env`와 같은 공개 CA 경로만 넘겨 다시 빌드했다(검증 우회 없음).

## 2026-12-11 — 공용 화면 크기 관찰 수정 5웹 실행본 반영

- 목록·페이지 템플릿·헤더 사용자 메뉴·알림 패널 관찰 콜백 수정을 Admin·BMS·PMS·DMS·SNS 실행본에 반영했다(서버·DB 유지, 현재+이전 3개 보존). 실제 실행본에서 5앱 목록 카드/표 전환·페이지 템플릿 영역·사용자 메뉴·알림 패널 위치 65개 값이 교체 전과 같고, 탭바 판정·폭 25개가 교체 전과 같으며(같은 글꼴 조건), PMS 수행 목록→상세→복귀 오류는 일반 0/10·trace 0/3이다. 오류·토스트 0, 정상 로그아웃.
- 교체 전 동결본 검사가 C: 여유 공간 부족(21.8GiB, 시작 기준 28GiB)으로 시작 전에 멈췄다. 사용자 지시로 Windows 사용자 임시 폴더의 Visual Studio 설치 다운로드 캐시 2개(8.3GB, 설치 프로그램 미실행)만 지워 29.7GiB를 확보한 뒤 진행했다. 교체 후 C: 여유는 약 15GiB다.

## 2026-12-10 — 공용 화면 크기 관찰 4곳 같은 방식으로 정리

- 탭바와 같은 위험(크기 관찰 전달 중 React 상태 변경)이 남아 있던 공용 목록(`data-grid/grid.tsx`), 페이지 템플릿(`content-page-template.tsx`), 헤더 사용자 메뉴 폭(`header.tsx`), 헤더 알림 패널 위치(`header-notification-center.tsx`)의 관찰 콜백을 다음 frame으로 미뤘다. 첫 측정은 그대로 즉시 수행한다. 스크롤 위치만 바꾸는 `view-tabs.tsx`·PMS `CodeManagementPage.tsx`는 React 상태를 바꾸지 않아 대상에서 뺐다.
- 회귀 검사 `scripts/verify-observer-state-delivery.test.mjs`를 `verify:ssoo-frame`에 연결했다(수정 전 0/8, 수정 후 8/8). 로컬 PMS 빌드에서 수행 목록→상세→복귀 오류 0/10, 목록 카드/표 전환·사용자 메뉴 위치·알림 패널 위치(헤더 60↔104px 변화 포함)·설정 색인 숨김 11개 값이 현재 실행본과 같고 오류 0이다. 실행본에는 아직 반영하지 않았다.
- 탭바 1차 교체에서 남은 정지 후보 컨테이너 5개를 사용자 승인으로 삭제했다(실행 잠금 안, 정지 확인 후, 이미지 공유로 이미지 삭제 없음, 검사 정보 보존).

## 2026-12-10 — 탭바 수정 5웹 실행본 반영과 롤백 정리 차단 보정

- 공용 탭바 관찰 콜백 지연 수정을 Admin·BMS·PMS·DMS·SNS 실행본에 반영했다(서버·DB 유지, 현재+이전 3개 보존). 실제 실행본에서 PMS 수행 목록→상세→복귀 오류 알림은 일반 0/10·trace 0/3이고, 5앱 탭바 스크롤 버튼·active 노출·화면 크기 왕복·탭 전환 판정이 교체 전 기준선과 같다. 상세는 [검수 대장](common/explanation/architecture/2026-12-04-form-layout-standardization.md).
- 공용 탭바 수정본 5웹 교체가 보존 기간을 넘긴 웹 롤백 정리에서 "Rollback container changed"로 거부되어 전체 자동 롤백됐다(기존 5웹·서버 정상, 삭제 0건). 원인은 WSL/Docker 재부팅 후 엔진이 설정하지 않은 `HostConfig.Dns`·`DnsOptions`·`DnsSearch`를 `null`에서 `[]`로 다시 보고해 등록 지문과 달라진 것이다. 어긋난 6개 롤백 모두 이 세 값만 되돌리면 기록 지문과 일치함을 실측했다.
- 정리 검사는 이 빈 DNS 값의 `null`↔`[]` 표현 차이만 같은 설정으로 인정하고, DNS 값 추가·키 변경·다른 필드 변경은 계속 실패·보존한다. 회귀 검사를 추가했다(수정 전 실패, 저장공간 회귀 82개 통과). 상세는 [저장 공간 유지보수](common/guides/storage-maintenance.md).

## 2026-12-09 — PMS 상세 전환 오류 원인 수정과 BMS 운영 카드 검수 (Claude 재개)

- PMS 수행 목록에서 상세를 열 때 상단을 가리던 `ResizeObserver loop completed with undelivered notifications` 오류 알림의 원인을 확정했다. 5개 앱 공용 탭바의 크기 관찰 콜백이 상태를 바로 바꾸면서 대기 중이던 상세 화면 렌더가 관찰 전달 중에 커밋되는 경로였다. 콜백 처리를 다음 frame으로 미루고 탭 스크롤 버튼·active 탭 노출 동작은 유지했다. 같은 빌드 경로에서 수정 전 재현(trace 6/6, 일반 3/10)이 수정 후 0건이 됐고 회귀 검사 `scripts/verify-tabbar-resize-delivery.test.mjs`를 추가했다. 실행본 반영은 별도 승인 대상이다.
- BMS 운영 코드 6개·공용 경계 6개 카드의 마지막 설명까지 실제 휠로 도달해 모두 읽었다. 업무 쓰기 없이 정상 로그아웃했다. 상세는 [검수 대장](common/explanation/architecture/2026-12-04-form-layout-standardization.md)과 [공통 프레임 계약](common/explanation/architecture/ssoo-frame-system.md)에 기록했다.

## 2026-12-09 — 재부팅 후 폼·목록 후속 검수 재개

- WSL 재부팅 후 기존 실행본과 배포 보존 상태를 확인하고 누적 변경을 로컬 checkpoint로 보존했다.
- BMS 계약현황·계약청구실적의 빈 상태와 하단 요약에 접근할 수 있도록 기존 본문 스크롤을 연결했다. 후보 플랫폼 검사 통과 후 BMS만 교체하고 실제 빈 목록8조합·검색조건 유지와 지정 연결 동선을 검수했다. 운영 카드12개의 긴설명 전수 읽기는 남아 있다.
- Admin·DMS·SNS의 지정 범위 검수와 PMS 자식 선택/프로젝트 상세·복귀를 보강했다. PMS 수행 상세의 ResizeObserver 오류 알림은 독립4세션에서 재현했으나 원인 관찰자를 아직 확정하지 못해 사용성 완료를 보류한다. 사용률95%에서 정상 브라우저 정리 후 Claude 인계로 전환했다. 실제 빈 데이터·표시 주입·업무 저장 미검증은 [검수 대장](common/explanation/architecture/2026-12-04-form-layout-standardization.md)에 구분한다.

## 2026-12-09 — 로컬 배포 보존 이력 연결

- 별도 컨테이너 교체 경로도 검증된 7개 서비스의 현재·직전 조합을 공용 보존 이력에 등록하도록 `storage:docker:record-release`를 추가했다. 등록 자체는 삭제하지 않으며 동일 조합 재등록은 중복 버전으로 세지 않는다.
- 현재+이전 3개 밖의 명시 등록된 웹 롤백만 설정·중지 상태·마운트·파일 변경을 다시 확인해 정리한다. 구 빌드 태그와 롤백 별칭도 함께 관리하며 미등록·데이터 보유 컨테이너와 볼륨·실패 증거는 보존한다. 상세 절차는 [저장 공간 유지보수](common/guides/storage-maintenance.md)를 따른다.
- 실제 5웹 교체 후 같은 잠금 안에서 등록·정리를 실행해 보존 이력 4개를 확인했다. 이미지 수는 54→47개, 이미지 사용량은 22.27→18.56GB이며 컨테이너 35개/실행 19개와 기존 서버·복원본을 유지했다. 저장공간 회귀 78개와 플랫폼 검증은 통과했다. 후속 UI 검수는 별도이며 전수 완료를 뜻하지 않는다.

## 2026-12-04 — 일반 폼·조회·선택 공용 조립 (검수 진행 중)

- 2026-12-04 폼·검색 공용 이관: PMS 중복 검색 renderer를 공용 DataWorkspace로 위임해 현행 43개 header/sidebar 및 화면 내부 검색 구현을 정본 대장과 맞췄다. 기존 검색 키·값·Enter와 호출 화면은 유지하며, 소스 이관과 실행본 검수는 구분한다.
- 일반 화면과 팝업의 컨테이너 기준 열/span·필드 기준선, readonly 선택값과 펼침, 기존 DataGrid 후보 조립을 공용으로 연결한다. 업무 처리·권한·초안과 전문 편집 기능은 담당 모듈이 유지한다.
- 소스 적용과 실제 5앱 실행본/사용성 검수는 [폼 공용 계약](common/explanation/architecture/2026-12-04-form-layout-standardization.md)에서 구분한다. 구현 중 상태이며 전체 완료 기록이 아니다.

## 2026-12-03 — 상위 범위부터 연결하는 조직 선택

- 조직 범위를 먼저 선택하고 같은 범위의 상위 조직 후보·조회 키·페이지·저장 검증으로 연결한다. 범위 변경으로 부모 연결을 해제할 때 확인/취소를 제공하고, 목록의 범위 조건도 신규 입력 문맥으로 전달한다.
- 명시한 범위와 부모 범위의 불일치를 서버에서 거부하며 기존 생략 입력·온보딩 호환과 하위 범위 전파는 보존한다. 후보 조회의 범위는 필수 조건이다.
- 상위 범위→하위 대상 연계를 전역 개발 기준과 Codex/Claude 미러에 동기화했다. [조직 계약](common/explanation/architecture/2026-12-02-organization-hierarchy.md)의 현재 구현과 과거 검수 기록을 구분하며 다른 도메인 대표 조사는 별도 후속이다.

## 2026-12-03 — 상위 조직 관계 표시 정정

- 조직 편집의 상위 조직 값과 목록 열에서 부모 부재를 `없음`으로 표시하고, `상위 조직 해제`로 선택 해제 동작을 명시했다. 부모 이름 미확인은 부재와 구별하며, 기존 부모 선택·범위 상속·저장/취소 처리는 유지한다.
- 회사·팀에 고정 계층이 있는 것으로 읽히던 화면 설명을 현재 조직 유형·계층 계약에 맞췄다. 코드 반영과 실행본 검수 근거는 `output/checkpoints/organization-parent-label-20261203/`에 별도로 기록한다.

## 2026-12-03 — 팝업 구조와 선택 환경 공용화

- 정상 실행본에서 확인한 DMS 이미지/확인창 초점 복귀와 PMS 고객사 조회의 미허용 조건을 보완했다. 고객사·기준정보 요청 계약 회귀를 플랫폼/PMS push 검사에 연결하고 새 실행본에서 원초점 복귀와 실제 고객GET200을 확인했다.
- 저장공간·WSL 복구 후 동결 입력2,613개의 관리형 순차5웹 빌드와 정상 실행본의 앱별 지정 회귀를 완료했다. 이전5웹/서버·DB를 보존하며 실제 대상 부재, 주입 검수, 네트워크 취소·준비 실패 및 미검증 범위를 [검수 대장](common/explanation/architecture/2026-12-03-popup-standardization.md)에 분리했다.

- 5개 앱과 공용 권한/설정 팝업의 제목·본문·결과·주 작업을 공용 조립으로 이관하고 목적별 폭/가용 높이·스크롤·초점 복귀 기준을 통일한다. 업무 처리와 권한·초안·실패 복구는 각 담당 모듈이 유지한다.
- 검색 결과와 현재 선택 요약을 분리하고 앱별 중복 검색을 공용 개체 검색 조립으로 모아 현행 44개 header/sidebar/화면 검색 inventory로 맞춘다. 검색 Enter와 업무 제출을 구분하며 명시 검색·지우기·페이지·오류 복구를 재사용한다.
- 팝업 외형의 지역 재정의/raw 소비를 root 및 5개 앱 build에서 검사한다. [설계·앱별 검수 대장](common/explanation/architecture/2026-12-03-popup-standardization.md)에 소스 인수와 실제 화면·최종 런타임 검증 상태를 구분한다.

## 2026-12-02 — 상위 조직 검색 선택

- Admin 상위 조직 선택을 이름·코드 서버 검색과 20개 단위 페이지 선택으로 변경. 동명 조직의 경로·범위·코드를 함께 표시하고 기존 선택을 검색 결과와 분리해 보존한다.
- 관리자 후보 API는 자기 자신/하위·비활성·임시 조직 제외 및 검색/페이지 검증을 수행한다. 저장 시 기존 서버의 활성·순환·범위 재판정은 유지한다.
- 검색 입력 inventory 50개로 동기화. 기존 조직 현황 전체 목록 API의 대규모 페이지화는 별도 범위다.


### 2026-12-02 조직 영구 코드 자동 발급

- 신규 조직에 유형/상위 조직과 무관한 `ORG-000001` 형식의 코드를 DB에서 발급하고 변경을 차단합니다. 기존 코드/ID는 유지하고 인사·고객 연계 별칭을 분리합니다.
- 조직 등록의 코드/중복 분류 입력을 제거하고 생성 후 코드를 표시합니다. 가입 승인·연계 생성도 같은 채번을 사용합니다.

## 2026-12-02 — 조직 유형·범위 상속 정리

- 조직 유형을 회사·본부·사업부·팀으로 통일하고 내부·외부는 범위로 분리했다. 상위 선택 시 범위를 상속하며, 조직 이동·최상위 범위 변경은 비활성 하위 조직까지 같은 트랜잭션으로 반영한다.
- 기존 ID·소속·역사를 보존하는 마이그레이션과 사용자/온보딩/PMS 호환 경로를 정리했다. [조직 계층 계약과 검수 범위](common/explanation/architecture/2026-12-02-organization-hierarchy.md)에 개발 검증과 운영 적용을 구분한다.

## 2026-11-30 — UX 작업 복구와 통합 API 명세 준비

- 기존 네 담당 작업과 QA 자산을 보존해 복구하고 BMS49 검수를 재개했다. 소유 후보의 검수와 최신 공용 후속·최종 실행본 인수는 [공용 UX 대장](common/explanation/architecture/2026-11-26-pms-bms-sns-ux-rollout.md)에서 구분한다.
- 최신 서버를 컴파일해 다섯 도메인 OpenAPI/HTML을 재생성했다. PMS 수정 PATCH2개와 BMS 담당자 조회 GET5개를 포함한561작업의 생성 inventory와 정적 계약이 일치하고 서버 입력852파일 전후 차이는0이다. 실제 DB 연결이나 실행본 교체 없이 수행했으며 최종 플랫폼 검사·실행 API 명세 대조·5웹 회귀는 아직 남아 있다.
- PMS 종료조건 정렬값의 명세를 기존 정수 validator와 일치하도록 Swagger 메타데이터1곳만 보완했다. 별도 재컴파일·생성 검사에서 `integer/minimum: 0`과 다른 도메인 불변을 확인했다. 기존 후보 동결 지문과 후속 지문은 분리 보존한다.

## 2026-11-27 — 설정 화면의 결과·복구 슬롯

- `SsooSettingsPage`에 선택적 `headerSlot`을 추가해 본문 스크롤 밖에서 작업 결과와 복구 동선을 연결할 수 있게 했다. 기존 본문 슬롯과 업무 처리 소유는 유지한다. BMS 회사정보·견적 설정의 실제 실패 안내 가림을 근거로 했으며, 후보 실화면과 최종 5웹 통합 검수는 [공용 UX 대장](common/explanation/architecture/2026-11-26-pms-bms-sns-ux-rollout.md)에서 별도 관리한다.

## 2026-11-27 — BMS 담당자 후보 입력 등록

- 고객·활동 담당자 검색 `CustomerOwnerField.tsx` 1개를 추가해 50개 header/sidebar/화면 검색 inventory를 등록했다. entity-lookup/id/name/업무별 ariaLabel 및 Codex/GitHub/정본 문서 수를 함께 맞췄다. 공용 원자 변경은 없으며 신규 담당자 조회·선택의 실제 후보 검수는 아직 진행 중이다.

## 2026-11-26 — 사업관리 시스템 BMS·SSOOT Business 이관

- 제품 정체성을 문서·코드·Prisma/DB 구조·API·빌드/실행 구성과 실제 화면에 반영했다. 영업 업무·기존 업무 ID·문서 원본·과거 이력은 보존하고 구 API/링크/환경변수/브라우저 설정 호환을 유지했다.
- 최신 공통 변경을 병합하고 신규 migration1개로 DB27→28 전환,234표·192725행 비교 차이0을 확인했다. 로컬 서버/5웹 반영 후 실제73상태·146캡처·14연결·API6쌍을 검수했다. [최종 인수 결과](bms/planning/2026-11-26-final-integration.md)에 격리 QA와 실제 검수의 범위·한계를 구분한다.

## 2026-11-25 — 공통 메뉴·코드 API 문서 속성 보완

- 메뉴 생성·수정·활성·즐겨찾기·역할 연결 및 코드 변경 DTO의 Swagger 속성을 추가했다. 기존 validator, 권한 판정과 변경 처리 계약은 유지했다.
- BMS 격리 후보에서 서버 빌드, OpenAPI 554작업의 실제 등록 목록 일치와 정적 문서 계약을 확인했다. 공통 DTO 보완만 공유 소스에 반영했으며 BMS 전체 이관·실행본 반영 완료를 뜻하지 않는다.

## 2026-11-25 — 공통 탭 목록 버튼 문구 간소화

- 사용자 승인으로 목록 버튼의 상시 글자를 제거하고 목록 아이콘·개수·펼침 표시만 남겼다. `탭 목록` 툴팁과 개수를 포함한 접근성 이름은 공용 컴포넌트에서 유지한다.
- 5앱 빌드·반영과 실제 desktop/mobile 버튼·목록 접근 검수를 완료했다. 결과는 [탭 작업 기록](common/explanation/architecture/2026-11-24-shared-tab-tools.md)에 별도로 기록했다.

## 2026-11-24 — 공통 탭 사용성 재작업

- 사용자 실화면 피드백에 따라 작은 텍스트 진입과 큰 관리창 중심 UI의 사용성 인수를 다시 열었다. 탭 목록을 명확한 버튼과 바로 아래 검색 목록으로 제공하고, 대상 탭의 펼침/오른쪽 클릭 메뉴에서 고정·새로고침·정리를 수행하도록 공용부를 수정했다.
- 기존 기능 검수와 구분해 [재작업 시나리오·진행 기록](common/explanation/architecture/2026-11-24-shared-tab-tools.md)에 닫힌 탭 바·모바일·키보드·대상 정확성과 5앱 회귀를 기록했다. 5개 실제 실행본의 18개 흐름과 안정된 화면 캡처를 확인했으며, 이전 이미지와 서버/DB를 보존했다.

## 2026-11-24 — 공통 탭 작업 도구

- 열린 화면 검색·대상 표시, 일괄 정리, 고정, 최근 닫은 화면, 키보드 전환/정렬, 현재 화면 새로고침을 공용 탭 계약으로 보완했다. 앱은 업무 정보와 데이터 갱신만 연결한다.
- 설정 이동 시 최근 기록 유실과 DMS 새 초안의 임시 경로 잠금 충돌을 보완했다. 최신 통합 실행본 5앱의 탭·모바일·기록·DMS 입력 보호 18개 흐름, preflight 및 플랫폼 guard를 통과했다.
- [시나리오·구현·검수 기록](common/explanation/architecture/2026-11-24-shared-tab-tools.md)에 실제 5앱 확인 결과와 미검증 범위를 기록한다.

## 2026-11-24 — SNS 공용 정비

- web-shell 활동 레이아웃·초안 보호·모바일 이동 계약과 web-auth 개인 프로필의 게시물 상세·기술/경력 편집을 보완했다.
- SNS 게시판·게시물·저장·개별 공유의 처리 소유를 유지했다. [구현·인수 범위](sns/planning/2026-11-24-maintenance.md)에서 검증 상태를 관리한다.

## 2026-11-24 — 공용 검색 입력의 늦은 자동완성 값 유입 차단

- 초기 1초 검사 이후 포커스 밖에서 입력 이벤트 없이 주입되는 자동완성을 재현하고, 공용 검색 입력에 native autofill animation 신호·문서 공용 클릭/이동 observer·Enter 직전 재검사를 추가했다.
- 화면 밖 클릭/이동은 입력 의도로 취급하지 않는다. 입력 내용·앱 이름 예외 없이 기존 소유값/실제 입력 의도 기준을 보존하고, observer 공유·빈도 제한·해제 및 5앱 header/sidebar 지연 주입 회귀를 추가했다.
- 검증: 수정 전 실행본의 늦은 주입 실패를 확인했고, 수정 이미지의 Admin header/sidebar에서 무이벤트 native 상태 변경·외부 hover·외부 click·Enter 직전 복구 8건과 직접 입력 보존을 확인했다. 공용 패키지, 5앱 Docker build, 최종 preflight/platform guard를 통과했다. 통합 E2E는 제한시간 내 완료하지 못했으며 전체 통과로 보고하지 않는다.
- 실행 반영 시 별도 작업 중인 메뉴 공용화까지 포함되어 `/api/navigation/admin/my` 404를 확인했다. 서버/DB 범위를 임의로 확대하지 않고 5개 웹 실행본을 직전 정상 이미지(`3835d462a812ffeb1c4f52e8`)로 복원했으므로 현재 실행본에는 이 수정이 적용되지 않았다. 메뉴 변경과 서버/DB의 호환 배포가 선행되어야 한다. 증거는 `output/playwright/late-autofill/`에 보존했다.

## 2026-11-23 — 공용 헤더 검색창 자동완성 표시 보완

- 5앱 공용 `SsooHeaderSearchBox`의 자동완성 배경을 테마에서 계산한 inset shadow로 처리해 밝은 브라우저 배경과 흰 안내 문구가 겹치는 문제를 수정했다.
- 글자·커서·안내 문구와 focus ring을 유지하며, 앱별 예외·로그인 입력 변경 없이 기존 자동완성 값 복구와 분리했다.
- 검증: Chromium의 native autofill 상태를 강제해 5앱의 일반/자동완성/포커스, 비의도 값 복구, 직접 입력·붙여넣기/조합 이벤트·Enter 검색과 1440/900px 헤더를 확인했다. 배경·테두리 표본 픽셀의 일반/자동완성 차이는 채널당 1 이하다. `output/playwright/search-autofill/results.json`과 앱별 PNG가 로컬 증거다.
- Admin/CRM/DMS/SNS production build와 공용 패키지·스타일 경계·입력 의도·문서/규칙 동기화 검사를 통과했다. PMS production build는 기존 `usePmsAccess.ts`의 `MenuItem[]`/`ApplicationMenuItem[]` 타입 불일치로 실패해 개발 서버에서 화면을 검증했다. 전체 preflight의 DB migration 목록 계약 실패와 platform guard의 CI 배포 선행조건 테스트 실패는 별도 미해결로 남긴다.
- 검증 서버의 신규 화면과 기존 실제 로컬 API를 연결했으며 Docker 재배포는 하지 않았다. 사용자 저장 Chrome 프로필, 실제 OS IME/클립보드, 다른 브라우저·다크 모드·모바일 전체 사용성은 이번 검증 범위가 아니다. 자동화 환경의 한글 글꼴 부재로 문자열/색상과 이벤트를 확인했으며 한글 글리프 외형은 재확인하지 않았다.

## 2026-11-23 — 5앱 MDI 탭 동작 공용화

- 공통 참여 대상 검색을 포함해 48개 header/sidebar/화면 검색 inventory 등록을 동기화.
- 탭 수명주기·한도 확인·선택 교체·미저장 닫기·활성 탭 자동 노출을 web-shell로 이동. 앱별 중복 한도/스크롤/확인창을 제거하고 도메인 어댑터로 통합.
- 검수 범위와 결과는 [공통 탭 수명주기](common/explanation/architecture/2026-11-23-shared-mdi-lifecycle.md)에 기록.

## 2026-11-23 — PMS 기능별 실화면 보완·재검증

- 3뎁스 메뉴와36개 업무의 대상·상태·주 작업, 템플릿/CRM/공통 계정 소유 경계, 검색·알림·탭 문맥, 모바일 본문·팝업·오류 복구를 보완했다.
- 완료 프로젝트의 승인/발행 대기, 삭제 실패와 공수 합계 갱신, 공용 비밀번호 복구, 프로필 호환 진입, 접힘 밖 스냅샷 다운로드를 실제 화면으로 확인했다.
- 서버+5앱 빌드·131 suites/961 tests, 영향 네 앱 설정/인증 회귀 및 검수 자료 정리. 최종 범위·증거와 적용 제외는 [기능별 대조표](pms/planning/2026-11-23-ralph-acceptance.md)를 따른다.

## 2026-11-23 — Admin 본문 경계·높이·스크롤 재검수

- 공용 scroll Section으로 폼 외곽·제목·하단과 내부 스크롤 소유권을 분리하고 인증·메일·임베딩·역할·내 설정에 적용.
- 내 소속/내 서비스 신청 내역의 workspace 높이 전달 누락 및 메일/AI view wrapper 수정.
- 필수 주 본문 부재를 실패 처리하는 33개 보기 검수표와 재사용 playwright-cli 검증 코드 추가. 상세: `docs/common/explanation/architecture/2026-11-23-admin-body-boundary-audit.md`.


## 2026-11-23 — PMS 실화면 실패 수정 계속

- [Ralph 실행 기록](pms/planning/2026-11-20-ralph-execution.md)에 인계·CRM 재조회·목표/마일스톤 날짜·관리 화면의 실제 실패와 재검증을 추가했다. 전체 인수는 진행 중이다.
- 보고 결재선의 표시와 실제 순서 불일치를 재현했다. 보고 원장/이력의 결재 단계 저장, 서버 순서 검증과 현재 승인자의 화면 동선을 보완 중이며, 단위·DB 검증과 실화면 인수를 구분한다.

## 2026-11-20 — Admin 실제 화면 검수 재개

- 이전 완료 판정의 밀도·입력 폭·독립 선택 목록 높이 누락을 정정하고 공용 Picker/Disclosure/SettingsFields 적용과 재검수를 진행한다. 상세: [검수 재개](common/explanation/architecture/2026-11-20-admin-layout-reopened.md).

## 2026-11-20 — Admin Ralph 실제 화면 재검수

- 전체 Admin 화면의 배치·스크롤과 실제 API/콘솔 오류를 함께 검수한다. [실행 기록](common/explanation/architecture/2026-11-20-admin-ralph-review.md).
- 통합 검색에서 재현된 15초 시간 초과에 대해 AI 요약 보강 전체의 5초 deadline을 추가하고, 지연 항목은 기존 문서 요약을 보존한다.

## 2026-11-20 PMS 전체 기능·화면 재정리

- [전체 보완·검증 대장](pms/planning/2026-11-20-full-remediation-register.md)에 36개 업무와 공통/기반 기능의 소유 화면·보존 작업·보완 방향·시나리오를 연결했다.
- [정적 전수 부록](pms/planning/2026-11-20-full-remediation-inventory.md)에 TS/TSX 231개, 팝업 선언 28곳, 프런트 API 159개, PMS 서버 경로 166개를 기록했다. CRM 후보 표시 제한·템플릿 편집 책임 중첩 등을 별도 보완 과제로 분류했다.
- 문서와 조사 산출물만 작성했으며 앱 구현·배포·새 사용성 인수는 수행하지 않았다. 기존 메뉴 계획의 Changelog 누락을 보완했다.

## 2026-11-20 — Admin 세로 높이 계약 수정

- compact 헤더가 본문 fitContent를 선택하던 결합을 제거하고 독립 목록의 남은 높이를 공용 결과 슬롯으로 전달.
- 빈 신청함과 독립 그리드의 높이·스크롤 소유 구분, 중간 구역의 높이 전달 및 관련 회귀 검사 보강.
- [본문 조립 계약](common/explanation/architecture/content-page-assembly-standard.md)에서 짧은 독립 목록을 내용 높이로 줄이던 잘못된 기준을 정정.

## 2026-11-20 Admin 본문 조립 계약 재검수

- Admin 전체 TSX 인벤토리와 프로그램·내부 보기·팝업 대장을 작성했다. 외곽 프레임 통과와 내부 사용성 완료를 분리한다. [원인·조치·검증 범위](common/explanation/architecture/2026-11-20-admin-body-contract-audit.md).
- 검색 조건의 크기·줄바꿈, 보기 선택, 후보 목록, 18개 업무 팝업의 viewport를 공용 계약에 연결했다. 예외·감사·수신함의 목록 상태도 공용화하고 도메인 처리·권한·복구는 유지한다.
- 필터 폭·원자 팝업 직접 사용·공용 컴포넌트 재정의의 부정 테스트를 추가하고, 전체 frame 폭과 충돌하던 옛 문서를 정정했다.

## 2026-11-20 PMS 메뉴 3뎁스 분류

- 기존 34개 기능을 프로젝트 운영·계획/실행·통제/검토·PMS 관리의 4개 영역과 10개 기능 묶음 아래로 배치했다. 메뉴 ID·이름·경로·권한·즐겨찾기는 보존한다.
- 적용 중 확인한 메뉴 이력 sequence 불일치는 이력을 보존해 보정했다. DB 검증기는 명시적인 롤백·재적용 이력과 현재 적용 상태를 구분하며 누락·중복 적용·미완료·체크섬 오류의 차단은 유지한다.
- 상위 영역 기본 펼침과 현재 기능 경로 펼침을 PMS 사이드바에 연결했다. 동일 기능 재선택을 포함한 PC/모바일 각34개 메뉴 진입·검색·즐겨찾기·직접 주소, DB 계약10개와 서버·5앱 검사를 통과했다. [분류·검증 결과](pms/planning/2026-11-20-menu-hierarchy.md)에 보존 범위와 실패 실행·최종 통과를 구분한다.

## 2026-11-20 Admin 템플릿 경계 강화

- 업무·설정·프로필의 외곽 폭 기준을 통일하고 설정의 중첩 패딩/테두리를 제거했다. [원인·적용·검증 기록](common/explanation/architecture/2026-11-20-admin-template-boundary.md)을 정본으로 남긴다.
- 신청 처리·내 소속·서비스 이용·내 신청 이력의 목록 조립을 공용 collection으로, Admin 구역/접힘 표면을 공용 section/disclosure로 옮겼다. 업무 변경·권한·재조회·복구는 소유 화면에 유지한다.
- import 별칭·spread·외부 폭 래퍼·로컬 패널·단독 pagination을 검사하는 `verify:admin-template`와 회귀 테스트15개를 루트·Admin 개별/Docker build 및 frame 검사에 연결했다.


## 2026-11-20 · PMS 정식 기능 진입·기본 편집 보완

- 19개 정식 기능 메뉴와 대상 선택을 기존 소유 본문에 연결하고 목록 등록·검색, 누락 내용 편집·프로젝트 삭제를 보완했다. 단계별 목록·PMS 관리 메뉴를 migration과 seed에서 복원했다.
- 실제 검수에서 발견한 복귀 정보 과다 저장·프로젝트 대상 혼동·탭 한도 등록 결과·멤버 표 잘림·불필요한 CRM 권한 오류를 수정했다. 로컬 배포 후 PC/모바일·권한·편집·복귀·실패 복구 및 필수 검사를 통과했으며 [검증 범위와 증거](pms/planning/2026-11-20-function-discoverability.md)를 구분한다. 이전 전체 기능·사용성 완료 판정은 승계하지 않는다.
- 프로젝트 목록/기능 대상 검색을 공용 입력에 연결해 44개 header/sidebar/화면 검색 inventory를 동기화했다.

## 2026-11-20 Admin 템플릿 폭·높이 회귀 복구

- 공용 workspace의 기본 폭을 기존 platform으로 복구하고, 제목·조건·본문 정렬과 외곽16px 패딩을 유지한다. 프로필의 추가 패딩과 빈 상태 슬롯의 간격을 제거한다.
- 그리드 높이는 실제 본문/팝업의 남은 높이를 기준으로 계산한다. [원인·검증 기록](common/explanation/architecture/2026-11-20-admin-frame-regression.md)에 직전 검수의 누락과 검증 범위를 구분한다.

## 2026-11-19 PMS 프로그램별 구현·검수

- 승인한 운영 시나리오에 따라 개요·작업·통제·리뷰의 담당 본문과 이동 문맥을 정리하고, 승인 반려/재요청·단계 판단·템플릿 및 기준정보 복구를 보완했다. [PMS 구현·검증 결과](pms/planning/2026-11-19-implementation-acceptance.md)에 실제 처리와 실패 복구 증거를 연결한다.
- 템플릿 그룹 검색을 공용 검색 입력으로 추가하고 42개 header/sidebar/화면 검색 inventory와 Codex/GitHubDocs 기준을 동기화했다.

## 2026-11-19 Admin 공용 기반 적용

- 공용 workspace가 제목·조건·본문의 같은 폭과 스크롤을, grid가 외곽·필터 기본 접힘·작업 열 폭·반응형·상세 공간을 소유하도록 수정하고 Admin에 적용했다. 요약 카드와 목록 구역도 공용 컴포넌트로 조립한다.
- 화면별 작업 폭·배치·고정 높이 우회를 검사에서 차단한다. 공용 패키지/5웹 앱 빌드 호환성·Admin lint·프레임 검사를 통과하고 Admin만 로컬 반영했다. [공용 기반 적용 기록](common/explanation/architecture/2026-11-19-admin-common-foundation.md)에 캐시 사용, 브라우저 증거와 기존 감사의 미해결 범위를 구분한다.

## 2026-11-19 Admin 전체 재분석

- Admin33개 경로/보기 상태를 넓은 PC·낮은 PC·모바일에서 다시 검토하고 인증 진입, 편집/상세 열기, 관련 이동, 새로고침, 조회 오류 복구를 확인했다. 기존 영역·필터·고정 작업 열·이력 상세 문제는 여전히 미완료다.
- 소속의 불가 원인 오표시,6개 보기의 새로고침 초기화,미저장 역할 선택 유실,잘못된 조직 집계 원천과 탭 한도의 URL/본문 불일치를 추가 확인했다. 첫100명만 검색하는 대상 선택은 소스상 문제와 실제 데이터 규모 한계를 구분했다.
- [전체 검토 대장](common/explanation/architecture/2026-11-19-admin-full-usability-review.md)에 프로그램별 범위·원인·담당·수정 우선순위·증거와 미검증 상태를 기록했다. 제품 코드 수정·재배포·업무 저장은 하지 않았다.

## 2026-11-19 Admin 사용성 완료 판정 철회

- 사용자 첨부 화면을 기준으로 넓은 PC에서도 다시 확인했다. 제목과 본문의 폭 기준 불일치, 열 필터 입력줄의 상시 노출, 애플리케이션 열 너비 불균형을 추가 누락 A07~A09로 기록했다. 현재는 원인과 영향 범위 확인이며 수정 완료가 아니다.
- 사용자 지적 후 현재 배포본을 새 브라우저에서 재검토했다. 직전 이미지와 관련331개 소스는 일치하지만, 좁은 PC에서 작업 열이 사용자 상태·코드명을 가리고 낮은 높이에서 이력 상세가 약67px로 축소되는 문제를 확인했다.
- 모바일 운영 목록 밀림·중첩 여백·권한 진단 대상 이름 가림과 자동 보정 기록의 업무 이력 혼입도 미완료로 다시 열었다. [재분석 및 수정 우선순위](common/explanation/architecture/2026-11-18-platform-grid-usability-rework.md#2026-11-19-admin-재분석--완료-판정-철회)에 재현·원인·소유 범위와 미확정 항목을 기록했다. 이번 재분석에서는 제품 코드를 수정하거나 재배포하지 않았다.

## 2026-11-19 Admin 그리드 후속 작업 반영

- 중단됐던 Admin의 작업 열·모바일 카드/도구·검색·요약·진단 이동과 카탈로그 스크롤 보완을 로컬 Admin에 반영했다. 마지막 검수에서 이력 조건 제목과 모바일 요약 제목 줄바꿈, 예외 내역의 기본 현재 기록 조회도 수정했다.
- 당시 배포에서 PC/모바일54개 상태의 원본 화면, 이동·보기·입력 유지/취소19개 동선, 카탈로그15개 스크롤 조건을 확인했다. 실제 조회와 응답 대체, 업무 저장 미검증을 [Admin 배포 기록](common/explanation/architecture/2026-11-18-platform-grid-usability-rework.md#2026-11-19-admin-범위-최종-반영)에 구분했다. 다른22개 컨테이너는 배포 전후 동일하다. 사용성 완료 판정은 위 재분석으로 철회했다.
- 서비스는 정상 응답하지만 현재 서버 문서 마운트와 Compose의 차이로 자동 복구 재등록은 미완료다. 별도 [복구 제한 기록](common/guides/storage-maintenance.md)을 유지한다.

## 2026-11-18 PMS 프로그램 경계 정비 (인수 진행 중)

- 담당·열람 범위와 완료 기록, 전체 집계, 공수 정본, 지정 승인 책임, 오류 복구 및 목록·항목 이동 문맥을 보완한다.
- 실제 검증에서 발견한 초기 단계 누락과 모니터링 리스크 집계 차이를 수정한다. 보존 기록은 조회·복구와 전환 대상 이동을 제공한다.
- 반려 승인 완료 우회와 단계 완료 판정, 승인선 저장 실패 시 입력 유실, 보고 준비 중복 집계, 종료 멤버·보관 템플릿·기준정보의 과거 포함 조회를 보완한다. PMS 관리 진입 경로를 복구하고 실제 인수는 진행 상태로 유지한다.
- [14개 순차 실행 대장](pms/planning/2026-11-18-program-boundary-acceptance.md)에서 실제 저장·모바일·오류 흐름과 선행 작업의 공통 검사 실패를 구분한다. 최종 완료 판정 전이다.

## 2026-11-18 플랫폼 그리드 사용성 재검수

- 216개 화면·표시 조건·폭의 수정 전 증거를 수집하고 높이/스크롤 전파, 작업 열, 모바일 카드·도구·조건·요약, DMS 본문 폭, PMS/CRM 목록·상세 배분과 반입 창 문제를 선정했다. 기존 완료 판정을 재사용하지 않는다.
- 문제별 수정과 새 로컬 배포·브라우저 재검증 결과는 [수정 대장](common/explanation/architecture/2026-11-18-platform-grid-usability-rework.md)에 기록한다. 현재 최종 사용성 판정은 진행 중이다.

## 2026-11-18 실제 재부팅 후 런타임 인수

- Windows 로그인·주기 점검10회 종료 코드0, 서버·5앱·DB healthy와 기존23개 컨테이너 ID·실행 상태 보존을 확인했다. 예약 실행 중 기존 서버 시작 요청을 Docker 로그와 대조했다.
- 인증·업무 조회24개, PC/모바일10개 화면과 기존 제품 소스75개 일치를 확인했다. 최초 오류 원문 미확보와 재생성 분기 미실행을 [핸드오프](common/explanation/architecture/2026-11-13-platform-grid-handoff.md)에 구분했다. 제품 코드·배포는 변경하지 않았다.

## 2026-11-17 로컬 서버 재발 방지 절차

- 저장 공간 유지보수 복원 시 WSL 배포판을 컨테이너보다 먼저 준비한다. 관리형 `docker:up --no-build`의 강제 빌드 옵션 충돌을 제거했다.
- 등록된 로컬 정상 구성에 한해 readiness를 점검하고, 알려진 WSL mount 오류에 서버 시작·동일 이미지 재생성을 한 번만 시도한다. 공간·유지보수·잠금·수동 중지·설정 변경과 실패 후 반복 시도 차단, 보고서·일시 중지 방법은 [저장 공간·실행 복구 가이드](common/guides/storage-maintenance.md)에 기록했다. 실제 재부팅 검증과 모의 검증은 구분한다.

## 2026-11-17 로컬 서버 마운트 복구

- Docker Desktop의 WSL bind mount 오류로 중단된 공통 서버를 동일 이미지·설정으로 재생성했다. 실제 C: 여유60.61GiB를 먼저 확인했고 추가 공간 확보는 필요하지 않았다. 다른22개 컨테이너의 ID·이미지·실행 상태를 보존했다.
- 서버·5앱 readiness와 인증·업무 조회24개, 데스크톱·모바일10개 화면의 복구 확인을 통과했다. [핸드오프](common/explanation/architecture/2026-11-13-platform-grid-handoff.md)에 실패한 선행 시도, 원본 증거와 검증 제한을 구분해 남겼다.

## 2026-11-13 플랫폼 그리드 표현 공용화

- 현재 작업 트리·배포·최종 검증 증거와 후속 작업의 회귀 방지 기준을 [핸드오프](common/explanation/architecture/2026-11-13-platform-grid-handoff.md)에 남겼다. 로컬 증거의 Git ignore 여부와 검증 제한도 구분했다.
- 버튼·링크·입력·상태·Table 원자와 그리드 셀·툴바·밀도·행 높이의 책임을 분리하고 일반 그리드46개 계열·유지 업무 표46곳에 적용했다. 데이터·권한·업무 실행은 기존 프로그램이 소유한다.
- 실제 화면 전수 검토에서 발견한 여백·정렬, 긴 금액, 고정 셀 배경, 작은 상세 패널, 반입 결과 이중 스크롤, 모바일 빈 공간을 보완했다. 공용 모바일 카드의 비동기 권한 갱신 회귀와 넓은 빈 표 안내의 가시성도 수정했다.
- 공용143개 브라우저 검사와 앱별 실제 조회·조건부 표시·원본 이미지 검토, 기존 포트 배포 결과는 [표현 공용화 검증](common/explanation/architecture/2026-11-13-platform-grid-presentation-standard.md)에 구분해 기록한다. 아래 수정 전 감사 결과는 역사로 보존한다.

## 2026-11-13 플랫폼 그리드 여백·정렬 재점검

- 사용자 캡처를 실제 배포에서 재현하고 기존 표 사용처 51개 파일과 템플릿 열 소유 파일 3개를 다시 조사했다. 공용 엔진 적용과 달리 툴바·셀 내부·작업 묶음의 시각적 표준화가 끝나지 않았음을 확인했다.
- PC·모바일의 실측, 화면별 재정의, 빈 데이터와 미측정 범위를 [전수 점검 기록](common/explanation/architecture/2026-11-13-platform-grid-spacing-audit.md)에 분리한다. 이전 기능 검사 통과는 유지하되 시각적 일관성 완료 판정을 철회한다. 이번 항목은 수정·재배포 완료를 뜻하지 않는다.

## 2026-11-12~13 플랫폼 공용 그리드 사용성 보완

- 공용 AG 어댑터에 가변 폭·내용/화면 맞춤·목록 보기 전환·행 간격·실제 행 높이·자료형별 필터를 추가하고 앱별 소유 목록에 연결했다. 사용자 수동 폭과 서버 조회 범위를 보존한다.
- 독립 검토에서 발견한 보기 이름 충돌·열별 크기 제한·잘못된 날짜·닫힌 보조 패널 접근·controlled 정렬 회귀를 보완했다. 공용 브라우저 86개 통과와 앱별 실제 배포 검증은 [검증 기록](common/explanation/architecture/2026-11-10-platform-grid-verification.md)에서 구분한다.

## 2026-11-13 DMS 권한 목록 갱신

- 실제 회수 성공 후 목록 반영 지연을 확인해 동기화된 문서의 중복 projection 재쓰기를 일괄 읽기로 줄였다. 누락·복구·소유자 판정은 기존 DMS 소유 서비스에 유지한다.
- 직접 부여 출처가 타입·메타데이터 변환에서 빠지던 문제를 바로잡고, 정기 재동기화가 최초 동기화 미완료로 잘못 표시되지 않도록 마지막 완료 상태를 보존한다. 최초 미완료와 실제 실패·parity 경고는 유지한다.
- 성공한 문서·권한만 캐시에 반영하고 이전 조회 응답의 역전 반영을 차단한다. 다른 권한·문서·신청 집계와 최종 서버 재조회는 유지한다. 검증 결과와 성능 측정 범위는 공용 그리드 검증 기록에 남긴다.

## 2026-11-12 PMS 코드 관리 진입과 소유 경계

- 실제 메뉴·앱 이동 검수에서 Admin의 PMS 코드 관리 링크가 PMS 홈으로 돌아가던 기존 오류를 확인했다. 기존 PMS 코드 관리 본문에 정상 직접 진입을 연결하고 선택 그룹·동일 MDI 탭·새로고침 문맥을 보존했다.
- PMS 소유 그룹만 변경하고 공통·CRM 그룹은 조회와 담당 앱 이동으로 연결한다. 조회 중·실패·그룹 전환 시 잘못된 대상 변경을 차단한다. 새 메뉴·별도 편집 로직은 추가하지 않는다.
- 진입·문맥·소유 경계 검사를 `verify:platform-grid`에 연결했다. 배포·브라우저 결과는 [플랫폼 그리드 검증 기록](common/explanation/architecture/2026-11-10-platform-grid-verification.md)에 기존 결과와 분리한다.
- 최종 배포의 실제 Admin→PMS PC/모바일 연결18개 검사와 QA 등록·수정·취소·비활성화·정리를 통과했다. 직접 화면 검수에서 발견한 조회 전용 담당 앱 버튼 반복도 보완하여 그룹 상단 이동만 유지했다.

## 2026-11-10 플랫폼 공용 그리드

- 일반 운영 목록의 공용 경계를 정리하고 AG Grid Community 36.3.0 기반 전환을 진행했다. 앱의 데이터·변경 책임과 전문 업무 시트는 유지한다.
- PMS 중복 검색을 공용 그리드로 통합해 41개 header/sidebar/화면 검색 inventory로 동기화했다.
- 적용·유지 분류와 최종 브라우저 검증 결과는 공용 그리드 설계·검증 문서 및 전수 대장에서 관리한다.
- 실제 행 검수에서 발견한 상태 열 가림, 모바일 주 작업·닫기 버튼 접근, 문서 권한 대상명·기간 표시를 앱의 소유 경계 안에서 보완했다.
- 그리드 검사를 frame 검사에 연결할 때 CLI 인자가 마지막 명령으로 전달되는 문제를 수정했다. 그리드 검사를 먼저 실행하고 기존 frame 명령을 마지막에 둬 `--skip-runtime`, 앱·주소 선택 인자를 보존한다. 오프라인 성공과 런타임 연결 실패 검사를 구분해 확인했다.

## 2026-11-10 저장 공간 확보와 조회 복구

- 설치 다운로드·HTTP 캐시와 진단 파일을 선별 정리하고 설치 상태를 확인했다. 삭제량과 실제 C: 여유 공간, 후속 빌드 소비량을 구분해 [유지보수 기록](common/guides/storage-maintenance.md)에 남긴다.
- Windows 호출 장애 시 명시한 설치 경로와 실제 C: 마운트를 검증해 유지보수 표시 파일·여유 공간을 직접 확인하는 대체 경로를 추가했다. 최소 8GiB, 유지보수 차단과 잠금 검사는 유지한다. 저장소 회귀 27개 통과.

## 2026-11-09 의존성 보안 패치

- Next.js 15.5.28, sharp 0.35.5/libvips 8.18.7, DOMPurify 3.4.17, Joi 18.3.1과 요청 처리 의존성을 보안 수정 버전으로 올렸다. 운영 의존성 감사는 Critical 2·High 10건에서 각각 0건으로 줄었다. Moderate 8·Low 1건은 남아 있다.
- Zod 4.6.6과 폼 resolver 5.2.2로 전환하며 필수 입력 한글 오류와 프로젝트 일부 수정 시 상태 보존을 유지했다. 기존 CSP를 유지하도록 Zod의 동적 코드 생성을 끄고 실제 스키마·resolver 회귀 검사를 push guard에 추가했다. [패치와 재검증 기록](common/guides/2026-11-09-security-publish.md).

## 2026-11-09 Windows 저장 공간 자동 점검 복구

- 예약 작업의 `powershell.exe -File` 실행에서 기본 설정 경로 초기화가 실패하던 오류를 수정했다. 같은 실행 방식의 회귀 검사와 실제 예약 Check 종료 코드 0을 확인했다.
- 사용하지 않는 과거 수동 이미지와 캐시를 정리하고 Docker 데이터 디스크의 공간을 Windows에 반환했다. 반환 직후 C: 여유 공간 32.9GiB, 기존 컨테이너 23개의 이미지·실행 상태 보존을 확인했다. 자동 Reclaim의 전체 실행 성공과는 구분한다. [유지보수 기록과 자동 실행의 조건](common/guides/storage-maintenance.md#2026-11-09-자동-점검-진입-오류와-수동-공간-반환).

## 2026-11-09 Admin 역할 경계 재정비 검증 완료

- 사용자 기본정보와 계정 조치를 분리하고, 조직·역할·코드 이력의 원래 관리 대상 복귀를 보완했다. 종료·회수 기록을 현재 운영 목록과 구별하고 업무 변경 이력의 서버 조회 범위와 총건수를 일치시켰다.
- CRM 업무 코드 편집을 CRM 설정에 배치하고 Admin은 플랫폼 코드 변경과 앱 코드 참조를 담당하도록 정리했다. 메일 처리·외부 전달과 AI 작업·자동 실행 상태를 구별했다.
- 저장 공간 확보 후 기존 포트에 재배포했다. 최종 17개 프로그램의 PC·모바일 34개 화면, 실제 저장·복구·권한 거부·담당 화면 복귀를 확인하고 시험 자료를 정리했다. [17개 프로그램의 설계·검증 상태](common/explanation/architecture/2026-11-06-admin-boundary-acceptance.md).

## 2026-11-06 Admin 프로그램별 설계

- 17개 공통 프로그램의 책임과 화면별 설계, 실제 처리 인수 기준을 정의했다. [설계](common/explanation/architecture/2026-11-06-admin-program-design.md), [검증 명세](common/explanation/architecture/2026-11-06-admin-program-test-spec.md).
- 대상 선택 검색 두 곳을 등록해 42개 header/sidebar/화면 검색 inventory를 동기화했다.
- 프로그램별 실제 처리·복구 32개 검증 묶음, 전체 화면 검수, 이력 상세 가림·역할 초안/성공 안내·문맥 복귀 수정과 시험 자료 정리를 [검증 기록](common/explanation/architecture/2026-11-06-admin-program-verification.md)에 남겼다.

## 2026-11-06 — Admin 운영 사용성 개선

- 17개 공통 관리의 긴 안내, 목록 높이, 모바일 표, 내부 용어, 사용자 문맥 연결과 운영 상태 우선순위를 정리했다. 기존 템플릿과 처리 패널을 확장·재사용한다.
- 기존 localhost:3000에 반영하고 34개 화면, 프로그램별 동선 17개, 연결/모바일 동선 6개, 조회 장애 재시도와 재배치 폼을 검증했다. [프로그램별 개선과 Ralph 검증 기록](common/explanation/architecture/2026-11-06-admin-operating-ux.md).

## 2026-11-05 — Admin 화면 템플릿 전수 적용

- 17개 공통 관리 프로그램의 데이터·업무·정책 화면을 기존 공용 recipe로 구분하고, 제목·한글 경로·검색/작업·그리드/페이지 이동을 정리했다. 사용자/조직 상세의 소속·이용권·권한·이력과 운영 복구 동작을 유지한다.
- 메뉴 목록과 recipe 매핑을 대조하는 전수 회귀 검사를 frame guard에 추가했다. [적용표와 검증 기록](common/explanation/architecture/2026-11-05-admin-page-templates.md).

## 2026-11-05 — Admin 관리 프로그램 탐색 개선 (로컬 배포·검증 완료)

- 17개 공통 관리 프로그램을 4개 메뉴 그룹에서 직접 열도록 연결했다. 소속·계정 복구·권한·이력·메일 운영을 별도 진입점으로 제공하며 기존 처리 패널을 재사용한다.
- 작업 용어 메뉴 검색, 주요 작업의 문자 버튼, 모바일 선택 후 메뉴 닫기, 탭 용량 초과 안내와 기존 링크 호환을 추가했다. 실제 브라우저에서 17개 메뉴/직접 주소, 모바일 연결 동선·새로고침, 503 재시도, 탭 용량 복구를 확인했고 예상하지 않은 오류는 0건이다. 신규 경로의 middleware 허용 누락을 발견해 수정·재검증했다. [배치 및 Ralph 검증 기록](common/explanation/architecture/2026-11-05-admin-program-navigation.md).

## 2026-11-05 — 재접속 인증 오류와 복구 동선

- 저장된 로그인 표시만으로 `/login`에서 홈으로 되돌아가던 오류를 수정했다. 메모리 토큰과 세션 확인 결과를 함께 사용하고 자동 이동 중복을 막는다.
- 인증 요청에 15초 제한을 두고, 확인되지 않은 세션에서도 서비스 복귀 화면의 로그인 이동 링크를 제공한다. 기존 세션 보존·서버 로그아웃 요구와 수동 복구 동선을 유지한다.
- 공용 복구 렌더링 66건·세션 회귀 59건과 서버/5앱 플랫폼 guard를 통과했다. 기존 로컬 포트에 배포 후 5앱의 세션 복원·503 실패 시 로그인 이동·복구를 실제 브라우저에서 확인했다. Admin은 429·손상된 쿠키·15초 응답 제한·직접 로그인·재시도·정상 로그아웃도 확인했다. [인증 계약과 검증 기록](common/explanation/architecture/auth-system.md).

## 2026-11-05 — 로컬 연동 및 Admin 제공자 전환 (로컬 검증 완료)

- 기존 인증 관리에 암호화된 SMTP/Graph 연결 설정, 시험 발송, 관리자 전용 로컬 SMTP 수신함 추가.
- AI 운영에 로컬 CPU 다국어 임베딩과 Azure 연결 전환, 모델/차원 분리 검색 추가.
- [구현 및 Ralph 검증 기록](common/explanation/architecture/2026-11-05-local-runtime-integrations.md).

## 2026-11-05

- 사용자 예산 제약 반영: SMTP·임베딩·Microsoft 실제 연동은 보류하고 다음 공통 운영 검토로 진행한다. 기존 인증 정책·AI 운영 화면에 설정 책임과 나중에 활성화할 순서를 안내하고, 서버 환경변수 예시와 [외부 연동 재개 절차](common/guides/deferred-external-integrations.md)를 추가했다. 실제 비밀값·제공자 설정·worker 활성화는 변경하지 않았다. 후속 시나리오는 [검토 문서](common/explanation/architecture/2026-11-05-admin-next-scenarios.md)에 정리하며 실제 실행 합격과 구분한다.
- 위 안내를 기존 Admin에 배포하고 PC·모바일에서 표시와 비밀 입력 마스킹을 확인했다. 모바일 AI 제공자 상세의 긴 값 줄바꿈도 보완했다. 플랫폼 guard 통과, 실제 조회 169응답 중 HTTP 오류 0·console/runtime 오류 0이며 이동에 따른 요청 취소는 증거에 별도로 남긴다.
- 공용 로그아웃 보완: 30분 비활동 종료 시 오래된 Access Token을 그대로 보내던 흐름을 쿠키 세션 확인→서버 세션 회수→로컬 상태 정리로 변경했다. 서버 확인/회수 실패는 로그인 상태와 재시도 안내를 유지하며 자동 종료 콜백의 처리되지 않은 예외를 방지한다. 5앱 배포 후 자동 종료 90요청과 실제 만료 토큰 연동 8요청을 통과했다. 실패 안내의 재시도 버튼이 사이드바에 가려지는 문제도 공용 배치를 수정하고 배포 후 데스크톱·모바일에서 실제 복구 클릭과 정상 로그아웃을 확인했다.
- Admin 공통 운영 검증: 신규 조직 신청의 동시 승인 201/409와 조직·소속 각 1건을 실제 API로 확인했다. 검증 계정·조직·권한·AI 작업을 비활성화하고 대기 검증 신청을 정리했으며 감사 이력은 보존했다. SMTP와 임베딩 배포가 없다는 사용자 확인에 따라 외부 전달·성공 복구는 미검증으로 남긴다. 15개 전체 합격이나 다음 시나리오 확장은 선언하지 않는다. [최신 판정과 증거](common/explanation/architecture/2026-11-04-admin-program-implementation.md).

## 2026-11-04

- Admin 공통 운영 후속: 가입 신청 공용 처리 패널·동시 승인 보호와 AI 개별 실패 작업 재등록의 실제 API 35건 검증. 조직 연결 영향, 메일 기록/재시도 차단, 코드 소유 범위·공통 참조 보호·감사/버전 검사를 기존 로컬에 반영하고 실제 API·브라우저에서 확인했다. 미지원 셀프 가입의 레거시 설정을 정리한 뒤 인증 정책 TTL 변경/원복과 로그인 보호도 확인했다. 실제 SMTP/외부 Microsoft 로그인/AI 제공자 성공은 검증하지 않았다. 상세 근거는 [구현 대장](common/explanation/architecture/2026-11-04-admin-program-implementation.md)에 기록.

* **admin/server (역할·계정 보완 진행):** 역할 권한의 변경 사유·충돌 검사·영향 사용자 조회와 관리자 유지 검사를 추가했다. 계정 세션 합계를 최근 50건에서 전체 기준으로 바로잡고 공통 이력을 연결했다. 최신 배포·브라우저 검증은 진행 중이다.

* **admin/server (공통 이력 구현 진행):** 기존 최근 감사 조회에 19종 공통 이력의 조건 검색·변경 전후 비교를 추가하고 소속·이용권·공통 권한·승인 위임의 원본 기록에서 연결했다. 허용 필드만 반환하며 자격증명·메일 본문은 제외한다. 실제 API와 브라우저 검증에서 페이지 기준 시각, 시간대 표시, 모바일 폭을 보완했다. 전체 분류 조회 지연을 발견해 쿼리를 개선했으며 최신 결과는 구현·검증 대장에서 추적한다.

* **admin/server (공통 관리 구현 진행):** 조직 공통 권한과 사용자 action 예외 편집, 계정·참여·소속·5앱 이용 자격 진단을 기존 역할 & 권한에 연결했다. 승인 위임에 종료일·사유·변경 충돌 검사·회수 기록과 대기 건을 추가했다. 활성 권한만 계산하고 종료 시각 기준을 통일했다. 실제 검증 및 남은 프로그램은 [구현·검증 대장](common/explanation/architecture/2026-11-04-admin-program-implementation.md)에서 추적한다.

* **input intent:** 공통 관리 프로그램의 소속·이용권 검색 두 곳을 추가해 40개 header/sidebar/화면 검색 inventory와 관련 규칙 문서를 동기화했다.

* **admin/server (진행 중):** 소속 배치·변경·전보·종료와 서비스 이용권 부여·변경·회수·재부여 관리 기능을 작성하고 조직/사용자/애플리케이션 화면에서 공유하도록 연결했다. 직접 관리와 신청 승인의 변경 규칙을 공유하고, 변경 사유·버전 검사·동시 변경 보호를 추가했다. 조직 수정 API의 중지 우회와 중지된 상위 조직 아래 복구도 차단했다. 17개 프로그램 전체 완료나 15개 시나리오 통과 판정은 아직 아니다. [구현·검증 대장](common/explanation/architecture/2026-11-04-admin-program-implementation.md).

* **architecture:** 공통 관리 영역을 관리 프로그램 17개 후보와 기존 보조 프로그램 3개로 구체화했다. 프로그램별 대상·처리 기능·진입 위치·구현 공백, 공유 관계 변경 규칙과 15개 시나리오의 사용 순서를 연결했다. 조직 권한·사용자 예외 편집은 정책 조건부로 명시했다. [프로그램 목록](common/explanation/architecture/2026-11-04-admin-program-catalog.md).

* **architecture:** 사용자 지시에 따라 첫 적용 범위를 Admin의 플랫폼 공통 관리로 한정했다. 9개 관리 영역과 15개 운영 검증 시나리오, 소속·이용권 변경/종료의 공백을 정리하고 도메인 특화 설정의 앱별 소유권을 명시했다. [공통 관리 검토안](common/explanation/architecture/2026-11-04-admin-common-management-scope.md). 이번 변경은 문서이며 UI·DB·배포 변경은 없다.

## 2026-11-03

* **architecture:** 시나리오별 화면 추가에 앞서 플랫폼 운영 마스터·관계·정책을 36개 관리 책임으로 목록화했다. 실제 스키마·API·화면을 대조해 고객 식별 분리, 소속 생명주기, 이용권 회수 UI 등의 공백을 기록했다. 코드상 연결과 실제 운영 검증을 구분하며 화면·DB·배포는 변경하지 않았다. [마스터·프로그램 검토안](common/explanation/architecture/2026-11-03-master-data-program-inventory.md).

## 2026-10-28

* **admin, access:** 시나리오 전용 통합 화면을 제거하고 기능별 메뉴로 재구성한 S01을 기존 로컬 배포에서 검증했다. 승인 전 알림 조회 403과 위임 없는 직접 승인 우회를 수정했다. 서버·5앱 빌드, 777테스트, 3역할 브라우저, 실제 API 경계 검증을 통과했고 검증 자료를 정리했다. 기존 업무 자료는 보존됐으며 DMS 조회 감사 필드 갱신은 별도 기록했다. [결과와 증거](common/explanation/architecture/2026-10-27-functional-access-management.md).

## 2026-10-26

* **admin, access:** 시나리오 전용 운영 준비 카드·통합 화면을 제거하고 내 소속·서비스 이용·신청 승인과 기존 역할 & 권한의 승인 위임으로 책임을 분리한다. 이전 동작 검증을 제품 구조의 완료로 판정했던 기록을 정정했다. [기능별 설계·검증 대장](common/explanation/architecture/2026-10-27-functional-access-management.md), [메뉴별 사용 순서](common/guides/initial-operating-setup.md).

* **input intent:** 승인 담당자 검색을 Admin의 승인 권한 위임 탭으로 옮기고 38개 header/sidebar/화면 검색 inventory와 6개 자격증명 입력 계약을 유지한다.


* **crm:** 2026-11-03 영업기회 대시보드·등록/수정 양식·계약서 생성 화면에서 세로 스크롤이 생기지 않고 하단 내용이 잘리던 문제를 수정했다. MDI 콘텐츠 영역의 flex 열 안에서 본문 카드가 영역 높이로 줄어들어 `overflow-hidden`에 가려졌으며, 영업기회 현황과 같은 `[&>*]:shrink-0`을 세 화면에 적용했다. 로컬 브라우저에서 대시보드(내용 1,113px/영역 655px)와 등록 양식(2,589px/655px)의 끝까지 스크롤을 확인했다.

* **database:** 2026-11-03 새 로컬 DB에서 `pnpm db:setup`이 실패하거나 admin 온보딩 승인함이 보이지 않던 문제를 수정했다. `db-setup.sh`는 `db push` 전에 pgvector 확장을 만들고, `db-seed.sh`는 `apply_all_seeds.sql`과 같은 순서로 빠져 있던 DMS 설정·SNS 게시판/스킬·PMS 템플릿 그룹·플랫폼 온보딩 부트스트랩 시드를 적용한다. [시작 가이드](getting-started.md)의 시드 계정 비밀번호도 실제 값으로 정정했다.


2026-10-07 GitLab #200의 검증 이미지 unpack 디스크 부족에 대응해 사용하지 않는 CI 검증 이미지를 정리하고 설치·Prisma 생성 레이어를 합쳤다. 업무 복구 이미지 보존은 유지하며 DockerRootDir와 containerd 쓰기 레이어의 용량을 함께 검사한다.

2026-10-07 GitLab #199의 이미지 정리 실패를 수정했다. 동일 이미지의 여러 태그를 inspect할 때 중복 반환되는 삭제 후보를 한 번씩 처리하고 최근 보존 수를 서로 다른 이미지로 계산한다. 실행 컨테이너와 보관 release 보호는 유지한다.

* **onboarding, deployment:** 2026-10-07 다른 개발자의 배포 복구 커밋 5개를 통합하고 CRM/PMS/DMS/SNS의 localhost API 빌드 오류를 수정했다. GitLab #201(`49be7ba9`) 재배포, DB 복제 초기화 2회, 서버·5앱 버전과 실제 브라우저 공개 API 연결 검증을 완료했다. 기존 DMS 내부 readiness 실패와 인증된 admin 업무 접근은 별도 확인 대상으로 기록했다. [원인·통합·검증 기록](common/explanation/architecture/2026-10-07-onboarding-staging-api-redeploy.md).


2026-10-06 GitLab #192에서 발견된 배포 테스트의 실제 디스크 용량 의존을 fixture로 격리하고, 공간 부족 차단·정리 후 회복 검사를 추가했다. 실제 배포 용량 검사는 유지한다.

2026-10-06 GitLab #191에서 CA 및 CI 계약 통과 후 발견된 preflight의 linked worktree 오판을 수정했다. 실제 Git 저장소 루트를 검증하며 잘못된 Git 참조는 계속 거부한다.

2026-10-06 GitLab #190의 verify CA 경로 오류를 수정했다. 추가 CA는 명시 설정일 때만 전달하며 잘못된 파일은 준비 작업 전에 거부한다. TLS 검증은 유지한다.

2026-10-06 GitLab #189의 runner 상태 디렉터리 권한 실패를 사용자 소유의 영속 경로 기본값으로 복구했다. 명시 경로와 plan-only 배포 차단은 유지한다.

2026-10-06 전체 레포의 로컬 Docker 갱신과 실제 복원·인증·5앱 브라우저 인수를 완료했다. Git 인증 호환 복구, 데이터 보존과 이미지 출처는 [최종 결과](common/explanation/architecture/2026-10-06-repo-local-release.md)에 기록했다.

2026-10-06 DMS의 simple-git 4 Docker secret 인증 전달 호환성을 고정 credential helper 계약으로 복구했다. [실제 적용 검증 기록](common/explanation/architecture/2026-10-06-repo-local-release.md).

2026-10-06 GitLab `4bc0af35`의 DB 복구·선택 빌드·DMS 진단 이력을 현재 immutable release 계약에 통합했다. [통합 기준](common/explanation/architecture/2026-10-06-repo-local-release.md).

* **workspace:** 2026-10-06 전체 레포의 로컬 Docker 갱신과 GitHub/GitLab 동기화를 준비하며 공개 전 의존성 감사 차단을 복구한다. [진행 기록](common/explanation/architecture/2026-10-06-repo-local-release.md).

* **admin, web-auth, server:** 2026-10-06 CRM 사용자 관리 검수에서 전체 사용자 페이지 조회·실제 본인 보호·실패 재시도와 저장 잠금을 보완했다. 중복 계정 409/빈 이름 거부, 공용 프로필·비밀번호 변경 중 입력 잠금을 검증했다. API 33요청·브라우저 35검사·서버 759테스트·서버/5앱 플랫폼 guard 통과. 미착수 메뉴 0개, 기존 판정 대기는 별도 유지. [19차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **crm:** 2026-10-06 회사정보의 조회/권한 실패 복구와 저장·CI 업로드 경합을 보완하고 같은 파일 재업로드, 원천 CI 경로/상태 반영과 길이 제한을 연결했다. API 35요청·서버 110테스트·브라우저 27검사·production 빌드 통과, 실제 견적 CI와 계약 DOCX 공급자 치환 확인. [18차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **common-code, admin, crm:** 2026-10-06 공통코드 전체 목록의 고정 값 제한과 비활성 유형 누락을 수정하고 조회·저장 실패 복구, 필수값/ID 검증, CRM 최신 재조회와 계약의 비활성 선택 표시명 보존을 보완했다. API 51요청·브라우저 27검사·플랫폼 전체 빌드·서버 99묶음/753테스트 통과. [17차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **onboarding, local deployment:** 2026-10-06 클렌징 후 기존 DB를 실제 launch migration 이력으로 이전하고 검증된 서버+5앱 이미지를 로컬 Docker에 배포했다. 계정·로그인·조직·권한·DMS 자료 보존, 19 migrations/90 triggers/drift 0, 플랫폼 98 suites/743 tests, 격리/로컬 runtime 각 24검사 및 실제 두 계정 승인/localhost 브라우저 검증 통과. 원본 DB·백업·이전 이미지를 보관하고 검증 자원을 정리했다. [배포 기준과 직접 테스트 순서](common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md#로컬-docker-배포-완료--2026-10-06).


* **crm:** 2026-10-06 AMS 원가의 천 단위 입력/붙여넣기 표시, 조회·권한 실패 재시도와 저장 잠금, 미연결 업체 포함 집계, 업체/WBS 고정 열 정렬을 보완했다. API 32요청·서버 26테스트·브라우저 33검사·production 빌드 통과 및 월별 72금액·9합계 DB 일치 확인. [16차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **crm:** 2026-10-02 AMS 공급업체의 신규 WBS를 확정 AMS 계약으로 제한하고 조회/권한 실패 재시도, 기존 연결 해제와 업체 정렬을 보완했다. 업체/WBS 변경은 같은 조직·연도의 열린 원가 탭에도 반영하며 남은 행의 미저장 입력을 보존한다. API 55요청·서버 26테스트·브라우저 29검사·production 빌드 통과. [15차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **crm:** 2026-10-02 사업연도의 활성 연도 0개 처리·겹친 조회 취소·오래된 응답 방어와 관리 화면의 로딩/오류/저장 잠금을 보완했다. 관리자·조회 전용 API 26검사, 서버 47테스트, 원천 실행 7검사, 실제 CRM 브라우저 29검사 및 production 빌드/preflight 통과. [14차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **onboarding, local data:** 2026-10-02 사용자가 과거 업무 자료는 에이전트 생성 자료임을 정정하고 클렌징을 승인했다. 로컬 `ssoo_dev`의 CRM 영업기회 9건·계약 9건·고객 11건·계획 1건, PMS 프로젝트 6건과 연결 상세·이력·알림·검색 색인, 파일이 이미 없는 DMS 문서 기록 3건을 정리했다. 백업·rollback 시험·transaction 적용 후 대상 잔여 0건과 보존 63개 테이블의 내용 일치를 확인했다. 과거 자료 전환은 온보딩 잔여 과제에서 제외하며, 온보딩 코드 배포는 별도다. [범위와 검증](common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md#2026-10-02-승인된-과거-자료-클렌징).

* **crm:** 2026-10-02 내부원가 입력의 천 단위 표시·조회 실패 복구·조회 결과 반영 전 저장 잠금을 보완하고, WBS 월별 입력 프록시의 JSON 헤더 누락을 수정했다. 격리 API 24요청·원천 12검사·서버 45테스트·실제 CRM 브라우저 25검사 및 production 빌드 통과. [13차 검수 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **onboarding verification:** 2026-10-02 복구 후 최종 플랫폼 guard가 서버+5앱 production build와 98 suites/742 tests를 통과했다. 최신 preflight·문서·변경 범위 lint 통과 및 일회용 DB/프로세스 정리를 확인했다. [최종 재개 기록](common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md). 온보딩 코드 Docker 미반영, 일반 셀프 가입은 별도 범위이며 과거 자료 전환은 후속 사용자 정정으로 제외했다.

* **web-shell, dms:** 2026-10-02 상태 화면→본문 전환 시 공용 너비 측정을 다시 연결한다. 최초 로딩에서 ref가 없어 모바일 설정 색인이 넓게 남고 조직 선택기를 가리던 결함을 수정했다. 기존 반응형 정책을 유지한다.

* **crm, dms, verification:** 2026-10-02 이전에 남긴 서버 전체 회귀 중단과 preflight 실패를 복구했다. DMS 권한 요청 안내를 공용 오류 표면에 연결하고 메모/재시도를 보존했다. 서버 97묶음·739테스트, 전체 preflight, 격리 DMS guard/production 빌드, 오류 복구 브라우저 9검사 통과. [복구 결과](crm/planning/2026-09-30-menu-functional-audit.md).

* **onboarding, dms, sns:** 2026-10-02 복구 후 격리 DB의 19 migrations/90 triggers/drift 0·백업 복원과 공유 시나리오를 통과했다. 실제 두 계정 승인/회수·만료·알림/SSE/WebSocket·AI 원본 권한 재검사를 확인하고 DMS 회수/만료 신청 상태, 요청 창 최신 조회, SNS 중복 key와 공용 세션 children을 보완했다. 검증 한계와 증거는 [구현 대장](common/explanation/architecture/2026-10-01-onboarding-implementation.md)에 기록한다. Docker 미반영.

* **crm, server:** 2026-10-02 복구 후 실제 사업계획대비실적 검수에서 발견한 0원 청구계획 저장 누락을 수정했다. 월 지정 0원 행을 보존하고 중복 월은 저장 전에 거부한다. API 41요청·관련 서버 69테스트·원천 10조건·실제 브라우저 29검사(보고·MDI 확정/해제·계약 변경·연도·모드)를 통과했다. 전체 preflight는 병행 DMS 오류 표면 검사 실패로 별도 기록한다. [12차 후속 통합 기록](crm/planning/2026-09-30-menu-functional-audit.md)을 따른다.

* **local recovery, storage:** 2026-10-02 임시 설치 파일·미사용 Docker 빌드 캐시·실패 리허설 소유 자원을 정리하고 VHD를 압축해 C: 여유 약 139.6 GB를 확보했다. 사용자 Windows 재부팅 후 기존 18개 컨테이너·이미지 48개·DB 볼륨 보존과 DB 4개·Redis·API·5앱 로그인 화면/세션 응답을 검증했다. 기존 실행물 기준 개발 환경 복구 완료이며 병행 소스의 신규 배포 검증은 별도다. [복구·재개 기록](common/explanation/architecture/2026-10-02-docker-recovery.md).

* **onboarding, handoff:** 2026-10-02 WSL 재시작 전 [재개 지점](common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md)을 작성했다. 검증 완료/잔여, 설계, 혼합 작업트리 보관본과 실제 DB 재개 순서를 기록하고 복구 이후까지 작업을 멈춘다.

* **crm, server, types, docs:** 2026-10-02 사업계획대비실적 BPR-01–06: 0원/월 상쇄·청구계획 존재 기준, 전체 합계, 즉시 필터·차수 안내·조회 복구와 고정 열을 보완했다. 사용자 승인으로 WBS 대소문자 무시를 유지한다. 원천 10조합·서버 29+표적 1테스트·fixture 브라우저 20검사를 통과했으며 Docker/DB 장애로 실제 API/DB/셸 통합 검증은 대기다. [검수 12차](crm/planning/2026-09-30-menu-functional-audit.md)에 검증 경계와 잔여를 기록했다. Docker 미반영.

* **notification, dms, sns:** 2026-10-02 객체 권한 기준 목록·읽음 응답·SSE 재검사를 추가했다. 원문 정보 차단과 상태/읽음 이력 보존, 회수 후 클라이언트 재조회·늦은 응답 무시를 로컬 검증했다. 실제 DB·두 계정 검증과 Docker 반영은 남아 있다. [검증 대장](common/explanation/architecture/2026-10-01-onboarding-implementation.md).

* **deployment recovery, docs:** 2026-10-02 Docker 데이터 디스크 offline/I/O 장애와 부분 복구 실패, Windows 독립 복구 스크립트 및 기존 18개 컨테이너 보존 절차를 기록했다. 전체 WSL 재시작은 다른 세션의 작업 마무리·재개 기록 확인 후 진행한다. 복구/용량 정리 완료를 의미하지 않는다. [배포 설계 §19](common/explanation/architecture/2026-10-01-deployment-design.md#19-분리-후-격리-리허설-및-docker-환경-장애--2026-10-02).

* **deployment verification, docs:** 2026-10-02 배포 검사 분리 후 이전 검증본+수정 4개 파일로 격리 리허설을 시작했다. Admin image와 임시 DB 복원은 완료했으나 Docker SIGBUS/I/O 및 엔진 무응답으로 전체 리허설과 임시 자원 정리는 미완료다. 기존 로컬/실서버 교체·원격 push는 실행하지 않았다. [배포 설계 §19](common/explanation/architecture/2026-10-01-deployment-design.md#19-분리-후-격리-리허설-및-docker-환경-장애--2026-10-02)에 장애 증거, 범위 제한과 복구 후 승인 절차를 기록했다.

* **onboarding, dms, sns:** 2026-10-02 승인 조직 선택·개인/조직/전체 공개, 업무 문서의 개인 소유와 출처 조직 공개, SNS 개별 공유 승인/회수 및 DMS WebSocket 권한 재검사를 구현했다. PostgreSQL I/O 오류와 Docker API 500으로 실제 DB·브라우저 검증은 미완료이며 Docker 미반영이다. [검증 현황과 재개 순서](common/explanation/architecture/2026-10-01-onboarding-implementation.md).

* **crm, server, types, docs:** 2026-10-02 사업계획 등록 BPLAN-01–06: 빈 최초 차수·억원 소수/붙여넣기·행 삭제·일괄 저장과 복구, 승인된 미확정 차수 복사·진행 계약 불러오기와 기존 계획 이월 병존을 구현했다. API 44요청, 원천/변환 6검사, 브라우저 33검사, 관련 서버 23테스트와 빌드·preflight·문서 검증 통과. 전체 서버 검사는 병행 권한 테스트 실패가 남아 별도 기록한다. 격리 검증이며 Docker 미반영. [메뉴 기능 검수 11차](crm/planning/2026-09-30-menu-functional-audit.md).

* **deployment, server, docs:** 2026-10-02 사용자 승인으로 플랫폼 health의 CRM 업무 준비 서비스 의존을 제거하고 CRM schema 접근 검사로 분리했다. 배포 smoke는 업무 준비 API 대신 인증된 영업기회 목록을 조회한다. 로고·템플릿 검토·기존 업무 품질 상태는 CRM 소유 검사에 유지하며 DB/인증/DMS runtime 실패는 계속 배포를 차단한다. health 15개·배포 계약 49개 통과. CRM 업무 코드/설정/DB와 병렬 작업은 수정하지 않았다. [배포 설계 §18](common/explanation/architecture/2026-10-01-deployment-design.md#18-crm-업무-준비와-배포-기술-검사-분리--2026-10-02).

* **deployment verification, docs:** 2026-10-01 사용자 확인에 따라 진행 중 CRM과 중복 수정 없이 완료된 DB 범위만 추가 검증했다. 격리 DB의 12→18 migration, 89 trigger/drift 0, 기존 CRM 37개 테이블·27개 시퀀스 보존과 전체 재실행 보존을 확인했다. CI 저장소 URI 오류와 템플릿의 정상 binary/미확정 검토 상태를 구체화하고 [배포 설계 §17](common/explanation/architecture/2026-10-01-deployment-design.md#17-완료된-db-범위-추가-검증-및-준비-항목-구체화--2026-10-01)에 처리 순서를 기록했다. 전체 앱 최종 판정·원격 배포는 수행하지 않았다.

* **crm, server, types, docs:** 2026-10-01 계약대비실적 PERF-01–06: 원천 사업명 검색/즉시 필터·공통코드, 0원 실적 포함, 월별·연간 전체 합계, 손익 표시와 고정 열, 오류 재조회·보고 탭 활성화 갱신을 보완했다. 운영 검색·차이/달성률 확장을 보존하고 선택 ID 없는 청구실적 메뉴는 목록으로 진입한다. API 검색 모드/연도 검증과 [검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)을 동기화했다. 병행 작업의 사용자 인증 관계 조회와 migration/AI-RAG 정적 기준 불일치도 보완했다. Docker 미반영.

* **ci, verification, docs:** 2026-10-01 고정 작업본 `a36e84e4`로 server/db-init/5웹 Docker build, 복제 DB 이전·백업 복원, 5웹 인증 중계를 검증했다. 전체 리허설은 CRM의 CI 준비·견적/계약 템플릿 검토·기존 UI 표본 청구합계 4개 조건에서 실패했다. DMS 포함 나머지 owner readiness는 통과했다. 기존 런타임과 CRM 병렬 수정을 보존했으며 snapshot 이후 변경은 검증 범위에서 제외한다. [배포 설계 §16](common/explanation/architecture/2026-10-01-deployment-design.md#16-최신-작업본-스냅샷의-전체-앱-리허설--2026-10-01)에 실행 증거와 담당 후속 조치를 기록했다.

* **crm, pms, onboarding, database:** 2026-10-01 CRM 계획·원가·보고·운영 조회/저장/확정/재시도와 회계 인계를 업무 조직으로 제한했다. 조직별 차수·입력 기준과 공유 조직 선택을 추가하고 CRM→PMS 인계에서 양쪽 권한·동일 조직·최신 원천 대조를 적용했다. 기존 테스트 자료는 보존한다. [온보딩 구현·검증 대장](common/explanation/architecture/2026-10-01-onboarding-implementation.md)을 따르며 생성 문서·SNS 공유와 Docker 반영은 잔여다.

* **crm, server, docs:** 2026-10-01 청구실적 BILL-01–05 검수에서 목록의 원천 검색·정렬/매출 표시, 상세 복귀 조건, 월/금액 형식과 달성률, 0원 행·월순 보존을 보완했다. 조회 실패 시 저장을 막고 재조회·저장 실패 입력 보존·저장 중 편집 잠금을 적용했다. [메뉴별 검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)에 API·브라우저·서버 검사 증거와 유지한 월별 한 행 정책을 기록한다. Docker 미반영.

* **ci, database, docs:** 2026-10-01 승인된 배포 초기화 분리를 적용했다. 기존 DB는 `upgrade`로 seed를 재실행하지 않고, 빈 DB의 기준정보 `bootstrap`과 local/disposable `demo`를 명시적으로 구분한다. 운영·리허설은 upgrade를 고정하며 CRM seed 원본과 readiness는 보존한다. 기준정보 20개와 계정/온보딩 별도 준비, 필수 데이터 변경의 migration 승격 규칙은 [배포 설계 §15](common/explanation/architecture/2026-10-01-deployment-design.md#15-배포-upgrade--신규-bootstrap--개발-demo-분리--2026-10-01)에 기록했다.

* **crm, onboarding, database:** 2026-10-01 CRM 영업기회·고객·계약 기본 원장/이력에 업무 조직을 저장하고 신규 생성·원천 연결·차수·목록/상세·대시보드·계약 실적·승인함에 승인 조직 범위를 연결했다. 담당자 변경은 조직을 유지하며 세 입력 화면에 공통 조직 선택을 제공한다. 기존 테스트 데이터는 재배정하지 않는다. 격리 DB 15개 시나리오와 baseline/restore 검증을 수행했고, 계획·원가·보고·업무 문서·SNS 공유 잔여는 [구현 대장](common/explanation/architecture/2026-10-01-onboarding-implementation.md)을 따른다. Docker 미반영.

* **crm, server, database:** 계약 등록·상세 검수: 임시 저장의 빈 기간 보존, 확정 조건 검사, 담당자 도움창, 원가→매출 연동·마진 계산, 자동스플릿 표시·적용과 실패 복구를 보완한다. 계약 담당자 검색을 등록해 현행 37개 header/sidebar/화면 검색 inventory와 규칙 문서를 동기화한다. 실행 증거는 [메뉴별 검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)에 기록한다.

* **ci, docs:** 2026-10-01 CRM 병렬 작업을 보존하며 배포 seed 39개 실행 경로와 인증·공급자 설정 덮어쓰기, 샘플 상세 재생성을 확인했다. [배포 설계 §14](common/explanation/architecture/2026-10-01-deployment-design.md#14-crm-병렬-작업-보존-및-배포-초기화-감사--2026-10-01)에 초기화 분리·기술/업무 gate 변경안을 기록했다. 실제 Docker의 테스트 fixture로 선택 교체·image/설정 복구·DB 변경 후 rollback 금지·SQL 일부 실패 등 5개 제어 검증과 기존 계약 36개가 통과했다. Docker Desktop의 engine 용량 확인 경로를 보완했다. CRM 코드/seed와 기존 readiness 조건은 변경하지 않았다.

* **crm, server, types, docs:** 2026-10-01 빈 계약서 생성 대상에서도 DMS 템플릿 관리에 접근하도록 보완했다. 계약현황 전용 조회에서 원천의 수량×단가·전체 금액 기준 이익률과 등록일/고객사/이익 정렬을 적용하고 검색·행 상세 이동·조회 재시도를 연결했다. 원장/청구 계산은 보존한다. [CTLIST-01–05 검수](crm/planning/2026-09-30-menu-functional-audit.md)에 원천 함수·격리 API·브라우저 증거를 기록하며 Docker 미반영이다.

* **docs, verification:** 2026-10-01 CRM 계약서 검수에서 남았던 preflight 실패를 후속 확인했다. 다른 세션의 온보딩 공용 UI 수정이 반영된 현재 작업본에서 전체 preflight와 규칙 동기화를 재실행해 통과했으며, [검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)에 기존 실패 로그와 후속 통과 증거를 연결했다. 이번 후속에서는 제품 코드를 추가 변경하지 않았다.

* **ci, docker, docs:** 2026-10-01 배포 후속 로컬 검증에서 smoke 실패 전파·중단된 DB 배포 재실행 차단·격리 Git 권한·Prisma 사전 생성을 보완했다. 7개 실제 image build, clone 백업 복원과 strict 초기화 2회, 5웹 인증 중계 및 배포 계약 36개를 검증했다. 전체 리허설은 CRM 준비 4건으로 차단됐으며 성공으로 집계하지 않는다. [실행 증거와 잔여 조건](common/explanation/architecture/2026-10-01-deployment-design.md#13-로컬-후속-검증--2026-10-01)을 기록했다.

* **crm, server, types, dms, docs:** 2026-10-01 계약서 생성에서 선택한 템플릿과 현재 변수를 매번 반영하고, 사용자 승인에 따라 선택 정보 공란 생성과 최신 확정 차수 제한을 적용했다. 다운로드 오류 확인/기존 생성본 재다운로드, 검색·템플릿 선택 보존·담당자 표시와 DMS 한글 업로드 파일명을 보완했다. [DOC-01–05 검수](crm/planning/2026-09-30-menu-functional-audit.md)에 API·브라우저·DOCX 결과와 DC/빈 대상 잔여를 기록했다. Docker 미반영.

* **common, server, web, database:** 2026-10-01 공용 온보딩의 참여·소속/신규 조직/서비스 신청·승인 위임·이용권과 감사 이력을 구현했다. 5앱 공용 진입 화면, 서버 admission 및 검색/AI 현재 권한 재검사, 이용권 회수 후 알림/SSE 제한, 신규 계정 자동 조직 연결 차단을 추가했다. PMS 기본 등록·조회에는 승인된 업무 조직과 조직별 역할을 연결하고 담당자 변경 시 업무 조직을 유지한다. 격리 DB 이전/승인 경합과 Admin 브라우저 신청·승인 흐름을 검증했으며, 업무 조직·생성 문서·SNS 개별 공유는 [구현 대장](common/explanation/architecture/2026-10-01-onboarding-implementation.md)의 잔여 범위다. 실사용 DB/Docker 미반영.

* **web-shell, docs:** 2026-10-01 `showSsooErrorAlert`의 확인 안내를 공용 모달 스택에 표시해 견적 팝업 차단 안내가 기존 Dialog에 가리던 문제를 수정했다. 확인·닫기·Escape와 초안·작업창·포커스 복귀, 인쇄 재시도를 [브라우저로 검증](common/explanation/architecture/2026-10-01-popup-acknowledgement.md)했다. 일반 토스트 동작과 Docker 실행물은 유지했다.

* **docs:** 2026-10-01 [온보딩 서비스 기반 점검](common/explanation/architecture/2026-10-01-service-onboarding-readiness.md)을 추가했다. 그룹사를 포함한 폐쇄형 플랫폼에서 개인 소유·개인/조직/전체 공개 기준을 확정하고, 5앱의 기존 기반과 서비스 승인·업무 조직·생성 문서·검색/AI의 보완 항목 및 통합 검증 11개를 정리했다. 제품·DB 변경 없음.

* **crm, server, types, docs:** 2026-10-01 수금조건의 공통코드 이름을 견적/계약서에 반영하고 비활성 선택 보존·담당자 도움창과 부서 검색을 보완했다. 사용자 승인으로 국내외 미선택(`unspecified`)을 영업기회·계약 및 CRM 보고/계획/원가 경로에서 보존하며 기존 국내 데이터는 유지한다. API enum 문서와 견적 PDF·복구 검증은 [FORM-13–16 검수 기록](crm/planning/2026-09-30-menu-functional-audit.md)을 따른다. Docker 추가 반영은 수행하지 않았다.

* **ci, server, web, docs:** 2026-10-01 DMS 중심 배포 검사를 서버와 Admin/CRM/PMS/DMS/SNS로 확장했다. core/app/full health, `codex:platform-guard`, 서비스별 이미지·설정 manifest와 변경분 build, 백업 clone 리허설·strict DB 및 제한된 rollback을 로컬 구현했다. GitLab 최신 복구 변경은 내용 병합했으며 원격 배포는 미실행이다. [활성화 조건과 미검증 항목](common/explanation/architecture/2026-10-01-deployment-design.md)을 따른다.

* **database, docs:** guarded `db push`가 compose postgres의 `container_name`(`ssoo-postgres`)도 compose-local host로 허용한다. 준운영 서버 DB URL이 이 이름을 사용해 호환 경로 `db-init`이 거부되던 문제를 복구했다.

* **database, docker, docs:** pre-baseline DB 호환 경로의 `db-init`을 복구했다. compat SQL의 legacy `snapshot_json`/`ranker_code` 참조를 컬럼 존재 확인 후 실행하고, protected baseline migration이 만든 `pk_*` history 기본키를 Prisma 정본 `<table>_pkey`로 정규화해 `db push` 문법 오류를 막으며, seed 전에 history trigger를 갱신한다. 배포 중인 commit 상태를 재현한 로컬 PostgreSQL 리허설에서 2회 연속 완료를 확인했다.

* **ci, docker, docs:** GitLab 준운영 배포가 강화된 base compose만 사용해 server가 config validation으로 기동하지 못하던 문제를 준운영 전용 `compose.staging.yaml`(검증 우회 한정, DMS `prod` 역할 고정)과 pipeline `COMPOSE_FILE`로 복구했다. runtime profile contract가 overlay 고정값과 pipeline 적용을 검증하며, 진단 trace는 모든 URL의 userinfo 비밀번호를 마스킹한다.

* **ci, docs:** deploy 실패 시 rollback이 container를 재생성하기 전에 읽기 전용 runtime 진단(container 상태·health·로그·DB migration 이력, 비밀값 마스킹)을 trace에 남기고, 같은 진단을 `diagnose_runtime` manual job으로 제공한다.

* **ci, docs:** image 정리 후 처음 진행된 GitLab build가 Buildx filesystem entitlement(`fs.read=/dev/null`) 요구로 중단되던 문제를 복구했다. `docker compose config`로 확정된 최상위 secret 파일 경로만 `--allow=fs.read`로 허용하고 entitlement 검사 전체 해제는 사용하지 않으며, pipeline contract로 허용 경로를 검증한다.

* **ci, docs:** GitLab shell runner의 Docker 용량 부족으로 `verify`가 반복 실패하던 문제를 image 보관 정책으로 복구했다. verify/build 직전 서비스별 최근 commit build 3개와 `ci-backup` 2개만 남기고 중단된 verify image를 제거하며, container 참조 image·현재 `latest`·현재 pipeline SHA·last-backup manifest image는 항상 보존한다. 보관 개수와 dry-run은 CI 변수로 조정하고 pipeline contract로 보호 대상을 검증한다.


* **docs:** 2026-10-01 [온보딩 검토안](common/explanation/architecture/2026-10-01-account-onboarding-review.md)에 생성 경로와 무관한 공용 온보딩 방향과 조직 소유 범위 대조를 반영했다. PMS의 소유 조직, DMS·SNS의 공개 대상 조직, CRM 주요 원장의 소유 조직 부재를 구분하고 활성 DMS 조직 공개 문서 34개의 대상 조직 누락을 기록했다. 제품·DB 변경 없음.

* **crm, server, docs:** 2026-10-01 영업기회 확정/차수 추가의 영업상태 보존과 상태 선택 표시를 수정했다. 소수 수량 절사·DC의 미리보기/저장/계약 전환 계산을 일치시키고 할인 전 매출·실제 할인과 한도 안내를 추가했다. 정수 원장/DC 상한은 유지하며 정책 합의로 집계하지 않는다. FORM-08–12와 잔여 검수는 [메뉴별 검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)을 따른다. 기존 Docker에 추가 반영하지 않았다.

* **docs, ci:** 2026-10-01 실제 GitLab #184 배포 기록과 최신 원격 복구 코드를 기준으로 [배포 구조 개선 설계](common/explanation/architecture/2026-10-01-deployment-design.md)를 작성했다. 공통 서버/DMS 준비 상태 분리, 이미지·설정·DB 계약을 묶은 release 관리, 실제 DB 복제 리허설, DB 호환성에 따른 롤백, 변경분 빌드와 수용 조건을 정의했다. 설계만 작성했으며 구현·원격 설정·DB·배포는 변경하지 않았다.

* **docs:** 2026-10-01 [계정 생성 이후 조직·서비스 승인 점검](common/explanation/architecture/2026-10-01-account-onboarding-review.md)을 기록했다. 조직 없는 일반 계정에도 기존 역할에서 CRM/DMS/SNS 기능 권한과 PMS 메뉴 접근이 부여됨을 읽기 전용으로 확인했다. 관리자 생성·셀프 가입에 공통 온보딩, 조직·서비스별 승인과 기존 계정 이전 검토안을 제안하며 제품·실제 권한은 변경하지 않았다.

* **database, local Docker, docs:** 2026-10-01 현재 작업트리로 서버·다섯 웹을 로컬 Docker에 갱신했다. 기존 DB의 사업연도 권한 이전 시 `updated_at` 기본값 부재를 보완하고 회귀 검증을 추가했다. 계정·공통코드·사업연도와 문서 114개 보존, 전체 baseline 및 다섯 서비스 브라우저 로그인·로그아웃을 확인했다. 회원가입 진입은 다음 검토 대상으로 남긴다. [로컬 반영 기록](common/explanation/architecture/2026-10-01-local-docker-refresh.md)을 따른다.

* **web-shell, web, docs:** 2026-09-30 사용자 확정 기준에 따라 오류 처리 경로를 공용 템플릿으로 통일했다. 오류·검증 경고·Promise toast, native 오류 안내, 이력·권한·SNS 복사 실패와 DMS 대화/부분 실패를 연결하고 우회 검사를 build/preflight/PR에 추가했다. 대화 스트림 실패 시 부분 응답을 유지하고 사용자 취소로 덮이지 않게 수정했다. [오류 처리 경계 검증](common/explanation/architecture/2026-09-30-error-recovery-verification.md)을 따르며 외부 환경 검증은 보류한다.

* **crm, server, docs:** 2026-09-30 영업기회 등록/상세의 연동 매출 편집·절사 보존·0수량 계산·선택 입력과 용역 저장·기간 표시를 수정하고 차수/확정/삭제/계약 작업을 양식에 연결했다. 계약취소는 영업기회 확정을 유지한다. 계약 API도 빈 계열구분을 허용한다. FORM-01–07과 잔여 판단은 [검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)을 따른다.

* **crm, server, types, docs:** 2026-09-30 영업기회 현황의 원천 계산/정렬/표시 단위·검색 범위와 입력 보존·11건 이상 결과 누락·이전 차수 키보드 이동을 수정했다. `view=source-list`와 이전 차수 `sourceTotals`로 표시 계산을 분리하며 견적·계약 원장 금액과 일반 작업공간 pagination은 유지한다. [메뉴별 검수 대장](crm/planning/2026-09-30-menu-functional-audit.md)의 LIST-01–06을 따른다.

* **web-shell, web, crm, docs:** 2026-09-30 [공용 홈·좌측 탐색 계약](common/explanation/architecture/2026-09-30-home-navigation-review.md)을 다섯 서비스에 적용했다. 홈은 고정 탭 하나로 유지하고 좌측은 업무 메뉴로 구분하며 저장 탭·업무 입력을 보존한다. CRM `/`는 대시보드, `/opportunities`는 기존 작업공간이며 과거 query 링크와 저장 탭을 이전한다. 메뉴/권한 데이터의 도메인 소유는 유지한다. 홈 회귀 검증을 기존 frame/preflight에 연결했다.

* **docs:** 2026-09-30 [서비스 홈·좌측 탐색 공용 계약 검토](common/explanation/architecture/2026-09-30-home-navigation-review.md)를 추가했다. 5앱의 메뉴 출처와 홈 연결을 비교하고 PMS 실행 DB의 홈 비표시/비활성을 확인했다. DMS의 고정 홈·업무 트리 구분을 공용 계약으로 확장하는 안과 CRM 홈/작업공간 분리·기존 URL/탭 보존안을 정리했다. 제품 코드·메뉴·DB 변경 없음.

* **crm, server, types, docs:** 2026-09-30 [메뉴별 기능 검수](crm/planning/2026-09-30-menu-functional-audit.md)의 대시보드 차이 3건을 수정했다. 그룹별 최신 확정 차수를 집계하고, DC·절사 전 수량×단가와 그룹 등록 역순 최근 5건을 원천 데모에 맞췄다. 서버 619테스트·실제 API 23요청/원천 함수 8상태 대조·관리자/조회 계정의 데스크톱/모바일·새 차수 생성 후 금액 유지 검증 통과. 견적/계약 및 SSOO 운영 지표의 정본 금액 계산은 보존했다. 공용 DB 적용과 다른 메뉴의 전수 완료를 의미하지 않는다.

* **dms, pms, server, docs:** 2026-09-30 오류 공용화 후속 로컬 검증에서 DMS 저장 실패 시 편집기 유지·실제 409 비교 정보 전달, PMS 등록 버튼·부분 저장 재시도의 중복 생성 방지를 보완했다. 다섯 앱의 대표 양식/부분 실패와 실제 root Provider 예외·복구를 검증했다. 외부 환경은 사용자 확인에 따라 미정으로 유지한다. [후속 검증 기록](common/explanation/architecture/2026-09-30-error-recovery-verification.md)을 따른다.

* **web-auth, web-shell, web, docs:** 2026-09-30 [공용 오류 안내·복귀 계약](common/explanation/architecture/error-recovery.md)을 5앱 경계·본문/양식·인증/접근 복구에 적용했다. 재개 검증에서 계정 초기화 뒤 stale 권한 응답, 세션 복원 전 서비스 조회, 캐시 본문 소실과 Retry-After metadata 유실을 보완했다. 공용 검증 126개·5앱 CLI 57개 묶음·공용 컴포넌트 6개 묶음·DMS 업무 10개와 앞단 Nginx 장애를 확인했다. [검증 보고서](common/explanation/architecture/2026-09-30-error-recovery-verification.md)에 E01–E32/F01–F09의 구현/증거 수준과 미검증 범위를 기록하며 최종 검사 상태는 [실행 대장](common/explanation/architecture/error-recovery-ralph-plan.md)을 따른다. 운영 배포나 모든 업무 실패 조합의 전수 완료로 집계하지 않는다.

* **docs:** 2026-09-30 [웹 오류 안내·복귀 동선 조사](common/explanation/architecture/2026-09-30-error-surface-audit.md)를 추가했다. 5앱과 공용 브라우저 패키지 1,016개 소스 검색 대장, 잘못된 주소 10건·API 장애 주입 4건의 재현 결과, 공용 템플릿과 복귀 계약 제안을 기록한다. 전체 업무 오류의 런타임 검증이나 템플릿 구현 완료를 의미하지 않는다.

* **admin, docs:** 2026-09-30 Admin 접근 제한 화면의 막힌 동선을 보완했다. 기존 서비스 홈 접근 snapshot으로 이동 버튼을 표시하고, 서버 로그아웃 성공 후 로그인 화면으로 돌아가 다른 계정으로 로그인할 수 있다. 권한 확인 실패·서비스 없음·로그아웃 실패의 안내와 재시도를 제공한다. [인증 흐름](common/explanation/architecture/auth-system.md)의 Admin 복구 동선을 따른다.

* **web, docs:** 2026-09-23 승인된 공용 로그인 옵션·검색 결과 표현·상단 검색 배치와 문서관리 설정·작은 화면 대화 도구 보완을 현재 작업 기준으로 묶었다. [문서관리 최신 핸드오프](dms/planning/2026-09-23-assistant-history-layout-handoff.md)와 [로컬 Docker 배포 기록](common/explanation/architecture/2026-09-23-local-docker-handoff.md)을 따른다. 기존 개발 데이터 유지, 다섯 서비스 실제 접속 확인 완료. 권한 관리 요약 카드 줄바꿈과 검색창 배경 차이 잔여는 해결로 집계하지 않는다.

* **docs:** 2026-09-18 승인-06 [운영 출시 입력·실행 준비](common/explanation/architecture/2026-09-18-production-launch-inputs.md) 정리. 출시 검사 도구 7종 자체 검사 통과, 실제 설정 파일 부재·미커밋 작업본으로 운영 검사 차단 확인. 제품 변경·배포·신규 승인 0, 21완료·1잔여·운영 증거 0/5 유지.

* **dms, web-shell, docs:** 2026-09-18 승인-15 문서 도식·휴대폰 도구 보완 완료. 네 종류/네 표시 경로·원문/검색·저장/재조회·실패 복구·좁은 화면 도구 배치를 검증했다. 기존 업무 11/11·다섯 웹 빌드·필수 검사 통과. 공용 배치는 문서관리만 선택 적용. [핸드오프](common/explanation/architecture/2026-09-18-document-diagram-handoff.md) 기준 **21완료·1잔여·운영 증거 0/5**.

* **dms, docs:** 2026-09-17 [다이어그램 승인안](dms/planning/2026-09-17-diagram-approval-proposal.md)을 준비했다. 읽기·미리보기·인쇄에서 두 도식이 글로 표시되고 작은 화면 도구가 겹치는 현상을 재확인했다. 제품 미변경·신규 승인 0·추가 완료 0, 20/22 완료·2잔여·운영 증거 0/5 유지.


* **pms, server, database, types, docs:** 2026-09-17 사용자 승인-13 프로젝트 사용 설정 완료. 계정별 네 옵션 4/4, 별도 설정 진입·세 보기·완료 작업 표시·담당자 지정·배정/이슈 알림과 저장 실패 복구 구현. 서버 15/15·실제 요청 21/21·큰 화면/휴대폰·기존 업무 6/6·설치/복원·서버/다섯 웹 빌드 통과. 검증 데이터 정리 완료, 문서관리 계약 보존. [핸드오프](common/explanation/architecture/2026-09-17-project-settings-handoff.md) 기준 **20완료·2잔여·운영 증거 0/5**.

* **docs:** 2026-09-17 승인-13 [프로젝트 사용 설정 적용안](pms/planning/2026-09-17-settings-approval-proposal.md) 준비. 두 화면 크기·직접 진입·새로고침과 네 옵션 반영 누락을 재확인하고 구체적 화면/알림/사용자별 저장 범위를 정리했다. 제품 미변경·신규 0·추가 완료 0, 19완료·3잔여 유지.

* **web-auth, docs:** 2026-09-17 기존 알림 연결 오류를 재현하고 스트림의 이전 본문 길이·압축·전송 정보를 제거했다. 기존 화면·데이터 계약·재시도·파일 다운로드 보존. [검증 기록](common/explanation/architecture/2026-09-17-notification-stream-handoff.md)에 재접속·만료·기존 문서 업무와 통합 검증 결과를 기록한다. 승인 집계 19완료·3잔여·운영 증거 0/5 유지.

* **crm, server, database, types, docs:** 2026-09-17 승인-01 후속 단순 내부 승인 완료. 실제 한 명 지정·요청·본인 승인/반려·철회·이력과 원본/권한 검증. 서버 41/41·실제 요청 19/19·데이터 제약 4/4·두 계정/세 크기·기존 회귀 6/6·설치/복원·서버/다섯 웹 빌드 통과. 문서관리 기존 화면·연동 유지. [핸드오프](common/explanation/architecture/2026-09-17-contract-internal-approval-handoff.md) 기준 19완료·3잔여·운영 증거 0/5.

* **crm, dms, server, docs:** 2026-09-17 사용자 선택 승인-01의 1번 범위 완료. 자동 생성 기록 안내와 역할별 건수·생성 시각 표시, 새 기록 문구를 보정했다. 요청/응답·상태값·기존 기록 보존, 작은 계약 화면의 안내 줄바꿈 확인. 서버 27/27·실제 대조 13/13·세 크기·기존 고객관리 2/2·문서관리 4/4. [핸드오프](common/explanation/architecture/2026-09-17-contract-records-handoff.md) 기준 19완료·3잔여, 실제 담당자별 결재 미구현·운영 증거 0/5. 알림 연결 오류 별도 관찰은 다음 내부 점검 대상으로 기록했다.

* **docs:** 2026-09-17 기존 승인-01의 [계약 승인 처리안](common/explanation/architecture/2026-09-17-contract-approval-review.md)을 구체화했다. 역할별 자동 기록과 실제 담당자별 결재를 구분하고 두 범위의 승인·검증 조건을 정리했다. 제품 미변경·신규 0·추가 완료 0으로 18완료·4잔여·운영 증거 0/5 유지.

* **sns, server, docs:** 2026-09-17 승인된 링크·이미지 첨부 완료. 입력·미리보기·게시·확대·권한과 실패 복구·중복 방지·파일 정리 검증. 서버 44/44·실제 요청 41/41·저장 4/4·세 크기·기존 고객관리/문서관리 6/6. [핸드오프](common/explanation/architecture/2026-09-17-post-attachments-handoff.md) 기준 승인-05 전체 완료, 18완료·4잔여·운영 증거 0/5.

* **sns, server, docs:** 2026-09-17 사용자 승인-05 중 공유 창·복사·게시물 보기·권한/실패 복구 완료. 새 서버/커뮤니티 빌드, 서버 19/19·실제 요청 21/21·세 크기와 계정/탭·기존 영업 2/2·문서 4/4 검증. [핸드오프](common/explanation/architecture/2026-09-17-post-sharing-handoff.md) 기준 공유 완료/첨부 2개 미완료, 전체 17완료·5잔여·운영 증거 0/5.

* **docs, sns:** 2026-09-16 승인-05 [공유·첨부 승인안](sns/planning/2026-09-16-share-attachments-proposal.md) 준비. 현재 미구현과 공유 우선 범위·첨부 후속 승인을 구분. 두 크기의 첨부 버튼 미연결 재현 4/4이며 기능 통과가 아니다. 제품 미변경·신규 0·추가 완료 0, 17완료·5대기·운영 증거 0/5 유지.

* **shared auth, server, testing, docs:** 2026-09-16 승인-22 이전 로그인 유지 토큰 재사용 차단 완료. 전체 토큰 비교·고유 발급·단일 교체와 기존 세션 1회 재로그인, 동시 복원·이동/로그아웃 충돌·문서 다운로드 보완. 서버 42/42·공용 41/41·최종 새 서버/다섯 웹 빌드·실제 브라우저·고객관리 2/2·문서관리 4/4 검증. [핸드오프](common/explanation/architecture/2026-09-16-token-replay-handoff.md) 기준 17완료·5대기·실제 운영 증거 0/5.

* **shared auth, server, types, testing, docs:** 2026-09-16 승인-09 정상 비로그인 처리 완료. 세션 쿠키 부재만 명시적 비로그인으로 구분하고 상태 정리·보호된 파일 거절·기존 오류와 화면을 보존했다. 서버 21/21·공용 상태/중계 26/26·새 서버/다섯 웹 빌드·다섯 서비스 실제 브라우저·고객관리 2/2·문서관리 4/4 통과. 이전 토큰 재사용과 빠른 로그아웃 경쟁은 승인-22 검토안으로 남겼다. [핸드오프](common/explanation/architecture/2026-09-16-anonymous-session-handoff.md) 기준 16완료·6대기·실제 운영 증거 0/5.

* **server, testing, docs:** 2026-09-16 승인-21 답글 원문 일치 검사 완료. 잘못된 원문 4종 거절·저장 0건, 정상 요청/화면 저장과 기존 업무 회귀 통과. 관련 서버 16/16·새 서버 빌드·다섯 웹 빌드 불변. [핸드오프](common/explanation/architecture/2026-09-16-reply-parent-handoff.md) 기준 완료 +1·신규 0, 15완료·6대기·운영 증거 0/5.

* **sns, server, testing, docs:** 2026-09-16 승인-04 댓글 열람·일반 작성·입력 보존·실패 복구·권한 구분과 활성 댓글 집계 완료. 관련 서버 8/8·새 서버/커뮤니티 빌드·브라우저 8묶음·고객관리 2/2·문서관리 4/4 통과. [핸드오프](common/explanation/architecture/2026-09-16-comments-handoff.md) 기준 완료 +1·신규 답글 원문 연결 문제 +1로 총 21항목·14완료·7대기. 운영 증거 0/5 유지.

* **sns, testing, docs:** 2026-09-16 사용자 승인-03 게시판 생성 완료. 입력·취소·중복/실패 재시도·목록 재조회·생성 확인 링크·권한 거절을 연결하고 기존 상세·프로필·문서 업무를 보존했다. 입력 8/8·새 커뮤니티 빌드·실제 브라우저 6묶음·고객관리 2/2·문서 업무 4/4 통과. [핸드오프](common/explanation/architecture/2026-09-16-board-creation-handoff.md) 기준 완료 +1·신규 0으로 13완료·7대기·운영 증거 0/5.

* **web-auth, testing, docs:** 2026-09-16 사용자 승인-20 공용 프로필의 변경 직후 표시 갱신 완료. 관련 조회만 새로 읽고 늦은 응답이 최신 화면을 덮지 않도록 보완했다. 요청 검사 7/7·다섯 새 빌드·15개 실제 브라우저 실행 묶음·고객관리 2/2·문서 업무 4/4 통과. 기존 화면·공개 계약·문서 업무 보존. [핸드오프](common/explanation/architecture/2026-09-16-profile-refresh-handoff.md) 기준 완료 +1·신규 0으로 12완료·8대기·운영 증거 0/5.

* **server, web-auth, docs:** 2026-09-15 사용자 승인-19 공용 프로필의 비활성 상태 반영 완료. 조회·저장 거절, 기술 관계/원본 활성 조건과 재조회 404 후 이전 표시 제거를 적용하고 기존 활성 프로필 저장·문서 업무 계약을 보존했다. 빠른 팔로우 저장 후 표시 잔존은 신규 승인-20으로 분리했다. 다섯 서비스 새 빌드·실제 화면·계정 전환, 서버 15/15·실제 요청 8/8·고객관리 2/2·문서 업무 4/4 통과. [핸드오프](common/explanation/architecture/2026-09-15-profile-state-handoff.md) 기준 완료 +1·신규 1로 11완료·9대기, 실제 운영 증거 0/5.

* **sns, server, docs:** 2026-09-15 승인-02 전문가 검색 완료. 이름·소개·기술 조회, 실제 분류·결과·페이지·프로필 이동·오류 복구·사용자 범위를 검증했다. 기존 응답 필드와 DMS/공용 프로필 구현은 보존한다. 공용 프로필 비활성 상태 문제를 승인-19로 추가했다. [핸드오프](common/explanation/architecture/2026-09-15-expert-search-handoff.md) 기준 완료 +1·신규 +1로 10완료·9대기·운영 증거 0/5.

* **pms, dms, testing, docs:** 2026-09-15 승인-18 검색 직접 접속·로그인 복귀·새로고침/필터 복원과 프로젝트 동일 사용자 탭 보존을 완료했다. 문서관리 기존 루트·빈 입력·문서 업무·권한·서버 계약은 보존한다. 두 앱 새 빌드·보존 검사·관련 회귀 20/20·실제 브라우저를 확인했다. 구현 중 반복 갱신/빈 입력 보정과 요청 제한 실패 원본을 남겼다. [핸드오프](common/explanation/architecture/2026-09-15-search-entry-handoff.md) 기준 완료 +1·추가 0, 9완료·9대기·운영 증거 0/5.

* **admin, pms, sns, dms, testing, docs:** 2026-09-14 사용자 승인-17로 네 서비스 통합 검색의 좁은 작업공간에서 결과를 먼저 표시한다. 기존 공용 선택값 한 줄씩만 지정하고 패널 조작·넓은 배치·문서 업무·검색/저장 계약을 보존했다. 다섯 앱 새 빌드·최종 관련 회귀 15/15·직접 브라우저를 확인했다. 최초 실패와 미해결 검색 주소/복원은 승인-18로 분리했다. [최신 핸드오프](common/explanation/architecture/2026-09-14-service-search-panel-handoff.md) 기준 총 18항목 중 8완료·10대기, 실제 운영 증거 0/5다.

* **crm, web-shell, testing, docs:** 2026-09-14 승인-16으로 고객관리 검색에서 작업공간이 부족하면 결과를 먼저 표시하도록 기존 공용 접기 선택값을 연결했다. 공용 기본값·다른 앱·문서관리 동작을 보존하고 다섯 앱 빌드·고객관리 회귀 7항목·문서관리 관련 회귀 3항목·실제 브라우저를 확인했다. 최초 로그인 제한 실패 1건은 보존하고 별도 재실행 통과를 기록했다. [최신 핸드오프](common/explanation/architecture/2026-09-14-crm-search-panel-handoff.md). 다른 네 서비스 같은 관찰은 승인-17로 추가해 17항목 중 7완료·10대기, 운영 증거 0/5다.

* **crm, testing, docs:** 2026-09-14 사용자 승인-08로 통합 검색 직접 접속·새로고침의 기존 검색 화면 연결을 복구했다. 검색어·필터·탭 구분·한도 처리를 보존하고 새 고객관리 빌드·검색 회귀 2/2·기존 회귀 4/4·두 크기 직접 브라우저를 통과했다. 작은 화면 보조 영역 가림은 별도 승인-16으로 등록했다. [최신 핸드오프](common/explanation/architecture/2026-09-14-crm-search-route-handoff.md) 기준 16항목 중 6완료·10대기, 실제 운영 증거 0/5다. 문서관리·공용 화면·서버 계약은 이번에 변경하지 않았다.

* **crm, testing, docs:** 2026-09-14 사용자 승인 후 열린 탭 16개 한도에서 현재 입력과 화면을 유지하고 안내·주소 복구를 적용했다. 기존 탭 선택·닫기 후 재시도·방문 기록·직접 접속/새로고침을 두 크기로 확인했다. 새 고객관리 빌드, 탭 회귀 2/2와 기존 입력/저장 회귀 2/2 및 직접 브라우저 통과. [최신 핸드오프](common/explanation/architecture/2026-09-14-crm-tab-limit-handoff.md)에 입력 연결 완료 / 탭 한도 문제 완료를 구분하고 총 5완료·10승인 대기로 갱신했다. 문서관리·다른 서비스 제품과 업무 저장 계약은 유지했다.

* **crm, testing, docs:** 2026-09-14 사용자 승인-11 중 영업기회 다중 탭 입력 연결을 보정했다. 기존 화면별 연결을 재사용하며 배치·필수 조건·선택지·저장·확정 잠금을 유지했다. 새 고객관리 빌드와 클릭 36/36·등록 2건·수정 1건·기존 필수 입력을 포함한 두 크기 회귀 2/2를 통과했다. [처리 결과](common/explanation/architecture/2026-09-14-crm-input-binding-handoff.md)와 다음 탭 한도 승인안을 분리했다. 총 4완료·1부분 완료·10대기이며 문서관리 제품·다른 서비스 제품은 이번에 변경하지 않았다.

* **crm, admin, pms, scripts, docs:** 사용자 승인-14로 크기 전환 시 본문 틀을 유지해 미저장 입력·열린 창·태스크 선택 초기화를 보정했다. 새 빌드 반복 전환 24회·실제 등록/재조회 6건·기존 초안 4건·권한 거절 3건 및 기존 필수 입력 회귀 2건을 통과했다. 재발 검사와 [핸드오프](common/explanation/architecture/2026-09-11-launch-approval14-handoff.md)를 추가했다. 기존 화면·저장 계약·DMS 제품을 보존했다. 다중 탭 입력 이름 연결은 승인-11로 남기고 총 4완료·11대기, 운영 출시 증거 0/5다.

* **crm, testing, docs:** 사용자 승인-12에 따라 기본 영업기회 등록의 예상계약기간 뒤에 다음 행동 필수 입력을 추가하고 계열구분의 필수 표시·입력 검사를 맞췄다. 기존 작업공간과 같은 입력·저장 연결을 재사용하며 서버 계약·문서관리 동작은 유지한다. 실제 누락 검사·저장·수정·오류 표시·확정 잠금 회귀를 추가했고 최종 빌드·관련 서버 171건·기존 데이터 표시를 포함한 두 크기 브라우저 4건이 통과했다. 여러 양식 탭을 함께 열어도 이번 두 항목의 이름과 입력이 올바르게 연결되도록 화면별 고유 식별자를 사용한다.

* **crm, testing, docs:** 승인-07에 따라 영업기회·계약 주요 화면이 시험용 이름의 데이터만 표시하던 세 제한을 제거했다. 기존 서버 조회·권한·최신 차수·확정 조건을 보존하고, 일반 식별자의 원장 데이터로 목록·검색·상세·집계·계약서 대상·청구 대상을 확인하는 실제 브라우저 회귀 검사를 추가했다. 새 CRM 빌드·관련 서버 테스트 171건·실행 검사 11건·1440px/390px 회귀가 통과했다. 다른 승인 항목과 DMS 제품 계약은 변경하지 않는다.

* **docs, launch:** 9월 11일 검증 결과와 승인 대장을 14항목으로 동기화했다. 검증 당시 작업본의 통합 45/45·핵심 상태 83/83·DMS 회귀 12/12 통과와 운영 패키지 검사 실패·실제 운영 증거 0/5를 구분한다. 영업관리·관리·프로젝트의 화면 크기 전환 시 미저장 입력 소실은 승인 후 수정 대상이며 제품에는 적용하지 않았다. 최종 결과 정리로 바뀐 세 문서와 이전 검증 작업본을 별도 비교 기록에 남긴다.

* **testing, launch, docs:** DMS 회귀 검사가 이전 검색 문구와 루트 새로고침 뒤 문서 자동 활성화를 전제로 중단되는 점을 재현했다. 검사 세 파일만 현재 공용 검색 이름, 기존 문서 탭의 명시 선택, 검증 전용 기본 주소를 사용하도록 맞춘다. DMS 화면·사용 방식·API는 변경하지 않는다. 기본 영업기회 등록의 필수 항목 불일치도 실제 저장 오류로 재현해 승인 대장에 추가하며, 검사 코드 변경 이후 최종 작업본 검증을 다시 준비한다.

* **crm, docs:** 같은 최소 너비 문제가 영업기회 작업공간 양식에서도 920px 폭으로 재현되어 기본 양식과 작업공간 양식 두 곳에만 폭 보정을 적용했다. 탭 한도 뒤 주소·본문 불일치는 별도 승인 후보로 기록하고, 이후 검사 결과는 작업본 지문을 바꾸지 않는 실행 증거 보고서에 분리한다.

* **crm, launch, docs:** 모바일 영업기회 등록 양식이 내부 표의 최소 너비를 따라 화면 밖으로 늘어나는 현상을 브라우저에서 재현하고, CRM 양식의 최소 너비만 보정했다. 일반 업무 데이터 제외·통합 검색 직접 접속·운영 의존성 검사 실패는 사용자 승인 대장에 분리했으며 DMS 화면·API 계약과 공용 UI는 변경하지 않았다. 새 빌드·브라우저 검증 전이므로 수정 완료 및 출시 가능을 선언하지 않는다.

* **launch, docs:** 2026-09-11 전 서비스 출시 준비 5단계 Ralph 실행 계획과 별도 사용자 승인 대장을 추가했다. DMS 검수 완료 화면·사용 방식·API 계약과 모든 서비스의 사전 승인 경계를 고정하고, CRM의 명백한 미정리 화면만 기존 기능·계약 보존 범위에서 선행 정리한다. 기존 서버는 설정·이미지 변경 없이 재시작해 준비 상태를 복구했으며, 과거 기능 검증과 현재 화면·운영 출시 검증은 구분한다.

* **crm, web-admin, web-dms, docs:** GitLab 의도 보존 통합·양 원격 게시 뒤 기능/운영 회귀 기준선과 사용자가 제기한 UI 실사용성 문제를 분리한 handoff를 추가했다. 기존 strict demo 45/45와 OPS 폐쇄 기록은 회귀 하한선으로 보존하되 UI 다듬기는 미착수 0%로 재분류하고, 원천 17화면과 CRM 확장·Admin/DMS 연결 화면의 전수 결함 원장, 1440×1000·1366×768·390×844 브라우저 flow, Behavior Impact Gate, 순차 `web-ralph` 완료 조건을 고정했다.

* **dms, ci, docker, docs:** GitLab `development`의 WS-021/022와 exact-SHA 배포·rollback·BuildKit 복구 변경을 현재 SSOO 정본에 의도 보존형으로 통합하기 위한 Ralph 계획을 확정했다. 현재 Admin/CRM/PMS/DMS/SNS 포트, Node 22.13+/pnpm 11.13.1, Docker secret/cache/runtime role, CRM strict demo, DMS shell 내 empty/error/retry 동선을 불변식으로 두고 merge commit과 publish 전에 정적·build·server·CI·CRM 45/45·desktop/mobile 브라우저 gate를 모두 통과하도록 차단한다.

* **crm, scripts, docs:** 현재 작업본의 데모 100% 판정을 `verify:crm-current-demo` 단일 strict gate로 재구성했다. 격리 DB의 실제 auth/profile·영업기회/견적·계약/청구·사업계획/실적·원가/보고를 실행하는 core runtime verifier, server/CRM/Admin/DMS live PID와 current build artifact fingerprint를 기록하는 runtime manifest schema 2, SRC 28점·UX 17점의 exact one-to-one executable mapping과 stale/partial/forged 음성 self-test를 추가했다. 기본 `verify:crm-migration-completion`은 더 이상 정적·로컬 PASS만으로 완료를 선언하지 않고 이 strict gate에 위임한다.

* **crm, scripts, docs:** 기존 strict demo 45/45 산정을 재감사해 문서상 폐쇄 원장과 현재 revision 증명을 분리했다. tracked/untracked 실제 파일 경로·형식·실행 비트·내용 SHA-256을 묶는 worktree identity를 추가하고, CRM local report와 target UI/UX manifest를 schema 2로 올려 시작·종료·검증 시점 identity가 다르거나 기존 schema 1 증거이면 fail-closed 처리한다. 기존 S12 17화면·83상태와 BT 실행 기록은 역사 증거로 보존하되 같은 identity의 fresh DB/API/browser runtime report까지 다시 통과하기 전에는 현재 revision 45/45를 선언하지 않는다.

* **crm, scripts, docs:** CRM S15 browser evidence를 schema 3으로 올리고 제출자가 적던 surface `assertions: true`를 금지했다. API evidence의 CRM/DMS snapshot ID·source·ready/0 blocker/0 degraded/유효시간을 검증해 CRM/Admin/DMS 접근성 snapshot의 실제 문구 및 반복 횟수와 결합하고, 두 browser run에서 seller CI endpoint 200 요청과 preview/print의 접근 가능한 CI image를 직접 확인한다. 수동 assertion 위조, CI 요청·image 누락, snapshot identity 불일치, Admin readiness card 누락 음성 fixture를 추가했다.

* **crm, scripts, docs:** CRM S15 final browser evidence를 schema 2로 강화했다. 모든 browser/DMS evidence 파일은 manifest 기준 상대 경로와 real evidence root 안에 있어야 하며 absolute/`..`/symlink 이탈과 파일 재사용을 거부한다. 각 PNG의 IHDR를 desktop 1440×1000 또는 mobile 390×844와 exact 비교하고 두 run의 network log에 CRM/Admin/DMS production origin이 모두 있어야 한다. production quote의 subtotal-discount-total 산식을 검증하고 preview/print snapshot 및 실제 PDF parser·DOCX ZIP/XML에서 법인·고객·영업기회·담당자·금액과 unresolved placeholder 0을 직접 산출한다. path/symlink/viewport/origin/금액 산식/artifact content 음성 self-test를 추가했으며 실제 EXT-01/02와 production evidence가 없어 Goal은 계속 active다.

* **crm, scripts, docs:** 사용자 제공 CRM prototype의 동일 이름 중첩 다운로드 구조를 직접 재현해 `CRM_SOURCE_PROTOTYPE_DIR` 공용 resolver를 추가했다. entry file이 직접 있는 앱 루트 또는 sibling 없는 단일 wrapper만 허용하고 다중 후보·sibling 혼합은 거부한다. capture와 goal-contract가 같은 해석을 사용하며 direct/wrapper/ambiguous negative self-test 및 실제 상위 제공 경로의 45/45 전체 계약 PASS를 확인했다.

* **crm, scripts, ci, docs:** CRM S15의 API 준비 증거와 최종 런칭 증거를 분리했다. `verify:crm-go-live`는 이제 `PASS_LIVE_API_READY`, `finalGoLive: false`, `browserRequired: true`만 기록한다. 새 `verify:crm-go-live:final`은 같은 deployment/release/API evidence와 DMS 5-track FINAL GO에 24시간 이내 서로 다른 fresh Playwright CLI desktop/mobile context의 12개 고유 snapshot/PNG, 실패·overflow 0, logout/session 삭제, 실제 견적 PDF·DMS DOCX/PDF binary·size·SHA-256·seller/CI hash를 결합한 경우만 `CRM-S15-FINAL-GO-LIVE` PASS를 낸다. synthetic/mobile 누락/console error/CI mismatch/DMS NO_GO negative self-test를 preflight와 PR validation에 연결했다. 실제 EXT-01/02와 production evidence는 아직 없어 Goal은 active다.

* **crm, scripts, ci, docs:** CRM S15 외부 입력 인수와 실환경 런칭 판정을 자동화했다. 승인 법인정보·owner·CI PNG/JPEG/GIF/WEBP binary의 MIME/size/SHA-256을 credential 없는 packet으로 고정하고, 기존 production env gate 뒤 live API/database readiness, CRM/Admin/DMS release identity, seller field·CI hash, CRM/DMS owner와 Admin bridge ready/blocker 0을 한 세션에서 확인한 뒤 logout하는 `verify:crm-go-live`를 추가했다. evidence는 `credentialsStored: false`이며 packet의 password/token/secret/API key/connection string key를 fail-closed로 거부한다. in-memory positive/negative self-test를 preflight와 PR validation에 연결했다. 실제 EXT-01/02 값과 production browser 증거는 제공 전이므로 Goal은 active다.

* **crm, database, server, web-admin, web-dms, scripts, docs, instructions:** CRM Phase 2 S12~S14 최종 검증을 폐쇄했다. REF-01 17개 화면·83개 상태의 source/desktop/mobile 구조·interaction·content visual diff와 browser E0, 견적 원천 금액·CI·담당자·인쇄 PDF·DMS DOCX/PDF를 통과해 SRC 28/28, UX 17/17, strict demo 45/45를 달성했다. BT-24 clean/populated/failed migration rollback·exact restore는 launch migration 10개·trigger 82개·drift/residue 0, BT-25는 CRM 23 suite·171 test·4개 production build·5 OpenAPI 문서 458 operation·security high/critical 0, BT-26은 격리 DB/runtime/process 파기 후 residue 0을 기록해 OPS 17/17을 달성했다. 원천 견적 스타일은 metadata가 필수인 좁은 source-fidelity 경계로 보존하고 정적 guard·규칙 정본을 동기화했다. 실제 런칭은 EXT-01 법인값/CI와 EXT-02 production endpoint/credential 적용 전까지 active로 유지한다.

* **web-shell, automation, docker, docs, instructions:** 검색 입력 autofill 무결성 검증을 Admin/CRM/PMS/DMS/SNS 고정 5앱 계약으로 재통합하고 앱 선택·CRM 제외 실행 분기를 제거했다. 제품 차단식은 특정 `admin` 값이나 앱을 판별하지 않는 값-불문 계약으로 유지하고, 계정명·사번형·점 포함 ID·이메일형·한글 후보를 self-test와 Chromium native autofill 실패주입에 분산해 특정 자격증명 값에 결합되지 않음을 검증한다. CRM 15개 입력은 전수 정적 inventory와 공용 shell/대표 계약 GET query·reload 브라우저 흐름으로 나머지 네 앱과 같은 gate에 포함한다. 최신 5앱 production 이미지 build·동시 recreate·health, 자동 Playwright 2 tests, CLI desktop/mobile와 DMS guard를 통과했으며, 당시 전역 preflight에서 분리된 CRM 견적서 스타일 경계 32건은 이후 source-fidelity metadata 예외로 폐쇄했다.

* **web-shell, web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, automation, scripts, ci, docs, instructions:** 검색 입력·autofill 무결성 2차 Ralph 구현을 적용했다. 목적 중립 `Input`은 유지하고 공용 DataWorkspace·PMS page filter의 동적 text renderer와 CRM 계약청구실적 검색까지 포함한 36개 header/sidebar/DataGrid/viewer/화면별 검색·filter·lookup을 `SsooSearchInput`의 stable signature, search semantics, password-manager hint, native autofill state 수용 guard로 이관했다. 공용 로그인/재설정/비밀번호 변경과 Admin 관리 대상 사용자/Client Secret의 credential signature를 분리했으며, 비제어 검색의 URL·탭 소유 `defaultValue` 변경도 DOM과 guard 기준값에 동기화한다. `verify:input-intent`의 AST inventory·raw 우회·빈 signature·예약 credential 충돌·credential contract·문서 수량·브라우저 증거 계약을 build/preflight/push guard/PR validation에 연결하고, 동적 signature는 공용 runtime assertion이 같은 canonical validator로 fail-closed 한다. `test:e2e:input-intent`로 5앱 공용 10필드와 앱별 대표 5필드의 Chromium native autofill 실패주입, 대표 5필드 `390×844` 한글 입력·overflow, 의도적 입력·CRM URL submit/reload를 반복 검증한다. DMS 대표 검색은 루트 셸을 보존하는 홈 `AI 검색` MDI 동선을 사용하며 화면별 query state·GET URL·API·Enter·clear·lookup 동작은 유지한다.

* **docs, web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns:** 저장 로그인 자격증명이 검색 입력에 주입되는 결함을 SSOO 전체 플랫폼 관점에서 재분류했다. 공용 검색 의미 계약과 비의도 autofill state 수용 차단을 이중 방어선으로 두고, 5앱의 화면별 검색·필터 로직은 유지하면서 입력 표면만 이관하는 1차 Ralph 설계, 정적 재발 gate, persistent-profile desktop/mobile 브라우저 수용 명세를 정본화했다. 제품 코드 적용은 설계 승인 후 2차 `web-ralph`로 분리했다.

* **scripts, docs, crm:** CRM S12 시작 감사에서 goal-contract가 REF-01 hash와 문서 UX 상태만 확인하고 실제 target source/desktop/mobile 상태 쌍을 강제하지 않던 gap을 폐쇄했다. `CRM_TARGET_UIUX_MANIFEST` 기반 `verify:crm-uiux-parity`와 최종 `:all` gate를 추가해 모든 필수 state의 고유 capture, 구조·interaction·content visual diff, 허용 차이 분류, browser E0 없이는 UX `완료`를 인정하지 않는다. REF-01의 17개 화면·source 필수 상태 81개를 독립 초기화 capture로 확장하고 상태 ID 완전성도 goal-contract에 연결했다. target pair가 없는 현재 UX 수치는 0/17로 유지한다.

* **web-crm, web-dms, server, scripts, docs:** CRM Phase 2 S11 production runtime contract를 폐쇄했다. CRM settings alias와 MDI/sidebar URL sync, persisted stale tab, operation source deep link를 보정하고 DMS settings history의 root home 복귀를 URL-first로 고정했다. 종료 점검에서 드러난 reports server→client query helper RSC 오류는 순수 query 모듈로 분리했다. standard와 승인 mapped origin에서 CRM/Admin/DMS login·API·deep link와 Socket.IO frame 송수신, 미승인 origin fail-closed, desktop/mobile E0를 통과해 `SRC-28`, `OPS-01`, `OPS-10`, `OPS-14`, `BT-17`, `BT-23`을 완료 처리했다.

## [Unreleased]

* **server, database:** 공통코드 마스터·이력과 기본 관리 API를 PMS에서 플랫폼 common으로 이전. 기존 API·화면·도메인별 코드 의미를 유지하고 데이터·이력·시퀀스 보존 migration과 검증을 추가. [소유권 계약](common/explanation/architecture/common-code-ownership.md).

* **crm, admin, server, database, types:** 사업연도 관리의 화면·API·권한·마스터/이력을 CRM으로 이전. 기존 `biz_year` 값·활성 상태·감사 이력을 보존하고 공통코드 재생성을 차단. WSL 중단 후 CRM production 빌드, 데이터 이전·복원, 단위 36개·API 27개와 격리 브라우저 CRUD·조회 전용 권한·모바일 검증을 완료. [이전 계약 및 재개 검증](crm/reference/business-year-ownership.md).


* **server, dms, tests:** 사용자 승인으로 남은 압축 처리 부품을 제거하고 기존 설치 계열의 메모리 처리 부품으로 교체했다. 문서 읽기·생성의 비동기 완료를 내부 저장 호출에 연결하고 검증 도구도 교체했다. 교체 전 합성 문서의 본문·서식·첨부·오류 결과를 회귀 기준으로 고정했다. 최종 감사 0건·서버 492건·캐시 없는 다섯 서비스/서버 빌드·영업/문서 회귀 16건을 통과했다. 실제 양식 업로드·견적 생성/다운로드·편집 첨부 3형식 및 문서 내부 13개 구성의 동등성을 확인했고 검증 자료를 정리했다. 화면·외부 연동 계약은 유지했으며 승인-10 완료로 총 3완료·12대기다. 운영 환경에는 배포하지 않았다.

* **docs:** 사용자 지적에 따라 승인-10의 완료 판정을 정정했다. 잔여 경고 1건의 취약 부품 제거·교체와 문서 동등성 검증을 입력 보존 작업보다 우선한다. 당시 상태는 2완료·1보완 중·12승인 대기였으며, 이후 위 후속 검증으로 잔여 해결을 완료했다.

* **dependencies, instructions, docs:** 사용자 승인-10으로 설치 가능한 공통 보안 의존성 수정과 아래 검증을 수행했다. 이후 잔여 1건 때문에 전체 완료 판정은 철회했다. 운영 감사 38→중간 1건, 치명·높음 0. 스타일 선택자 6.1.3의 기존 hover 규칙 누락을 6.1.4로 보정하고, 캐시 없는 최종 5앱 빌드·실제 CSS 15규칙·서버 482건·영업/문서 브라우저 16건·대표 화면 24상태·실행 검사 11건을 통과했다. DMS 제품 소스·API 계약과 최종 스타일을 보존했다. 수정 미배포 압축 처리 경고와 기존 다이어그램 글 표시는 별도 잔여/승인-15로 기록한다. 이 시점에 보고한 3/15 완료는 위 정정으로 대체하며 실제 운영 증거 0/5는 미해결이다.

### Documentation

* **database, types, server, web-crm, scripts, docs:** CRM Phase 2 S10 failure/recovery/secret masking을 폐쇄했다. attempt에 stable correlation, actor/time, owner/source link, server retryability와 recovery summary를 추가하고 공용 DB transaction 기본값보다 명시적 workflow correlation을 우선했다. HTTP exception/CRM evidence/DMS config·structured log에 recursive credential redactor를 적용했다. 격리 DB에서 actual failure `#6`→DMS 초안으로 원인 수정→retry `#7`, 원본 실패 보존, same correlation, repeat `409`, artifact hash 불변, duplicate 0을 통과했다. 관리자 8개 surface와 viewer/error/Authorization/OpenAPI/UI marker leak 0, desktop/mobile overflow·console error 0, DB/file residue 0을 확인해 `OPS-06`, `OPS-09`, `OPS-12`, `BT-21`, `BT-22`를 완료 처리했다.

* **types, server, web-crm, web-dms, web-admin, scripts, docs:** CRM Phase 2 S9 readiness consistency를 폐쇄했다. CRM/DMS owner에 공용 snapshot identity, 5초 refresh coalescing, 30초 expiry, 설정·재시도 invalidation과 probe failure `unknown/null` 계약을 적용하고 Admin은 owner snapshot만 exact pass-through하도록 변경했다. cache/invalidation unit test와 owner/API/proxy/Admin exact verifier를 통과했으며, desktop/mobile에서 동일 snapshot ID, expiry, refresh 복구, 실제 server 단절 시 두 owner `admin.bridge.unavailable`·null count, 재기동 복구와 console error/warning 0을 확인해 `OPS-04`, `OPS-13`, `BT-19`를 완료 처리했다.

* **database, types, server, web-admin, web-crm, scripts, docs:** CRM Phase 2 S8 permission/sample/AMS slice를 폐쇄했다. 계약·사업계획·원가/AMS·보고·공급자 설정 14 capability를 공용 permission resolver/guard와 UI snapshot에 연결하고 25개 CRM permission을 Admin live catalog로 전환했다. 격리 DB에서 역할 할당 admin 25/manager 21/user 14/viewer 8, 전체 120건의 seed 2회 불변과 원천 표본 6/7/53·5/44/35/5 fixed hash/2회 reseed, source 6→central 8 functional alias를 검증했다. actual API와 fresh role browser context에서 read/write/confirm/settings allow·deny를 확인했고, AMS 업체·복수 WBS·계획/실적 각 24셀 paste·reload·정산 확정 잠금/해제·cascade 삭제와 residue 0을 통과해 `SRC-24~27`, `OPS-03`을 완료 처리했다. 원천 시각 overlay가 남은 `UX-13~14`는 부분으로 유지했다.

* **web-auth, web-ui, web-shell, database, web-admin, web-crm, scripts, docs:** CRM Phase 2 S7 shared substitution을 폐쇄했다. CRM만 opt-in하는 ID-only 저장과 password visibility, 30분 idle session 연장/만료, profile optional field clear, password 변경 시 타 session revoke, Admin user/code/year allow·deny·중복 검증, seller/CI 저장과 견적·원천 계약·확정 계약 DMS 패킷 소비를 actual DB/API/desktop/mobile로 확인했다. 명시적 audit activity가 공통 fallback에 덮이던 결함을 수정하고 auth visibility control을 공용 Button `authIcon` 44px recipe로 옮겼으며, 기본 `/favicon.ico` 요청을 공용 `/ssot-icon.svg`로 연결해 404를 제거했다. 임시 code/year와 session을 정리하고 seller/profile/password를 원복해 `SRC-01~04`를 완료 처리했으며, 실제 운영 법인값 `EXT-01`과 overlay가 남은 `UX-12/15/16/17`은 별도 유지했다.

* **types, server, web-crm, scripts, docs:** CRM 사업계획대비실적에 additive `source-compatible` 모드를 추가해 원천 `app.bp_rpt.js`와 동일하게 확정 사업계획을 계획, 확정 계약 청구계획을 실적으로 비교한다. 기본 `extended-actual`의 계약 청구실적·직접실적·확정 내부원가/AMS 원가 확장은 그대로 보존했다. server/client가 함께 쓰는 query 정규화는 순수 모듈로 분리해 production 직접 URL·강제 새로고침의 RSC 경계도 닫았고 정적 gate는 두 모드의 서로 다른 fallback/actual 계약을 함께 강제한다. 격리 DB에서 의도적으로 다른 청구계획 913,500,000원/535,700,000원과 청구실적 150,000,000원/111,900,000원을 두 API/UI 모드가 정확히 분리했고 desktop/mobile E0로 `SRC-22`를 폐쇄했다. 시각 overlay와 전체 state pair가 남은 `UX-10`은 완료로 올리지 않았다.

* **types, server, web-crm, scripts, docs:** CRM 원천 dashboard/list 호환 분모를 additive하게 이식했다. 최신 영업기회 group과 확정 최신차수를 분리해 확정 매출·이익·이익률, 원천 4상태와 최근 5건을 제공하고, 목록에 고객명 기본 정렬·원천 상태 filter·매출/이익/이익률 정렬·12개 원천 column·inline 이전차수 탐색을 연결했다. source exact DB/API, target unit/build, desktop/mobile production browser로 `SRC-05~07`을 폐쇄했으며 기존 SSOO pipeline/queue/정합 지표는 보존했다. 원천 대비 content overlay와 전체 state pair가 남은 `UX-01~02`는 완료로 올리지 않았다.

* **database, types, server, web-crm, web-dms, docs:** 원천 데모의 확정 최신 영업기회 기반 DOCX 계약서 생성을 별도 흐름으로 이식했다. CRM은 원천 순서 그대로 한글 22개 변수 snapshot과 handoff 원장을 저장하고, DMS는 용도별 active DOCX binary·버전·검토 기록·render·artifact storage를 소유한다. 실제 DB/API에서 admin allow/viewer deny, 저장·재조회, 동일 idempotency key 차단과 DB 불변성을 확인하고, desktop/mobile production browser에서 초안·생성·재다운로드, 치환값 22개·미해결 placeholder 0, console/network failure 0, 390px overflow 0을 검증했다. 기존 contract DMS packet, quote workflow, seller 설정 surface는 보존했으며 실제 법인값·CI는 외부 배포 입력으로 분리했다.

* **server, web-crm, docs:** 원천 영업기회의 계약 회수와 연결 계약 회수 후 확정 해제를 단일 transaction으로 이식했다. opportunity-contract 관계와 affected row를 검증하고 확정 계약 soft-delete, 확정 유지 또는 `proposal` 복구, repeat idempotency, 차수 추가·재전환 복원과 audit activity를 실제 DB/API allow·deny·failure에서 확인했다. desktop/mobile CRM action은 201과 기대 상태를 반환했고, 모바일 상세 action이 52px grid row 아래에서 클릭되지 않던 결함은 기존 화면을 보존한 responsive row 배치로 수정해 실제 hit target, overflow 0, console/runtime error 0과 production build로 검증했다.

* **database, types, server, web-crm, docs:** 원천 계약의 고객 담당자와 사용자 FK 담당자를 nullable `client_contact`/`owner_user_id`로 additive하게 이식했다. 공용 활성 사용자 검증과 canonical 담당자 snapshot을 계약 저장·재조회, PMS/DMS preview와 문서 변수에 연결하고, master/history migration의 deterministic backfill, FK set-null, 이전 app-style insert 호환을 clean+populated DB에서 검증했다. 실제 API의 admin allow/viewer deny/invalid owner와 desktop/mobile 저장·재조회, console/runtime error 0까지 확인했다.

* **server, web-crm, docs:** CRM reports preview/confirm DTO의 optional query/body validation을 global whitelist와 일치시키고 사업년도 범위, region enum, 문자열 길이와 number transform을 명시했다. `/reports?year=2026` 실제 API 200과 desktop/mobile 렌더, console 0으로 기존 400 runtime defect를 폐쇄했다.

* **server, web-admin, web-dms, database, docker, scripts, docs:** DMS 프로덕션 Go-live를 릴리즈 아티팩트/Git SHA, 공개 endpoint/TLS, PostgreSQL+세 runtime root backup→isolated restore, DMS/Admin 브라우저 Ralph의 네 fail-closed 트랙으로 고정했다. server/DMS/Admin에 release SHA를 bake하고 통합 `verify:dms-go-live` report로 판정하며, AI/RAG provider는 `exempted_external_provider`로만 명시적 런칭 예외 처리해 다른 실패를 면제하지 않는다.

* **web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 공용 로그인 credential submit 중 카드를 유지해 `401` 서버 오류 문구가 화면에서 유실되지 않도록 하고, 성공 navigation을 단일 callback으로 정리했다. protected app bootstrap은 React Strict Mode effect replay에서도 진행 중 blocking auth check의 완료 처리를 이어받아 `/me` 성공 후 domain access hydrate가 멈추지 않도록 보정했으며 `verify:auth-commonization`에 회귀 계약을 추가했다.

* **server, web-dms, database, types, scripts, docker, docs:** DMS SharePoint 저장소 지원을 폐기했다. 저장소 provider 계약은 Local/NAS로 축소하고 Local을 기본값으로 고정했으며 NAS는 실제 mount/gateway 구성 전까지 비활성으로 둔다. 레거시 system/personal 설정을 정규화하는 launch migration, 기본 저장소 root startup 읽기/쓰기 검증, 기본 업로드의 `local://` 출력 및 폐기 provider `400` 거부, 검증 자산의 정확한 local 파일 cleanup을 추가했다.

* **server, api, ci, docs:** Common/PMS/SNS/DMS/CRM 정적 OpenAPI를 실제 하위 컨트롤러까지 생성하고 다섯 도메인의 canonical operation 합집합이 런타임 395개 operation과 일치하도록 정렬했다. 핵심 health/auth/profile/PMS/SNS/DMS/CRM 응답 envelope와 DTO schema를 보강하고, 빈 schema·미해결 ref·중복 operation/operationId·runtime/static drift를 `verify:openapi-contract`와 PR access verification에서 fail-closed로 검사한다.

* **database, security, ci, docs, instructions:** 새 DB를 `prisma/launch-migrations`에서 재현하고 기존 pre-baseline DB는 비파괴 호환 경로로 유지하는 launch baseline 운영 규칙을 문서화했다. CI는 저장소 `.nvmrc`와 `packageManager`를 사용하고 production dependency audit, 문서 검증, CRM 타입 검사·조건부 빌드, launch migration deploy/status를 필수 검증에 포함한다.

* **web-dms, docs, instructions:** DMS 문서 목록 hydrate 계약과 에이전트 작업 게이트를 보강했다. 문서 0건은 오류가 아닌 empty state로 처리하고, 파일 트리 오류 상태에는 `문서 목록 다시 불러오기` retry control을 노출하며, `check:document-hydration-contract`가 retry/empty 계약과 Behavior Impact Gate 문서화를 검증한다.

* **docs/common, docs/dms, docs/crm, docs/pms:** legacy `dms_document_embeddings` 전환 기준을 확정했다. `docs/common/guides/ai-rag-runtime-runbook.md`는 provider-ready workflow green, legacy/common retrieval 비교, rollback, `parallel read/write -> common default -> legacy read disable -> archival/drop` 순서를 기준으로 삼고, provider-ready 증거 전에는 DMS legacy 삭제와 CRM full/SNS residual/Admin adapter production rollout을 금지하도록 정렬했다. PMS와 CRM opportunity는 RDB projection adapter를 먼저 시작하되 vector/RAG production readiness는 같은 provider-ready 증거에 묶는다.

* **docs/common, docs/dms:** AI/RAG runtime smoke runbook을 추가했다. `docs/common/guides/ai-rag-runtime-runbook.md`는 provider-unavailable/ready smoke, legacy local DB repair, `DB_INIT_PRISMA_PUSH_MODE=auto|force|skip` 기준, `prisma db push --accept-data-loss` 금지 원칙을 정본화한다.

* **docs/common, docs/dms, docs/pms, docs/crm:** AI/RAG 설계 점검 결과를 로드맵과 백로그에 반영했다. 도메인 RDB를 원천 정본으로 두고 common AI projection/pgvector/vector retrieval/audit 계층을 얹는 방향을 고정했으며, embedding model 미지정 상태의 provider unavailable fallback, DMS vector/RAG capability gate, DMS runtime smoke 선행 조건, CRM/PMS adapter 후속 확장 순서를 문서화했다.

* **docs/common:** 현 AI/RAG workstream의 LangChain/LangGraph 도입 결정을 고정했다. `AI-RAG-10A`, DMS reference path hardening, CRM/PMS/SNS/Admin adapter expansion 범위에서는 LangChain/LangGraph를 병행 도입하지 않고, custom pipeline + AI SDK provider/model boundary + PostgreSQL pgvector 기준으로 구현한다.

### Features

* **security, dependencies, web:** Next.js가 optional image runtime으로 요청하는 취약한 `sharp <0.35.0`을 `0.35.3`으로 override하고, 더 이상 필요한 install hook이 없는 구버전 `allowBuilds` 예외를 제거했다. Production audit, Admin/CRM/PMS/DMS/SNS build와 Linux native image 변환 smoke를 공개 전 검증 기준으로 고정했다.
* **security, dependencies, server, web, dms, ci:** `adm-zip`을 0.6.0으로 올려 production audit high 취약점을 제거하고 서버 lint의 암묵적 `--fix`를 읽기 전용 검사와 명시적 `lint:fix`로 분리했다. Admin/CRM/PMS/DMS/SNS는 기존 Next 규칙을 보존한 ESLint 9 flat config와 `eslint src`로 전환해 deprecated `next lint`를 제거했고, `pnpm security:audit`와 전체 workspace lint를 다시 통과시켰다.
* **database, docker, ci:** Prisma 6 launch migration config와 재현 가능한 `0_launch_baseline`, Prisma가 표현하지 못하는 JSON·PMS 값 범위 CHECK/부분 고유 인덱스/CRM 계약 히스토리 트리거 migration, 일회용 DB parity verifier, zero-drift 확인 전에는 기존 DB baseline resolve를 거부하는 보호 스크립트를 추가했다. raw SQL seed와 Prisma가 같은 감사 컬럼 계약을 쓰도록 109개 `updatedAt` 필드에 DB `now()` 기본값을 정렬했으며, verifier는 빈 DB deploy/status, master seed 35개, source 78개 + migration-managed 1개 trigger, schema parity를 확인한다. `db-init`은 fresh/launch-managed DB에서 migrate deploy를 사용하고 기존 pre-baseline volume만 보호된 legacy compat 경로를 유지한다.

* **security, dependencies, server, web, docker, dms, instructions, docs:** Node.js 22.13+/Docker Node.js 22 LTS와 pnpm 11.13.1을 기준으로 고정하고 24시간 release-age strict gate, package/version 단위 install-script `allowBuilds`, 관측형 `pnpm security:audit`를 공급망 기준으로 추가했다. NestJS 11, Next 15.5 보안 패치, Axios, DOMPurify, Mermaid, simple-git과 advisory transitive dependency를 갱신하고 서버 spreadsheet extraction을 SheetJS 공식 0.20.3 tarball로 전환했다. DMS/PMS의 미사용 `xlsx`는 제거했으며 production 910 dependencies audit 전 등급 0, peer dependency 0, 서버 build와 44 suite/358 test 통과를 확인했다. JWT 11의 엄격한 타입 계약에 맞춰 JWT secret lookup도 `getOrThrow` fail-closed 경계로 고정했다.
* **docker, security, web, docs:** 로컬 `compose.yaml + compose.local.yaml`과 프로덕션 `compose.yaml + compose.production.yaml`을 분리했다. 프로덕션 gate는 placeholder/중복 auth secret, 비보안 cookie/origin, 잘못된 내부 DB URL, 상대 DMS 저장 경로와 비보안 Git remote를 값 노출 없이 거부하고, DB 포트를 비공개로 두며 앱 포트를 loopback에 bind한다. 다섯 Next.js Docker build에는 전체 교차 앱 공개 URL을 주입해 공개 환경의 localhost fallback을 차단했다. 7개 이미지 build는 전체 workspace manifest를 먼저 고정한 filtered install, TLS 검증을 유지하는 승인 PEM CA BuildKit secret, 잠금형 pnpm store와 lockfile-keyed verification metadata cache를 사용해 pnpm 11 pre-run 상태와 최초 공급망 검증을 유지하며, runtime secret은 server/db-init에만 mount한다. verifier는 각 build의 manifest/secret/cache 및 프로덕션 CA 파일 계약을 검사한다.
* **database, docker, scripts:** trigger 설치 완료 검증을 `trg_*_h` 이름 73개만 표시하던 부분 집합에서 common/PMS/DMS/CRM/SNS의 non-internal trigger 전체로 확장했다. 현재 source trigger contract 78개와 migration-managed CRM contract trigger를 합친 DB 총 79개를 구분하며, TypeScript installer는 source contract 누락·비활성화·파일 적용 실패를 exit 1로 처리한다.
* **codex, web, docs:** push guard의 shared browser package 영향 매핑을 보강했다. `packages/types`, `packages/web-auth`, `packages/web-shell`, `packages/web-ui`가 바뀌면 Admin/CRM/PMS/DMS/SNS 5개 production build를 모두 실행해 공용 셸·인증·UI 변경이 일부 앱 빌드만으로 통과하지 않게 한다.
* **scripts, docs:** CRM 데모 이식 완료 기준을 사용자 제공 데모 실행 소스와 DB 스키마의 SSOO CRM 이식/로컬 재현성으로 재정렬했다. 기본 `verify:crm-migration-completion`은 `verify:crm-launch`와 `verify:crm-local`만 blocking으로 판단하고, 외부 ERP/API provider execution report, CRM AI/RAG provider-ready runtime report, 보호 발표자료 reflection report와 반영 marker 제거는 `verify:crm-migration-completion:with-extensions` 또는 `--require-extensions` 확장 readiness에서만 blocking으로 판단한다.
* **scripts, docs:** CRM migration input inspector를 추가했다. `inspect:crm-migration-inputs`는 completion env, report path, `.runtime` Office 후보, DMS sidecar source metadata를 진단하며, `protectedSourceCandidateSummary`로 같은 SHA-256 후보를 중복 그룹화하고 `requiredExternalInputs`로 남은 외부 입력 요청을 구조화한다. RMS 보호 Office 후보는 경로 복원 단서로만 취급하고 완료 증거로 간주하지 않는다.
* **scripts, docs:** CRM migration completion evidence bundle preparer를 추가했다. `prepare:crm-migration-evidence`는 report template 3종, `crm-migration-input-inspection` JSON/Markdown, `crm-migration-required-external-inputs` JSON/Markdown request packet, env template, README, manifest를 생성하고 self-test에서 draft report가 verifier를 통과하지 못하는지, input inspection이 diagnostic-only로 남는지, required inputs가 request-only로 남는지 확인한다.
* **scripts, docs:** CRM local build/test verification gate를 추가했다. `verify:crm-local`은 `verify:crm-launch`, CRM 관련 server Jest suite, DMS/PMS CRM boundary test, `pnpm build:web-crm` production build를 실행하며, `verify:crm-migration-completion`은 이 로컬 gate도 완료 판정에 포함한다.
* **scripts, docs:** CRM migration evidence bundle manifest와 README에 `verify:crm-local -- --report-path=crm-local-verification-report.json` 실행 단계를 추가해 completion audit 전 로컬 build/test evidence 생성 경로를 고정했다.
* **scripts, docs:** CRM migration required external input request packet을 보강했다. 각 `requiredExternalInputs` 항목은 completion audit의 `completionCheckId`와 자료별 `verificationCommand`를 포함해 외부 provider/protected-source 증거 수집 후 통과시켜야 할 verifier를 명시한다.
* **scripts, docs:** CRM migration evidence bundle verifier를 추가했다. `verify:crm-migration-evidence-bundle`은 prepared bundle의 로컬 검증 report와 외부 evidence report 3종이 각 verifier를 통과하는지 제출 전 확인하며, `verify:crm-migration-completion`을 대체하지 않는다.
* **scripts, docs:** CRM migration evidence bundle preparer에 로컬 검증 report 포함 옵션을 추가했다. `prepare:crm-migration-evidence -- --local-verification-report-path=<report.json>`는 통과한 `verify:crm-local` JSON을 bundle 내부 `crm-local-verification-report.json`으로 복사하고 manifest에 포함 여부를 기록한다.
* **scripts, docs:** CRM local evidence bundle preparer를 추가했다. `prepare:crm-local-evidence-bundle`은 로컬 검증 report 생성 또는 기존 report 복사, migration evidence bundle 준비, 선택적으로 제공된 `--accounting-payment-report-path`, `--crm-ai-rag-report-path`, `--protected-source-reflection-report-path` passed report 적용, bundle verifier 실행을 한 번에 수행하고 남은 외부 evidence report가 draft뿐이면 `local-ready-pending-external` 상태를 wrapper report에 기록한다.
* **scripts, docs:** CRM completion report verifier와 `verify:crm-migration-completion`의 확장 readiness evidence 판정을 강화했다. 회계·지급, CRM AI/RAG, 보호자료 reflection report verifier는 synthetic/self-test evidence marker를 기본 거부해 verifier self-test용 JSON이 provider/protected-source 증거로 오인되지 않게 한다.
* **scripts, docs:** CRM migration completion audit 실패 출력과 JSON report에 diagnostic-only input inspection을 포함했다. `verify:crm-migration-completion`은 실패 시 로컬 후보 경로와 남은 외부 입력 요청을 함께 남기지만, 이 진단 snapshot은 완료 증거로 취급하지 않는다.
* **scripts, docs:** CRM 완료 evidence report 3종에 draft JSON template 출력을 추가했다. `verify:crm-accounting-payment-provider-report:template`, `verify:crm-ai-rag-runtime-report:template`, `verify:crm-protected-source-reflection-report:template`는 작성 양식만 출력하며, `status: draft`라 그대로 완료 증거가 될 수 없다.
* **scripts, docs:** CRM launch readiness 문서 assertion을 완료 전 미완료 문구 강제에서 완료 판정 evidence 계약 확인으로 조정했다. 실제 완료 여부는 `verify:crm-migration-completion`의 report evidence와 marker 제거가 판단한다.
* **scripts, docs:** CRM launch readiness 정적 gate를 추가했다. `verify:crm-launch`는 CRM 웹 surface, Next API proxy, 서버 모듈/테스트, CRM DB migration/seed/trigger, PMS/DMS 경계, 완료 판정 evidence 계약 문서화를 함께 점검하며, 통과해도 실제 외부 ERP/API 반영, SSOO 공통 AI/RAG provider-ready runtime artifact, 보호된 발표자료 반영을 완료로 간주하지 않는다.
* **scripts, docs:** CRM 회계·지급 외부 ERP/API 실행 report verifier를 추가했다. `verify:crm-accounting-payment-provider-report`는 `external-api` 실행 report에서 전표, 지급 요청, 지급 실행, 외부 시스템 sync evidence와 운영 대조 `matched`/`reconciled` 상태를 검증하며, placeholder evidence path를 허용하지 않는다.
* **scripts, docs:** CRM AI/RAG provider-ready runtime report verifier를 추가했다. `verify:crm-ai-rag-runtime-report`는 CRM opportunity/customer/activity report의 indexed object, embedding, retrieval audit evidence가 provider-ready 상태인지 검증한다.
* **scripts, docs:** CRM 보호 발표자료 reflection report verifier를 추가했다. `verify:crm-protected-source-reflection-report`는 해제본 파일 SHA-256, 텍스트 추출, CRM README/backlog/PRD 반영 대상, 미매핑 0건을 검증한다.
* **scripts, docs:** CRM 데모 이식 완료 감사 gate를 추가했다. `verify:crm-migration-completion`은 기본적으로 `verify:crm-launch`와 `verify:crm-local`을 묶어 사용자 제공 데모 실행 소스와 DB 스키마의 SSOO CRM 이식/로컬 재현성을 검사한다. 외부 회계·지급 provider-ready precheck, provider execution report, CRM AI/RAG provider-ready precheck/runtime report, 보호 발표자료 reflection report와 미반영 marker 제거는 명시적 확장 readiness로 분리했다.
* **scripts, docs:** CRM 회계·지급 외부 ERP/API provider 환경 precheck를 추가했다. `verify:crm-accounting-payment-provider:ready-precheck`는 `CRM_ACCOUNTING_PAYMENT_API_URL` 또는 `CRM_ACCOUNTING_PAYMENT_API_BASE_URL` 기반 endpoint readiness와 필수 evidence step 계약을 점검하지만, 실제 전표·지급 반영이나 운영 대조 증거를 완료로 간주하지 않는다.
* **server, types, docs:** CRM 원가/AMS 회계·지급 실행에 provider-gated 외부 ERP/API mode를 추가했다. `POST /crm/cost-plan/accounting-payment-handoffs/:id/execute`는 기본 `demo` mode에서 기존 CRM demo evidence를 생성하고, `mode: external-api`와 `CRM_ACCOUNTING_PAYMENT_API_URL` 또는 `CRM_ACCOUNTING_PAYMENT_API_BASE_URL`이 설정된 경우 active handoff snapshot을 외부 회계·지급 API로 전송한 뒤 API가 반환한 전표/지급/sync evidence를 CRM handoff snapshot에 기록한다. 이 경로는 outbound 계약이며 실환경 ERP/API 반영 완료 증거는 provider 실행 결과와 운영 대조가 필요하다.

* **server, web-crm, types, scripts, docs:** CRM 계약 DMS 문서 패킷의 공급자 CI 참조 검증을 추가했다. `ciStorageRef`를 DMS working tree 또는 `local://`/`nas://` storage adapter 참조로 확인하고, `/contracts` 첨부 카드가 `referenceStatus`와 사유를 표시하며 누락/잘못된 참조는 DMS 초안 readiness를 차단한다. CI 파일 업로드와 템플릿 관리는 계속 DMS 경계에 둔다.

* **server, web-dms, types, scripts, docs:** CRM 계약 DMS 결재선 정책 편집 UI를 추가했다. `system.crmContractApprovalRoute` 설정과 `DmsCrmContractApprovalRoutePolicy` 공유 타입을 추가하고, DMS 설정의 `CRM 계약 결재선`에서 route key/name, policy version, organization scope, required roles를 저장한다. DMS 계약 lifecycle 실행은 이 설정을 읽어 승인 route, 승인자 matrix, 결재선 원장 evidence를 생성한다.

* **server, web-dms, dms, types, scripts, docs:** CRM 계약 DMS 산출 정책 UI를 추가했다. `system.crmContractExportPolicy` 설정과 `DmsCrmContractExportPolicy` 공유 타입을 추가하고, DMS 설정의 `CRM 계약 산출 정책`에서 policy key/version, organization scope, markdown record root, Word/PDF storage artifact root를 저장한다. DMS 계약 lifecycle 실행은 이 설정을 읽어 `export-policy.md` governance evidence를 만들고, markdown evidence와 DOCX/PDF artifact를 `root/organizationScope/contractCode` 경로로 산출한다.

* **server, web-dms, types, scripts, docs:** CRM 견적 템플릿 검토 확정 UI를 추가했다. DMS 템플릿 metadata에 `reviewConfirmation`을 저장하고, `POST /dms/templates/:id/review-confirmation` 및 `/api/templates/:id/review-confirmation` proxy로 DMS 설정의 관리자 템플릿 목록에서 `crm-quote-v1` 검토 확정을 기록한다. CRM은 견적 Word/PDF 생성 runtime을 직접 소유하지 않으며, 실제 외부 ERP/API와 SSOO 공통 AI/RAG provider-backed runtime 검증은 별도 확장 readiness다.

* **server, web-crm, dms, types, scripts, docs:** CRM 견적 DMS lifecycle artifact 실행 1차를 추가했다. `POST /crm/opportunities/:id/quote-dms-document-lifecycle-execution`은 DMS `crm-quote-v1` 템플릿과 active 견적 markdown handoff를 입력으로 template-version snapshot, template-review record, DOCX, PDF artifact를 만들고 active `crm.crm_quote_dms_handoff_m` lifecycle snapshot에 evidence를 기록한다. CRM은 견적 Word/PDF 생성 runtime을 직접 소유하지 않으며, 템플릿 검토 확정은 DMS 설정의 `crm-quote-v1` reviewConfirmation으로 기록한다.

* **server, web-crm, types, scripts, docs:** CRM 견적 DMS lifecycle execution evidence 수신 계약을 추가했다. `POST /crm/opportunities/:id/quote-dms-document-execution-evidence`는 외부 DMS 실행 결과가 만든 견적 템플릿 검토, DOCX, PDF evidence path를 active `crm.crm_quote_dms_handoff_m` snapshot의 lifecycle step에 `completed`로 기록하고, `/opportunities` 견적 패널은 DMS 견적 lifecycle 상태와 evidence path를 읽기 전용으로 표시한다.

* **server, dms, web-crm, types, scripts, docs:** CRM 견적 DMS template registry evidence를 추가했다. DMS 기본 시스템 템플릿에 `crm-quote-v1` 견적서 markdown 템플릿을 등록하고, `/crm/opportunities/:id/quote-preview`와 `/opportunities` DMS 견적 초안 패널이 active template 이름, 상태, source path를 표시한다. 이 evidence는 견적 초안 handoff 이후 DMS quote lifecycle artifact 실행의 입력이며, DMS 설정의 관리자 템플릿 목록에서 검토 확정 상태를 관리한다.

* **server, web-crm, database, types, scripts, docs:** CRM 견적 DMS markdown 초안 handoff를 추가했다. `POST /crm/opportunities/:id/quote-dms-document-draft`는 영업기회 견적 preview를 markdown 초안으로 렌더링해 DMS 파일 서비스에 저장하고 `crm.crm_quote_dms_handoff_m` handoff snapshot 원장에 문서/변수/saved path를 기록한다. `/opportunities`는 DMS 견적 초안 readiness, 최신 handoff, 저장/갱신 버튼을 표시하며, CRM 직접 Word/PDF 생성은 수행하지 않는다.

* **web-crm, scripts, docs:** CRM 계약 DMS governance evidence 표시를 추가했다. `/contracts` DMS 문서 패킷 패널은 lifecycle 실행 후 `dmsExecution.governance`의 템플릿 버전, 템플릿 변경 원장, 첨부 확정 원장, 결재선 원장, 승인자 matrix를 읽기 전용 evidence로 표시하며, CRM은 DMS 결재선/첨부/문서 정본을 편집하지 않는다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS attachment finalization ledger evidence를 추가했다. `POST /dms/crm-contract-lifecycle/executions`는 CRM handoff의 공급자 CI/청구계획 별첨 evidence를 `attachment-finalization-ledger.md` artifact와 `dmsExecution.governance.attachmentFinalizationLedger`에 확정 원장으로 보존하고, `attachment-confirmation` lifecycle step은 이 확정 원장을 evidence path로 수신한다. 운영 조직 기준 export 정책은 DMS 설정의 `CRM 계약 산출 정책`과 `export-policy.md` evidence로 연결됐다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS approval route ledger sync evidence를 추가했다. `POST /dms/crm-contract-lifecycle/executions`는 승인 route policy와 다자 승인 workflow를 `approval-route-ledger.md` artifact와 `dmsExecution.governance.approvalRouteLedger`에 동기화하고, 공용 사용자/조직 directory snapshot의 sync status와 resolved actor 수를 함께 남긴다. 운영 조직 기준 export 정책은 DMS 설정의 `CRM 계약 산출 정책`과 `export-policy.md` evidence로 연결됐다.

* **server, web-crm, types, scripts, docs:** CRM 원가/AMS 회계·지급 데모 실행 evidence 생성을 추가했다. `POST /crm/cost-plan/accounting-payment-handoffs/:id/execute`는 active handoff snapshot의 확정 내부원가/AMS 정산 line을 기반으로 전표, 지급 요청, 지급 실행, 외부 동기화 demo artifact evidence를 생성하고 기존 execution evidence 수신 계약으로 `execution_evidence_snapshot`에 기록한다. 이 흐름은 CRM demo runner 증빙이며 실제 ERP/API 반영은 외부 회계·지급 시스템 경계다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS template change request ledger evidence를 추가했다. `POST /dms/crm-contract-lifecycle/executions`는 active 템플릿 재사용 판단을 `template-change-request-ledger.md` artifact와 `dmsExecution.governance.templateChangeRequestLedger`에 남기며, 변경 요청이 필요 없으면 `closed-without-change` 원장 entry로 닫는다. 운영 조직 기준 export 정책은 DMS 설정의 `CRM 계약 산출 정책`과 `export-policy.md` evidence로 연결됐다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS approval route가 공용 사용자/조직 directory snapshot을 보존하도록 보강했다. `POST /dms/crm-contract-lifecycle/executions`는 `common.cm_user_m`, `common.cm_user_org_r`, `common.cm_organization_m`을 조회해 `directorySyncStatus`, `directorySource`, `directorySyncedAt`, `resolvedActors`를 `dmsExecution.governance.approvalRoute`와 `approval-route.md` evidence에 남기고, 공용 사용자와 조직이 확인되면 `externalDirectorySynced=true`로 표시한다. 운영 조직 기준 export 정책은 DMS 설정의 `CRM 계약 산출 정책`과 `export-policy.md` evidence로 연결됐다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS lifecycle governance evidence를 추가했다. `POST /dms/crm-contract-lifecycle/executions`는 active `crm-contract-v1` 템플릿 버전 snapshot, export policy record, active 템플릿 재사용/변경 검토 record, 첨부 확정 원장, 승인 route policy record, 다자 승인 workflow record, 결재선 원장 동기화 record를 `template-version.md`, `export-policy.md`, `template-change-review.md`, `attachment-finalization-ledger.md`, `approval-route.md`, `approval-workflow.md`, `approval-route-ledger.md` artifact로 생성하고, CRM `POST /crm/contracts/:id/dms-document-lifecycle-execution` 응답은 `dmsExecution.governance`의 `templateVersion`, `exportPolicy`, `templateChangeReview`, `attachmentFinalizationLedger`, `approvalRoute`, `approvalRouteLedger`, `approvalActors`와 artifact 목록을 그대로 노출한다.

* **server, web-crm, dms, types, scripts, docs:** CRM 계약 DMS lifecycle artifact 실행 1차를 추가했다. `POST /crm/contracts/:id/dms-document-lifecycle-execution`은 DMS `crm-contract-v1` 템플릿과 CRM handoff markdown 초안을 입력으로 `POST /dms/crm-contract-lifecycle/executions` DMS 서비스를 호출하고, 템플릿 변경 검토 기록, 템플릿 검토 기록, 첨부 확인/확정 원장, DOCX, PDF, 승인 기록, 승인 route policy artifact, 결재선 원장 동기화 artifact를 생성한 뒤 CRM handoff snapshot에 evidence를 반영한다. 실제 외부 ERP/API 반영은 계속 후속이다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS 회계·지급 실행 evidence 수신 계약을 추가했다. `POST /crm/cost-plan/accounting-payment-handoffs/:id/execution-evidence`는 외부 회계·지급 시스템이 만든 전표/지급 evidence path를 active handoff snapshot의 `execution_evidence_snapshot`에 기록하고 이전 active row는 `replaced`로 남긴다. `/cost-plan`은 최신 handoff의 evidence path를 표시하며, 실제 ERP/API 반영 자체는 계속 외부 회계·지급 시스템 경계다.

* **server, web-crm, types, scripts, docs:** CRM 계약 DMS lifecycle 실행 evidence 수신 계약을 추가했다. `/crm/contracts/:id/dms-document-execution-evidence`는 DMS가 생성한 Word/PDF/승인 등 실행 결과 evidence path를 active handoff snapshot의 lifecycle step에 `completed`로 기록하고, `/contracts` preview reload 시 해당 completed evidence를 유지한다. 이 계약은 DMS 실행 결과를 CRM 원장에 반영하는 수신 경계이며 Word/PDF 생성기나 승인 워크플로 자체는 계속 DMS 소유다.

* **server, web-crm, types, scripts, docs:** CRM 계약 DMS 문서 패킷의 첨부 evidence를 명시했다. 공급자 CI `ciStorageRef`와 청구계획 별첨 후보를 attachment evidence path로 내려주고, `/contracts` DMS 문서 패킷 패널과 lifecycle snapshot이 해당 경로를 표시한다. DMS lifecycle 실행은 해당 evidence를 첨부 확정 원장으로 보존하며, 승인 route와 산출 경로 정책은 DMS 설정이 소유한다.

* **server, dms, scripts, docs:** CRM 계약 DMS lifecycle이 실제 DMS 템플릿 registry 증거를 읽도록 연결했다. DMS 기본 시스템 템플릿에 `crm-contract-v1` 계약서 markdown 템플릿을 추가하고, `/crm/contracts/:id/dms-document-preview`는 active 템플릿 source path를 `DMS 템플릿 검토` lifecycle evidence로 표시한다. 템플릿 변경 승인과 조직 승인 라우팅은 계속 DMS 후속 경계다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 회계·지급 handoff snapshot을 추가했다. `/api/crm/cost-plan/accounting-payment-preview`는 확정 내부원가와 AMS 정산 확정 row만 모아 handoff 후보와 최신 snapshot을 표시하고, `POST /api/crm/cost-plan/accounting-payment-handoff`는 현재 필터 기준 line snapshot을 `crm.crm_cost_plan_accounting_handoff_m`에 저장한다. 이 snapshot은 CRM 증빙이며 실제 ERP/API 반영은 외부 회계·지급 시스템 경계다.

* **server, types, scripts, docs:** CRM AI/RAG runtime evidence gate를 추가했다. `verify:crm-ai-rag-runtime*`는 CRM opportunity/customer/activity를 실제 API로 선택하고, opportunity 공용 job과 customer/activity controlled backfill을 queue/run한 뒤 common AI object/chunk/ACL/index state/retrieval audit를 검증한다. 공용 검색 entity type에 `activity`를 추가해 CRM customer activity retrieval filter도 정식 경로로 닫았다. SSOO 공통 AI/RAG provider-backed runtime 품질 검증은 별도 ready 실행 증거가 필요하다.

* **server, web-crm, types, scripts, docs:** CRM 계약 DMS handoff에 문서 lifecycle checklist를 추가했다. `/crm/contracts/:id/dms-document-preview`와 `/contracts`는 CRM markdown 초안, DMS 템플릿 검토, 첨부 확인, Word 산출, PDF 저장, 승인 단계를 소유자/상태/증거 경로와 함께 표시하고, `POST /crm/contracts/:id/dms-document-draft`는 같은 lifecycle snapshot을 markdown 초안과 `crm.crm_contract_dms_handoff_m` handoff evidence에 남긴다. 실제 템플릿 검토, 첨부 확정, Word/PDF export, 승인은 계속 DMS 실행 범위다.

* **server, web-crm, database, types, scripts, docs:** CRM 계약 DMS 초안 저장 후 handoff snapshot 원장을 남기도록 보강했다. `POST /crm/contracts/:id/dms-document-draft`는 DMS markdown 초안 저장 성공 후 `crm.crm_contract_dms_handoff_m`에 문서/변수/첨부 snapshot과 saved path를 기록하고, `/crm/contracts/:id/dms-document-preview`와 `/contracts`는 최신 handoff id/status/savedAt을 재조회해 표시한다. Word/PDF 산출, 템플릿 검토, 첨부/승인은 계속 DMS 후속 범위다.

* **server, web-crm, database, types, scripts, docs:** CRM 보고 Preview 확정 snapshot 원장을 추가했다. `POST /crm/reports/confirm`은 현재 `/reports` 필터의 pipeline/계약대비실적 집계를 `crm.crm_report_confirmation_m`에 summary/monthly trend/drilldown/확인 항목 snapshot으로 저장하고, `/reports`는 최신 확정 상태와 `POST /crm/reports/confirmations/:id/reopen` 확정 해제를 표시한다. 이 확정은 CRM 보고 snapshot만 닫으며 회계 전표, PMS 수행 KPI, DMS 문서 저장 확정은 잔여다.

* **server, web-crm, database, types, scripts, docs:** CRM 사업계획대비실적에 월별 직접 실적 입력을 추가했다. `POST /crm/business-plan/performance-actual/monthly`는 사업년도/사업구분/계열/담당자/국내외/WBS 기준 12개월 매출·원가 실적을 `crm.crm_business_plan_performance_actual_d` 별도 원장에 저장하고, `/business-plan-performance`는 이를 `manual-actual` source row로 합산한다. 이 입력은 계약/원가/회계 정본을 덮어쓰지 않으며 회계/지급 반영은 잔여다.

* **server, web-crm, types, scripts, docs:** CRM 사업계획대비실적 Preview가 확정 AMS 외부원가와 같은 WBS의 계약 성과 외부원가를 중복 계산하지 않도록 조정했다. 같은 WBS에 정산 확정된 AMS row가 있으면 계약 월별 성과 row의 외부원가 계획/실적을 제외하고, summary와 `/business-plan-performance`에 조정 WBS 수와 제외 금액을 표시한다. 이 중복 조정 slice 당시에는 회계/지급 반영과 직접 실적 입력 write UI를 잔여로 두었다.

* **server, web-crm, types, scripts, docs:** CRM 계약 DMS 문서 패킷을 DMS markdown 초안 저장까지 확장했다. `POST /crm/contracts/:id/dms-document-draft`는 준비 완료 계약 preview를 markdown으로 렌더링해 DMS `FileCrudService.write`에 저장하고, 계약 `dms_link_status_code`를 `draft-created`로 표시한다. preview는 deterministic draft path와 저장된 draft path를 반환하므로 `/contracts`는 재조회 후에도 DMS 초안 저장 경로와 갱신 버튼을 표시한다. Word/PDF 산출과 템플릿 검토/첨부/승인은 DMS 후속으로 남긴다.

* **server, web-crm, types, scripts, docs:** CRM 사업계획대비실적 Preview가 확정 내부원가/AMS 외부원가 입력을 별도 `confirmed-cost` source row로 읽어 계획/실적 원가와 손익 차이에 합산하도록 보강했다. 이 slice 당시에는 회계/지급 반영과 계약 외부원가 중복 조정을 잔여로 두었다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 AMS 외부원가 월별 입력 정산 확정/해제를 추가했다. `POST /crm/cost-plan/ams/external-cost/monthly/:id/confirm`과 `/reopen`은 저장된 업체-WBS 월별 외부원가 계획·실적 입력을 `crm_cost_plan_ams_external_monthly_d.status_code/confirmed/confirmed_at` 기준으로 잠그거나 해제하고, `/cost-plan`은 AMS 정산 확정 건수, 입력 상태, 정산 확정/해제 버튼을 표시한다. 회계 전표/지급 정산 연계는 잔여다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 내부원가 월별 입력 확정/해제를 추가했다. `POST /crm/cost-plan/internal-cost/monthly/:id/confirm`과 `/reopen`은 저장된 내부원가 계획·실적 입력을 `crm_cost_plan_internal_monthly_d.status_code/confirmed/confirmed_at` 기준으로 잠그거나 해제하고, `/cost-plan`은 확정 건수, 입력 상태, 확정/해제 버튼을 표시한다. 이 내부원가 slice 당시에는 AMS 외부원가 정산 확정과 사업계획/회계 연동을 잔여로 두었다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 AMS 외부원가 월별 계획/실적 입력 원장을 추가했다. `POST /crm/cost-plan/ams/external-cost/monthly`은 사업년도/사업구분/계열/담당자/WBS/업체 기준 12개월 외부원가 계획·실적을 `crm_cost_plan_ams_external_monthly_d`에 저장하고, `/cost-plan`은 저장 입력을 preview 합계와 월별 표에 병합한다. 이 입력 slice 당시에는 내부원가 확정과 AMS 외부원가 정산 확정을 잔여로 두었다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 AMS 업체-WBS 매핑 저장을 추가했다. `POST /crm/cost-plan/ams/vendor-wbs`는 확정 계약 WBS 기준 업체명과 계약/발주 번호를 `crm_cost_plan_ams_vendor_wbs_r`에 저장하고, `/cost-plan`은 저장된 업체 매핑이 있어야 AMS ready로 계산한다. 이 매핑 slice 당시에는 내부원가 확정과 AMS 외부원가 정산 확정을 잔여로 두었다.

* **server, web-crm, database, types, scripts, docs:** CRM 원가/AMS Preview에 내부원가 월별 계획/실적 입력 원장을 추가했다. `POST /crm/cost-plan/internal-cost/monthly`은 사업년도/사업구분/계열/담당자/WBS 기준 12개월 내부원가 계획·실적을 `crm_cost_plan_internal_monthly_d`에 저장하고, `/cost-plan`은 저장 입력을 preview 합계와 월별 표에 병합한다.

* **server, web-crm, database, types, scripts, docs:** CRM 사업계획 draft line 월별 계획 매출 직접 입력을 추가했다. `POST /crm/business-plan/plans/:id/lines/:lineId/monthly-plan`은 12개월 계획 매출을 `crm_business_plan_line_d.plan_monthly_revenue_amounts`에 저장하고 line/plan 합계를 재계산하며, 확정 사업계획대비실적은 월별 입력값을 우선 사용하고 미입력 line만 월 균등 배분한다. 이 계획 입력 slice 당시에는 실적 직접 편집과 내부원가 확정/AMS 정산 확정을 잔여로 두었다.

* **web-ui, web-shell, scripts, docs:** SSOO custom typography token과 color token이 같이 보존되도록 `@ssoo/web-ui` `cn()` merge 정본을 고정하고, DMS 문서 페이지 header action 리듬(36px control, 12px horizontal padding, 13px medium label)을 Button `pageAction` 역할 size로 공용화했다. `SsooPageHeader`와 data workspace header action은 사용처 recipe 재조합 대신 공용 Button size를 소비하며, gate는 해당 공용 템플릿의 Button height/spacing/typography override 회귀를 차단한다.

* **server, web-pms, types, scripts, docs:** PMS 프로젝트 상세 인수인계 탭에서 준비 완료 CRM 계약 인계 preview를 기존 프로젝트의 계약/대금/accepted handoff 스냅샷으로 명시 반영하는 흐름을 추가했다. CRM 계약 원장 소유권, PMS 신규 프로젝트 자동 생성, 계약/청구 직접 편집은 제외한다.

* **server, web-crm, types, scripts, docs:** CRM 사업계획 전년 이월을 추가했다. `POST /api/crm/business-plan/plans/carry-forward`와 `/business-plan` 차수 패널에서 전년도 확정 차수의 겹치는 연도 line을 새 기준년도 draft로 이월하고 현재 preview 신규 후보를 보강한다. 이 시점에는 내부원가 확정/AMS 정산 확정을 잔여로 두었다.

* **server, web-crm, types, scripts, docs:** CRM 사업계획대비실적 preview가 확정 사업계획 차수 원장을 기준으로 연간 계획 매출을 월 균등 배분하고 확정 계약 월별 실적과 비교하도록 보강했다. 확정 차수가 없을 때는 기존 pipeline 후보와 계약 청구계획 fallback을 유지하며, 이 시점에는 계획/실적 직접 편집과 내부원가/AMS 정산 확정을 잔여로 두었다.

* **web-crm, scripts, docs:** CRM 고객/활동 Workspace가 customer/activity access snapshot을 소비하도록 연결했다. `/api/crm/customers/access`와 `/api/crm/customers/:id/access`를 조회해 고객 등록/수정, 활동 조회/등록 버튼과 입력 상태를 `canCreateCustomer`, `canEditCustomer`, `canViewCustomerActivity`, `canCreateCustomerActivity` 기준으로 제어하고, 권한 확인/거부 상태를 화면에 표시한다. Provider-ready vector evidence는 잔여다.

* **server, database, web-crm, types, scripts, docs:** CRM 고객/활동 API access guard/snapshot 1차를 추가했다. `crm.customer.read/write`, `crm.customer.activity.read/write` permission seed와 `crm.customer` object policy를 추가하고, 기존 `crm.opportunity.read/write` grant는 재시드 전 호환 매핑으로 유지한다. `/crm/customers/access/me`, `/crm/customers/:id/access`, web-crm proxy route, `CrmCustomerFeatureGuard`/decorator, owner-user/name baseline 후 object revoke 우선 테스트를 추가했다. Provider-ready vector evidence는 잔여다.

* **server, types, scripts, docs:** CRM 고객/활동 controlled AI index backfill을 추가했다. `POST /crm/customers/ai-index/backfill`은 system-override/admin 권한에서 customer/activity row를 제한된 batch로 `sourceApp: "crm"`/`entityType: "customer"|"activity"`/`jobType: "backfill"` job에 enqueue하고, `@ssoo/types`는 backfill 요청/응답 계약을 제공한다. `CrmAiIndexAdapter`는 customer/activity ACL snapshot에 owner 후보와 object id를 명시한다. Provider-ready vector evidence는 잔여다.

* **web-crm, docs:** CRM 고객/활동 Workspace 1차를 추가했다. `/customers` 메뉴는 고객 원장 목록 검색/유형 필터/정렬, 고객 상세, 고객 생성/수정, 최근 활동 표시, 활동 등록을 기존 `/api/crm/customers` 원장에 연결했다. 이 시점에는 customer/activity object policy와 provider-ready vector evidence를 후속으로 남겼다.

* **server, web-pms, types, scripts, docs:** PMS 홈이 리뷰 탭에서 수집된 열린 launch feedback 이슈를 별도 피드백 지표와 리뷰 탭 대상 운영 신호로 표시하도록 보강했다. 기존 PMS 전체 보고/PMO/PMR/PRR 자동화는 아직 완료 범위로 보지 않는다.

* **web-pms, scripts, docs:** PMS 런칭 브라우저 QA가 프로젝트 상세 컨트롤 탭에 QA 전용 기존 `Issue` 행을 만들고, 화면의 정식 전환 버튼을 실제 클릭해 정식 이슈 생성과 기존 행 종료 상태를 desktop/mobile 기준으로 확인하도록 확장했다.

* **web-pms, scripts, docs:** PMS 프로젝트 상세 컨트롤 탭의 기존 `Issue` 호환성 인박스에서 유형별로 정식 이슈, 리스크, 변경요청을 생성하고 기존 행을 종료 처리하는 수동 전환 동선을 추가했다. 이는 legacy 테이블 제거 전 1차 cleanup 흐름이며, `verify:pms-launch`가 전환 액션과 정식 mutation 의존성을 확인한다.

* **web-pms, scripts, docs:** PMS 프로젝트 상세 closeout 패널에 현재 단계의 미해결 산출물과 종료조건을 읽기용 처리 큐로 노출하고, 큐 항목 클릭으로 산출물/종료조건/리뷰 관리 탭으로 이동하도록 보강했다. 런칭 브라우저 QA와 `verify:pms-launch`는 처리 큐와 탭 이동 회귀를 확인한다.

* **web-pms, scripts, docs:** PMS 프로젝트 상세 closeout 패널에 산출물, 종료조건, 리뷰/피드백 탭으로 바로 전환하는 조치 바로가기를 추가하고, 런칭 브라우저 QA가 desktop/mobile에서 실제 탭 전환을 확인하도록 확장했다.

* **web-pms, scripts, docs:** PMS 런칭 브라우저 QA가 프로젝트 리뷰 탭에서 실제 피드백 이슈와 리뷰 이벤트를 저장하고, 저장 결과가 피드백 큐와 보고/리뷰 이벤트 목록에 다시 표시되는지 desktop/mobile 기준으로 확인하도록 확장했다.

* **web-pms, scripts, docs:** PMS 런칭 브라우저 QA를 홈/요청 등록 확인에서 홈→프로젝트 상세 리허설로 확장했다. QA는 태스크, 마일스톤, 컨트롤, 산출물, 종료조건, 인수인계, 리뷰 탭을 desktop/mobile에서 실제로 열고 오류·overflow·내부 ID 노출 회귀를 확인하며, 프로젝트 상세 탭 레일은 작은 화면에서 가로 스크롤로 동작하도록 보강했다.

* **web-pms, scripts, docs:** PMS 프로젝트 멤버 역할 선택을 코드 테이블 기반으로 고정했다. 멤버 추가 화면은 `PROJECT_MEMBER_ROLE` 활성 코드만 선택지로 사용하고 정적 역할 fallback을 제거했으며, `verify:pms-launch`는 코드 시드, 화면 의존성, 런타임 코드 API 조회를 함께 검증한다.

* **web-pms, scripts, docs:** PMS 프로젝트 상세에 리뷰 탭을 추가했다. 보고/리뷰 이벤트, 연결 산출물/종료조건 readiness, 열린 이슈/리스크/변경/인수인계 피드백 큐를 기존 PMS 실행 데이터에서 읽기용으로 요약하며, `verify:pms-launch`는 리뷰 탭 정적 surface와 이벤트 rollup 런타임 응답을 함께 검증한다. 기존 PMS 전체 보고/PMO/PMR/PRR 자동화는 아직 런칭 완료 범위로 보지 않는다.

* **scripts, docs:** PMS 런칭 검증을 인증 후 런타임 API smoke로 확장했다. `verify:pms-launch`는 서버/PMS 웹 응답뿐 아니라 관리자 로그인 후 프로젝트 상세, access/readiness, 조직/관계, objective/WBS, 작업, control 객체, 산출물, 종료조건, 인수인계, 계약 스냅샷 조회를 실제 Docker 런타임에서 확인한다.

* **server, database, web-crm, types, docs:** CRM opportunity 매출/원가 라인을 원천 데모식 세부 그리드에 가깝게 확장했다. `crm_opportunity_line_d`는 수량/M-M, 단가, 절사, 이익률, 소속/성명/등급, 내부/외부 구분, 원가-매출 연동 metadata를 보존하고, 서버는 수량×단가 기준으로 합계를 계산하며, CRM 웹 등록/수정 패널은 매출 상품/용역과 원가 상품/내부용역/외부용역 그룹 입력을 제공한다.

* **web-pms, types, scripts, docs:** PMS 프로젝트 상세에 인수인계 탭을 추가했다. 사용자는 프로젝트별 인계 목록을 보고 신규 인계를 등록하며 대기 인계를 수락/반려/취소할 수 있고, 계약/대금 정보는 CRM 정본에서 넘어온 읽기 전용 스냅샷으로만 노출된다.

* **web-auth, scripts, docs/common:** 공용 로그인/비밀번호 재설정 surface가 앱 root `body[data-ssoo-theme]`에서 상속되는 SSOO theme token을 소비하도록 정렬했다. 기존 legacy teal/slate 하드코딩을 제거하고 `verify:auth-commonization`에서 공용 auth surface의 하드코딩 색상 회귀를 차단한다.

* **server, database, web-crm, types, docs:** CRM opportunity 차수 흐름을 추가했다. `crm_opportunity_m`에 `opportunity_group_code`를 두고 목록은 최신 차수 기준으로 집계하며, `GET/POST /crm/opportunities/:id/versions`가 이전 차수 조회와 확정 최신 차수 기반 차수 추가를 제공한다. 일반 수정은 더 이상 formal `versionNo`를 증가시키지 않고, 차수 추가 이벤트는 `opportunity_version_added` AI index job으로 queue된다.

* **server, web-crm, types, docs:** CRM opportunity 생성/수정/확정/해제 1차 흐름을 추가했다. 서버는 `POST/PUT /crm/opportunities`에서 기본정보와 매출/원가 line을 RDB 원장에 저장하고, `POST /crm/opportunities/:id/confirm|reopen`에서 현재 차수 확정 잠금을 토글하며, 저장 후 `sourceApp: "crm"`/`entityType: "opportunity"` AI index job을 queue한다. CRM 웹은 SSOO shell 안에서 영업기회 create/edit/confirm/reopen panel을 제공하고, 견적/계약/DMS/PMS 연결은 계속 후속 상태로 분리한다.

* **server, types, scripts, docs:** AI/RAG 중앙 공용 기반과 service rollout backlog의 진척도를 분리했다. 공용 job 운영 endpoint는 system-override/admin guard를 요구하고, pending job 실행은 `AiIndexWorkerService` boundary를 통과하며, env-gated `AiIndexSchedulerService`와 `/ai-index/jobs/metrics`가 scheduler binding 및 runnable/pending/running/failed/exhausted/retry-waiting queue 상태를 제공한다. `verify:ai-rag-central-foundation:complete`는 provider-ready report 없이는 실패하도록 고정해 100% 완료 주장을 provider-ready runtime evidence에 묶었고, 직접 실행 시에도 `verify:ai-rag-runtime-report --provider-mode=ready`를 재실행해 source coverage/retrieval audit/Ask audit/legacy-common comparison schema를 통과한 artifact만 완료 증거로 인정한다. provider-ready precheck는 Managed Identity를 암묵 credential로 보지 않고 `AZURE_USE_MANAGED_IDENTITY=true`가 명시된 경우에만 인정한다. `record:ai-rag-provider-ready-evidence`는 provider-ready report/summary digest를 roadmap/handoff에 기록한 뒤 central completion gate가 그 기록을 검증하도록 하며, provider-ready workflow는 dry-run evidence block artifact를 생성한다. `complete:ai-rag-central-foundation`은 provider-ready precheck, live smoke, report verification, evidence recording, central completion gate를 한 순서로 묶고, workflow `provider_mode=ready`는 `--docker-runtime --docker-runtime-cleanup --dry-run`으로 같은 runner를 통해 live smoke와 evidence block artifact를 생성한다. 검증 host에서도 같은 Docker runtime mode로 Docker server runtime start, `/api/health` 대기, non-volume cleanup까지 수행할 수 있으며, `--env-file`/`AI_RAG_PROVIDER_READY_ENV_FILE`과 `compose.yaml` Azure OpenAI interpolation으로 provider-ready env file을 smoke runner와 Docker server runtime에 같은 기준으로 전달할 수 있다. `verify:ai-rag-evidence-recorder`와 `verify:ai-rag-central-foundation:flow` self-test는 temp ready report/summary/evidence-block/docs-digest flow를 runtime/central completion verifier에 통과시키고, AI/RAG 변경 시 preflight/push-guard에서 실행된다. Roadmap 기준 전체 platform progress는 77.90%, central common foundation progress는 89.26%로 기록했다.

* **server, scripts, docs:** SNS post AI index adapter와 저장 이벤트 queue hook을 추가했다. `SnsAiIndexAdapter`는 active post row, board/category/tag/count metadata, conservative visibility ACL snapshot을 provider-gated `AiIndexObjectProjection`으로 변환하고, `PostService`는 post create/update/delete 후 `sourceApp: "sns"`/`entityType: "post"` job을 queue한다. Runtime source coverage는 이제 DMS/CRM/PMS/SNS를 `registered`, Admin을 `missing_adapter`로 검증한다. `AI-RAG-08C`는 board/comment projection, controlled backfill, provider-ready vector evidence가 남은 partial 상태다.

* **server, database, web-crm, types, scripts, docs:** CRM customer/activity 원장과 AI projection 1차를 추가했다. `crm.crm_customer_m`/`crm.crm_customer_activity_d`와 history trigger, opportunity row 기반 migration/seed backfill, `/crm/customers`와 `/crm/customers/:id/activities`, web-crm proxy route, 공용 검색 고객 결과를 추가했고, `CrmAiIndexAdapter`가 opportunity/customer/activity를 provider-gated `AiIndexObjectProjection`으로 변환한다. `CustomerService`는 customer create/update와 activity create 후 `sourceApp: "crm"`/`entityType: "customer"|"activity"` job을 queue한다. 이 시점의 `AI-RAG-08A`는 controlled backfill endpoint, customer/activity object policy refinement, provider-ready vector evidence가 남은 partial 상태였다.

* **server, database, scripts, docs:** CRM opportunity RDB ledger와 AI index adapter를 추가했다. `crm.crm_opportunity_m`/`crm.crm_opportunity_line_d`와 history trigger/seed를 도입하고, CRM opportunity service를 fixture 대신 RDB read model로 전환했으며, `CrmAiIndexAdapter`가 opportunity와 매출/원가 line을 provider-gated `AiIndexObjectProjection`으로 변환한다. `AI-RAG-08A`는 customer/activity projection, controlled backfill, provider-ready vector evidence가 남은 partial 상태다.

* **server, types, scripts, docs:** PMS task controlled AI index backfill endpoint를 추가했다. `POST /projects/:projectId/tasks/ai-index/backfill`은 `canManageTasks` 프로젝트 capability 범위에서 active task row를 제한된 batch로 `sourceApp: "pms"`/`entityType: "task"`/`jobType: "backfill"` job에 enqueue하고, `@ssoo/types`는 task backfill 요청/응답 계약을 제공한다. `AI-RAG-08B`의 남은 PMS 기준은 provider-ready vector/RAG evidence다.

* **server, scripts, docs:** PMS task RDB projection과 저장 이벤트 AI index queue hook을 추가했다. `PmsAiIndexAdapter`는 task row, WBS, assignee, project/member/org ACL snapshot을 `entityType: "task"` projection으로 변환하고, `TaskService`는 task create/update/delete 후 `sourceApp: "pms"`/`entityType: "task"` job을 queue한다. Provider-ready vector/RAG evidence는 `AI-RAG-08B` 잔여로 남긴다.

* **server, types, scripts, docs:** PMS project controlled AI index backfill endpoint를 추가했다. `POST /projects/ai-index/backfill`은 system-override/admin 권한에서 active project row를 제한된 batch로 `sourceApp: "pms"`/`entityType: "project"`/`jobType: "backfill"` job에 enqueue하고, `@ssoo/types`는 backfill 요청/응답 계약을 제공한다. Provider-ready vector/RAG evidence는 `AI-RAG-08B` 잔여로 남긴다.

* **server, scripts, docs:** PMS project 저장 지점을 공용 AI index job queue에 연결했다. `ProjectService`는 project create/update/delete, request/proposal/execution/transition detail upsert, stage transition 후 `sourceApp: "pms"`/`entityType: "project"` job을 queue하고, queue 실패는 PMS 도메인 저장 실패로 전파하지 않는다. Provider-ready vector/RAG evidence는 `AI-RAG-08B` 잔여로 남긴다.

* **server, scripts, docs:** PMS project RDB AI index adapter를 추가했다. `PmsAiIndexAdapter`는 PMS project/detail/status/member/org 데이터를 `AiIndexObjectProjection`으로 변환하고 ACL snapshot, PMS target, provider-gated semantic/vector/RAG capability를 등록한다.

* **server, scripts, docs:** AI/RAG adapter projection runtime validator를 추가했다. `AiIndexingService`는 adapter가 반환한 `AiIndexObjectProjection`을 DB/object/chunk/embedding write 전에 검증하며 source/target drift, ACL search/context eligibility 역전, invalid JSON metadata/snapshot, duplicate/empty chunk를 차단한다.

* **scripts, docs:** AI/RAG runtime smoke report에 planned source coverage evidence를 추가했다. `/ai-index/status` 전체 조회 결과를 `sourceCoverage`로 남기고, `verify:ai-rag-runtime-report`가 registered/missing adapter 상태를 검증한 뒤 Markdown summary를 생성한다.

* **server, types, docs:** `/ai-index/status`가 planned source coverage를 반환하도록 보강했다. 등록된 adapter는 `registrationStatus: "registered"`로 유지하고, 아직 adapter가 없는 planned source는 `registrationStatus: "missing_adapter"`로 노출해 adapter 확장 잔여가 상태 API에서 숨지 않도록 했다.

* **packages/types, docs:** AI/RAG retrieval 타입 계약의 legacy/common 명칭을 명시화했다. 기존 호환 `AiRetrieval*` 계약은 `AiLegacyRetrieval*` alias로 라벨링하고, common RAG retrieval은 `CommonAiRetrieval*` alias를 타입 패키지에서 직접 제공해 web assistant 확장 시 사용할 계약을 고정했다.

* **scripts, ci, docs:** AI/RAG runtime smoke report verifier가 Markdown evidence summary를 생성하도록 보강했다. 수동 runtime workflow는 검증된 JSON report와 함께 `ai-rag-runtime-smoke-${provider_mode}.md` summary artifact를 업로드하며, provider-ready 결과 기록은 이 summary를 기준으로 한다.

* **scripts, ci, docs:** AI/RAG runtime smoke report verifier를 추가했다. `verify:ai-rag-runtime-report`는 smoke JSON의 schema/provider mode/source capability/retrieval audit/Ask audit/legacy-common comparison evidence를 검증하며, 수동 runtime workflow는 artifact 업로드 전에 이 검증을 통과해야 한다.

* **scripts, ci, docs:** AI/RAG runtime smoke의 구조화 report 산출과 GitHub Actions artifact 업로드를 추가했다. `AI_RAG_SMOKE_REPORT_PATH`를 지정하면 provider mode, DMS fixture, retrieval summary, DB row counts, audit counts, legacy/common comparison summary를 JSON으로 남기고, 수동 workflow는 `ai-rag-runtime-smoke-${provider_mode}` artifact로 업로드한다.

* **scripts, docs:** `verify:ai-rag-runtime` provider-ready mode에 legacy/common retrieval 비교를 추가했다. 같은 DMS smoke fixture에 대해 legacy `dms_document_embeddings` chunk와 common retrieval result/context가 모두 query needle을 포함해야 통과한다.

* **ci, scripts, docs:** AI/RAG runtime workflow의 provider mode별 server 환경 주입을 분리했다. `.github/workflows/ai-rag-runtime.yml`은 `provider_mode=ready`에서만 Azure OpenAI secrets를 server `.env`에 쓰고, `provider_mode=unavailable`에서는 placeholder/empty provider env를 주입해 repository secrets 존재 여부와 무관하게 fallback/stale smoke를 검증한다.

* **scripts, ci, docs:** AI/RAG provider-ready runtime smoke의 CI/운영 진입점을 추가했다. `verify:ai-rag-runtime:ready-precheck`, `verify:ai-rag-runtime:ready`, `verify:ai-rag-runtime:unavailable` 스크립트를 분리하고, `.github/workflows/ai-rag-runtime.yml` 수동 workflow가 Azure OpenAI secrets precheck 후 Docker server stack에서 provider-ready 또는 unavailable runtime smoke를 실행하도록 고정했다.

* **scripts, codex, docs:** AI/RAG 정적 guard를 Codex preflight/push-guard에 연결했다. AI/RAG 관련 서버/DB/type/script/docs 경로가 바뀌면 `pnpm run verify:ai-rag-platform`이 자동 실행되며, provider-ready live smoke는 실제 Azure embedding 환경이 필요한 별도 runtime gate로 유지한다.

* **scripts, docs:** `verify:ai-rag-runtime` ready mode에 Azure OpenAI 환경 사전 점검을 추가했다. live ready smoke는 기본적으로 endpoint, embedding deployment, credential 입력이 없거나 placeholder이면 서버 호출 전에 실패하며, dry-run은 provider env readiness와 누락 항목을 출력한다.

* **scripts, docs:** `verify:ai-rag-runtime`의 provider-ready 검증 범위를 보강했다. embedding/context assertion 이후에도 retrieval log header/item audit와 DMS Ask run/run-source audit를 계속 확인해 provider-ready smoke가 vector 생성만으로 통과하지 않도록 했다.

* **scripts, docs:** 강화된 retrieval log item audit 기준을 적용한 상태로 `verify:ai-rag-runtime` provider-unavailable smoke를 로컬 Docker Postgres에서 재통과시켰다. 실행 fixture는 `verify-ai-rag/runtime-smoke-2026-07-02T04-05-56-006Z.md`이며, DMS 저장, common AI job, retrieval query, DMS Ask audit path, DB row 검증을 통과했다.

* **server, scripts, docs:** AI/RAG runtime smoke 기반을 추가했다. DMS `DmsAiIndexAdapter`의 `semantic`/`vector`/`ragContext` capability는 embedding provider readiness를 따르며, `verify:ai-rag-runtime`은 DMS smoke 문서 저장, common AI source/job/retrieval, DMS Ask audit, `common.cm_ai_*` DB row를 provider unavailable/ready mode로 검증한다.

* **server, database, scripts, docs:** AI/RAG provider-unavailable runtime smoke를 Docker Postgres에서 통과시켰다. placeholder embedding deployment 환경에서 DMS 저장 지점이 common object/chunk/state stale projection, retrieval log, DMS Ask conversation/run audit를 남기는 것을 확인했고, runtime smoke는 반복 실행 시 DMS collaboration isolation을 피하도록 고유 fixture path를 사용한다.

* **server, scripts, docs:** 공용 AI model gateway를 추가해 DMS Ask의 chat generation/stream 실행 경계를 `CommonAiIndexModule`로 이동했다. Gateway는 Azure chat provider readiness와 deployment/model metadata를 제공하며, DMS Ask run audit는 provider/model/deployment 값을 gateway status 기준으로 기록한다.

* **server, scripts, docs:** DMS Ask를 공용 AI/RAG retrieval와 conversation/run audit 경로에 연결했다. AskService는 `CommonAiIndexModule`의 retrieval 결과를 기존 DMS Ask `sources`/`citations` 응답 shape로 매핑하고, `retrievalLogId`/context item/source를 conversation message와 run-source audit에 남긴다. 공용 retrieval이 비거나 실패하면 기존 DMS SearchService 기반 legacy vector/keyword 검색으로 fallback한다.

* **web-shell, web-auth, web-dms, scripts, docs:** 완성 settings page recipe를 `SsooSettingsPage`로 `@ssoo/web-shell`에 승격했다. DMS 설정 화면은 `SETTING_SECTIONS`, store/API, validation, JSON/diff/custom slot body만 주입하는 adapter로 축소했고, 공용 계정 설정 route는 `createSsooSettingsPageContentPageElement()`와 `useSsooSettingsPageHeaderActions()`를 통해 같은 settings page template을 소비한다. `verify:ssoo-frame`은 DMS `PageTemplate` 기반 설정 page 조립과 account settings의 settings recipe 우회를 차단한다.

* **server, types, scripts, docs:** 공용 AI/RAG conversation/run service를 추가했다. `CommonAiIndexModule`은 conversation 생성/조회/갱신, message/reference append, model run start/complete, run-source audit를 `/ai-index/conversations/*` API로 제공하고, 모든 conversation read/write는 현재 사용자 owner 범위로 제한한다. `@ssoo/types/common/ai`에는 conversation update 계약을 보강했다.

* **server, scripts, docs:** 공용 AI/RAG retrieval log와 context/citation assembly를 추가했다. `CommonAiIndexModule` retrieval query는 `contextItems`와 `citations`를 응답하고, `common.cm_ai_retrieval_log_m`/item에 request/result/context audit를 transaction으로 남기며, log가 남은 context가 있을 때만 `ragReady` capability를 true로 올린다.

* **server, types, scripts, docs:** 공용 AI/RAG retrieval query service를 추가했다. `CommonAiIndexModule`은 `/ai-index/retrieval/query`에서 query embedding, `cm_ai_embedding_m` vector search, keyword fallback, hybrid ranking, ACL snapshot pre-filter를 수행하고, stale index state나 hash/profile 불일치 embedding은 후보에서 제외한다. 이 06A 단계에서는 context/citation assembly와 retrieval log를 skeleton으로 유지하며 `ragReady`를 false로 뒀다.

* **server, types, scripts, docs:** AI/RAG embedding job safety를 보강했다. 공용 AI index job은 embedding batch size, retry/backoff, max attempt 정책을 metadata로 고정하고, provider unavailable/runtime failure/profile mismatch reindex 상태를 job/state metadata와 반환 계약에 기록한다. 변경된 chunk의 stale embedding은 비활성화된 뒤 batch 단위로 재생성되며, partial failure는 retry 대상 job으로 남긴다.

* **server, database, types, docs:** AI/RAG platform 기준선을 재수립했다. `@ssoo/types/common`에 `ai`, `ai-index`, `ai-retrieval` 계약을 복원하고, `common.cm_ai_*` data plane과 source/object/index-state history trigger를 Prisma schema/migration에 추가했으며, 서버 `CommonAiIndexModule`이 adapter registry, source status, job queue/run, projection apply를 제공한다. DMS는 `DmsAiIndexAdapter`를 첫 reference adapter로 등록해 markdown 문서를 공용 AI index projection에 동기화한다.

* **web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 내부 페이지 route registry를 `contentPage` 단일 계약으로 잠갔다. PMS/CRM/SNS/Admin 로컬 페이지와 DMS 홈/stale handoff는 승인된 adapter boundary를 통과하는 `contentPage`로 승격했고, `legacyException` route kind/type export와 verifier 허용 경로를 제거했다.

* **web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** content-area 내부 페이지 타입 게이트 기반을 추가했다. 앱 ContentArea는 `SsooRegisteredMdiContentArea`와 `defineSsooMdiPageRegistry`만 소비하고, 탭 route는 `contentPage`/`legacyException`으로 분류한다. 저수준 `SsooMdiTabbedContentArea`는 root public API에서 내리고, `verify:ssoo-frame`이 5개 앱 registry 소비와 DMS route 분류를 검증한다.

* **web-shell, web-dms, scripts, docs:** `contentPage.render`를 branded `SsooMdiContentPageElement` 반환 계약으로 강화했다. 직접 recipe는 `createSsooContentPageTemplateElement()`, 승인된 domain adapter는 `SSOO_CONTENT_PAGE_ADAPTER_NAMES`의 `adapterName`과 `createSsooContentPageAdapterElement()`를 사용하며, DMS 문서/설정/AI page는 `DMS PageTemplate` adapter boundary를 통과한다.

### Bug Fixes

* **server, PMS, docs:** 공용 `serializeBigInt()`가 Prisma `Decimal` 값을 일반 객체로 재귀 분해해 `{s,e,d}` 내부 표현을 API에 노출하던 문제를 수정했다. Decimal은 숫자로, BigInt 식별자는 문자열로 직렬화하는 회귀 테스트를 추가해 PMS 일일 공수 생성/조회 응답 계약을 복구했다.

* **server, AI/RAG, docs:** `/ai-index/status`가 DB에 남은 과거 `cm_ai_source_m` 행을 현재 adapter 등록 증거로 오인하던 문제를 수정했다. 상태 API는 이제 live `AiIndexRegistryService`에 실제 등록된 source만 `registered`로 반환하고, adapter가 없는 Admin은 stale source metadata가 있어도 `missing_adapter`로 유지한다.

* **database, docker, docs:** legacy AI/RAG local volume에서 `DB_INIT_PRISMA_PUSH_MODE=auto`가 `prisma db push`를 건너뛰어도 CRM seed 전에 계약 원장, 견적 workflow, 견적 공급자 protected baseline migration을 적용하도록 `db-init`을 보강했다. 이 보강은 CRM 원장 재현성 수정이며, PMS는 계속 실행 프로젝트와 읽기용 계약/인계 스냅샷만 소비한다.

* **types, server:** CRM opportunity version list response/summary 타입을 CRM 타입 공개 진입점에서 재수출해 Docker의 서버 클린 빌드에서 opportunity version API 타입 import가 실패하지 않도록 보정했다.

* **database, docker, docs:** legacy AI/RAG local volume에서 `DB_INIT_PRISMA_PUSH_MODE=auto`가 `prisma db push`를 건너뛰는 경우에도 CRM opportunity seed 전에 CRM ledger protected baseline migration을 적용하도록 `db-init`을 보강했다. 이로써 기존 volume에 `crm.crm_opportunity_m`이 없을 때 `52_crm_opportunities.sql`에서 compose 기동이 중단되는 문제를 막는다.

* **database, docker, scripts, docs:** `db-init`에 `DB_INIT_PRISMA_PUSH_MODE=auto|force|skip`를 추가했다. 기본 auto mode는 compat SQL 적용 후 pre-roadmap `common.cm_ai_*` legacy column/table을 감지하면 destructive column drop 후보를 피하기 위해 `prisma db push`를 건너뛰고 seed/trigger apply를 계속한다. `--accept-data-loss`는 사용하지 않는다.

* **server, scripts, docs:** Azure embedding provider readiness가 `<embedding-deployment>` 같은 placeholder 값을 실제 deployment로 오판하지 않도록 보정했다. placeholder 값은 `placeholder_embedding_deployment` unavailable 상태로 남고, DMS vector/RAG capability와 runtime smoke 기대값도 provider unavailable/fallback 기준을 따른다.

* **database, docker, docs:** 기존 로컬 DB volume에 pre-roadmap `common.cm_ai_*` WIP row가 남아 있을 때 runtime schema가 맞지 않던 문제를 보정했다. `packages/database/prisma/compat/20260623_ai_rag_legacy_backfill.sql`은 legacy AI/RAG WIP table을 삭제하지 않고 canonical runtime column/table/default/index를 추가하며, history trigger 재적용과 함께 DMS common projection smoke를 통과한다. `prisma db push --accept-data-loss`는 사용하지 않는다.

* **ci, scripts, docs:** 수동 deploy가 실행 container의 image object 누락으로 backup 도중 중단되고도 pipeline이 green으로 남던 문제를 보완했다. 전체 commit/rollback source preflight 후에만 completed backup manifest를 기록하고, 누락 image는 application-container snapshot으로 보존한다. Docker content store 손상으로 `docker commit`도 실패하면 실행 filesystem을 export하고 기존 실행 metadata를 재적용한 평탄화 image로 fallback한다. Compose 변경 이후 실패는 이전 image set 자동 복원과 health/image parity까지 검증하며, `deploy_dev`는 manual 상태를 유지하되 non-optional로 전환해 배포 전에는 blocked, 성공 시 success, 실패 시 failed로 표시한다.

* **ci, docker, scripts:** clean verify image에서 Prisma client가 생성되지 않아 server test가 초기화 전에 실패하던 문제를 수정했다. lockfile install 직후 `@ssoo/database db:generate`를 실행해 host의 기존 generated client에 의존하지 않도록 했다.

* **ci, docker, scripts, docs:** GitLab shell runner host에 `pnpm`이 없어 실제 verify가 시작되지 못하던 문제를 수정했다. verify는 exact commit source와 lockfile 의존성을 담은 저장소 정본 Node 22/pnpm 11.13.1 이미지에서 contract/preflight/lint/server test를 실행하고, Git metadata만 read-only mount해 host 전역 패키지 설치에 의존하지 않는다.

* **ci, scripts, docs:** persistent shell runner에 보존된 운영자 `.env.*`/`compose.yaml.bak*` 백업 때문에 exact-SHA source 검증이 실패하던 문제를 수정했다. 해당 백업 패턴만 Git status와 Docker build context에서 명시적으로 제외하고, 그 외 non-ignored 잔여 파일은 계속 build 전에 차단한다.

* **ci, scripts, docs:** GitLab shell runner가 정확한 pipeline commit 대신 persistent `/opt/ssoo/app`의 stale `origin/development`로 Docker image를 만들던 문제를 수정했다. 자동 verify/AI/build와 수동 deploy 경계는 유지하면서 host `flock`으로 APP_DIR/Docker job을 직렬화하고 exact `CI_COMMIT_SHA` fetch/reset/assert를 강제했으며, 실제 preflight/lint/server test, 실행 중 image 백업, health fail-closed, commit-tagged image/container ID parity 검증을 추가했다.

* **web-auth, web-shell, scripts, docs:** 공용 사용자 프로필 surface가 `neutral` page tone으로 렌더링되어 다른 표준 content page와 배경 톤이 어긋나던 문제를 수정했다. `SsooContentPageTemplate`에 `profile` semantic tone을 추가하고, `@ssoo/web-auth` user-surface content-page helper가 프로필은 `profile`, 계정 설정은 `settings` tone으로 중앙 선택하도록 고정했으며, `verify:ssoo-frame`/`verify:auth-commonization`이 profile tone의 `neutral` 회귀를 차단한다.

* **web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 공용 user profile/settings 접근 경로의 잔여 레거시 기본값과 앱 로컬 handoff parser를 제거했다. `@ssoo/web-auth` account center resolver 기본 href를 canonical `/__user/profile/me`, `/__user/settings`로 고정하고 `/profile/*`, `/settings` 입력은 `normalizeSsooUserSurfaceRouteEntryPath()`/`parseSsooUserSurfaceRouteEntry()` shared helper boundary에서 canonical path로 정규화한다. 5개 앱 middleware는 canonical `/__user/*` route-entry를 shared route-policy rewrite로 루트 셸에 연결하고, SNS middleware만 legacy `/profile/*`, `/settings` direct entry를 route-only `@ssoo/web-auth/user-surface-routing` subpath로 canonical `/__user/*`에 redirect한다. Admin/CRM/PMS/DMS layout bootstrap은 direct `/__user/*` browser entry를 `parseSsooUserSurfaceRouteEntry()`/`getSsooUserSurfaceTabId()`로 canonical user-surface MDI tab에 연결한다. `verify:auth-commonization`/`verify:ssoo-frame`이 레거시 기본값, 앱 로컬 route construction, SNS 한정 middleware canonicalization, direct route tab bootstrap 누락 재유입을 차단한다.

* **server, types, web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, docs:** DMS AI 검색 잔여 화면을 전역 통합 검색으로 흡수했다. DMS `/ai/search` 내부 탭과 호환 alias는 제거하고 DMS 검색 진입점은 `/ssoo/search` 전체 앱 검색 하나로 고정했으며, 기본 검색 요청은 `sourceApp` 없이 모든 provider를 대상으로 실행된다. source filter chip을 선택한 경우에만 `sourceApp` query와 요청 filter가 적용되고, CRM provider는 `OpportunityService`를 재사용해 영업기회 결과를 전역 검색에 등록한다. 기존 DMS AI 검색의 sidecar, 검색 기록, 인기 검색어, 내 자주 검색, AI 첨부 동작은 공용 `SsooAiSearchPage`/`SsooGlobalSearchPage` 경로에서 유지하고, DMS 문서 결과는 공용 검색 계약이 `excerpt`/`summarySource`/`totalSnippetCount`/`readRequest`를 보존해 기존 DMS 결과 카드 표현을 유지한다.

* **server, types, web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** header 통합 검색을 중앙화했다. 5개 앱 header는 `useSsooGlobalHeaderSearch`를 통해 검색 상태/Enter 처리/`/ssoo/search?q=` path/title/icon 생성을 공유하고, 앱은 검색 가능 여부와 통합 검색 탭을 여는 navigation adapter만 주입한다. 전역 검색 페이지는 API base URL과 cross-app URL map을 `@ssoo/web-auth` 기본 resolver에 맡기며, 서버 공용 검색 응답은 `keyword`/`metadata`/`semantic`/`vector`/`ragContext` capability를 분리하고 `ragReady`를 실제 RAG context 제공 여부에만 연결한다.

* **server, web-shell, web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 공용 user profile/settings 표면의 잔여 렌더링 drift를 차단했다. 5앱 canonical `/__user/profile/:userId`와 `/__user/settings` route-entry를 shared route-policy rewrite로 루트 셸에 연결해 RSC prefetch/direct entry 404를 막고, SNS local `ProfilePage`/`SettingsPage`를 제거해 legacy `/profile/*`/`/settings`는 canonical `__user` route handoff로만 남겼으며, 피드 내부 프로필/설정 링크는 `@ssoo/web-auth` helper로 통일했다. shared user surface 내부의 중복 page-level `내 설정` 제목과 별도 `max-w-*`/`mx-auto` 폭 재정의를 제거하고, SNS profile GET은 side-effect free로 유지하되 mutation 이후에만 `user.profile.updated` domain event를 발행하도록 보정했다.

* **server, web-auth, web-dms, web-sns, scripts, docs:** 통합 검색 공용화 잔여물을 정리했다. 서버 `/api/search`는 앱별 provider registry만 조합하고 DMS `SearchService`/CRM opportunity/PMS customer/SNS profile 데이터를 common service에서 직접 조회하지 않으며, Admin 결과는 `system.override` access foundation 권한으로 제한한다. 5개 앱 전역 검색 페이지는 `useCommonGlobalSearchAdapter`를 소비하도록 정렬했고, DMS의 폐기된 `ai-search.store.ts` export와 user-scope guard 항목을 제거했으며 `verify:ssoo-frame`이 이 회귀를 차단한다.

* **web-shell, web-auth, scripts, docs:** 공용 사용자 profile/settings surface가 `contentPage` route로 전환됐지만 shared-surface helper와 내부 root에서 `fluid`/`transparent`/`max-w-*` 폭 override를 걸어 표준 page 폭과 tone surface를 우회하던 문제를 수정했다. 이제 helper는 `SsooContentPageTemplate`의 기본 constrained main 폭을 유지하면서 `contentSurface="plain"`으로 page tone이 보이게 하고, `verify:ssoo-frame`이 해당 override 재유입을 차단한다.

* **web-shell, web-sns, scripts, docs:** `shellPage` route kind와 `ShellPageContainer` public export를 제거하고, main-only/canvas 화면은 `SsooContentPageTemplate`의 `pageVariant="main-only"`/`pageVariant="canvas"` recipe로 표현하도록 정리했다. SNS legacy local page wrapper는 `SsooContentAreaSurface`로 내려 두고 전환 대상으로 유지한다.

* **web-shell, web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 공용 사용자 profile/settings surface를 과거 예외 route에서 `contentPage` route로 전환했다. 5개 앱은 `createSsooSharedSurfaceContentPageElement()`를 통해 동일한 page chrome/template을 소비하고, SNS `/profile/*`/`/settings` legacy 탭은 canonical `__user` route로 인계한다.

* **web-dms, scripts, docs:** 설정 모드의 앱 상단 header slot과 `SsooAppHeader` shell은 유지하되 내부 content를 비워 검색 입력, 사용자 메뉴, 설정 제목/보조문구를 제거하고 settings sidebar brand 영역은 뒤로가기 버튼과 `설정` 단일 title만 표시하도록 정리했다.

* **server, web-auth, scripts, docs:** 공용 사용자 표면을 여러 앱/탭에서 동시에 열 때 프로필/피드 refresh와 알림 SSE 구독이 throttle을 빠르게 소모해 `Too Many Requests`가 표시되던 문제를 보정했다. 알림 SSE는 throttle quota에서 제외했다. `@ssoo/web-auth` 사용자 표면은 GET dedupe와 refresh debounce/in-flight queue로 같은 프로필/피드 조회 폭주를 묶는다.

* **web-shell, web-admin, web-sns, web-dms, scripts, docs:** SSOO frame 4슬롯 표현 계층의 잔여 escape hatch를 정리했다. legacy `ShellFrame` root export와 app frame/sidebar 폭 override, MDI tabbar height/class override를 제거하고, SNS content Suspense fallback과 Admin header user-menu loading state를 공용 `web-shell` 표면으로 이동했으며, DMS global CSS의 legacy shell/tree selector와 stale frame 치수 문서를 정리했다.

* **web-shell, docs:** 공용 알림센터 typography가 DMS 전용 Tailwind text token과 과한 font weight에 의존하던 drift를 정리했다. 패널은 전역 `--font-sans`를 계속 상속하되 카드/칩/버튼/empty state의 weight를 낮추고, 공유 semantic text utility는 `ssoo-global.css`에서 5개 앱 공용으로 보장한다.

* **web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, docs:** header 알림센터 상단에 공용 `전체`/앱별 filter chip과 unread badge를 추가했다. 기본 view와 header badge는 사용자 전체 알림을 유지하고, 각 앱은 현재 앱 chip 우선순위만 힌트로 제공하며, 선택된 chip은 목록/모두 읽음 범위만 바꾼다.

* **web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, server, scripts, docs:** header 알림센터를 앱별 source inbox가 아니라 사용자 전체 알림 surface로 정렬했다. 5개 앱 모두 `useCommonNotificationCenter`를 source filter 없이 소비하고 같은 `SsooHeaderNotificationCenter` 패널 문구/dim/read-state 표면을 사용하며, source app/path resolver로 알림 대상 앱으로 전환한다. DMS 도메인 부작용은 SSE 콜백으로만 유지하고, SNS legacy bridge는 가능한 reference path를 공통 알림 payload에 싣도록 보강했다.

* **web-shell:** 공용 MDI 탭 item의 drag 영역과 click 영역이 갈라져 일부 padding/status/icon 주변 클릭이 탭 전환으로 처리되지 않던 문제를 수정했다. 탭 item 전체 hit-area가 클릭 시 활성화되고, 실제 drag 시에만 reorder되도록 정렬했으며 cursor도 공용 tab item에서 pointer 기준으로 통일했다.

* **web-auth:** 공용 알림 SSE 프록시와 EventSource 재연결을 안정화했다. 백엔드 스트림 fetch/pipe 오류는 500 응답 대신 짧은 SSE retry frame으로 닫고, 브라우저 EventSource는 오류 시 즉시 반복 재시도하지 않도록 공용 연결 단위 백오프로 재연결한다.

* **web-auth:** 공용 알림센터가 앱별 인라인 `onError`/`onNotification` 콜백 identity 변화에 반응해 `refresh` effect와 EventSource 구독을 매 렌더마다 재실행하던 루프를 차단했다. 최신 콜백은 ref로 보관하고 네트워크/SSE 연결은 `sourceApp`/path/enabled 변경에만 갱신되도록 고정했다.

* **web-auth:** 공용 알림 API의 기본 `fetch` 호출을 `globalThis` 기준으로 바인딩하고 동일 오류 토스트를 중복 억제해, 브라우저에서 `Failed to execute 'fetch' on 'Window': Illegal invocation` 알림이 반복 표시되는 문제를 차단했다.

* **web-shell, web-auth, web-admin, web-crm, web-pms, web-sns, web-dms, scripts, docs/common:** 5개 앱 메인 header의 검색/생성 CTA/알림 slot/사용자 메뉴 dropdown 폭을 같은 `SsooAppHeader` 표면 계약으로 고정했다. Admin도 알림센터 적용 대상에 포함해 same-origin `/api/notifications/*` proxy와 공용 notification hook/panel surface를 연결했고, CRM primary CTA는 목록 새로고침이 아니라 새 기회 생성 진입점으로 정렬했다.

* **server, web-auth:** 공용 알림 source에 CRM을 포함하고, 알림 SSE 전역 구독이 source-app 도메인 이벤트도 받을 수 있게 보강했다. 알림 ID는 BigInt 변환 전 검증해 잘못된 ID 요청이 500으로 번지지 않도록 했다.

* **web-auth, web-crm, web-pms, web-sns, web-dms:** 알림 상태 변경 프록시에 공용 CSRF/Origin/Referer 검증을 적용하고, CRM/PMS/SNS에도 동일한 same-origin `/api/notifications/*` 프록시 route factory를 연결했다. DMS 기존 명시 route는 같은 공용 프록시 helper 보강을 통해 보호된다.

* **server, web-dms:** `storage/open?download=1` 다운로드를 same-origin session-backed binary proxy와 서버 직접 binary response로 고정했다. 배포 환경에서 인증 복원 없이 받은 JSON/redirect 응답이 파일로 저장되는 흐름을 막고, `Content-Disposition` 에 ASCII fallback `filename` + UTF-8 `filename*` 를 함께 내려 한글 파일명 호환성을 보강했다.

* **web-dms:** settings mode가 active tab과 분리된 상태로 남아 문서 생성, 파일 열기, AI 검색 같은 non-settings 탭 활성화 뒤 다시 설정 화면으로 전환될 수 있던 상태 drift를 차단했다. `useSettingsPageNavigationStore`가 `useTabStore`의 active tab path를 구독해 `/settings/{scope}/{sectionId}`에서는 settings mode를 켜고, 그 외 탭에서는 즉시 settings mode를 해제한다.

* **web-shell, web-dms:** keep-alive MDI 비활성 pane이 소비 앱의 `flex` display class와 충돌해 document pane과 settings pane이 동시에 보이던 문제를 공용 `SsooMdiContentPane`에서 차단했다. 비활성 pane 숨김을 Tailwind `hidden` class가 아니라 inline `display: none` guard로 보장하고, 런타임 확인용 `data-ssoo-mdi-active` 표식을 추가했다.

* **web-shell, web-crm, web-admin, web-dms, web-pms, web-sns:** main frame content area의 앱별 pane format override를 제거했다. `SsooMdiTabbedContentArea`가 pane class/scroll/tone을 받지 않도록 고정하고, CRM/Admin/DMS/PMS/SNS는 탭 데이터와 page render adapter만 주입한다. PMS/DMS tabbar height 재주입과 SNS route tabbar stale 문서/상수도 정리했다.

* **web-dms:** 로그인 후 DMS 본체 hydrate 단계에서 React 최대 업데이트 깊이 오류로 `Application error` 화면이 표시되던 문제를 수정했다. `AppLayout`의 tab store selector를 원시값 selector로 분리해 Zustand snapshot 갱신 루프를 차단하고, Docker 반영 후 Playwright 로그인 재현으로 홈 화면 렌더링을 확인했다.

* **web-auth, web-dms, web-sns, types, scripts, docs:** 로그인 통합 잔여 gap을 닫았다. DMS binary/SSE session-backed proxy helper를 `@ssoo/web-auth` 공용 helper로 승격하고, SNS auth display 필드는 `AuthIdentityProfileProjection`으로 타입화했으며, DMS auth 초기화 문서를 실제 fragment layout + `SharedAuthLoginPage` 소유 구조로 갱신했다.

* **web-dms, scripts, docs:** DMS settings mode에서 shell variant와 active content tab이 불일치해 문서 `DocumentPanel`이 설정 화면에 남는 혼합 상태를 차단했다. `AppLayout`은 settings mode와 현재 settings tab을 첫 페인트 전에 동기화하고, `ContentArea`는 settings mode에서 문서 pane을 active로 렌더링하지 않는다.

* **web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, server, scripts, docs:** 인증 user-scope lifecycle을 공용화했다. `@ssoo/web-auth`가 auth storage sync, user-scope transition registry, query cache reset hook을 소유하고 5앱 provider가 동일하게 소비하도록 정렬했으며, DMS login/logout reset 예외와 서버 direct `/api/auth/refresh` 엔드포인트를 제거했다.

* **web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs:** 로그인 통합 gap zero hardening을 적용했다. Admin login adapter 를 `APP_HOME_PATH` 상수 기준으로 정렬하고, 5앱 password reset 요청을 동일 same-origin proxy 로 이동했으며, browser-facing auth proxy allowlist 에서 body 기반 `refresh` 를 제거하고 auth lifecycle verifier 에 CSRF/Origin 하드닝 헤더를 반영했다.

* **web-crm, scripts, docs:** CRM auth route 의 중복 `X-SSOO-App` stamping wrapper 를 제거해 5앱 `/api/auth/[action]` route 를 동일 thin adapter 로 정렬했다. `verify:auth-commonization` 은 auth route 의 앱별 header mutation 재유입을 차단하고, 문서는 DMS/PMS/SNS user-scoped cleanup/profile projection 만 의도적 앱별 예외로 명시한다.

* **web-auth, web-shell, web-admin, web-pms, web-sns, web-dms, server, docs:** 로그인 통합 잔여 drift/security hardening을 적용했다. Admin/PMS/SNS Axios 인증 인터셉터를 `createSharedAxiosApiClient` 로 공용화하고 browser-facing refreshToken 타입/스토어 표면을 제거했으며, 5앱 Next 보안 헤더, DMS Markdown DOMPurify sanitizer/URL protocol allowlist/Mermaid strict mode, 서버 auth 민감 로그 제거를 추가했다.

* **server, web-auth, web-admin, docs:** 로그인 통합 hardening을 적용했다. access token localStorage persistence를 제거해 runtime memory + HttpOnly shared session cookie 복원 기준으로 전환하고, refresh token JSON 응답 노출을 중단했으며, Microsoft OAuth state HMAC 서명/issuer claim 검증/JWKS cache/timeout, 비밀번호 reset challenge 일괄 폐기, pending outbox supersede/consume, 가입 승인 role 검증, Helmet/production config hardening gate를 추가했다.

* **server, database, web-auth, web-admin:** Admin `/auth` 인증 정책 control plane 을 추가하고 Microsoft 365 OAuth 가입 신청/승인 및 외부 ID 로그인, 5앱 공용 `/password-reset` 이메일 코드 재설정 흐름을 구현했다. Auth 설정/가입 신청/외부 ID/재설정 코드/메일 outbox 테이블과 히스토리 트리거를 추가하고, 로그인 surface 는 `/api/auth/public-config` 를 우선 사용한다.

* **web-auth, scripts, docs:** 로그인 확장 action 기본 provider를 사내 SSO + Microsoft 365 기준으로 축소. `NEXT_PUBLIC_AUTH_SSO_URL` / `NEXT_PUBLIC_AUTH_OAUTH_MICROSOFT_URL` 이 설정될 때만 추가 로그인 버튼을 노출하고, generic OAuth/Google은 명시 props 없이 기본 surface에 나타나지 않도록 정리했다. 가입은 `NEXT_PUBLIC_AUTH_SIGNUP_REQUEST_URL` 을 우선하고, 셀프 가입/SSO backend/비밀번호 재설정 채널은 후속 결정 항목으로 문서화했다.

* **web-auth, scripts, docs:** 임시 플랫폼 표기를 `SSOT` 로 유지하는 기준에 맞춰 로그인 surface 카피를 정리. 로고는 `SSOT`, 제목은 `로그인`, 푸터는 `© 2026 SSOT` 만 남기고 보조 설명 문구를 제거했으며, 비밀번호 찾기/가입 요청/사내 SSO/Microsoft 365 action 은 URL/provider 가 설정될 때만 노출되는 공용 확장 슬롯으로 정리했다. `verify:auth-commonization` gate가 descriptive tagline/app-specific copy 재유입을 차단한다.

* **web-auth, web-admin, web-crm, web-pms, web-dms, web-sns, scripts:** 5앱 로그인 UI surface drift를 차단. `SharedAuthLoginPage` 가 공용 `AuthPageShell` 을 직접 소유하도록 바꾸고, 앱별 auth layout/theme 래핑과 app-specific login copy를 제거했으며, CRM Tailwind content 누락과 Admin auth layout 부재를 보정. `verify:auth-commonization` gate가 login shell ownership, Tailwind web-auth scan, app-specific login copy 재유입을 검증한다.

* **server, web-auth, web-admin, web-pms, web-sns, types, scripts:** 로그인/권한 공용화 잔여 드리프트를 차단. browser `AuthIdentity` 와 JWT `TokenPayload` 에서 `roleCode` 를 제거하고, `@Roles('admin')`/Admin shell/DMS settings system gate 를 `system.override`/domain access snapshot 기준으로 정렬했으며, `@ssoo/web-auth` auth clear hook + PMS/SNS user-scoped cleanup wiring 및 검증 스크립트 gate를 추가.

* **server, web-dms, web-admin, database, scripts:** DMS settings 권한 경계를 personal entry + admin-only system settings 로 정렬. 일반 사용자는 DMS 개인 설정을 열고 저장할 수 있으며, 시스템/runtime 설정은 admin 계정에서만 노출·수정된다. `dms.settings.manage` seed baseline 과 access verifier도 같은 계약으로 보정.

* **web-dms, docs/dms:** 비-admin DMS 설정 화면에서 시스템 설정 scope/menu/search 항목과 기본 설정 스코프의 system 선택지를 숨기고, legacy access-request redirect 도 admin 여부에 맞춰 personal 설정으로 보정.

* **server, web-auth, scripts:** 5앱 auth lifecycle revoked-session convergence를 보정. `JwtStrategy` 가 access token의 `sessionId` 를 `cm_user_session_m` row와 대조해 missing/mismatch/revoked/expired 세션을 401로 거부하고, protected app bootstrap은 focus/visibility 복귀 시 서버 auth state를 재확인하며, `pnpm verify:auth-lifecycle` 로 Admin/CRM/PMS/DMS/SNS app-local auth proxy의 logout 후 old-token rejection을 검증.

* **web-auth, web-dms, scripts, docs:** 포커스/visibility 복귀 auth 재검증을 background 모드로 분리해 이미 렌더링된 protected app subtree가 full-screen loading으로 교체되지 않도록 보정했다. 초기 bootstrap은 blocking gate를 유지하고, DMS query cache는 같은 사용자 access token 회전이 아니라 사용자 scope 변경에만 clear되도록 좁혔다.

* **web-auth:** 공유 auth storage 가 비어 있는 상태를 동기화할 때 다시 공유 auth clear 이벤트를 발행하지 않도록 조정해, 미인증/로그아웃 화면에서 `syncFromStorage` 와 `clearSharedAuthState` 가 재귀적으로 호출되는 문제를 차단했다.

### Documentation

* **docs/common:** AI/RAG platform handoff를 추가하고 공용 문서 색인, current workstream baseline, Docker refresh note를 현행화했다. 다음 작업을 `AI-RAG-10A Runtime smoke and runbook`으로 고정하고, Docker Desktop credential helper 오류 시 `DOCKER_CONFIG=/tmp/ssoo-docker-no-creds` 우회 rebuild 절차를 기록했다.

* **docs/common, docker:** 플랫폼 shell/content-page 강제화 완료 핸드오프 문서를 추가했다. Docker 재빌드/기동, 5개 웹 앱 HTTP 200, access smoke/admin/DMS, PMS launch readiness 검증 결과를 다음 운영/설정/제어 작업의 시작 기준으로 기록했다.

* **docs/common, docs/dms:** content-area 내부 페이지 조립 표준을 추가했다. DMS 문서 페이지를 골든 이그잼플로 고정하고, DMS `PageTemplate`은 장기적으로 `@ssoo/web-shell` page recipe로 승격할 기준 구현이라고 명시했으며, DMS frontend/layout/golden-example 문서를 같은 경계로 정렬했다.

* **docs/common:** SSOO 5앱 공용 사용자 생명주기 기준을 정본화하고, “공용 로그인 코드”가 아니라 logout/session-revoke/profile/access/cache cleanup까지 같은 사용자 상태로 수렴해야 완료라고 명시. 적용 계획은 server revoked-session 검증 → shared auth bootstrap/401 보정 → domain cleanup hook → browser lifecycle check → Docker/5앱 verifier 순서로 고정.

### Refactoring

* **server, types, web-auth, web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, docs:** header/sidebar 검색 표면을 공용화했다. Header placeholder는 “무엇이든 찾아드릴게요! 무엇이 필요하신가요?”, sidebar placeholder는 “목록 내 검색..”으로 고정하고, sidebar 내부 필터링은 `SsooSidebarSearchableTree`가 소유하도록 5개 앱 adapter를 정렬했다. 통합 검색은 검색 실행/결과 내 재검색/blocked source summary 구조를 반영한 `SsooGlobalSearchPage` recipe, 공용 `CommonSearch*` 타입, server `/api/search`, `createCommonSearchApi`, source filter chip, result renderer slot을 통해 `/ssoo/search` 탭으로 연결한다. `SsooGlobalSearchPage`는 공용 content page recipe로 승격되어 5개 앱 route registry에서 `contentPage`로 분류되고, 앱은 검색 API와 결과 open adapter만 소유한다. DMS provider는 기존 DMS `SearchService`를 재사용해 semantic/vector 시도, keyword fallback, ACL/redaction, blocked source summary를 유지한다.

* **web-auth, server-sns, web-sns, web-admin, web-crm, web-pms, web-dms, docs/common:** 공용 사용자 표면을 `내 프로필`/`내 설정` 의미 액션으로 확장했다. `AuthUserMenu`는 5개 앱에서 외부 SNS 링크가 아니라 현재 앱 프레임의 canonical `/__user/*` 탭을 열고, ContentArea는 `@ssoo/web-auth` `createSsooUserSurfaceRouteContentPageElement()`만 호출해 shared page chrome과 `SsooUserSurfacePage` body 렌더링을 패키지로 중앙화한다. SNS profile/feed/follow API는 common 사용자 표시값 + SNS profile + skills/careers + follow stats + 작성자 feed를 단일 projection으로 반환한다. 프로필/개인 설정 수정, follow, feed 반응/북마크/게시물/댓글 변경은 SNS domain event로 발행되어 동시에 열린 앱 탭들이 서버 truth를 다시 읽는다.

* **web-shell, web-admin, web-crm, web-pms, web-dms, web-sns, scripts, docs/common:** 5개 앱의 visible identity를 `@ssoo/web-shell` 공용 source로 승격했다. 브라우저 제목 표시줄은 `SSOT Platform`, `SSOT Sales`, `SSOT Project`, `SSOT Document`, `SSOT Connect` 단일 형식으로 줄이고, 브라우저 탭 아이콘은 공용 `/ssot-icon.svg` route로 통일했으며, 앱 기본 theme 색상과 런타임 `--ssoo-primary` 사용자 커스텀 값을 favicon accent에 반영하도록 `SsooFaviconSync`를 추가했다. main sidebar brand도 같은 한 줄만 노출하도록 정렬했고, `verify:ssoo-frame`가 앱별 하드코딩, app-local `icon.svg`, 도메인 설명 subtitle, favicon theme sync 회귀를 차단한다.

* **web-shell, web-dms, scripts, docs:** 문서/설정/Admin 운영 page에서 공유할 page-frame 하위 UI 조각을 `@ssoo/web-shell`로 승격했다. DMS `PageTemplate`은 `SsooContentPageTemplate`에 DMS breadcrumb/header/action slot을 주입하는 adapter로 유지하고, breadcrumb/header/page chrome stack/content page recipe/sectioned shell/panel frame/collapsible section/key-value/text/chip/activity section은 `SsooPage*`/`SsooContentPageTemplate`/`SsooSectionedShell`/`SsooPanel*` primitives를 소비하도록 래핑했다. `SSOO_PAGE_CHROME_METRICS`/`SSOO_PAGE_CHROME_CLASSES`/`SSOO_CONTENT_PAGE_METRICS`를 플랫폼 전역 기준으로 추가하고, breadcrumb row 24px, page header 54px, content/sub-content/sidecar slot 기준을 공용 primitive에 고정해 문서 페이지와 설정 페이지의 위치 차이를 제거했다.

* **web-auth, web-shell, web-pms, web-crm, web-sns, docs/common:** 공용 알림센터를 실제 앱 적용 범위까지 확장했다. `@ssoo/web-auth`가 `useCommonNotificationCenter`로 list/read/unread/read-all/pagination/SSE refresh 상태를 소유하고, `@ssoo/web-shell`이 `SsooHeaderNotificationCenter`로 header trigger + shared panel opening behavior를 제공하며, PMS/CRM/SNS 헤더는 source app과 도메인 reference open action만 주입한다. DMS는 기존 도메인 특화 adapter를 유지하되 같은 `SsooNotificationPanel` content primitive를 사용한다.

* **web-shell, web-dms, docs/common:** 알림센터 패널/목록/카드/읽음 상태 UI를 `SsooNotificationPanel` 공용 primitive로 분리하고, DMS는 문서 열기·권한 요청 focus·publish 재시도 같은 도메인 액션만 어댑터로 주입하도록 정렬했다. 헤더 알림 trigger/badge는 플랫폼 frame 공용화 범위로 분리해 유지한다.

* **web-dms, web-shell, scripts, docs:** DMS 설정 진입을 공유 `SsooAppFrame` 위의 settings mode로 유지하되, `Sidebar` + `Header` + 기존 `TabBar` + `ContentArea` 4개 slot을 그대로 보존하도록 재정렬했다. settings sidebar는 DMS `SETTING_SECTIONS`/`searchSettingEntries()`/권한 predicate를 주입하고, 검색 결과 section과 설정 메뉴 tree section 표현은 `@ssoo/web-shell`의 `createSsooSettingsSidebarSections`가 소유한다. 메뉴 클릭은 `/settings/{scope}/{sectionId}` 탭을 기존 `TabBar`에 열며, `SettingsPage` 내부 색인은 `PageTemplate`의 `leftSubContentSlot` rail로 렌더링한다. `verify:ssoo-frame`는 별도 settings shell/tabbar 회귀를 검증한다.

* **web-shell, web-admin, web-crm, web-pms, web-dms, web-sns:** main sidebar 검색 clear 버튼, tree row action/icon/status, empty/loading/error/note 양식을 `@ssoo/web-shell` primitive로 승격했다. 5개 앱 main sidebar adapter는 검색값/clear handler, node data, action event, status tone만 주입하고 row/button/state className을 직접 소유하지 않도록 정렬했다.

* **web-shell, web-admin, web-pms, web-dms, web-sns:** 5앱 main sidebar section content를 `SsooSidebarTree` 단일 렌더 경로로 수렴. Admin/SNS route row와 PMS/DMS favorites/open tabs도 tree leaf node adapter로 바꾸고, SNS의 2줄 description row를 제거해 섹션 하위 항목의 들여쓰기와 row rhythm을 통일했다.

* **web-shell, web-admin, web-crm, web-pms, web-dms, web-sns:** 5앱 main sidebar의 표현/동작 계층을 공용 `SsooSidebarSurface`로 통일. 앱별 코드는 search adapter, refresh action, section 정의, section content, item click action만 주입하고 brand/header/rail/toolbar/section chevron/footer 렌더는 `web-shell`이 소유하도록 정렬했다.

* **web-auth, web-admin, web-crm, web-pms, web-dms, web-sns:** 사용자 메뉴의 계정/프로필/보안 진입점을 공용 `AuthUserMenu` account center action 으로 수렴. `NEXT_PUBLIC_SNS_APP_URL` 기준 SNS account center 를 canonical destination 으로 사용하고, DMS 문서 도메인 설정은 별도 `DMS 설정` 액션으로 분리.

* **web-auth, web-admin, web-crm, web-sns, web-pms, web-dms:** Account/Auth + Admin + SNS Profile 장기 경계를 정본화하고, 앱별 `/login` route를 유지하되 공용 로그인 카드/세션 엔진을 쓰는 현재 구현 단계로 정렬. Admin/CRM 포함 5앱 로그인은 앱별 화면 문구나 theme override 없이 공용 SSOT 로그인 surface를 사용한다.

* **web-shell, web-pms, web-crm:** SSOO sidebar를 서비스별 데이터/컨텐츠 slot과 `fixed`/`collapsible`/`collapsed-only`/`hover-reveal`/`overlay`/`floating-handle` mode 기반 공용 primitive로 분리하고, PMS는 기존 접힘/플로팅 동작을 보존한 기준 적용, CRM은 고정형 sidebar frame/section/item을 공용 primitive로 이관.

* **web-shell, web-dms, docs/common:** SSOO 전체 앱에서 재사용할 설정 화면 양식을 `SsooSettings*` primitives로 추가하고, DMS 설정 페이지의 내부 section navigation/status/pending summary/view-mode controls 를 공통 surface 소비 구조로 전환.

* **web-dms, docs/dms:** 공통 설정 양식에 맞춰 설정 화면의 앱명 반복 표기를 제거하고 scope/group/empty/template/link 문구를 `시스템 설정`, `내 설정`, `관리자 템플릿` 중심으로 단순화.

### Closeout

* **workspace, docker, dms:** 2026-06-11 repo-wide closeout handoff를 추가하고 DMS 설정 표기 cleanup을 Docker까지 반영했다. `ssoo-server`/`ssoo-dms` 이미지를 재빌드·재기동하고, 실행 중인 Docker Postgres `dms.dm_config_m` 시스템 설정도 document-neutral runtime path로 갱신해 기존 `.runtime/dms/*`, `/sites/dms`, `/mnt/nas/dms` 값이 남지 않도록 정리했다.

* **workspace:** SSOO repo-wide closeout handoff updated for the current launch/rebaseline slice, including legacy content-app naming removal, SNS/CRM workspace drift context, GitHub/GitLab publish procedure, and DMS startup file-list recovery notes.

### Bug Fixes

* **server (dms):** prevent startup hydration from marking DB documents as `missing` when the Git-backed document content-plane is not ready yet, avoiding an empty DMS file list after PC/Docker startup races; added a focused regression spec for the guarded path.


### Project Closure (DMS Phase A — 2026-04-30)

* **dms (operational):** GitLab `LSWIKI_DOC.git` document repository push policy confirmed and verified — canonical branch `master`, direct push allowed for current account; initial import commit `b963f14` already on `origin/master`. Closes Track 5 (Git file backup) at 100% and removes the long-standing operational blocker tracked in `document-repo-three-issue-status.md`.

* **server, web-dms, types (dms):** removed dead `versionHistory` feature — the `DocumentVersionEntry` type, `normalizeVersionHistory()` function, and `versionHistory` field on `DocumentMetadata`/`DocumentContentMetadata` had no write path, no UI consumer, and no git integration; only a normalize-on-read pass-through. Removed across server (`document-control-plane.service.ts`, `content.service.ts`, `document-hydration.service.ts`), shared types (`packages/types/src/dms/`), and web-dms type re-exports. Original intent (per-document git commit history surface) re-registered as `DMS-FE-versionHistory` backlog item for future implementation as on-demand `gitService.getFileHistory()` projection. Closes Track 2 (DB schema separation) and Track 7 (JSON metadata → DB) at 100%.

### Refactoring

* **server (dms):** `access-request.service.ts` decomposition complete — 2150-line god service decomposed into 5 cohesive units (`AccessRequestService` 1121, `ControlPlaneSyncService` 260, `DocumentRecordService` 311, `DocumentProjectionService` 126, `access-request.util.ts` 447). C-4 track via 5 slices. Record bootstrap and control plane sync split into separate Nest services after circular dependency between them was resolved by re-ordering slices.

* **server (dms):** `git.service.ts` decomposition — 1285 → ~1150 lines via pure-function util extraction (`git-paths.util.ts`, `git-sync.util.ts`, `git-inspect.util.ts`). C-3 track via 4 slices. `getRepositoryBindingStatus` kept as a 1-line proxy on `GitService` for caller stability.

* **server (dms):** `collaboration.service.ts` util extraction (paths / sanitizers / isolation / state-IO) and 110-test integration coverage. C-2 + D-2 tracks.

* **web-dms:** `DocumentPage` `useSyncReferencesToMetadata` hook extraction — initial slice of C-1 track (DocumentPage at ~1997 lines).

### Features

* **docs/dms:** DMS canonical permission/hybrid model 문서화 — 문서 visibility(`public / organization / self`), explicit grant/request, discovery-vs-readable surface, file/Git vs DB vs sidecar 경계, mixed `jsonb`+relation control-plane, `revisionSeq` optimistic concurrency, reconciliation 전략을 정본 문서로 고정

* **scripts, docs/common, docs/dms:** fixture-driven DMS regression automation — `pnpm verify:access-dms` 를 추가해 admin 기준 temp probe document/image/attachment/local storage fixture 를 생성/정리하면서 `files/file/content/raw/serve-attachment/search/ask/settings/git/storage/open` 과 DMS access snapshot / inspect parity 를 자동 검증

* **scripts, server, web-pms, docs/common:** admin regression automation + PMS role override formalization — `pnpm verify:access-admin` 를 추가해 PMS role-menu read/update/reset semantics, admin user CRUD legacy-field regression, internal/external primary affiliation switching, temp user inspect/organizationIds parity 를 자동 검증하고, PMS role-menu source naming 을 `legacy-override` 에서 `role-override` 로 정리

### Bug Fixes

* **web-dms, scripts:** DMS baseline recovery — `DocumentPage` 의 empty-interface lint error 를 제거해 `build:web-dms` 를 다시 green 으로 복구하고, `verify:access-dms` probe fixture 에 runtime persona read grant 를 부여하며 cleanup 순서를 asset-first 로 조정해 fixture-driven DMS verification 을 다시 통과시키도록 보정

* **web-auth:** browser login fetch binding fix — shared auth adapter가 native `fetch` 를 object method 형태로 호출하면서 브라우저에서 `Failed to execute 'fetch' on 'Window': Illegal invocation` 이 날 수 있던 경로를 global fetch binding 기준으로 정리해 PMS/SNS/DMS 공통 로그인 진입점이 다시 정상 동작하도록 보정

* **server, web-pms, types, database, docs/common, docs/dms:** Phase 3~5 cleanup closeout — JWT payload 에서 `roleCode` 를 제거하고 foundation role baseline 을 DB-backed resolution 으로 전환했으며, user admin / inspect 계약에서 `userTypeCode`·`isAdmin` 를 제거하고 `cm_user_m`/`cm_user_h` 의 `is_admin`·`user_type_code`·`permission_codes` schema tail 을 정리

* **server, web-pms, docs/common:** Phase 2 org bridge replacement baseline — 사용자 생성/수정 계약과 PMS 사용자 관리 화면에 `primaryAffiliationType`, `employeeNumber`, `companyName`, `customerId` 를 노출하고, `syncOrganizationFoundation()` 이 explicit primary 소속 선택 → current primary relation → data-driven fallback 순서로 organization relation primary 를 결정하도록 정렬

* **server, web-pms, docs/common:** Phase 1 menu baseline cutover — PMS `/api/menus/my` 일반 메뉴를 legacy seed 와 같은 역할 기준선(`admin/manager = full`, `user = read`, `viewer = dashboard read`) 위에 `cm_role_menu_r` legacy override fallback 과 `cm_user_menu_r` grant/revoke 를 덧씌우는 구조로 정렬하고, `GET /api/roles/:roleCode/menus` / `RoleManagementPage` 는 관리자 메뉴를 `system.override` 기준 read-only row 로 표시하도록 정리

* **server, docs/common:** access smoke runtime 확장 — `pnpm verify:access-smoke` 가 기본 demo runtime persona(`viewer.han`) 기준으로 PMS foreign project deny / SNS post deny / DMS git-settings system deny 와 PMS·SNS·DMS allow path 를 함께 검증하도록 넓어지고, PMS project access 가 action permission 누수 없이 project capability 로만 `canViewProject` 를 계산하도록 보정

* **server, docs/common, types:** Wave 5 access alignment 정렬 — PMS project-scoped route 를 `ProjectFeatureGuard` + `RequireProjectFeature(...)` 패턴으로 올리고, PMS two-stage bootstrap(`/api/menus/my` + `/api/projects/:id/access`)와 navigation-centric `PmsAccessSnapshot` 경계를 문서화하며, PMS/SNS cross-domain validation target 을 auth/access 문서와 runbook에 추가

* **server, web-dms, docs/dms:** DMS object ACL pilot 완료 — `DocumentMetadata.acl` 을 file/content read-write-metadata, file tree/raw/serve-attachment, search/ask, template reference/doc-assist tree hint, upload inheritance, local storage/open 경계에 연결하고, 새 문서 owner default + DocumentPage 편집 affordance + validation matrix를 정렬해 unreadable source와 unauthorized mutation을 차단

* **docs/common, docs/pms, docs/sns:** PMS/SNS alignment audit 완료 — PMS project access 와 SNS feature/visibility policy 가 `AccessFoundationService` + shared `policy` trace 계약 위에 유지됨을 확인하고 cross-domain alignment 상태를 문서 기준선에 반영

* **server, docs/common:** admin-only access ops tooling 추가 — `GET /api/access/ops/inspect`, `GET /api/access/ops/exceptions` 를 추가해 foundation policy trace 와 permission exception 을 운영자가 직접 조회할 수 있게 하고, verification runbook + cleanup plan 문서를 함께 정리

* **server, types, docs/common, docs/sns, docs/pms:** legacy cleanup safe slice — SNS browser-facing access snapshot 의 redundant `isAdmin` 를 제거하고, `GET /api/users/profile` 이 `roleCode`/`userTypeCode`/`isAdmin` 를 다시 노출하지 않도록 축소하며, JWT `TokenPayload` 에서 `userTypeCode` 를 제거

* **server, docs/common:** legacy cleanup major slice — JWT `TokenPayload` 에서 `isAdmin` 을 제거하고, `AccessFoundationService` / PMS project list filter / PMS admin menu inclusion 이 `system.override` 기준으로만 관리자 우회를 계산하도록 정렬

* **server, web-pms, types, docs/common:** route-level admin gate + ops hardening 마감 — `RolesGuard` 의 `@Roles('admin')` 를 access foundation `system.override` 기준으로 전환하고, PMS 사용자 관리 화면에 access inspect dialog 를 추가하며, `pnpm verify:access-smoke` repo-native smoke script 로 admin success / profile contract / optional non-admin 403 검증 경로를 자동화

* **docs/common, docs/dms:** auth/access validation baseline 문서화 — 공통 matrix(anonymous/feature denied/object denied/allow)와 repo-native 검증 루틴을 정리하고, DMS readiness/backlog/roadmap를 object ACL 중심 상태로 재정렬

* **server, types:** 공통 permission resolution contract 정렬 — server common `AccessFoundationService` 로 role/org/user-exception/object grant 계산을 재사용하고, SNS/DMS/PMS project access snapshot 에 `policy` trace를 추가해 동일한 상위 계약으로 설명 가능하도록 정리

* **web-auth, web-pms, web-sns, web-dms:** 공용 session bootstrap helper 추가 — PMS/SNS Axios 401 복원과 DMS fetch retry가 같은 `restoreSharedAuthSession()` 경로를 사용하도록 통합하고, concurrent restore dedupe + transient failure 시 local auth 유지 정책으로 정렬

* **web-pms, web-sns:** 브라우저-facing auth surface를 DMS와 동일한 same-origin proxy 패턴으로 통일 — `src/app/api/auth/[action]/route.ts` + `_shared/serverApiProxy.ts` 신규 추가, `authApi` 어댑터를 same-origin `/api/auth/*` fetch 기반으로 교체, Axios 401 인터셉터의 session bootstrap도 `/api/auth/session` same-origin 경유로 변경

* **web-pms:** 프로젝트 상세 페이지 — 기본정보 + 상태 타임라인 + 단계별 탭(요청/제안/수행/전환) 조회·편집
* **server:** 프로젝트 단계별 상세 API — `PUT /api/projects/:id/{request,proposal,execution,transition}-detail` upsert 엔드포인트 4개, `findOne`에 전체 relation include, `statusCode` 필터 추가
* **types:** `ProjectRequestDetail`, `ProjectProposalDetail`, `ProjectExecutionDetail`, `ProjectTransitionDetail`, `ProjectStatus`, `ProjectDetail` 등 12개 공유 타입 추가
* **web-pms:** Proposal/Execution/Transition 목록 페이지 실데이터 전환 (Mock → `useProjectList` + `statusCode` 필터)
* **web-pms:** 목록 행 클릭 → 프로젝트 상세 탭 열기 (MDI keep-alive)
* **web-pms:** `useCurrentTab` 훅 — TabContext 기반 탭 파라미터 접근

* **web-dms:** 본문 링크 sidecar 싱크 — 마크다운 본문의 링크/이미지를 실시간 추출하여 sidecar 링크 섹션에 자동 반영
* **web-dms:** 이미지 삽입 다이얼로그 — URL 입력 + 로컬 파일 업로드 탭, 이미지 업로드는 문서 저장 시 지연 처리
* **web-dms:** 링크 삽입 다이얼로그 — URL 입력 + 내부 문서 파일트리 선택 (FilePickerTree 공통 컴포넌트)
* **web-dms:** 이미지 미리보기 모달 — sidecar 이미지 링크 클릭 시 모달 표시, 전체화면 lightbox (react-zoom-pan-pinch: 휠 줌/드래그 팬/더블클릭 리셋/컨트롤바)
* **web-dms:** 위키 내부 이미지 서빙 API (`/api/file/raw`)
* **web-dms:** Docker 배포 지원 — Dockerfile (multi-stage standalone), compose.yaml (pgvector + DMS 서비스)
* **web-dms:** 서버 시작 시 pgvector 확장 및 임베딩 테이블 자동 초기화 (instrumentation.ts)
* **web-dms:** 변경 하이라이팅 시스템 — 에디터 문자 수준 diff (fast-diff), DiffTextInput 공용 컴포넌트
* **web-dms:** 사이드카 소프트 삭제 + 되돌리기 (태그/URL/댓글)
* **web-dms:** AI 태그 추천 + 요약 생성 (WandButton)
* **web-dms:** Obsidian 스타일 새 문서 런처 페이지
* **web-dms:** AI 요약 원클릭 플로우
* **web-dms:** 과거 설정 전용 frame — `/settings` 탭 대신 전역 설정 모드, system/personal 설정 분리, 공용 JSON renderer/editor/diff 도입
* **web-dms:** settings surface 확장 — storage runtime 필드(`enabled`, `webBaseUrl`), upload/search/DocAssist 정책, viewer/sidebar 개인 기본값, M365 metadata-only 설정 추가

### Improvements

* **docs/common:** current workstream baseline 추가 — DMS/PMS/SNS 3개 축에 대해 어디까지 진행됐고 어디서 끊겼는지, 지금 멈춰야 할 작업과 이어가야 할 작업, 실제 실행 우선순위(DMS 최우선 / PMS 가능하면 병렬 / SNS 최하위), 병렬 진행 시 공통 영역 owner/escalation 규칙을 레포 기준선 문서로 고정

* **docs/common:** current tranche execution contract + inventory freeze 추가 — dirty tree 를 cross-app access/platform convergence 중심 workstream 으로 재분류하고, `Access/platform convergence stabilization` 을 현재 우선 tranche 로 고정했으며, Copilot-first Stage 1~8 라우팅과 첫 수정 대상(`repo instruction / meta-doc parity recovery`)을 레포 계약 문서에 명시

* **docs/common, docs/dms:** final cutover package 고정 — live `:4000` + `viewer.han` smoke baseline 을 rollback-safe cutover 출발점으로 명시하고, cleanup plan/auth-system/DMS readiness 에서 Phase 0~5 시작 조건·acceptance criteria·필수 증빙·DMS regression gate 를 같은 기준으로 정렬

* **docs/dms:** document repo 3-issue status 정리 — 문서 정본 정책 고정, 원격 push blocker, in-repo documents detach 검증 결과를 `document-repo-three-issue-status.md` 로 묶고 남은 핵심 이슈를 GitLab push 정책/권한 확인으로 축소

* **docs/dms:** document repo git sync pattern 추가 — 외부 문서 working tree를 직접 수정하는 현재 구조에서 CRUD와 Git commit/push를 분리하고, publish 단계/fast-forward 규칙/사전 테스트 시나리오를 `document-repo-git-sync-pattern.md` 로 고정

* **docs/dms:** concurrency-safe auto publish pattern 추가 — 동시 편집 `revisionSeq` 충돌, publish queue 직렬화, dirty tree 자동 해소, 앱 사용자별 Git author / commit footer attribution 원칙을 `document-repo-concurrency-autopublish-pattern.md` 로 고정

* **server, web-dms, docs/dms:** presence-first 저장 체계 1차 구현 — `/dms/collaboration` snapshot API, file/content mutation 후 auto publish enqueue, per-user Git commit footer, `DocumentPage` 상단 presence/publish 상태 banner, 후속 slice 계획 문서를 추가

* **server, web-dms, docs/dms:** presence-first 저장 체계 2차 구현 — publish 상태와 soft lock 을 파일로 영속화하고(`/apps/web/dms/.dms-collaboration-state.json` at runtime app root), `/dms/collaboration/takeover` 및 문서 화면 soft lock owner/takeover UX를 추가

* **server, web-dms, docs/dms:** presence-first 저장 체계 3차 구현 — publish 상태에 change-set과 git sync detail을 추가하고, `/dms/collaboration/refresh`·`/dms/collaboration/retry-publish` 및 문서 화면 recovery(refresh/retry) UX를 추가

* **server, web-dms, docs/dms:** collaboration marker sidecar cutover — collaboration/publish 표식을 `DocumentPage` 본문 상단에서 `DocumentSidecar` 패널로 이동하고, asset 업로드도 문서 기준 change-set publish enqueue에 포함되도록 확장

* **docs/dms:** save/collaboration wrap-up 추가 — 오늘 세션의 외부 문서 정본 연결, auto publish, presence, soft lock, recovery, attribution, sidecar marker 이동 결과를 `2026-04-17-save-collaboration-wrapup.md` 로 마감 정리

* **docs/common, docs/dms:** legacy cleanup execution package 정리 — cleanup plan을 runtime blocker vs cleanup-only debt 기준으로 재분류하고, phase별 validation gate / rollback point / schema-last cutover 순서를 고정했으며, auth-system/DMS readiness 문서에 같은 실행 기준을 연결

* **docker:** full-stack compose 정렬 — root `compose.yaml`을 `postgres + server + pms + sns + dms` 기준으로 확장하고, PMS/SNS Dockerfile/standalone 설정, shared `dms-data` volume, compose 전용 DB URL override(`DOCKER_DATABASE_URL`)를 정리
* **web-dms:** runtime/config normalization — root `compose.yaml` 단일 지원 경로, workspace Dockerfile, `DMS_SERVER_API_URL` 브리지/JSON config 문서 정렬과 `DOCKER_DMS_DATABASE_URL` 분리
* **web-dms:** GitLab workspace publish flow — full-workspace `development` branch, `codex:workspace-sync-from-gitlab` / `codex:workspace-publish` 추가, 기존 `codex:dms-*` 는 호환 래퍼로 유지
* **web-dms:** sidecar 링크 섹션 아이콘 — Globe(외부)/FileText(내부 문서)/Image(이미지) 타입별 구분
* **web-dms:** 링크 본문 찾기 — sidecar에서 ↳ 버튼 클릭 시 뷰어/에디터 내 해당 링크로 스크롤 + 하이라이팅
* **web-dms:** 내부 문서 링크 클릭 시 새 탭으로 열기, 외부 링크는 브라우저로 열기
* **web-dms:** 이미지/링크/문서경로 설정 모달 크기 통일 (max-w-lg h-[480px])
* **web-dms:** bare path 링크 해석 개선 — `goals.md` 같은 상대 경로를 현재 파일 디렉토리 기준으로 해석
* **web-dms:** 과거 설정 전용 frame 헤더 정리 — 사이드바 브랜드 슬롯을 `뒤로가기 + 설정`으로 재구성하고, 상단 헤더 검색을 전역 설정 검색으로 전환하며 scope 뱃지를 제거
* **web-dms:** 과거 설정 전용 frame 단순화 — sidebar 브랜드 보조 문구 제거, 설정 검색을 sidebar 검색 슬롯으로 이동, UserMenu 설정 진입점을 단일 항목으로 정리
* **web-dms:** 과거 설정 전용 frame 3뎁스 네비게이션 — outer sidebar를 `시스템 설정`/`개인 설정` scope selector로 축소하고, `SettingsPage` 내부에 좌측 section menu + 우측 detail surface를 도입
* **web-dms:** settings navigation visual consistency — outer scope selector와 inner section menu를 기존 sidebar row/list 패턴으로 통일하고, navigation 내부 설명 문구를 제거
* **web-dms:** settings typography token alignment — settings UI를 재점검해 semantic typography token 구성을 유지하고, JSON raw editor를 `font-mono + text-code-block` 기준으로 정리
* **web-dms:** settings navigation row typography alignment — outer/inner settings rows를 실제 FileTree row 리듬(`font-sans`, `gap-1`, `px-2`) 기준으로 다시 맞춰 문서 목록과의 체감 차이를 축소
* **web-dms:** settings navigation section rhythm alignment — 2열 settings 구조는 유지하되, outer/inner navigation 모두 기존 sidebar의 `Section 헤더 + 목록` 위계를 더 직접적으로 재현하도록 조정
* **web-dms:** settings navigation sidebar parity refinement — flat settings rows를 `OpenTabs`/`Bookmarks`와 같은 `gap-2`, `px-3` rhythm으로 재정렬하고, inner navigation을 detail card와 시각적으로 분리해 page 내부 sidebar처럼 읽히도록 보정
* **web-dms:** settings navigation section reuse — outer/inner navigation header에서 실제 sidebar `Section` 컴포넌트를 재사용해 header 구조 drift를 제거
* **web-dms:** settings navigation flat list reuse — settings 메뉴에서는 `Section`/collapse를 제거하고, `OpenTabs`/`Bookmarks`와 동일한 `FlatList`/`FlatListItem` row primitive를 공유하도록 정리
* **web-dms:** settings navigation exact flat row render — `FlatListItem` 에서 실제 clickable element와 label span에 typography token을 직접 적용하고, `cn()`/`tailwind-merge` 가 custom `text-*` size token을 color class와 함께 제거하던 경로를 피해 settings/OpenTabs/Bookmarks가 동일 14px row render를 유지하도록 정리
* **web-dms:** settings flat row font inheritance fix — `FlatListItem` row container가 semantic typography token을 직접 들고, settings/OpenTabs/Bookmarks가 동일한 typography inheritance 경로를 공유하도록 보정
* **web-dms:** settings direct row button path — trailing action이 없는 outer/inner settings row를 direct button 경로로 렌더링해 두 rail의 DOM/class 경로를 다시 맞춤
* **web-shell, web-pms, web-dms, web-crm, web-admin, web-sns:** sidebar internals commonization — 검색 입력, refresh action, section chevron, flat list row, recursive tree row/filter를 `@ssoo/web-shell`의 `SsooSidebar*` primitive로 승격하고 PMS/DMS/CRM/Admin/SNS가 같은 렌더링 경로를 공유하도록 정리

### Improvements

* **web-dms:** 사이드카 폰트 정규화 (text-[10px]/text-[11px] 제거, 타이틀/콘텐츠 위계 정리)
* **web-dms:** 사이드바 폰트 정규화 (Changes/푸터 비표준 크기 제거)
* **web-dms:** 사이드카 문서정보 필드명 개선, 에디터 모드 통계 숨김
* **web-dms:** 요약 textarea 리사이즈 지원

### Bug Fixes

* **web-dms:** DiffTextInput 스크롤 동기화
* **web-dms:** 소프트 삭제 되돌리기 시 아이템 재추가
* **web-dms:** CollapsibleSection 중첩 button 하이드레이션 에러 수정

### Bug Fixes (prior)

* **database:** DBML 문서 출력 경로 수정 - 워크스페이스 외부가 아닌 `docs/` 하위로 정상 출력 ([export-dbml.js](packages/database/scripts/export-dbml.js), [render-dbml.js](packages/database/scripts/render-dbml.js))
* **database:** Prisma extension 공통 컬럼 준비 함수의 `any` 제거로 패턴 경고 해소 ([common-columns.extension.ts](packages/database/src/extensions/common-columns.extension.ts))

---

## 0.0.1 (2026-01-25)


### Bug Fixes

* 사이드바 스크롤 영역을 검색란 아래로 한정 ([ebd82f5](https://github.com/hwista/sooo/commit/ebd82f5ab7be9f5563ca6638721a9d8fe23a0ab9))
* 접힌 사이드바에서 관리자 메뉴 표시 ([6d0a8b9](https://github.com/hwista/sooo/commit/6d0a8b931250e3a0bb14a75af562cbcec87908d9))
* 즐겨찾기 API 404 에러 수정 ([405d713](https://github.com/hwista/sooo/commit/405d713e7a1deda1b2fc35b756b8f023c25960c6))
* 현재 열린 페이지에서 홈 탭 제외 ([bba91bc](https://github.com/hwista/sooo/commit/bba91bc04376df1d027b6aa3354f01e38bff7da8))
* add ls-red-hover for destructive button hover state ([961aba8](https://github.com/hwista/sooo/commit/961aba8049cb80a14c00b1591abafc50f8e2a0bb))
* apply ls-red-hover class to destructive button ([c1a97b1](https://github.com/hwista/sooo/commit/c1a97b189c9c9a1eedaaf937e0767ac7dcf1504d)), closes [#d90027](https://github.com/hwista/sooo/issues/d90027)
* **docs:** 백로그 중복 제거 - docs/BACKLOG.md로 통합 ([6dc1766](https://github.com/hwista/sooo/commit/6dc17667ab092db0acdc65d90ff92b92fcb95bcb))
* **menu:** add pms schema prefix to raw SQL queries ([d96b73d](https://github.com/hwista/sooo/commit/d96b73d8785c1f677cb4f698ad87474621ef28ff))
* **ui:** center loading state vertically on page ([56191f8](https://github.com/hwista/sooo/commit/56191f82efd334ba2dc9ec08e50bbebafe795715))
* **ui:** center page loading spinner in ContentArea ([a5b5694](https://github.com/hwista/sooo/commit/a5b5694eb3ffaab07ee97925f4cf27fa809b74fb))


### Code Refactoring

* **types:** sync type definitions with Prisma schema ([0ca75ec](https://github.com/hwista/sooo/commit/0ca75ecd2293901a9e3ff5c1d7432779322e7037))


### Features

* 사이드바 하단에 카피라이트 영역 추가 ([188c1f7](https://github.com/hwista/sooo/commit/188c1f7befffa40fe69d5530b592d3eb8dffb29f))
* 즐겨찾기 DB 연동 구현 ([8047c9c](https://github.com/hwista/sooo/commit/8047c9c9cef4783c8c863752b6736738aa9d5916))
* 초기 프로젝트 구성 완료 ([15f26f8](https://github.com/hwista/sooo/commit/15f26f83a001d80bbe82affe6827b9c42524e33f))
* 커스텀 스크롤바 디자인 시스템 추가 ([d43cb90](https://github.com/hwista/sooo/commit/d43cb90ba74026821749d405900dfcb259bdec81))
* add Home tab with dashboard placeholder and improve tab styling ([0b7b3bf](https://github.com/hwista/sooo/commit/0b7b3bf1164167eaa5229b6f783a0807eb7f8087)), closes [#9FC1E7](https://github.com/hwista/sooo/issues/9FC1E7) [#003876](https://github.com/hwista/sooo/issues/003876) [#7D8282](https://github.com/hwista/sooo/issues/7D8282)
* add quality gate and security improvements (IMMEDIATE tasks) ([3d811f3](https://github.com/hwista/sooo/commit/3d811f3b76fdd50664bc3a693738f7630c58e431))
* **docs:** add conventional-changelog for hybrid changelog management ([55d4085](https://github.com/hwista/sooo/commit/55d40858f482b9a55756529c6cd15fac3cf3142e))
* **docs:** add Redoc HTML generation for OpenAPI specs ([50e84d0](https://github.com/hwista/sooo/commit/50e84d0d7945e6ae4139ba767f6c47f79fb36d83))
* implement role-based access control (P1-FEATURE) ([a4fe62b](https://github.com/hwista/sooo/commit/a4fe62b1c7c2d046cc7029b3cdb09276cacdd5e7))
* **server:** add JwtAuthGuard to ProjectController ([79b3e6b](https://github.com/hwista/sooo/commit/79b3e6b30ee28b875a80b30dc31ffa6493dd706c))
* **server:** add rate limiting and strengthen password policy ([ca76541](https://github.com/hwista/sooo/commit/ca7654194ee6961e82ffe6fce0e50fe6e427bd36))


### BREAKING CHANGES

* **types:** Type literal values changed to match database schema


## 2026-03-24 - docs: finalize copilot instructions

- Updated .github/copilot-instructions.md and docs; ran verification scripts.
