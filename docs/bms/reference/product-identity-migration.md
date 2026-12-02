# BMS 제품 명칭과 기존 참조 이관 계약

> 2026-11-25 사용자 승인. 2026-11-26 공유 소스·실제 로컬 DB28·서버/5웹 반영 및 명칭·연결 인수 완료. [최종 결과와 검수 범위](../planning/2026-11-26-final-integration.md)를 따른다.

## 제품과 업무의 구분

정식명은 **사업관리 시스템**, 약칭은 **BMS**, 브랜드는 **SSOOT Business**다. 앱·모듈·Prisma·DB 스키마의 정본 식별자는 `bms`/`Bms`/`BMS`다. 영업기회, 영업 담당자, 영업부 `SALES`, 고객, 견적, 계약, 청구와 매출의 업무 이름·데이터·판정은 유지한다. 다른 시스템이나 고객이 가진 CRM 제품명도 이 앱의 정체성과 구별한다.

## 기존 참조 호환

| 기존 참조 | 새 처리 | 보존하는 문맥 |
|---|---|---|
| 서버 `/api/crm/*` | 같은 소유 처리의 `/api/bms/*`로 연결 | 대상 ID, 업무 값, 필터 |
| 웹 `/api/crm/*` | BMS 웹의 `/api/bms/*`로 rewrite | 서버로 전달하는 인증과 대상 |
| Admin 이용권 링크 `serviceCode=crm`, 공용 검색 `sourceApp=crm` | 해당 앱 조건을 BMS로 해석 | 사용자·조직 ID, 검색어·보기 |
| Admin 역할 링크 `accessApp=crm` | BMS 앱 역할 보기로 해석 | 기존 `roleId`, 보기·새로고침 |
| 공통 navigation/access의 앱 `crm` | 앱 `bms`로 연결 | 메뉴 ID·즐겨찾기·역할·범위 |
| DMS `crm-contract-lifecycle`, `crm-quote-lifecycle` | 대응하는 BMS 수명주기 처리 | 문서·템플릿·인계 대상 |
| PMS 계약 `crm-handoff-snapshot` | `bms-handoff-snapshot` | 프로젝트·계약 ID |
| DMS 구 설정 섹션 2개 | BMS 승인 경로·내보내기 정책 화면 | 설정 탭과 섹션 |
| `X-SSOO-App: crm`, 명시된 앱·권한·역할 코드 | 서버 경계에서 BMS 식별자로 정규화 | 기존 권한 판정, 반복 필터 |
| `crm-mdi-tabs`, 사용자별 `crm-*` 그리드 키 | 새 키가 없을 때 BMS 키에 복사 | 대상·고정·최근 기록·사용자 scope, 구 키는 보존 |
| `NEXT_PUBLIC_CRM_APP_URL`, `CRM_SERVER_API_URL` | 대응 BMS 키 우선, 기존 값 fallback | 실제 접속 주소 |
| 기존 회계 연계 `CRM_ACCOUNTING_PAYMENT_*` | BMS 키 우선, 기존 값 fallback | 공급자 URL·자격증명·설정 |

일반 고객명, 사용자 ID, 거래 번호, 문서 경로 및 임의 JSON 문자열을 재귀적 일괄 치환하지 않는다. 복합 `object:앱:대상유형:업무ID` 범위는 앱·대상유형만 변경하며 마지막 업무 ID에 포함된 `crm`은 유지한다. 외부 회계 공급자가 소유하는 기본 `/crm/accounting-payment/executions` 경로는 기존 wire contract로 유지한다. 새 경로를 사용하려면 공급자 계약에 맞는 `BMS_ACCOUNTING_PAYMENT_API_EXECUTION_PATH`를 설정한다.

## 데이터 이관

`20261125090000_bms_product_identity` launch migration이 기존 schema/table/column/index/constraint/sequence/function/trigger의 이름을 이관한다. 최종 Admin 인수 기준선의 기존 27개 migration 파일과 checksum을 보존하고 BMS migration 1개를 추가한다(합계28). 이전 DB26 후보 검증과 구분한다. 새 이름에 맞춘 재생성이나 seed 덮어쓰기로 기존 업무 원장을 교체하지 않는다.

