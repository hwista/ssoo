# 실제 조직·계정 데이터 반영

> 기준일: 2026-12-17 · 대상: 플랫폼 관리자와 배포 담당자

데모 조직(SM·DEV·PM·ADMIN 등)과 데모 계정을 실제 조직도·직원 계정으로 바꾸는 절차다. 사용자 결정(2026-12-11): 실제 데이터를 넣는다. 데모는 삭제하지 않고 비활성화한다. 조직도는 입력 양식으로 받는다. 실제 계정이 담긴 데이터 SQL은 사내 GitLab 전용 브랜치에 둔다(2026-12-17 결정, 아래 "보관").

## 구성

| 파일 | 역할 |
|---|---|
| `packages/database/prisma/seeds/input/org-accounts-input-template.xlsx` | 입력 양식 `SSOO-ORG-ACCOUNT-3`(이전 `-2`도 받음). 시트는 안내·조직·직위·계정·작성예시(반영 안 함)이다. |
| `packages/database/prisma/seeds/input/org-accounts-csv/` | 같은 양식의 텍스트판(오피스 없는 PC용). `안내.md`(양식 버전 줄 포함)·`조직.csv`·`직위.csv`·`계정.csv`(UTF-8)와 `작성예시/`(반영 안 함)로 구성된다. |
| `apps/server/scripts/org-accounts-seed.mjs` | 엑셀 파일 또는 텍스트판 폴더를 검증한 뒤 데이터 SQL을 작성한다. 두 입력은 같은 규칙으로 검증한다. 서버가 이미 쓰는 `xlsx`·`bcryptjs`만 사용 |
| `apps/server/scripts/org-accounts-seed.test.mjs` | 검증 규칙·SQL 형태 회귀 시험(`pnpm db:org-accounts:test`) |
| GitLab `LSITC_WEB/LSWIKI`의 `private/org-data` 브랜치 `60_org_accounts.sql` | 작성한 실제 데이터 SQL과 입력 사본(`input/`). 이 저장소에는 두지 않는다(아래 "보관"). |
| `packages/database/prisma/seeds/61_demo_accounts_deactivate.sql` | 데모 `admin`·`test.id`·데모 계정·UI/UX 참조 계정과 데모 내부 조직 7개(`ADMIN` 포함) 비활성화. 운영자 확인값(`operator_verified`) 없이는 실행되지 않는다. |
| `packages/database/prisma/seeds/23_demo_verification_accounts.sql` | 개발·데모 DB의 검증 전용 조직(`QA`)·계정(`qa.viewer`·`qa.pm`·`qa.am`). 실제 DB에는 쓰지 않는다. |

두 SQL은 기존 DB에 한 번 반영하는 데이터 정리용이다. 새 DB 구성(`apply_all_seeds.sql`, `pnpm db:seed`, db-init)에는 넣지 않는다. 이 경로는 데모 계정을 전제로 한 개발·검증 동선을 그대로 쓴다.

## 데이터 대응

- 조직: 영구 조직코드(`org_code`)는 양식으로 받지 않는다. [조직 계층](../explanation/architecture/2026-12-02-organization-hierarchy.md)의 영구 코드 규칙대로, 새 조직은 DB 기본값 `common.next_organization_code()`가 `ORG-000001`부터 발급한다.
  - 양식의 "조직 키"는 비공개 연계 키 `source_code`로 저장한다. 갱신 대상 찾기와 상위·소속 연결에 쓴다.
  - 기존 조직은 발급된 코드를 그대로 유지한다.
  - 갱신과 신규 등록은 별도 문장으로 처리한다. `ON CONFLICT` upsert는 기존 행에도 시퀀스 번호를 소비해 재실행마다 결번을 만들기 때문이다.
  - 반영 SQL은 커밋 직전에 키별 발급 코드를 출력한다.
  - 다음 키는 받지 않는다:
    - `ORG-`로 시작하는 값(발급 코드와 혼동)
    - 데모 조직 키(`SM`·`DEV`·`PM`·`SALES`·`AM`). 그대로 두면 데모 조직을 덮어쓴다.
  - 내부/외부는 상위 조직과 같아야 한다.
