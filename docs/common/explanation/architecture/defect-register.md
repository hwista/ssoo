# 결함 대장

> 최종 업데이트: 2026-12-30
> 정본 출처: 결함 추적서 5차(12-28, 커밋 `42023389`)와 코어 플랫폼 강제 환경 진단 5차(12-28)를 합친 목록이다. 다음 진단은 이 대장을 기준으로 추적한다.

## 운영 규칙

- 결함을 고치는 커밋은 이 대장의 행을 같은 커밋에서 갱신한다. 상태·닫은 커밋·근거(시험 이름, 검증 명령, 화면 확인 결과 경로)를 함께 적는다.
- 상태: `열림` · `진행` · `닫힘`(수정과 근거 확인) · `오판`(결함이 아니었음, 근거 필수) · `결정 대기`(사용자 결정 필요) · `기준선`(기존 위반을 기준선으로 묶고 새 위반을 막음, 잔량은 줄어들기만 함).
- 공개 범위: 이 저장소는 공개 GitHub에도 백업된다. 열린 보안 결함은 ID·영역·심각도·일반 설명만 적고, 재현 위치는 로컬 비공개 기록(`output/private/defects/`, git 제외)에 둔다. 닫은 뒤에는 수정 위치와 시험을 이 대장에 적는다.
- 심각도: 높음(권한 우회·데이터 손상) · 중간(기능 오류·운영 위험) · 낮음.
- HANDOFF 첫 절에는 열린 높음·중간 결함 요약과 이 문서 링크를 둔다.

## A. 보안·권한

