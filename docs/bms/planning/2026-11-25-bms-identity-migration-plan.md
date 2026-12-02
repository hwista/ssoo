# BMS 제품 정체성 이관 실행 계획

> 최신 상태(2026-11-26): 공유 소스·DB28·로컬 서버/5웹 반영과 명칭·연결 인수 완료. [최종 인수 결과](2026-11-26-final-integration.md)를 따르며 아래는 이전 후보·동결 대기 시점의 기록이다.
> 사용자 승인: 2026-11-25. 정식명 `사업관리 시스템`, 약칭 `BMS`, 브랜드 `SSOOT Business`. 코드·문서·스키마까지 적용한다. 실제 영업 업무 영역과 업무 모델은 유지한다.

## 범위와 분류

- 제품 정체성: CRM/Crm/crm 앱·서비스·모듈·패키지·경로·권한·Prisma·DB 식별자를 BMS/Bms/bms로 이관한다. 공용 앱 identity의 브랜드는 `SSOOT Business`다.
- 업무 의미: 영업기회/opportunity, 영업활동, 영업부/SALES, 담당자, 견적/quote, 계약/contract, 매출/revenue/sales 등 도메인 모델·필드·업무 규칙은 유지한다. 일반 `sales`를 전역 치환하지 않는다.
- 보존: 실행한 migration/checksum, 과거 감사·증거, 원천 자료명, 기존 업무 ID·문서 경로·금액·이력은 의미를 보존한다. 기존 참조는 호환 처리 대상으로 목록화한다.
- 기존 Admin/PMS/DMS/SNS 및 공용 UI 작업을 보존한다. 현재 실제 서버·5웹은 준비된 이관과 후보 빌드의 통합 검증 전 교체하지 않는다.

## 실행 순서

1. 변경 전 파일 manifest와 migration checksum, 소스 변경 상태, 로컬 실행 이미지 기록. 원장 사용처를 변경/업무 유지/역사 보존/호환으로 분류.
2. 현재 데이터가 있는 복제 DB에서 신규 launch migration 설계·실행. schema/table/column/index/constraint/function/trigger 이름을 ID·시퀀스·관계 보존 방식으로 이관. 현재 앱·권한·메뉴·범위·검색·알림 식별자를 동기화하고 과거 업무 내용은 보존.
3. 현재 소스·타입·API·앱·환경설정·Docker·자동화의 canonical 이름 변경. 구 API/앱 코드/환경변수/브라우저 저장 상태/문서 참조를 명시적 호환 경로로 처리.
4. DMS 정책·템플릿 표시와 신규 생성기, Admin/PMS 연결 UI, 공용 표시명 소비를 갱신. 문서 정본·개발 지침·실행 가이드·검증 계약 동기화.
5. 잔여 CRM/Sales 사용처 검사를 통해 이유 없는 제품 이름 잔존을 차단. 업무 용어와 과거 자료 보존을 확인.
6. DB 계약/빈 DB baseline/이관 재실행·rollback·populated 보존, 서버 테스트, 전체 플랫폼 guard, PC·모바일 브라우저 검증. 런타임 lock 아래 순차 빌드.

## 브라우저 인수 명세

- 도구: playwright-cli. 기존 감사 62개 경로·보기·상태를 PC 1280×720 및 모바일 390×844로 반복하고 주요 연결은 PC 1440×1000에서도 확인.
- BMS 3001: 공개 로그인/복구 브라우저 제목, 홈 브랜드, 모바일 헤더, 메뉴/탭/설정/권한, 영업기회·고객·계약·청구·계획·실적·원가·보고의 대상·업무 동사 유지.
- Admin 3000: 앱 기준/이용권/역할/메뉴/유효 권한에서 BMS 이름과 기존 권한 범위·사용자·즐겨찾기·대상 ID 유지. BMS 업무 코드 연결 후 도착 화면과 필터 확인.
- PMS 3002: BMS 인계·원본 이동, 기존 프로젝트/계약 ID 유지. 영업 업무 용어 유지.
- DMS 3003: BMS 정책/템플릿 이름과 기존 문서 접근, 템플릿 생성·변수·첨부·인계 참조. 구 설정 URL도 새 화면에 도착.
- 5앱 공통: 검색·알림 출처/필터, 앱 접근·복구, 사용자 메뉴, 기존 탭 복원 및 새로고침. 다른 앱의 이름/데이터 책임은 유지.
- 관련 API/proxy 실패, 예상하지 않은 401/403/5xx, console/runtime 오류, 데이터 소실, 권한 확대·축소, 대상 문맥 소실, 업무 모델의 임의 개명은 완료 차단.
- 데이터가 필요한 검수는 폐기 가능한 QA에 fixture를 준비한다. 실제 로컬의 무데이터 화면 방문을 상세 검수 통과로 확대하지 않는다.

## 완료 증거