- BMS 조직 매핑(v3 "BMS 사업부 키"): 사업부 역할 조직은 자기 키, 그 아래 팀은 사업부 키, BMS를 쓰지 않는 조직은 빈 칸이다. `bms.bms_org_unit_m`에 반영한다.
  - 양식에 적은 조직은 양식이 정본이다. 빈 칸이면 기존 매핑을 해제한다. 양식에 없는 조직의 매핑은 그대로 둔다.
  - 사업부는 자기 자신을 사업부로 적은 내부 조직이어야 한다. 사용 중인 조직은 사용 안 함 사업부를 가리킬 수 없다.
  - 반영 뒤 활성 매핑이 사업부가 아닌 조직을 가리키면 전체를 되돌린다.
  - v2 입력은 매핑을 바꾸지 않는다.
  - 유형(회사·본부·사업부·팀)은 표시용이다. 센터·부문·사무국은 가까운 유형을 고르고, BMS 역할은 매핑으로 정한다([BMS 조직 매핑 설계](../../bms/planning/2026-12-11-organization-scope-design.md)).
- 직위: 공통코드 `USER_POSITION`에 넣는다. 계정의 직위는 직위명으로 적고, 코드로 저장한다.
- 계정: 이메일(대소문자 무시)로 기존 사용자를 찾는다. 로그인ID·이름·연락처·사번·직위·공통 역할·사용 여부는 양식 값으로 맞춘다. 플랫폼 등록은 `active`(출처 `migration`)이다.
- 공통 역할 `관리자`는 `admin` 역할이다(`system.override`, 플랫폼 관리자). 플랫폼 관리자는 서비스 승인 없이 모든 서비스와 모든 활성 조직을 본다.
- 소속: 양식이 정본이다. 주 소속 1개(조직장 여부 포함)와 겸직을 맞춘다. 목록에 없는 기존 소속은 종료한다(`effective_to`).
  - 소속의 직책(`position_code`)은 계정의 "직책"(공통코드 `ORG_DUTY`, 지금은 `AM`)이고 주 소속에만 적용한다. v2까지는 직위가 들어갔다.
  - 반영 SQL은 직책이 활성 `ORG_DUTY` 코드인지 다시 확인한다.
- 서비스 권한: 서비스별 역할(조회자·사용자·매니저)을 각 소속 조직에 `approval` 승인으로 만든다. 그 밖에 이미 있던 승인은 비활성화한다. DB 제약상 서비스별 관리자 역할은 없다.
- 비밀번호: 쓰지 않는다. 새 로그인 계정에는 아무도 모르는 무작위 값의 bcrypt만 넣는다. 기존 계정의 비밀번호는 바꾸지 않는다.
  - 비밀번호 로그인: 관리자가 사용자 관리 수정 화면에서 초기 비밀번호를 정해 전달하고, 본인이 변경한다.
  - Microsoft 로그인: 연결은 현재 보류다([외부 연동](deferred-external-integrations.md)). 연결 뒤 본인이 가입 신청하면, 관리자 승인 때 같은 이메일의 이 계정에 연결된다(로그인 식별은 tenant+oid).

## 절차

1. 양식을 채운다. 머리글은 바꾸지 않는다. 채운 파일은 저장소에 넣지 않는다.
   - 엑셀: 양식 파일을 복사해 채운다.
   - 텍스트판: `org-accounts-csv/` 폴더를 복사해 메모장·VS Code로 채운다.
     - 보안 정책 때문에 Windows 앱에서 `\\wsl.localhost\...` 경로로는 저장할 수 없다.
     - WSL에서는 Windows의 바탕 화면·문서 폴더를 읽을 수 없다.
     - 그래서 양쪽에서 쓸 수 있는 `C:\dev\ssoo-org-accounts-input`(WSL에서는 `/mnt/c/dev/ssoo-org-accounts-input`)을 쓴다.
     - 저장 후 변환기가 읽지 못하면(UTF-8 오류 등) 파일이 보안 도구로 암호화됐는지 먼저 확인한다.
   - 텍스트판 작성 규칙:
     - UTF-8로 저장한다.
     - 쉼표가 든 값은 큰따옴표로 감싼다.
     - 겸직이 여럿이면 `;`로 구분한다. 엑셀 양식도 `,`와 `;`를 모두 받는다.
