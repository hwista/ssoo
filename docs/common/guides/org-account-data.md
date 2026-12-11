# 실제 조직·계정 데이터 반영

> 기준일: 2026-12-11 · 대상: 플랫폼 관리자와 배포 담당자

데모 조직(SM·DEV·PM·ADMIN 등)과 데모 계정을 실제 조직도·직원 계정으로 바꾸는 절차다. 사용자 결정(2026-12-11): 실제 데이터를 넣는다. 데모는 삭제하지 않고 비활성화한다. 실제 계정이 담긴 데이터 SQL은 저장소에 커밋한다. 조직도는 입력 양식으로 받는다.

## 구성

| 파일 | 역할 |
|---|---|
| `packages/database/prisma/seeds/input/org-accounts-input-template.xlsx` | 입력 양식 `SSOO-ORG-ACCOUNT-1`. 시트는 안내·조직·직위·계정·작성예시(반영 안 함)이다. |
| `apps/server/scripts/org-accounts-seed.mjs` | 양식 검증 후 데이터 SQL 작성. 서버가 이미 쓰는 `xlsx`·`bcryptjs`만 사용 |
| `apps/server/scripts/org-accounts-seed.test.mjs` | 검증 규칙·SQL 형태 회귀 시험(`pnpm db:org-accounts:test`) |
| `packages/database/prisma/seeds/60_org_accounts.sql` | 작성한 실제 데이터 SQL(양식을 받은 뒤 생성·커밋) |
| `packages/database/prisma/seeds/61_demo_accounts_deactivate.sql` | 데모 계정 9개·데모 내부 조직 6개 비활성화 |

두 SQL은 기존 DB에 한 번 반영하는 데이터 정리용이다. 새 DB 구성(`apply_all_seeds.sql`, `pnpm db:seed`, db-init)에는 넣지 않는다. 이 경로는 데모 계정을 전제로 한 개발·검증 동선을 그대로 쓴다.

## 데이터 대응

- 조직: 양식의 조직코드를 영구 `org_code`와 `source_code`로 쓴다. `source_code` 기준으로 갱신하고, 상위 조직은 코드로 연결한다. `ORG-`로 시작하는 코드는 자동 발급 코드라 받지 않는다. 내부/외부는 상위 조직과 같아야 한다.
- 직위: 공통코드 `USER_POSITION`에 넣는다. 계정의 직위는 직위명으로 적고, 코드로 저장한다.
- 계정: 이메일(대소문자 무시)로 기존 사용자를 찾는다. 로그인ID·이름·연락처·사번·직위·공통 역할·사용 여부는 양식 값으로 맞춘다. 플랫폼 등록은 `active`(출처 `migration`)이다.
- 공통 역할 `관리자`는 `admin` 역할이다(`system.override`, 플랫폼 관리자). 플랫폼 관리자는 서비스 승인 없이 모든 서비스와 모든 활성 조직을 본다.
- 소속: 양식이 정본이다. 주 소속 1개(조직장 여부 포함)와 겸직을 맞춘다. 목록에 없는 기존 소속은 종료한다(`effective_to`).
- 서비스 권한: 서비스별 역할(조회자·사용자·매니저)을 각 소속 조직에 `approval` 승인으로 만든다. 그 밖에 이미 있던 승인은 비활성화한다. DB 제약상 서비스별 관리자 역할은 없다.
- 비밀번호: 쓰지 않는다. 새 로그인 계정에는 아무도 모르는 무작위 값의 bcrypt만 넣는다. 기존 계정의 비밀번호는 바꾸지 않는다.
  - 비밀번호 로그인: 관리자가 사용자 관리 수정 화면에서 초기 비밀번호를 정해 전달하고, 본인이 변경한다.
  - Microsoft 로그인: 연결은 현재 보류다([외부 연동](deferred-external-integrations.md)). 연결 뒤 본인이 가입 신청하면, 관리자 승인 때 같은 이메일의 이 계정에 연결된다(로그인 식별은 tenant+oid).

## 절차

1. 양식을 채운다. 머리글은 바꾸지 않는다. 채운 파일은 `output/private/` 등 저장소 밖에 둔다.
2. 검증: `pnpm db:org-accounts <채운 파일.xlsx>`. 행 단위 오류를 모두 출력하고, 오류가 있으면 SQL을 만들지 않는다.
3. 작성: `pnpm db:org-accounts <채운 파일.xlsx> --out packages/database/prisma/seeds/60_org_accounts.sql`
4. 격리 사본에서 먼저 반영한다: 개발 DB 읽기 전용 덤프 → 임시 PostgreSQL → 같은 SQL 2회 반영(2회째 이력 증가 0) → 서비스로 권한 확인. 그다음 실제 DB 반영 승인을 받는다.
5. 실제 반영: `docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U ssoo -d ssoo_dev < packages/database/prisma/seeds/60_org_accounts.sql`. 이어 `61_demo_accounts_deactivate.sql`을 같은 방식으로 반영한다.
6. 반영 후: 비밀번호 로그인 대상의 초기 비밀번호를 설정하고, 화면에서 소속·서비스·BMS 사업부를 확인한다.

SQL은 한 트랜잭션이다. 커밋 전에 다음을 확인하고, 하나라도 어긋나면 전부 되돌린다.

- 사용 가능한 플랫폼 관리자가 남는다.
- 목록의 활성 계정마다 활성 주 소속이 정확히 1개다.
- 사용 안 함 조직에 활성 구성원이 없다.

데모 비활성화도 커밋 전에 확인한다.

- 데모가 아닌 활성 계정이 데모 조직에 속해 있지 않다.
- 데모가 아닌 조직이 데모 조직 아래에 없다.
- 관리자가 남는다.

## 반영 전 결정이 필요한 항목

- 시스템 운영자: 데모 `admin` 계정과 `ADMIN` 조직은 비활성화 대상에서 빼 두었다. 운영자를 어떤 계정·소속으로 둘지 정한 뒤 처리한다. 플랫폼 관리자도 BMS에서는 주 소속 조직을 "내 사업부"로 쓴다.
- BMS 사업부: 현재 BMS 사업부는 주 소속 조직 자체다. 팀 소속 직원의 사업부는 팀이 된다(격리 검증에서 `kim.cs` → 예시1팀). 상위 사업부로 올려 볼지 정해야 한다.
- `test.id`: 관리 화면에서 만든 계정(개인 메일)이라 데모 목록에서 뺐다.
- 검증 스크립트: `verify:access-smoke`·`verify-access-dms`(기본 `viewer.han`)와 BMS 실행본 검증(`pm.kim`·`am.park`·`viewer.han`)은 데모 계정을 쓴다. 비활성화하면 다른 전용 계정을 지정해야 한다.
- 데모 조직 소유 업무 자료(BMS 계약 5·고객 2, 2026-12-11 기준)는 그대로 두며, 소유 조직이 비활성이면 보이지 않는다.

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

## Changelog

- 2026-12-11: 입력 양식·변환기·데모 비활성화 SQL과 격리 검증 기록. 실제 데이터 생성·반영은 양식 수신과 결정 후 진행.