| ID | 영역 | 심각도 | 설명 | 상태 | 근거 |
|----|------|--------|------|------|------|
| #2 | DMS | 높음 | ACL 정보가 없는 문서(legacy-open)에 쓰기·관리 허용 | 닫힘 | `7c29e101`. 읽기만 유지·쓰기·관리 거부(사용자 결정 12-29). `test/dms/document-acl.service.spec.ts` |
| N3 | DMS | 높음 | ACL 캐시 확인 실패 시 열림 처리 | 닫힘 | `7c29e101`. 같은 시험 묶음 |
| #4 | DMS | 높음 | Git 일괄 커밋·폐기가 문서 ACL을 우회, 작성자 임의 지정 | 닫힘 | `7c29e101`. 쓰기 권한 확인(이름 변경 원경로·삭제 포함), 작성자는 로그인 사용자 고정. 일괄 작업 시험 5건(수정 전 코드에서 4건 실패) |
| #4-b | DMS | 중간 | Git 변경 목록·저장소 이력이 읽을 권한 없는 문서 경로·메시지 노출 | 닫힘 | `551494dc`. 변경 목록은 읽기 가능 문서만, 저장소 이력은 DMS 설정 관리자만. 12-29 화면 확인 `output/playwright/vdmssec-20261229/verify5/`(qa.viewer 403) |
| #5 | DMS | 중간 | `.xml` 첨부 인라인 표시, 서버 API CSP 꺼짐 | 닫힘 | `7c29e101`·`2d2cedc4`. `.xml` 다운로드·첨부 sandbox CSP·서버 Helmet CSP. 웹 경유 헤더 시험 `scripts/verify-next-security-headers.test.mjs`(`CORE-SEC-03`). 브라우저 확인 12-29 |
| #1 | PMS | 높음 | 인계 수락·거절 처리자 검사 없음 | 닫힘 | `9358cf07`. 받는 사람이 지정된 인계는 그 사람만 수락·반려(서버 403), 받는 사람이 없으면 편집 권한자, 취소는 제한 없음. 화면은 받는 사람에게만 수락·반려 버튼을 보이고 안내 문구 표시. `project-handoff-edit.service.spec.ts` #1 |
| N1 | PMS | 높음 | 프로젝트 소유자 자기 지정 | 닫힘 | `9358cf07`. 생성 때 다른 소유자는 활성 사용자만, 수정 화면 소유자 변경은 멤버 관리 권한(`canManageMembers`)과 이 프로젝트의 활성 멤버 필요, 형식이 틀린 ID는 400. `project.service.spec.ts` N1 |
| N2 | PMS | 높음 | 종료 승인 자기 승인 | 닫힘 | `9358cf07`. 승인 경로에 요청자 본인 지정 거부, 이전 규칙으로 본인이 지정된 단계는 스스로 승인 불가. 화면 후보에서 본인 제외. `closeout-approval.service.spec.ts` N2 |
| R3-1 | BMS | 높음 | 담당자 조회로 다른 사용자 연락처 노출 | 닫힘 | `a1083357`(활성 사용자만 담당자로 받음). 조회자(viewer)의 담당자 연락처 노출은 견적서 설계로 유지하기로 결정(12-30) |
| R4-S1 | BMS | 높음 | 계약의 원천 영업기회 레코드 권한 미검사 | 닫힘 | `9358cf07`. 계약 생성·수정에서 원천 영업기회를 새로 연결하려면 그 영업기회의 조회 권한 필요(정식 전환은 확정 권한을 이미 확인). `contract.service.spec.ts` R4-S1 |
| R4-S2 | BMS | 중간 | 보이지 않는 실행 팀 처리 | 닫힘 | `9358cf07`. 독립 계약에 원천을 처음 연결하면 계약 자체의 실행 팀을 해제(원천 실행 팀을 이어받음). `contract.service.spec.ts` R4-S2 |
| R4-S3 | BMS | 높음 | 자료 공유·실행 팀 관리 역할 미검사 | 닫힘 | `9358cf07`. 공유·실행 팀 관리는 소유 사업부 작성 범위에 더해 영업기회 수정 또는 계약 작성 기능 권한 필요, 공유 후보 조회도 같은 기준. `record-access.service.spec.ts`(수정 전 코드에서 2건 실패) |
| R5-S2 | BMS | 중간 | 직인 원본 이미지 조회 범위 | 닫힘 | `9358cf07`. 조회 범위는 유지하기로 결정(12-30, 조회자 견적 미리보기의 직인). 직인 원본 조회를 사용자별 로그로 남김(`BmsQuoteSealAccess`). 시험 없음, 코드 근거 |
| R5-S4 | BMS·DMS | 중간 | 문서 추출기 자원 제한(압축 해제 크기, PDF 렌더) | 닫힘 | `a1083357`. zip 중앙 디렉터리의 해제 후 합계가 100MB를 넘으면 해제 전에 거부(`too-large`), PDF 페이지 2,500만 픽셀 초과는 렌더 생략, 견적 추출은 글자 전용(그림·렌더 없음). `src/modules/dms/file/text-extractor-limits.spec.ts`, `src/modules/bms/vendor-quote/vendor-quote-extract.service.spec.ts` |
| R5-S5 | BMS | 중간 | 외부 AI 견적 추출 전용 속도 제한 | 닫힘 | `a1083357`. 사용자별 10분 10회(AI 호출 직전 계수, 파일 검사에서 끝난 요청은 세지 않음), 초과 시 429. 서버 프로세스 메모리 기준. `vendor-quote-extract.service.spec.ts` |
| #3 | 서버 | 중간 | trust proxy 설정과 요청 IP 기준 속도 제한 | 닫힘 | `9358cf07`. 리버스 프록시 없음(12-30 확인). 웹 프록시가 Next가 받은 클라이언트 주소를 X-Forwarded-For로 항상 전달, 서버는 내부망(loopback·link-local·사설) 프록시의 전달 값만 신뢰. `scripts/verify-client-ip-forwarding.test.mjs`(preflight 인증 묶음). 실행본 반영은 다음 서버·웹 교체 때 |
| #13 | 서버 | 중간 | 서버 컨테이너 root 실행, OpenAPI 비인증 공개 | 닫힘 | `2ed758e0`. 서버 프로세스를 `node`(UID 1000)로 실행: 엔트리포인트가 root로 시작해 세 runtime root·모델 캐시·SNS 이미지 경로·DMS 협업 상태 파일 소유권을 맞추고 읽을 수 없는 Git 자격 증명은 node 전용 사본으로 바꾼 뒤 `setpriv`로 권한을 내림. Git safe.directory는 system 설정. 고정 시험 `scripts/verify-server-runtime-user.test.mjs`(preflight, 변경 전 4건 실패). 현재 서버 이미지에 새 엔트리포인트를 얹어 확인(12-30): uid 1000 실행, root 소유 파일 node로 변경, 다른 UID 소유 600 secret을 사본으로 읽음, 협업 상태 파일 쓰기 가능. OpenAPI 공개는 유지하기로 결정(12-30, 스펙이 이미 공개 문서에 있음). 로컬 실행본 반영 12-30 `vsrvnode-20261230`: 서버 프로세스 UID 1000, `.runtime` 비 UID 1000 파일 0, readiness(DMS 쓰기 확인) 200, node로 Git 원격 인증 확인 12-31 후속: 준운영(파이프라인 253)에서 CI 빌드 소스의 600 권한 파일을 node 사용자가 읽지 못해 서버 기동 실패 → builder 단계 `chmod -R a+rX /app`(`086b62cc`), 600 소스 사본 빌드로 확인 파이프라인 254 배포는 배포 전 백업이 멈춘 서버에 `docker exec`를 시도해 실패 → 멈춘 서버는 일회용 컨테이너로 볼륨을 읽도록 수정(`6d35974c`) |