2. 검증: `pnpm db:org-accounts <채운 파일.xlsx 또는 폴더>`. 행 단위 오류를 모두 출력하고, 오류가 있으면 SQL을 만들지 않는다.
3. 작성: `pnpm db:org-accounts <채운 파일.xlsx 또는 폴더> --out <데이터 저장소>/60_org_accounts.sql`(아래 "보관"). 이 저장소의 `packages/database/prisma/seeds/`에는 쓰지 않는다.
   - SQL 머리글에 입력 해시를 기록한다. 폴더는 안내·조직·직위·계정 파일을 정해진 순서로 이어 계산한다.
4. 격리 사본에서 먼저 반영한다: 개발 DB 읽기 전용 덤프 → 임시 PostgreSQL → 같은 SQL 2회 반영(2회째 이력 증가 0) → 서비스로 권한 확인. 그다음 실제 DB 반영 승인을 받는다.
5. 실제 반영: `docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U ssoo -d ssoo_dev < <데이터 저장소>/60_org_accounts.sql`.
6. 운영자 전환(순서를 지킨다. 새 계정의 비밀번호는 아무도 모르는 값이라, 데모 `admin`을 먼저 끄면 아무도 관리자로 로그인할 수 없다):
   1. 데모 `admin`으로 로그인해 사용자 관리에서 `ssoo.admin`의 비밀번호를 정한다.
   2. 로그아웃하고 `ssoo.admin`으로 로그인한다. 이 로그인이 `last_login_at`에 남는다.
   3. 검증 계정(`qa.viewer`·`qa.pm`·`qa.am`)과 비밀번호 로그인 직원의 초기 비밀번호를 정한다.
   4. `docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -v operator_verified=ssoo.admin -U ssoo -d ssoo_dev < packages/database/prisma/seeds/61_demo_accounts_deactivate.sql`
7. 반영 후: 데모 `admin`·`test.id` 로그인이 거절되는지, 화면에서 소속·서비스·BMS 사업부를 확인한다.

SQL은 한 트랜잭션이다. 커밋 전에 다음을 확인하고, 하나라도 어긋나면 전부 되돌린다.

- 사용 가능한 플랫폼 관리자가 남는다.
- 목록의 활성 계정마다 활성 주 소속이 정확히 1개다.
- 사용 안 함 조직에 활성 구성원이 없다.

데모 비활성화도 커밋 전에 확인한다.

- `operator_verified`가 주어졌고, 그 로그인이 데모 목록 밖의 사용 가능한 플랫폼 관리자이며 한 번 이상 로그인했다.

- 데모가 아닌 활성 계정이 데모 조직에 속해 있지 않다.
- 데모가 아닌 조직이 데모 조직 아래에 없다.
- 관리자가 남는다.

## 결정과 반영 상태

사용자 결정(2026-12-18, BMS 담당): 회사/조직은 **`전선/기계ITO사업부` 하나**로 정리한다. 기존 조직은 삭제하고, 조직을 가리키던 모든 참조(소속·권한·PMS·DMS·SNS·BMS)와 BMS 사업부 매핑을 이 조직으로 옮긴다. 아래 12-17 실제 조직도 반영과 다른 방향이며, 팀원과 합의했다(사용자 확인). 준운영은 [1회 데이터 보정](../../dms/guides/deployment.md)(`scripts/ci/staging-data-fixes/20261218-org-reset-to-division.sql`)으로 반영한다. 실행본·운영 DB 반영은 별도로 정한다.

사용자 결정(2026-12-17):