변경/보존/호환 manifest, migration 전후 row/ID/업무 데이터 비교, migration checksum 보존, fresh empty/populated DB 검증, 전체 guard 로그, 실제 화면별 기대명·관찰명·스크린샷·오류 원장, 남은 예외 목록을 남긴다. 실패는 수정 후 해당 검사와 연결 회귀를 재실행한다.

## 진행 원장

| 단계 | 상태 | 근거 |
|---|---|---|
| 명칭·범위 승인 | 완료 | 사용자 지시 |
| 변경 전 감사 | 완료 | `docs/crm/planning/2026-11-25-crm-sales-naming-audit.md` 및 로컬 원장 |
| 이관 설계·소스 변경 | 격리 후보 구현·검증 중 | `/tmp/ssoo-bms-rename-candidate`; 실제 공유 경로 변경은 공용 소스 동결 후 |
| 복제 DB 이관·데이터 보존 | 통과 | 27 migration / 92 trigger / drift 0, 234표·182238행 업무 데이터 동일, 기존 26 migration checksum 보존 |
| 빈 DB·복원 검증 | 통과 | 빈 DB migration/seed/rollback/populated backup-restore 검사 |
| 서버 자동 검증 | 격리 후보 전체 통과 | 최종 guard2에서 136 suites / 1033 tests. 최신 root 후속 변경은 별도 재검증 필요 |
| 타입·규칙·문서 검사 | 통과한 범위 기록 | 서버/BMS 타입 검사, 패키지 5종 빌드, Codex sync, 문서 검사, BMS identity 검사. 최종 격리 후보 ordinary preflight·docs:verify 통과 |
| BMS 후보 1차 빌드·브라우저 | 해당 스냅샷 통과 | 서버/BMS production build, BMS 36경로·공개3경로·실제 계약 상세2경로 × PC/모바일 = 82캡처. 최종 공용 병합 전 증거 |
| 기존 참조 호환 | 해당 스냅샷 통과 | 실제 인증 API 별칭 6쌍 동일 응답, 브라우저 재로딩 탭·고정·최근 기록·scope·그리드 복원 |
| 최신 공용 변경 병합·사전 검사 | 격리 후보 preflight 통과 | 85파일 3way 검토, 83파일 병합. 자체 문서2개 유지. 추가 root 변경 추적 필요 |
| 5웹 플랫폼 검사 | 격리 스냅샷 통과 | `/tmp/bms-platform-guard2.log`: 서버+5웹 build 11 tasks 및 Jest 전체 통과. 원본 checksum 복구 후 실행. 신규 DB 주석 보완은 v6에서 별도 검증 |
| 최종 격리 후보 실제 화면·연결 | 통과한 범위 기록 | 69개 경로·보기·상태 × PC/모바일 138캡처, 실제 연결 8건, API 별칭 6쌍·탭/그리드 복원. browser-run2/accepted-inputs.json |
| 실제 로컬 통합 반영 | 미실행 | 최신 공용 소스 동결·병합 후 통합 담당과 순서 조율 |

## 검증 증거와 남은 게이트

- 전후 업무 데이터·이력 JSON 비교: `output/audits/bms-migration-20261125/populated-preservation-final.json`. 현재 카탈로그 설명과 명시된 제품 identity 필드, 설정/템플릿/ACL의 세 JSON 컬럼은 별도 의미 검수 대상이며 이 데이터 해시 비교로 전수 보존을 주장하지 않는다.
- 후보 재사용 검사: `packages/database/scripts/verify-bms-identity-preservation.mjs` 및 `scripts/verify-bms-identity.mjs`. 첫 검사는 서로 다른 복제 DB를 읽기 전용으로 비교하고 기존 checksum 보존과 신규 이력 1개를 확인한다.
- 기존 감사 124캡처는 변경 전 증거다. BMS 후보/통합 반영의 fresh 브라우저 인수 증거로 대체해 계산하지 않는다.
- 공용 소스는 Admin 담당이 변경 중이다. 현재 root의 BMS 관련 변경은 계획·증거, `.github/scripts/check-docs.js`의 bms 허용 추가 및 통합 담당이 승인한 공통 메뉴·코드 DTO Swagger metadata 보완이다. 대규모 경로 변경·원본 DB 이관·실행 컨테이너 교체는 미실행이다. crm 문서 도메인은 과거 감사·증거 보존을 위해 유지한다.
- 추가 DB 전수 검사에서 메뉴 필수 권한·역할 범위·검색 어댑터·세션 앱 식별자 누락을 보완해 신규 복제 v3에서 다시 보존·runtime·빈 DB/복원 검사를 통과했다. 과거 v2 결과를 최종 migration 결과로 재사용하지 않는다.
- 1차 브라우저 원장: `output/audits/bms-migration-20261125/browser-run1/summary.json`. 잘못된 숫자 선택 ID와 입력값에 대한 잘못된 text locator 검수는 폐기하고 실제 업무 코드·데이터 완료 표시를 검증한 `details-verified.json`만 상세 증거로 채택했다.
- [제품 정체성 이관 계약](../reference/product-identity-migration.md)에 API/환경/외부 회계 wire contract/기존 문서/역사 기록 보존 기준을 명시했다.
- 남은 작업: 최신 공용 소스 동결·병합, 병합 결과 기준 서버/5웹 재빌드·회귀, 통합 반영과 실포트 재검수. 아래 후보 결과는 아직 미병합된 root 변경의 통과 증거가 아니다. [후보 인수 기록](2026-11-25-bms-identity-candidate-handoff.md)에 경계와 재실행 순서를 정리했다.