메뉴 필수 권한, 객체 역할 범위, 인증 세션 앱, AI 검색 어댑터 등 실제 판정에 사용하는 제품 식별자를 함께 이관한다. 현재 DMS 설정·템플릿·ACL의 지정 JSON 필드와 색인 작업의 `source`만 의미에 맞게 변환한다. 현재 템플릿 ID는 BMS로 바꾸되 기존 Markdown/DOCX의 경로·내용은 보존하며, 서버 기동도 기존 행의 파일 경로를 먼저 사용한다.

아래 검사는 서로 다른 복제 DB를 읽기 전용으로 비교한다. 보고서에는 자격증명이나 업무 원문을 출력하지 않는다. 현재 표시 카탈로그와 지정한 구조화 설정을 제외한 업무 컬럼·JSON·ID 및 행 수와, 제품 identity 컬럼의 기대 변환값을 비교하고, 기존 checksum과 추가 migration 1개를 확인한다. 이 비교는 제외된 설정의 의미 검수와 권한 동작 검수를 대체하지 않는다.

```sh
BMS_BEFORE_DATABASE_URL=... BMS_AFTER_DATABASE_URL=... \
  BMS_PRESERVATION_REPORT=... pnpm --filter @ssoo/database db:bms-identity:verify
```

과거 Docker 보관 이력의 `crm` 서비스명과 이미지 태그는 역사 식별자로 유지한다. 새 배포는 `bms`만 생성하며, 보관 기한에 따른 정리에서 기존 `crm` 이력도 검증해 처리한다. 현재 이미지와 이전3세대 보호 기준은 유지한다.

## 환경 설정 이관

```sh
node scripts/migrate-bms-env.mjs existing.env candidate.env
node scripts/migrate-bms-env.mjs --self-test
```

키만 바꾸고 URL·비밀번호·경로·주석·줄바꿈을 유지한다. 원본 파일은 수정하지 않으며 출력은 새 비공개 파일로만 생성한다. 동일 BMS 키와 충돌하거나 출력 파일이 이미 있으면 중단한다. 값에 포함된 `crm`은 접속 계약 또는 실제 파일 경로일 수 있으므로 일괄 변경하지 않는다. production compose는 검토한 BMS 키의 환경 파일과 함께 반영한다.

## 검증과 반영 순서

1. 변경 전 원장·DB·문서 자산 백업과 서비스 이미지 기록.
2. 빈 DB 및 데이터가 있는 복제 DB migration/seed/trigger/drift/백업 복원, 업무 데이터 보존 검사.
3. 최신 Admin/PMS/DMS/SNS·공용 변경을 보존해 병합하고 preflight·서버 테스트·5웹 빌드.
4. PC·모바일의 제품명·업무 동사·권한·연결 대상·기존 저장 상태·오류 동선 검수. 기존 CRM 감사 증거와 후보 BMS 증거를 구별한다.
5. 통합 담당과 소스 동결·DB/서버/5웹 반영 순서를 맞춘 뒤 실제 포트 재검수. schema 이름을 바꾸는 동안 구 서버가 DB를 계속 쓰지 않도록 기존 서버·작업자를 정지한 뒤 migration과 새 서버를 함께 전환한다. 구 `ssoo-crm` 컨테이너가 3001을 점유한 채 새 `ssoo-bms`를 시작하지 않는다. 서버/웹 교체 전 현재 이미지·환경·자산·DB의 일치하는 복구 묶음을 확보하며, 기존 DB·볼륨을 삭제하거나 새 seed로 덮어쓰지 않는다. 복구는 해당 시점의 DB·자산·환경·서버/웹 이미지를 함께 맞춘다.

원천 자료, 과거 감사·캡처, 실행한 SQL, Changelog와 `_archive`는 당시 사실을 보존한다. `docs/crm`에 남는 과거 증거의 경로와 데이터에 남는 기존 거래·계정 식별자는 제품명 누락과 구별해 원장에 기록한다.

## Changelog

| 날짜 | 내용 |
|---|---|
| 2026-11-25 | 사용자 승인 명칭, 영업 업무 보존, API/저장 상태/환경/DB/문서 호환 및 단계별 검증 계약 작성 |