- 시스템 운영자: 개인과 분리된 **공용 운영 계정 `ssoo.admin`**(플랫폼 관리자 `admin` 역할)을 새로 만들고 소속은 최상위 **LS ITC**로 한다. 데모 `admin` 계정과 `ADMIN` 조직은 비활성화한다. LS ITC는 BMS 사업부 매핑이 없으므로 운영 계정의 BMS 기본 사업부는 비어 있고, 조회할 때 사업부를 고른다.
- `test.id`(관리 화면에서 만든 개인 메일 계정): **비활성화**한다(삭제하지 않음).
- 검증 스크립트 계정: **검증 전용 계정과 별도 검증 조직을 새로 만든다**(예: `qa.viewer`·`qa.pm`·`qa.am`). 실제 직원·조직과 섞지 않고, `verify:access-smoke`·`verify-access-dms`(현재 기본 `viewer.han`)와 BMS 실행본 검증(`pm.kim`·`am.park`·`viewer.han`)의 기본 계정을 이 계정으로 바꾼다.
- 로그인 조직 처리: 사용자 동기화가 레거시 부서·고객사 코드로 조직을 **새로 만들거나 이름을 바꾸지 않고**, 같은 코드의 활성 조직이 있을 때만 소속을 잇는다(팀원 커밋 `87dd0dd6`의 해당 부분 반영). 조직은 조직·계정 양식이나 Admin 조직 관리에서만 만든다.
- 실제 계정 SQL(직원 이름·사번·이메일): **사내 GitLab에만 커밋**하고 공개 GitHub에는 올리지 않는다. GitHub와 GitLab이 같은 이력을 공유하므로 별도 GitLab 저장소 등 분리 구성이 필요하다(구성 방식은 구현 시 정한다). 공용 운영 계정·검증 전용 계정은 개인정보가 없으므로 일반 시드로 커밋한다. 12-11의 "실계정은 시드 SQL에 넣어 커밋" 결정을 이 결정으로 바꾼다.
- BMS 사업부: 조직별 명시 매핑과 직책(AM·조직장)으로 정한다([BMS 조직 매핑·직책 기반 조회 범위](../../bms/planning/2026-12-11-organization-scope-design.md), 1단계 로컬 실행본 반영). 양식 v3(조직 "BMS 사업부 키"·계정 "직책" 열)로 반영했다.
- 데모 조직 소유 업무 자료(BMS 계약 5·고객 2, 2026-12-11 기준)는 그대로 두며, 소유 조직이 비활성이면 보이지 않는다.

구현(2026-12-17):

- 운영·검증 계정: 입력 폴더(`C:\dev\ssoo-org-accounts-input`)에 `ssoo.admin`(LS ITC, 관리자)과 검증 전용 조직 `QA`(자기 자신을 BMS 사업부로 매핑, 실제 업무 자료 없음)·검증 계정 3개를 넣었다. 이메일은 발송되지 않는 예약 주소(`@ssoo.invalid`)다. 실제 DB의 검증 계정 권한은 `QA` 조직 범위이므로 실제 업무 자료를 보지 않는다.
- 데모 비활성화: `61_demo_accounts_deactivate.sql`에 데모 `admin`·`ADMIN`·`test.id`를 넣고 운영자 확인값을 요구한다(위 절차 6).
- 검증 스크립트: `verify-access-smoke`·`verify-access-dms`·`verify-bms-core-runtime`·`verify-bms-domain-access-runtime`·`verify-bms-secret-masking`·DMS e2e(`dms-launch-smoke`·`dms-operational-settings`·`ws021`)·DMS go-live 계약의 기본 계정을 `qa.viewer`·`qa.pm`·`qa.am`으로 바꿨다. 개발·데모 DB에는 `23_demo_verification_accounts.sql`이 같은 계정을 만든다(비밀번호 `user123!`, 교체한 데모 계정과 같은 역할·플랫폼 권한, 주 소속 `QA` + 교체한 계정의 데모 조직 겸직). 관리자 로그인ID는 환경변수(`ACCESS_VERIFY_ADMIN_LOGIN_ID`, `BMS_RUNTIME_ADMIN_LOGIN_ID`, `BMS_SECRET_AUDIT_ADMIN_LOGIN_ID`)로 바꿀 수 있다. 실제 DB에서는 관리 화면에서 정한 비밀번호를 환경변수로 넘긴다. BMS 검사 3개는 원래대로 격리 `ssoo_bms_ralph_*` DB에서만 돈다.
- 로그인 조직 처리: `UserService.syncOrganizationFoundation`이 조직을 만들지 않고 같은 연계 키(`source_code`)의 활성 조직이 있을 때만 소속을 잇는다(`apps/server/test/common/user-organization-sync.spec.ts`).
- 보관: 실제 계정 SQL과 입력 사본은 사내 GitLab `LSITC_WEB/LSWIKI`의 독립 브랜치 `private/org-data`에 둔다. 메인 이력과 이어지지 않으며 공개 GitHub에는 push하지 않는다. 로컬 작업 사본은 별도 저장소 `~/src/ssoo-org-data`(GitHub 원격 없음)이고, 갱신 방법은 그 브랜치의 `README.md`에 있다.
- 실제 로컬 실행본 DB 반영(2026-12-17, 사용자 승인): 백업 `output/private/orgdata-apply-20261217/ssoo_dev-before-60.dump` 뒤 `60_org_accounts.sql`(데이터 브랜치 `2883625`)을 반영했다. 사용자가 데모 `admin`으로 `ssoo.admin`·검증 계정 비밀번호를 정하고 `ssoo.admin`으로 로그인했다. 두 번째 백업(`ssoo_dev-before-61.dump`) 뒤 `61`을 `operator_verified=ssoo.admin`으로 반영했다. 활성 계정은 `ssoo.admin`·`qa.viewer`·`qa.pm`·`qa.am`, 활성 내부 조직은 실제 조직 8개와 `QA`다. 데모 `admin`·`test.id`·`viewer.han` 로그인은 401(비활성)이고, server와 웹 5개는 200이다. 데모 조직이 가진 업무 자료는 소유 조직과 함께 숨겨졌다. 기록: `output/checkpoints/orgdata-apply-20261217/`.
- 로그인·사용자 동기화가 조직을 새로 만들지 않는 서버 코드는 2026-12-18 로컬 실행본에 반영했다(서버만 교체, 마이그레이션 없음, 교체 중 DB 백업과 복원 증명, 표 변경 0).
- 이후 이 실행본에서 접근 검사를 돌리려면 `ssoo.admin`과 검증 계정 비밀번호를 환경변수로 넘긴다([접근 검증 runbook](access-verification-runbook.md)).