## 2026-11-25 추가 경계 검수

- 제품 문자열 치환에 포함됐던 외부 의존성 체크섬 4곳을 원본으로 복원했다. `pnpm-lock.yaml`은 `apps/web/crm` → `apps/web/bms` importer 경로 한 곳만 달라야 한다. `scripts/verify-bms-source-preservation.mjs`로 원본 보존 파일 2,939개·일반 텍스트 4,371개와 불투명 payload를 대조했다. TypeDoc 재생성으로 없어진 이전 symbol 페이지 36개는 별도 목록에 기록했다. `pnpm install --frozen-lockfile --offline`와 전체 guard2가 통과했다.
- 복합 object scope의 마지막 업무 ID는 변경하지 않도록 API 호환 처리와 신규 migration을 보완했다. `object:crm:crm.contract:crm-ct-…`는 `object:bms:bms.contract:crm-ct-…`가 된다. 신규 복제 v6에서 234표·182238행 보존 및 기존 checksum, 27 migration·92 trigger·drift 0을 재확인했다. 이번 비교에는 제품 identity 컬럼도 기대값으로 변환해 포함한다.
- v6 스키마·테이블·컬럼·제약·트리거·함수·타입·기본값·카탈로그 설명 검사에서 이유 없는 CRM 구조 참조 0건이다. `public`의 기존 공용 트리거 함수도 포함한다. v4 후 추가로 발견한 DB 객체 설명 16곳을 보완해 원본 백업에서 다시 이관했다. `schema-residuals-v6.json` 참조.
- 소스 원본 manifest와 새 후보 파일의 합집합 8,684개를 재검색했다. 바이너리 2,528개는 텍스트 전수 확인에 포함하지 않으며 과거 이미지의 OCR 검증을 주장하지 않는다. TypeDoc의 압축 검색/탐색 인덱스 8개는 풀어서 별도 검사했고 이전 제품명은 없었다. 새 TypeDoc에서 제거된 과거 symbol 페이지 36개는 누락 목록과 구분해 기록했다. 최신 공용 병합 이후에는 다시 검색한다.
- 환경 변수 이관 self-test는 키만 변경하고 값·주석·줄바꿈 보존 및 충돌 거부를 확인한다. 브라우저 저장 상태는 앱 소유 탭·그리드 설정을 이관하며 공용 인증 상태와 기억한 로그인 ID, 테마의 공용 계약은 유지한다.

## 최종 격리 후보 증거

- `browser-run2/summary.json`: 69개 상태·138캡처와 별도 실제 이동 8건. 실패한 초기 locator probe는 최종 집계에서 제외했다. 공개 인증, 5앱, 기존 DMS 설정 URL, 실제 계약/청구 데이터, 로딩 완료된 시스템 템플릿을 포함한다. 모든 CRUD·권한 조합의 사용성 완료를 뜻하지 않는다.
- `browser-run2/preserved-visible-legacy-values.json`: 영업부 SALES, 기존 사용자·고객·계약 이름/ID, 과거 CrmConfig 감사 기록, 기존 DMS 경로를 제품 표시와 분리했다.
- 시스템 DOCX 4개의 XML도 검사했으며 CRM/Sales 제품 문자열은 없었다. 기존 파일명과 업로드 문서는 보존한다.
- OpenAPI 554 operation과 런타임 목록 일치, TypeDoc 4종, DBML/ERD 5도메인 및 docs:verify 통과. TypeDoc source link는 최종 실제 revision에서 재생성해야 한다.
- `candidate-source-bundle.tar.gz`는 보존용 격리 후보다. 동시 변경을 덮어쓰는 적용 파일이 아니다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-25 | 격리 후보 최종 5앱 명칭·이동·호환 증거와 미병합/미반영 경계 갱신 |
| 2026-11-25 | 복제 DB·보존·서버 테스트·검사 결과와 미검증 게이트 기록, bms 문서 도메인 등록 |
| 2026-11-25 | 승인된 BMS 제품 정체성 이관 범위, 영업 업무 유지 기준, 데이터·호환·브라우저 인수 게이트 기록 |