## B. 데이터 정확성

| ID | 영역 | 심각도 | 설명 | 상태 | 근거 |
|----|------|--------|------|------|------|
| R5-W1 | BMS | 중간 | 업체 견적 품목을 원가 행에 넣을 때 금액 계산식이 달라 0원 저장 가능 | 닫힘 | `9358cf07`. 견적 품목은 수량·단가가 모두 있으면 그대로, 아니면 수량 1 × 단가 = 견적 금액으로 넘겨 두 화면 금액이 미리보기와 같음. `scripts/verify-bms-vendor-quote-lines.test.mjs`(preflight) |
| R5-S1 | BMS | 중간 | `.xls` 견적서를 허용하지만 zip으로 읽어 항상 실패 | 닫힘 | `a1083357`. zip이 아닌 `.xls`는 SheetJS로 글자만 읽음. `text-extractor-limits.spec.ts`(BIFF 생성 파일), 견적 서비스 시험(AI 단계까지 전달) |
| #6 | BMS | 중간 | 계약 매출 계산이 목록과 등록 화면에서 다름 | 오판 | 원천 목록·청구 그리드의 수량×단가 원값 합계는 9-30 기능 점검 LIST-01·02(`docs/bms/planning/2026-09-30-menu-functional-audit.md`)와 원천 동등성 명세(`docs/bms/planning/source-uiux-parity-spec.md`, 원천 화면 합계 의미 변경 금지)로 일부러 맞춘 것이고 `scripts/verify-bms-source-list.mjs`가 단언한다. 일반 작업공간·등록 화면의 할인 후 금액과 다른 것은 의도된 구분(사용자 결정 12-30). 진단이 함께 짚은 미사용 계산 함수 `getSourceContractRevenue`·`getSourceContractCost`는 `2ed758e0`에서 삭제 |
| R3-2 | BMS·PMS | 중간 | 고객 조직 키 불일치(로그인 동기화는 `2f29fbcb`에서 개선, PMS 쓰기·읽기 키 불일치 남음) | 열림 | |
| R5-S11 | BMS | 낮음 | 업무 코드 변환이 필터 열을 남김 | 닫힘 | `2ed758e0`. launch migration `20261230100000_bms_business_code_filters`가 `bms_business_plan_m`·`bms_cost_plan_accounting_handoff_m`의 `business_type_filter`·`industry_line_filter`를 20261217100000과 같은 대응표로 변환, 변환 뒤 겹치는 회계 인계 활성 행은 최근 저장 행만 남김(활성 조합 유일 인덱스). 대응표 일치 시험 TC-DB-15. 일회용 DB에서 시험 행으로 변환·병합·재실행·목록 밖 사업구분 중단 확인, `pnpm db:baseline:verify` 통과(마이그레이션 39, drift 0). 로컬 실행본 적용 12-30 `vsrvnode-20261230`(백업·복원 연습 후, 로컬 필터 행 0건) |