## 검증 기록

2026-12-11, 격리 사본(개발 DB 읽기 전용 덤프 → tmpfs 임시 PostgreSQL, 실행 후 삭제)에서 가상 예시 데이터(조직 6·직위 3·계정 3)로 확인했다. 근거는 `output/checkpoints/org-accounts-20261211/isolated/`에 있다.

- 생성 SQL을 2번 반영했다. 2회째 조직·사용자·인증·소속·권한·등록·코드 이력 증가는 0이다.
- 데모 비활성화를 2번 반영했다. 2회째 변화는 0이며, 활성 사용자는 14에서 5, 활성 조직은 19에서 13이 됐다.
- 서비스 확인:
  - 사업부장은 manager 승인 1개 조직을 받고, 사업부는 예시1사업부다.
  - 팀원은 겸직 2개 조직에 승인을 받고, 사업부는 예시1팀이다.
  - 운영자는 플랫폼 관리자이고, 사업부는 소속 팀이다.
  - 데모 계정은 suspended이고 BMS 작업자 거절이다.
- 유일한 관리자를 없애는 변형 SQL은 "no usable platform administrator" 오류로 전부 되돌려졌다.
- 실제 개발 DB에는 반영하지 않았다.

양식 v2(DB 발급 조직코드) 재검증은 같은 방식으로 했고, 근거는 `output/checkpoints/org-accounts-20261211/isolated-r2/`(`run.sh`, `apply-log.txt`, `issued-codes.txt`, `memberships.txt`)에 있다.

- 예시 조직 6개가 `ORG-000001`~`ORG-000006`을 받았다. 소속은 키를 통해 발급 코드 조직에 연결됐다.
- 2회째 반영의 이력 증가는 0이고, 조직 시퀀스는 6에 머물렀다.
- 처음 만든 SQL(`ON CONFLICT` upsert)은 2회째에 시퀀스를 6에서 12로 소비했다. 그래서 갱신과 신규 등록을 분리했다(실패 근거 `r1-upsert-burns-sequence/`).
- 데모 비활성화 2회 결과는 이전과 같다.

양식 v3은 BMS 조직 범위 격리 사본(`ssoo-qa-bmsscope-20261211`)에서 실제 구조 예시(운영본부 > 전선/기계ITO사업부 > 전선사업팀·엠트론사업팀, 검증용 협업사업부)와 계정 10개로 확인했다. 근거는 `output/checkpoints/bms-scope-20261211/`(`input/`, `seed-v3.sql`, `apply-*.log`, `history-after-*.txt`)에 있다.

- 사업부 2개와 팀 3개가 매핑됐고, 협업AM·팀AM 소속의 직책은 `AM`이다.
- 2회째 반영에서 매핑·소속·조직 이력 증가는 0이고, 조직 시퀀스는 8에 머물렀다.
- 시험 중 해제한 팀 매핑은 같은 SQL을 다시 반영해 1건만 복원됐다.
- 사용자의 작성 폴더(`C:\dev\ssoo-org-accounts-input`, v2)는 변환기 검증을 통과한다. 남은 오류는 계정이 비어 있어 생기는 "관리자 1명 이상" 하나다.

2026-12-17, 결정 구현을 두 격리 환경에서 확인했다. 근거는 `output/checkpoints/qa-accounts-20261217/`(`checks/`, `rehearsal/`)에 있다.

- 개발·데모 DB(격리 `ssoo_bms_ralph_qa_accounts_20261217`, 마이그레이션 37 + 시드 43): 검증 계정 3개가 의도한 소속(주 `QA` + DEV/PM/SALES 겸직)과 서비스 권한 12개로 만들어졌다.
  - 데모 계정과 검증 계정을 쌍으로 비교했다. `/bms/access/me`·`/dms/access/me`·`/menus/my`와 BMS 영업기회 8·계약 7·고객 6건이 세 쌍 모두 같았다. PMS 프로젝트 목록은 `viewer.han`/`qa.viewer`가 같고, `pm.kim`(6)·`am.park`(4)은 사용자 ID로 지정된 데모 프로젝트 소유·멤버 때문에 `qa.pm`(2)·`qa.am`(1)보다 많다. 이 차이에 기대는 검사는 없다.
  - 검사 스크립트 5개를 데모 계정과 검증 계정으로 각각 실행했다. 결과는 계정과 상관없이 같았다: 비밀 마스킹 통과, 나머지 4개는 둘 다 같은 지점에서 실패했다. 실패는 계정 교체 이전부터 있던 스크립트 기대값 문제다(`/users/profile`의 `roleCode`를 예전 필드로 판정, DMS 파일 트리 시험 문서 노출 판정, BMS 등록의 업무 조직 필수, BMS 기능 수 14→18). 이 4개는 같은 날 기대값을 고쳐 격리 실행본에서 모두 통과했다(아래 `검사 스크립트 기대값 정비`).
- 실제 DB 사본(격리 `ssoo_bms_ralph_orgacc_rehearsal`, 실행본 `ssoo_dev` 덤프 복원, 리허설 후 삭제):
  - 계정 SQL 2회 반영: 1회째 이력 51건 증가, 2회째 0건. 조직 9개가 `ORG-000001`~`ORG-000009`를 받았다.
  - 61은 확인값 없이, `ssoo.admin` 로그인 전에, 데모 `admin`을 확인값으로 줬을 때 모두 거부됐다(변경 없음).
  - 데모 `admin`으로 `ssoo.admin`·검증 계정 비밀번호를 정하고(관리 화면 API) 각 계정 로그인을 확인했다. 관리자 수정 뒤에도 소속은 그대로였다.
  - 61을 `operator_verified=ssoo.admin`으로 2회 반영했다(2회째 변경 없음). 활성 계정은 `ssoo.admin`·검증 계정 3개, 활성 내부 조직은 실제 조직 8개 + `QA`다. 데모 `admin`·`test.id` 로그인은 401(비활성)이고 `ssoo.admin`은 관리 API를 쓴다. 데모 조직 소유 BMS 자료는 보이지 않는다(소유 조직 비활성).
  - 덤프·리허설 비밀번호·문서 사본은 리허설 후 지웠다.

### 검사 스크립트 기대값 정비 (2026-12-17)

계정 교체와 상관없이 실패하던 검사 4개를 서버의 현재 계약에 맞췄다. 제품 코드는 바꾸지 않았다. 격리 실행본(`ssoo_bms_ralph_scriptfix_20261217`, 검증 계정 기본값)에서 네 개 모두 통과했다.