## C. 운영

| ID | 영역 | 심각도 | 설명 | 상태 | 근거 |
|----|------|--------|------|------|------|
| R5-D1 | 운영 | 중간 | DB를 지우는 로컬 실행본 활성화 도구가 git 밖(`output/checkpoints/*/activate.py`) | 열림 | |
| R5-D2 | 운영 | 중간 | 로컬 이전 이미지 보관·관리 경로 DB 백업 문서 불일치 | 닫힘 | `c57bb81d`. 이미지 보관 0개는 12-18 사용자 결정(로컬은 고쳐서 다시 배포)이라 유지. 관리형 로컬 `up`이 compose 전에 실행 중인 postgres를 `pg_dump -Fc`로 백업하고 `pg_restore --list`로 확인, 실패하면 배포 중단. 시험 `automation/tests/storage/docker-job.test.mjs` 3건(수정 전 코드로 실패), 문서 `docs/common/guides/storage-maintenance.md` |
| R5-D3 | 운영 | 중간 | 준운영 재설정·저장소 정리 시험이 게이트에 없음 | 오판 | 진단 시점(42023389)에도 GitLab verify의 `verify:gitlab-pipeline`(`automation/tests/ci/gitlab-pipeline-contract.sh:539`, 10-26부터)이 저장소 시험 전체와 release-job(재설정·legacy 시나리오)·release-state·db-init-policy 등을 실행. 12-30 로컬 실행 199건 통과. Docker가 필요한 `db-init-docker`·`release-docker`는 `--run` 수동 시험으로 설계 |
| R4-D7 | 서버 | 중간 | 종료 처리(shutdown hooks)·컨테이너 init 없음 | 닫힘 | `a1083357`. `app.enableShutdownHooks()`, `compose.yaml` server `init: true`. `test/architecture/core-architecture.spec.ts` R4-D7. 실행본 반영은 다음 서버 교체 때 |
| #8 | 서버 | 중간 | 5xx·보안 이벤트 로그 없음 | 닫힘 | `a1083357`. 전역 예외 필터가 5xx를 비밀값을 가린 메시지·스택과 함께 error, 403·429를 warn으로 남김(메서드·경로·userId). `src/common/filters/http-exception.filter.spec.ts` #8 |
| #10 | DMS | 중간 | 실행 중 테이블 생성(DDL) | 닫힘 | `a1083357`: 검색 이력 테이블 DDL 제거. `2ed758e0`: 임베딩 테이블·인덱스를 launch migration `20261230110000_dms_document_embeddings`(IF NOT EXISTS, 기존 정의와 같음)로 옮기고 서버는 테이블 존재만 확인, 없으면 키워드 검색. `test/dms/search-vector-store.spec.ts`(변경 전 코드는 DDL을 실행해 실패). 서버 코드에 남은 실행 중 DDL 0건. 로컬 실행본 적용 12-30(기존 테이블이 있어 변경 없음, 서버 로그에 벡터 저장소 경고 없음) |
| N9 | 서버 | 낮음 | 목록 limit 상한 없음 | 닫힘 | `a1083357`. 시험 `scripts/verify-pms-picker-query.test.mjs`가 상수를 읽지 못해 깨졌던 것을 12-30 실행본 교체 플랫폼 검사에서 발견해 고치고 상한 시험(100 통과·101 거부) 추가, preflight에 연결. PMS 고객·기준정보 목록 page·limit 양의 정수, limit 최대 100(화면 최대 요청 100). BMS 고객은 서비스에서 이미 상한. `test/architecture/list-limit.spec.ts` |
| N10 | DMS | 낮음 | 값이 같아도 문서 이력 기록 | 닫힘 | `848d8ec1`. 로컬 이력 갱신 103,812건 중 85%가 `last_scanned_at`·`last_reconciled_at`만 바뀐 ACL 동기화 기록(읽는 곳 없음). 트리거가 이 두 시각과 감사 컬럼만 바뀐 갱신을 기록하지 않음(`last_synced_at` 변경은 기록). launch migration `20261230120000_dms_document_history_skip_scan_only`, 계약 시험 TC-DB-16, 일회용 DB 전체 적용(migration 40, drift 0)과 scratch DB 동작 확인. 기존 이력 행은 지우지 않음 |
| N11 | SNS | 중간 | SNS 게시물 이미지 기본 저장 경로가 컨테이너 안(`apps/server/.runtime/sns-images`)이고 compose에 `SNS_IMAGE_STORAGE_PATH`·볼륨이 없어 서버 교체 때 업로드 이미지가 사라짐 | 열림 | 12-30 #13 작업 중 발견. 로컬 실행본은 아직 업로드 0건. 볼륨 추가와 백업 대상 포함은 SNS 정렬 때 결정 |
| N12 | 서버 | 낮음 | 서버 시험 108개가 `src/` 안에 있어 빌드 결과(`dist`)와 이미지에 시험 코드가 들어감. 문서는 `apps/server/test/**` 위치만 설명 | 닫힘 | `5c46a5fc`. `apps/server/tsconfig.build.json`이 `src/**/*.spec.ts`를 빼서 `nest build` 결과의 spec 108 → 0(로컬 빌드 확인, 이전 이미지에는 108개). 타입 검사·Jest는 그대로. 회귀 시험 `scripts/verify-server-runtime-user.test.mjs`(설정 제거 시 실패), 시험 구조 문서 정정. 파일을 `test/`로 옮기는 정리는 P3 |
| N13 | BMS | 낮음 | 12-31 화면 확인에서 발견: 원가계획 탭을 연 뒤 다른 화면으로 옮기면, 숨겨진 원가계획 탭이 새 요청 없이 '원가 조회를 확인하고 있습니다'·'회계·지급 대상을 확인하고 있습니다' 상태로 돌아감(탭이 다시 만들어져 초기 상태로 돌아가는 것으로 보임, 원인 미확인). 숨겨진 탭이라 화면에는 보이지 않고 다시 열면 재조회함. 12-31 데이터 계층 전환은 상태·효과를 바꾸지 않음(`5b17e8f5` diff) | 열림 |
| #12 | 의존성 | 중간 | prod 의존성 high·critical 권고 | 기준선 | 권고 13건 `.github/standards/audit-baseline.json`, lockfile 변경 push 때 새 권고 차단(`c1bc6695`). 12-31 운영 의존성에 새 high 3건(ws 2건, js-yaml 1건, 서버 socket.io 경로 포함)이 생겨 기존 고정 버전을 패치 버전(ws 8.23.2, js-yaml 4.3.3)으로 올려 해소, 기준선 13건 유지 (`84681d6d`) |
| #11 | DB | — | `apply_all_triggers.sql` 트리거 5건 누락(두 진단서 "악화") | 오판 | 마이그레이션이 직접 만드는 트리거라 빠지는 것이 맞음. 넣으면 중복 정의로 실패. 일치 시험 `packages/database/scripts/launch-database-contract.test.mjs`(`c1bc6695`) |

## D. 검증 장치·프로세스

| ID | 설명 | 상태 | 근거 |
|----|------|------|------|
| N4 | 서버 lint가 3개 파일만 검사 | 닫힘 | `6f9509a3`. 622개 파일, 오류 2건 수정 |
| G-01 | 서버 모듈 경계 규칙이 거꾸로라 위반을 못 잡음 | 기준선 | `6f9509a3`. 방향 수정, 기존 51건 `apps/server/eslint-suppressions.json` |
| R5-P5 | GitHub CI 0회, 정식 게이트 불명확 | 닫힘 | `c1bc6695`·`16efa6a2`. 정식 게이트 GitLab `verify:core`, `pr-validation.yml` 삭제 |
| R4-P6 | 커밋 scope 목록 밖 31건, scope-enum 없음 | 닫힘 | `c1bc6695`. commitlint scope 16종 강제(`CORE-PROC-02`) |
| G-02 | 원칙·금지 목록이 문서마다 다름(정본 두 곳) | 닫힘 | `282708f4`. 규칙 레지스트리 `.github/standards/rules.json`과 생성 블록, `rules:verify` |
| G-03 | push-guard가 작업 트리 기준이라 커밋 후 push 때 검사 누락 | 닫힘 | `c1bc6695` |
| G-04 | 문서와 코드 불일치 18건 이상, 깨진 문서 링크 | 닫힘·기준선 | `8a634bc4`. 링크 68건 `.github/standards/doc-links-baseline.json` |
| G-05 | 서버 `@Body()` class DTO 아님(입력 검증 누락) | 기준선 | `4d15a658`. 74건 `apps/server/test/architecture/body-dto-baseline.json`(`CORE-API-01`) |
| G-06 | BMS 화면 직접 호출·인증 헤더 수동 지정 | 닫힘 | `77496955`·`7b5f7dde`·`fb07ed5c`. 기준선 163 → 138 → 89(영업기회·견적 설정, `ccc1e0f9`) → 62(계약, `17af63aa`) → 43(원가계획, `5b17e8f5`) → 21(사업계획, `95fddea3`) → 0(운영·보고서·설정, `4f2760d8`)(`CORE-API-02`). Admin 3건 → 0(서비스 운영 상태는 같은 출처 `appRouteClient`, 로그인 전 최초 설정은 사유를 적은 lint 예외, `a6912c63`). 웹앱 5개의 `CORE-API-02` 기준선 모두 0건 |
| G-07 | 게이트 밖 스크립트 시험(12-30 발견: PMS 선택 조회 시험이 깨진 채 통과, 그 밖에 6개 미연결) | 닫힘 | `54705aa2`(PMS 선택 조회)·`c57bb81d`. 6개를 `verify:script-tests`로 preflight에 연결, `verify:test-gate-coverage`(`CORE-GATE-06`)가 게이트에서 실행되지 않는 시험을 막음. 새 미연결 시험·연결 제거 모두 실패하는 것을 확인 |
| G-08 | 게이트 밖 `scripts/verify-*.mjs` 검사 33개(12-30 발견, `verify:error-recovery`·`verify-bms-source-list` 등) | 닫힘 | `verify:error-recovery`(검사 5개 포함)는 `844a6b5c`에서 preflight 연결. 소스만 읽는 검사 17개는 `verify:static-contracts`로 preflight 연결, 실행 환경이 필요한 11개는 `RUNTIME_VERIFY`에 실행 방법과 함께 등록. `verify:test-gate-coverage`가 검사 스크립트까지 확인해 새 누락을 막음(정적 검사 하나를 빼면 실패하는 것 확인). 그동안 실패하던 `verify-search-result-presentation`(BMS 이름 '영업관리'→'사업관리' 미반영)을 고침 (`84681d6d`). 12-31 보강: 범위 검사가 다른 JS 검사의 문자열에 이름만 있어도 실행으로 세던 빈틈을 막음(셸 파일과 package.json 명령만 추적). 그 결과 게이트 밖 25개가 더 드러남. 정적 2개(`verify-openapi-contract`, 12-02 CRM→BMS 이름 변경 뒤 옛 문자열을 기대하며 실패하던 `verify-bms-production-runtime-contract`를 현재 공용 탭 구조로 고침)는 `verify:static-contracts`에 연결, 나머지 22개는 `RUNTIME_VERIFY`에 실행 방법과 함께 등록, `*.test.mjs`는 시험 규칙으로 따로 확인 (`4f2760d8`) |
| G-09 | B4 전환 회귀: 업체 견적서 불러오기가 FormData를 공용 클라이언트로 보내 axios가 파일을 JSON으로 바꿈(`7b5f7dde`, 미배포·미push) | 닫힘 | `844a6b5c`. 공용 클라이언트가 FormData 본문의 JSON `Content-Type`을 지움. 검사 `scripts/verify-error-recovery.mjs`(수정 전 코드로 실패), preflight 연결 |
| G-07 | 인증·보안 검사 묶음이 게이트에 없음 | 닫힘 | `360867dc`. preflight 연결 |
| R5-P1 | 진단 결과가 작업 흐름에 들어가지 않음 | 닫힘 | 이 대장과 HANDOFF 첫 절 |