| 검사 | 실패 원인 | 근거 | 바꾼 기대값 |
|---|---|---|---|
| `verify-access-smoke` | 프로필의 `roleCode`를 제거 대상으로 판정 | `auth-system.md`: 계정 화면 시스템 역할 표시에 `roleCode` 허용 | `userTypeCode`·`isAdmin`만 금지하고 `roleCode`는 필수 |
| `verify-access-smoke` | 견적 미지원 작업에 PDF·Word 저장이 있어야 한다고 판정 | 2026-08-27부터 서버 목록이 비어 있음(인쇄/PDF·DMS 문서 지원, `docs/bms/README.md`) | 미지원 작업 목록이 비어 있어야 함 |
| `verify-access-dms` | 시험 문서가 파일 트리에 보이면 실패 | 서버는 `instanceEnv=local-test`이면 숨김 경로를 적용하지 않음(`dms-config.service.ts`, 2026-06-08) | 관리자 설정 응답의 `instanceEnv`를 읽어 서버와 같은 규칙 적용 |
| `verify-bms-core-runtime` | 등록에 소유 조직이 없어 `BUSINESS_ORGANIZATION_REQUIRED`, 확정 시 상태가 `won`/`active`로 바뀐다고 판정 | 조직 범위 설계(12-11), FORM-08·CTFORM-08(확정은 잠금만, 상태 보존) | 쓰기마다 관리자가 쓸 수 있는 사업부를 명시, 확정 후 상태가 수정 때 값과 같아야 함 |
| `verify-bms-domain-access-runtime` | 기능 수 14 기대, AMS 쓰기 조직 없음, AMS 후보 WBS 0건 | 사업연도·내부인력 단가 권한 4개 추가(조회 전 역할, 관리 admin), 데모 계약은 소유 조직 없음, AMS 코드 `A` | 기능 18개를 키 목록으로 대조, 사용자 승인 조직을 명시, 확정 AMS 계약 2건을 직접 만들고 끝나면 해제·삭제 |

소유 조직은 환경변수 `BMS_RUNTIME_OWNER_ORGANIZATION_ID`(핵심 검사), `BMS_RUNTIME_USER_OWNER_ORGANIZATION_ID`(도메인 검사)로 고를 수 있다. 지정하지 않으면 각 계정이 쓸 수 있는 첫 조직을 쓴다.

## Changelog

- 2026-12-17: 결정 구현 — 운영·검증 계정 입력, 데모 `admin`·`ADMIN`·`test.id` 비활성화와 운영자 확인값, 검증 스크립트 기본 계정 교체·개발용 검증 계정 시드, 로그인 조직 자동 생성 중단, 실제 계정 SQL의 GitLab 전용 브랜치 보관. 격리 검증 기록 추가.
- 2026-12-17: 반영 전 결정 사용자 확정 — 공용 운영 계정 `ssoo.admin`(LS ITC 소속), `test.id` 비활성화, 검증 전용 계정·조직 신설, 로그인 조직 자동 생성 중단 반영, 실제 계정 SQL은 GitLab 전용. 구현은 아직.
- 2026-12-11: 입력 양식·변환기·데모 비활성화 SQL과 격리 검증 기록. 실제 데이터 생성·반영은 양식 수신과 결정 후 진행.
- 2026-12-11: 오피스가 없는 PC용 텍스트판 양식(CSV 폴더)을 추가하고, 변환기가 폴더 입력을 받게 했다. 겸직 구분자로 `;`도 받는다.
  - 텍스트판은 같은 행의 엑셀과 파싱 결과가 같다(회귀 시험).
  - 커밋한 작성예시는 그대로 유효한 입력이다.
  - 인코딩·따옴표·파일 누락·버전 오류를 검사한다.
  - 시험은 8건 모두 통과했다.
- 2026-12-11: 양식 v3(`SSOO-ORG-ACCOUNT-3`)로 바꿨다. 조직에 "BMS 사업부 키", 계정에 "직책" 열을 추가했고, 소속 직책은 직위 대신 `ORG_DUTY`다. v2 입력도 받으며 BMS 매핑은 바꾸지 않는다. 시험 10건 통과.
- 2026-12-11: 양식 v2(`SSOO-ORG-ACCOUNT-2`)로 바꿨다.
  - 조직코드 열을 "조직 키"로 바꿨다. 영구 조직코드는 DB가 발급한다(기존 설계 준수).
  - 데모 조직 키는 거절한다. 조직 갱신·등록을 분리해 재실행 시 시퀀스를 소비하지 않게 했다.
  - 편집 위치를 `C:\dev\ssoo-org-accounts-input`으로 옮겼다.