## E. 코어 구조 (진단 단계 P3·P4)

| ID | 설명 | 상태 |
|----|------|------|
| P3-SRV | 서버 공통 장치(BigInt 변환, 에러 코드, 페이지네이션, 권한 가드, 구조화 로깅 등) | 열림(새 패턴, 설계 승인 필요) |
| W1 | 웹 데이터 계층 세 갈래(BMS 진행 중, DMS 자체 fetch) | 진행 |
| W2~W10 | QueryClient 설정 복제, 앱 골격 복제, 확인창·toast 이중화, UI shim, 레이어 역참조, 가드 범위, 순환 참조, 웹 시험 0, 설정 불일치 | 열림 |

낮음 결함(결함 추적서 5차의 S3·S6~S13, W3~W12, D4~D6, P4~P11)은 같은 영역 작업 때 함께 확인한다.

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-30 | 최초 작성. 두 5차 진단서를 합치고 12-29~30 커밋 근거를 매핑 |
| 2026-12-30 | #6 오판(원천 동등성 확정), #13·R5-S11·#10 닫음, N11·N12 추가 |
| 2026-12-30 | R5-D2 닫음(로컬 배포 전 DB 백업), R5-D3 오판, G-07 추가·닫음(게이트 밖 시험) |
| 2026-12-30 | N10 닫음(무변경 문서 이력), N12 닫음(빌드에서 spec 제외) |
| 2026-12-30 | G-08 추가(게이트 밖 verify 스크립트), G-09 추가·닫음(업로드 회귀) |
| 2026-12-31 | G-06 진행: 영업기회·견적 설정 전환(기준선 89) |
| 2026-12-31 | G-08 닫음(정적 검사 17개 게이트 연결), #12 새 high 3건 해소 |
| 2026-12-31 | G-06 진행: 계약 전환(기준선 62) |
| 2026-12-31 | G-06 진행: 원가계획 전환(기준선 43) |
| 2026-12-31 | G-06 진행: 사업계획 전환(기준선 21) |
| 2026-12-31 | G-06: BMS 화면 전환 완료(기준선 0). G-08 보강: 게이트 범위 검사가 실제 실행 경로만 셈 |
| 2026-12-31 | G-06 닫힘: Admin 기준선 0 |
| 2026-12-31 | #13 후속: 준운영 배포 실패(서버 이미지 파일 권한) 수정 |
| 2026-12-31 | #13 후속 2: 멈춘 서버가 있으면 배포 전 백업이 실패하던 배포 스크립트 수정 |
| 2026-12-31 | N13 기록(로컬 실행본 화면 확인 중 발견) |
| 2026-12-31 | G-08 후속: GitLab verify 실패(파이프라인 252) — `verify:error-recovery`가 types·web-ui를 빌드하지 않아 CI에서 web-shell `tsc` 실패. 의존 패키지까지 빌드하도록 수정, 빌드 결과물 없는 상태에서 preflight 통과 확인 |
