# Docker 및 Windows 공간 관리

> 최종 업데이트: 2026-12-30

## 실행 주체와 완료 기준

레포의 `scripts/storage/`가 정책과 실행 코드를 소유한다. 로컬 `docker:build/up`, `docker:local-test:build/up`, `docker:production:build/up`과 GitLab release job은 정리를 필수 실행한다. CI는 기존 호스트 잠금(`/tmp/ssoo-app-runtime.lock`)을 사용한다. 직접 실행한 Docker 명령과 다른 저장소에는 이 잠금이 자동 적용되지 않는다.

Docker 내부 공간과 Windows C: 여유 공간은 별도 측정한다. 캐시 삭제량을 C: 확보량으로 보고하지 않는다. 정리 실패/용량 미달은 명령 실패이며, 배포가 이미 검증·커밋됐다면 정리 실패만으로 배포 상태를 rollback/recovery-required로 바꾸지 않는다.

## 보존 정책

정본은 `scripts/storage/policy.json`이다.

| 대상 | 정책 |
|------|------|
| 정상 CI 배포·운영 호스트(`production` 프로필) | 현재 정상 배포 + 이전 정상 배포 3개(`previousSuccessfulReleases`) |
| 로컬 개발 PC(`local`, `local-test` 프로필) | 현재 배포만(`localPreviousSuccessfulReleases: 0`). 잘못되면 되돌리지 않고 고쳐서 다시 배포한다. 데이터 보호는 백업으로 한다: 관리형 `up`은 compose를 올리기 전(db-init이 DB를 바꾸기 전) 실행 중인 postgres를 `pg_dump -Fc`로 백업하고 `pg_restore --list`로 읽히는지 확인한다. 백업이 실패하거나 읽히지 않으면 배포하지 않는다. 위치는 `~/.local/state/ssoo/storage/<scope>/db-backups/`(`SSOO_DB_BACKUP_DIR`로 변경), 권한 600, 결과는 `latest-report.json`의 `databaseBackup`. 자동 삭제하지 않는다 |
| 미배포 prepared/built/rehearsed | 7일 이후 만료; 배포 시도 기록이 있으면 자동 만료 금지 |
| 검증된 rolled-back 배포 | 7일 이후 이미지 보호 해제 |
| 복구 중·상태 불명·중단된 배포 | 자동 만료 금지 |
| 수동 보호 | 배포 디렉터리의 `retain-images` 파일로 보호 |
| 컨테이너 참조 | 종료된 컨테이너도 포함해 이미지 보호 |
| 새 이미지 | 24시간 유예; 생성 시각 불명도 보호 |
| CI 검증 전용 이미지 (`app-ci-verify:<40자리 SHA>`) | 빌드 성공 후 verify 종료 시 해당 태그 정리; 다음 정리에서도 24시간 유예 제외. 컨테이너·보존 manifest 참조, 배포 태그 공유, 생성 시각 불명은 보호 |
| 빌드 캐시 | 24시간 미사용 캐시 대상으로 8GB 보존 기준의 prune; 강제적인 전체 사용량 상한은 아님 |
| 빌드 최소 여유 공간 | CI 검증 이미지 빌드 전 10GiB(`CI_VERIFY_MIN_FREE_KB`), 일반 빌드/계획 8GiB, 후속 target 3GiB |
| 배포 최소 여유 공간 | 이미 빌드·봉인한 이미지를 실행하므로 `deploymentMinimumFreeGiB`의 3GiB 사용(`CI_DEPLOY_MIN_FREE_KB`로 별도 지정). Docker root/container layer와 release 디렉터리 파일시스템을 백업 전·후 모두 검사 |
| staging 백업 예산 | DB 실제 크기 + DMS runtime 디렉터리 사용량 + 10% 여유(최소 256MiB) + 배포 최소 여유 공간. 백업 저장 파일시스템에서 사전 검사; 추정 실패·백업 후 공간 부족 시 DB 변경·앱 교체 전 중단 |
| Windows C: 목표 여유 공간 | 60GiB; 실제 확보량과 목표 충족 여부 기록 |

CI의 오래된 manifest는 감사 기록으로 유지하고 `retired.json`으로 이미지 보호만 해제한다. 만료된 pipeline은 재배포할 수 없으며 새 pipeline을 만들어야 한다. DB 스키마가 달라지면 이전 이미지 보존만으로 rollback을 보장하지 않는다.

로컬 Compose는 정상 실행 중인 7개 서비스 이미지(DB 초기화는 정상 종료)를 묶어 보호 태그를 만든다. 로컬 개발 PC는 다른 사람이 접속하지 않고 문제를 고쳐서 다시 배포하므로 현재 이미지 조합만 유지한다(2026-12-18 사용자 결정). 이전 조합과 등록된 웹 롤백 컨테이너는 다음 정리에서 만료된다. 로컬 기록은 이미지 보존용이며 CI의 환경·백업·복구 증거를 갖춘 release manifest를 대체하지 않는다. 동일 이미지 조합의 반복 실행은 중복 버전으로 세지 않는다.

정리는 SSOO의 관리 태그와 아래 절차로 명시 등록한 만료 웹 롤백 컨테이너만 삭제한다. 미등록 컨테이너·데이터 볼륨·백업·소스 checkout·검증 기록은 자동 삭제하지 않는다. 캐시는 현재 Docker builder의 공유 자원이므로 다른 프로젝트의 오래된 빌드 캐시도 회수될 수 있다. 기존 CI의 디스크 부족 시 비상 cache prune은 유지한다.

### 별도 로컬 교체 스크립트의 배포 보존 이력

2026-12-09 실제 적용에서는 5웹 교체·정상 복구 등록 뒤 같은 잠금 안에서 성공 이력 등록과 정리를 실행했다. 이력은 현재+이전 3개로 수렴했고, 컨테이너 35개/실행 19개를 유지한 채 이미지 수 54→47개와 이미지 사용량 22.27→18.56GB를 확인했다. 이는 Docker 내부 이미지 측정이며 Windows C: 반환량이 아니다. 실행 기록은 `output/checkpoints/ui-layer-resume-20261209/activation/`과 해당 `runtime-admission.json`에 보존한다.

`docker create/rename/start`로 교체한 배포도 정상 검증과 recovery enrollment 후 반드시 `pnpm storage:docker:record-release <receipt.json>`으로 같은 이력을 갱신한다. 2026-12-08 UI 교체 경로에는 이 단계가 없어 실제 배포와 보존 이력이 분리되어 있었다. 이미지 이름·생성일로 과거 컨테이너를 추정해 삭제하지 않는다.

receipt는 `schemaVersion: 1`, `status: "verified"`, 실제 `engine`, `project`, `profile`, `releaseId`와 `services`를 가진다. `services`는 `server`, `db-init`, `admin`, `bms`, `pms`, `dms`, `sns` 전부의 `current: {id, image}`, `previous: {id, image}`를 기록한다. 그대로 유지한 서버·초기화 서비스는 두 식별자를 동일하게 쓴다. 교체 스크립트가 소유하는 폐기 가능한 웹 롤백만 `rollback: {name, tags}`를 추가한다. 이름은 `<project>-<service>-before-<releaseId>`, 태그는 `<project>-<service>:before-<releaseId>` 또는 해당 이미지의 `<project>-release-<build-id>-<service>:latest`로 한정한다. 현재 canonical `latest`나 다른 프로젝트 태그는 허용하지 않는다.

등록은 현재 7개 서비스의 ID·이미지·Compose 소유자·정상 상태와 직전 컨테이너를 실측 대조한다. 자동 정리에 등록할 웹 롤백은 중지 상태, 마운트·선언된 볼륨 없음, `docker diff` 변경 없음이어야 한다. 원래 서버·초기화 서비스나 데이터를 가진 컨테이너는 이 자동 정리에 포함할 수 없다. 환경값은 이력에 기록하지 않고 설정 지문만 보관한다.

등록 자체는 삭제하지 않으며 직전 조합과 현재 조합을 기존 이력에 넣는다. 동일 조합의 재등록은 새 버전으로 세지 않는다. 이후 기존 `storage:docker:cleanup` 또는 관리형 빌드/배포의 정리가 프로필의 보관 개수(로컬은 현재만, 운영 호스트는 현재+이전 3개) 밖으로 밀린 조합을 만료시킨다. 삭제 전에 이력을 `retired/<id>.json`에 보관하고 등록된 컨테이너의 ID·이름·이미지·소유자·설정 지문·중지 상태·마운트·파일 변경을 다시 확인한다. 변경이 있으면 실패하고 보존한다. Docker 엔진 재시작 후 설정하지 않은 `HostConfig.Dns`·`DnsOptions`·`DnsSearch`가 `null`↔`[]`로 바뀌어 보고되는 표현 차이만 같은 설정으로 인정한다(2026-12-10 재부팅 후 실측). DNS 값이 생기거나 키가 사라지는 경우와 다른 필드 변경은 계속 실패·보존한다. `docker container rm`에 force/volume 옵션을 사용하지 않으며, 미등록 컨테이너가 참조하는 이미지는 계속 보호한다. 등록한 구 빌드 태그와 롤백 별칭도 이미지 ID를 대조한 뒤 만료시켜 별칭 때문에 이미지가 계속 남는 것을 막는다.

이미 런타임 잠금을 소유한 교체 스크립트는 동일 잠금 범위에서 `node scripts/storage/docker-job.mjs local record-release <receipt.json>`과 후속 `cleanup`을 호출한다. shell wrapper로 잠금을 중복 획득하지 않는다. 검증 실패·롤백 중에는 성공 이력을 등록하지 않는다. 배포가 정상 완료된 뒤의 정리 실패는 별도 유지보수 실패로 보고하고 정상 배포를 되돌리는 이유로 사용하지 않는다. 기존 미등록 롤백을 정리 대상으로 편입하려면 실제 직전 배포와 정확한 식별자를 먼저 대조한다.

## Docker 사용

```bash
pnpm storage:docker:status
pnpm storage:docker:cleanup
pnpm docker:build
pnpm docker:up
pnpm docker:production:up
```

로컬 보고서는 `~/.local/state/ssoo/storage/<엔진·프로젝트·프로필 해시>/latest-report.json`에 기록한다. `SSOO_STORAGE_STATE_DIR`로 기본 디렉터리를 바꿀 수 있다. 모든 명령은 정상 동작 검증 이후에만 새 이미지 조합을 성공 이력으로 등록한다. `up`은 Compose healthcheck를 기다리며 전체 서비스 검증이 실패하면 성공 이력으로 등록하지 않는다.

CI는 verify/plan 준비, build 완료, deploy 성공 후 정리를 수행한다. release 디렉터리에 `storage-before.txt`, `storage-after.txt`, `storage-status.json`, `retention-decision.json`을 남긴다. 실제 운영 CI에 적용하려면 변경 코드를 해당 원격 브랜치에 반영해야 한다. 로컬 파일 수정만으로 원격 runner가 바뀌지는 않는다.

검증 이미지 빌드가 성공하면 같은 호스트 잠금을 유지한 채 EXIT trap으로 해당 SHA의 검증 태그를 정리한다. 검증 실패와 INT/TERM 종료에도 정리를 시도하고 원래 실패 코드를 유지한다. 검증 성공 뒤 정리만 실패해도 job은 실패한다. 강제 삭제는 하지 않으며, 강제 종료 등으로 남은 이미지는 다음 verify/plan 준비의 정리에서 회수한다. 이미지 태그 삭제 후에도 공유 레이어·빌드 캐시는 남을 수 있으므로 후속 공간 검사와 기존 비상 캐시 정리를 유지한다.

2026-10-26 pipeline #212는 `43872fa6`의 24시간 유예가 직전에 생성한 검증 이미지에도 적용되면서 plan의 8GiB 공간 검사에서 중단됐다(제공된 로그: `free_kb=5411704`, `required_kb=8388608`). 수정 코드를 반영한 새 pipeline으로 verify 종료 정리, plan의 실제 여유 공간과 후속 배포 결과를 확인한다. 기존 #212를 단순 재시도하면 이전 SHA의 정책이 다시 실행된다.

후속 pipeline #213(`0618ad1f`)은 verify·plan·build·db_check가 성공했지만 deploy job #524가 `free_kb=4749308`에서 빌드용 8GiB 검사에 걸렸다. 배포는 새 이미지를 빌드하지 않으므로 별도 3GiB reserve로 분리하고, staging 백업은 위 예산을 별도로 확보한다. 백업 크기는 추정치이며 동시 쓰기까지 보장하지 않으므로 백업 직후 Docker·release 저장소를 다시 검사한다. 백업 실패나 사후 검사 실패에서는 DB와 앱을 변경하지 않는다. `CI_BUILD_MIN_FREE_KB`를 낮추어 배포를 통과시키지 않는다.

2026-10-26 통합 기준은 GitLab `development`의 `1cff17d1`이다. 원격에서 제거한 advisory `ai_review` 작업과 `jq` 설치를 되살리지 않으며, 검증 이미지의 10GiB 사전 공간 검사와 실측 로그를 유지한다. 이 기준의 기존 원격 pipeline #204는 2026-10-08 배포까지 성공했다. 새 자동 정리가 포함된 원격 pipeline 성공 증거와는 구분한다.

## Windows 예약 작업 설치

Windows PowerShell에서 실행한다. 관리자 권한이 필요한 압축 작업은 설치 시 UAC 승인이 필요하다.

```powershell
& '\\wsl.localhost\Ubuntu\home\a0122024330\src\ssoo\scripts\storage\windows\install.ps1' -Elevate
```

설치 시 현재 Windows 사용자의 WSL 등록 정보와 Docker 기본 디스크 위치에서 C:의 VHDX를 탐색한다. 등록된 경로를 `%LOCALAPPDATA%\SSOO\Storage\config.json`에 기록하고 스크립트를 같은 Windows 디렉터리에 복사한다. WSL을 종료해도 Windows 작업이 계속 실행되며, 레포 변경 후에는 설치 명령을 다시 실행해 복사본을 갱신한다. 디스크 이동/새 배포판 추가 시 경로를 재검토해 재설치한다.

| 작업 | 실행 조건 |
|------|----------|
| `SSOO-Storage-Check` | 매일 12:00 및 로그인, 실제 C: 여유 공간 점검 |
| `SSOO-Storage-Reclaim` | 일요일 04:00부터 해당 주 작업이 미완료이면 실행 가능. 매일 04:00부터 한 시간 간격 및 로그인 시 조건 재확인 |

PC가 꺼져서 놓친 작업은 `StartWhenAvailable`로 다음 실행 기회에 재시도한다. PC를 깨우지 않으며 배터리 실행 제한을 유지한다. 해당 사용자 로그인 상태에서 실행하며, 스크립트가 최근 입력 60분 경과를 확인한다. Windows 스케줄러의 별도 CPU/디스크 유휴 판정으로 스크립트 자체가 한 번도 실행되지 않는 상황을 피하도록 `RunOnlyIfIdle`은 사용하지 않는다. 조건 재확인은 압축 실행을 의미하지 않으며 빌드·배포 잠금, 활성 빌드, 복구 marker 검사와 종료 직전 입력 재검사는 유지한다. C:가 목표 여유 공간 이상이면 압축을 생략한다. 압축 후 서비스 복원이 성공한 다음에만 주간 완료를 기록한다. 실패·보류는 주간 완료로 기록하지 않는다.

사용자 승인된 유지보수는 Docker와 WSL의 정상 종료를 포함한다. 모든 실행 중 배포판에서 빌드·배포 잠금과 알려진 빌드 프로세스를 확인하고, Windows 빌드 프로세스도 확인한다. 실행 컨테이너 ID와 배포판 목록을 먼저 저장하고, 일반 WSL 파일시스템 trim → 컨테이너 정상 종료 → Docker Desktop 종료 → WSL 종료 → 등록 VHDX 압축 → 배포판·Docker·기존 컨테이너 재시작 순서로 실행한다. trim은 로그인 셸의 PATH에 의존하지 않도록 `/usr/sbin/fstrim` 절대 경로를 사용한다. Docker는 다른 프로젝트 컨테이너도 포함하므로 유지보수 동안 모두 중단된다. 배포판 재시작은 기존 터미널/편집기 프로세스를 복원한다는 의미가 아니다.

Windows의 `maintenance.json`은 WSL 종료 이후에도 남아 새 SSOO 빌드·배포를 차단한다. 관리 명령 외의 원격 빌드나 다른 프로그램의 모든 작업을 판별할 수는 없다. 잠금 획득 실패, 새 배포판 발견, 사용자의 입력 재개 시 종료 전에 보류한다. 압축 시작 이후에는 중간 종료 대신 복원을 마친다.

압축은 Windows `CompactVirtualDisk` API의 오류 코드를 확인한다. 파일이 다시 사용 중이면 실패하며, `finally`에서 재시작을 시도한다. 실패 시 `recovery.json`을 남기고 다음 유지보수에서 복원을 우선한다. 복원되지 않은 marker를 임의 삭제하지 않는다.

```powershell
$root = Join-Path $env:LOCALAPPDATA 'SSOO\Storage'
& "$root\maintain.ps1" -Mode Check
& "$root\maintain.ps1" -Mode Reclaim -DryRun
& "$root\maintain.ps1" -Mode Recover
Get-ScheduledTask -TaskName 'SSOO-Storage-*'
```

보고서는 같은 디렉터리의 `latest-Check.json`, `latest-Reclaim.json`, `reports/`에 남는다. 실제 C: 전후 bytes, reclaimedBytes, targetMet, 보류/실패 사유를 기록한다. 보고서만 30일 후 정리한다. `compacted`여도 삭제 가능한 블록이 부족하면 목표 여유 공간에 도달하지 않을 수 있으므로 `targetMet`을 함께 확인한다.

## 검증

로컬 서버의 제한된 자동 복구·중지·재등록과 재부팅 검증은 아래「로컬 서버 기동 준비와 제한된 자동 복구」절을 따른다.

`pnpm verify:storage`, `pnpm verify:gitlab-pipeline`, `pnpm codex:preflight`, `pnpm codex:platform-guard`를 실행한다. Windows에서는 `automation/tests/storage/windows.test.ps1`로 일정/경로/native 오류 처리를 검증한다. 실제 시스템 종료·압축·복원 검증은 유지보수 시간에 수행하고 생성된 보고서와 복원된 서비스 상태를 확인한다. DryRun이나 단위 테스트를 실제 C: 반환 성공 증거로 취급하지 않는다.

공식 근거: [Docker 캐시 GC](https://docs.docker.com/build/cache/garbage-collection/), [Docker Desktop CLI](https://docs.docker.com/desktop/features/desktop-cli/), [Windows CompactVirtualDisk](https://learn.microsoft.com/en-us/windows/win32/api/virtdisk/nf-virtdisk-compactvirtualdisk).

## Changelog

| 날짜 | 변경 내용 |
|------|----------|
| 2026-12-18 | 로컬 개발 PC는 이전 배포를 보관하지 않도록 `localPreviousSuccessfulReleases: 0`을 추가(원격 CI·운영 호스트는 이전 3개 유지). 같은 날 Docker 전용 압축으로 C: 17.7→40GB(빌드 캐시 22.24GB 정리, 디스크 파일 64.6→41.2GB, 복원 정상). 이어서 두 번째 Docker 전용 압축과 Ubuntu VHD 압축(C: 51.30→112.72GiB)을 실행. 복원 대조의 DNS 표기(`null`/`[]`) 오탐을 고치려고 비교 코드를 `scripts/storage/windows/runtime-read.py`로 옮김 |
| 2026-12-17 | BMS 조직 범위 반영 전·후 두 차례 Docker 전용 압축 결과와 압축 후 서버 인증서 bind 복원 실패·Recover 기록 |
| 2026-12-09 | 별도 로컬 교체 경로의 검증된 배포 등록과 명시 소유한 만료 웹 롤백·별칭 정리를 공용 보존 이력에 연결. 실제 데이터·미등록 컨테이너는 보호 |
| 2026-12-07 | 예약 압축 조건을 매시간 재확인하도록 수정하고 trim 절대 경로 및 복원 후 완료 기록을 적용. 설치본 갱신·실제 압축 결과는 별도 실행 증거로 확인 |
| 2026-12-02 | 통합 QA 이미지 생성 후 C: 사후 검사 실패를 보존하고, 승인된 구 웹 QA44개·미사용 캐시 정리 및 Docker 전용 압축·51개 컨테이너 복구 기록 |
| 2026-11-26 | 공용 UX 검수 중 C: 부족 복구, 59개 컨테이너 보존과 QA API 기동 순서 실패·복구 기록 |
| 2026-11-18 | 승인된 Docker 전용 압축으로 약10.62GiB 실제 반환 및23개 컨테이너 상태 복구 확인 |
| 2026-11-17 | WSL 선행 복원, 로컬 readiness 예약 점검과 동일 이미지의 일회성 마운트 복구, no-build 충돌 보완 및 실패주입 검증 추가 |
| 2026-10-26 | #524 배포 공간 검사 수정: 빌드 8GiB와 배포 3GiB를 분리하고 staging 백업 크기 예산 및 백업 전후 Docker/release 파일시스템 검사를 추가 |
| 2026-10-26 | #212 공간 부족 회귀 수정: verify 종료 정리와 잔여 검증 전용 이미지의 24시간 유예 제외, 컨테이너·복구·배포 이미지 보호 및 실패 코드 회귀 테스트 추가 |
| 2026-10-26 | 로컬·CI 필수 Docker 정리, 배포 묶음 보존·만료, Windows 유휴 유지보수와 놓친 일정 재시도 추가 |
| 2026-10-26 | 최신 GitLab의 AI 리뷰 작업 제거와 검증 이미지 10GiB 검사 위에 자동 정리 변경 통합 |


## 2026-12-18 Docker 두 번째 압축·Ubuntu VHD 압축과 복원 대조 오탐

- 두 번째 Docker 전용 압축(기존 예약 작업 `SSOO-Storage-GridUxReclaim-20261112`): 빌드 캐시 545.8MB를 정리했다(Docker 내부 수치). Docker 데이터 VHDX는 41,611,689,984 → 26,638,024,704bytes가 되었다. C: 여유는 42,002,087,936 → 56,925,982,720bytes(39.12 → 53.02GiB)다. 21개 컨테이너 차이 0, health 6개 200, marker는 정리됐다. 근거: `output/checkpoints/space-reclaim-20261218-b/`.
- Ubuntu `ext4.vhdx` 압축(사용자 지시 "니가 지금 해"): 2026-12-07 실행 도구를 고쳐 Ubuntu 디스크만 압축했다. 순서는 Docker·WSL 정상 종료 → `fstrim` → 압축 → 복원이다. 파일·이미지·컨테이너·볼륨은 지우지 않았다. sparse VHD는 켜지 않았다. WSL 2.6은 `--allow-unsafe`가 필요하고 손상 위험이 있기 때문이다.
  - 1차 시도는 확인 단계에서 멈췄고 바뀐 것은 없다. 원인은 직접 쓴 `authorization.json`의 한국어(BOM 없는 UTF-8)를 Windows PowerShell 5.1이 ANSI로 읽어 JSON이 깨진 것이다. 이후 승인 파일은 ASCII 이스케이프로만 쓴다.
  - 2차 시도: VHDX 204,132,581,376 → 142,202,634,240bytes, C: 여유 55,083,479,040 → 121,027,223,552bytes(51.30 → 112.72GiB, 실제 반환 61.41GiB). 목표 60GiB를 충족했다.
  - 복원 단계에서 `docker start`가 실패해 `ssoo-server`만 꺼진 채 남았다. 서버 로그에는 재시작 직후 `postgres:5432` 연결 실패가 있다. 결과는 `phase: failed`로 남겼다. 사용자 승인 뒤 같은 실행분의 `-Mode Recover`(관리자)로 컨테이너를 복원했다. 소스 8,857개, 자산 바이트, health 6개가 일치했다.
  - Recover 검증은 다른 프로젝트 컨테이너 2개(`bud-d-api-1`·`bud-d-web-1`)의 설정 해시 차이로 실패했다. 원인은 Docker 엔진이 재시작 때 기존 컨테이너 설정을 복원하면서 미설정 `HostConfig.Dns`·`DnsOptions`·`DnsSearch`를 `null`에서 `[]`로 다시 쓴 것이다. 세 필드만 되돌리면 압축 전 해시와 정확히 같다. 해당 프로젝트 쪽도 설정 변경·재생성이 없었다고 확인했다. 같은 현상은 2026-12-10 롤백 만료 대조(`scripts/storage/local-release.mjs`)에서 이미 처리했다.
  - 남은 `maintenance.json`·`recovery.json`은 13:23 정기 `SSOO-Storage-Reclaim`이 복원 우선 경로로 실행·healthy 상태를 확인한 뒤 `recovered`로 지웠다. 13:33 런타임 점검은 6개 모두 `ready`였다. 실패 보고는 고치지 않고 보존했다.
  - 근거: `output/checkpoints/ubuntu-reclaim-20261218{,-b}/`, `output/checkpoints/ubuntu-reclaim-20261218-b/evidence/`.
- 재발 방지: Ubuntu 압축의 복원 대조 코드를 실행 폴더 사본에서 `scripts/storage/windows/runtime-read.py`로 옮겼다. 다음 실행은 `maintenance-lease.sh`·`native.cs`와 같이 이 파일을 실행 폴더로 복사해 봉인한다.
  - 정확한 설정 해시(`configSha256`)는 그대로 둔다. 미설정 DNS 세 필드를 `null`/`[]`로 바꾼 동등 해시(`configSha256Equivalents`)만 같은 설정으로 인정한다. 이전 실행의 기준 파일도 그대로 비교할 수 있다.
  - DNS 서버 추가, DNS 키 삭제, 다른 필드의 `null`→`[]`, 환경변수 변경은 계속 실패한다(`automation/tests/storage/runtime-read.test.mjs`, `pnpm verify:storage`).
  - 위 12-18 기준과 현재 상태를 비교하면 이전 사본은 실패하고 새 모듈은 통과한다.

## 2026-12-17 BMS 조직 범위 반영 전·후 공간 반환

사용자 지시("c드라이브의 실제 용량을 확보")에 따라 Ubuntu를 유지한 채 Docker 전용 압축을 두 번 실행했다. 두 번 모두 기존 관리자 예약 작업 `SSOO-Storage-GridUxReclaim-20261112`를 썼다. Ubuntu 디스크(`ext4.vhdx` 약 193GB, sparse 아님)는 압축하려면 WSL을 종료해야 하고 12-07 시도가 실패했으므로 이번에는 다루지 않았다.

- 반영 전: 사용하지 않는 빌드 캐시 31.83GB를 정리했다(Docker 내부 수치). 이어서 압축해 VHDX가 75.20 → 43.05GB가 되었고, C: 여유는 21,852,049,408 → 51,066,396,672bytes(20.35 → 47.56GiB)가 되었다.
  - 예약 작업의 복원 단계에서 `ssoo-server`만 시작에 실패해 `recovery-required`가 남았다. 원인은 Docker 재시작 직후 Ubuntu 파일 bind(`/run/secrets/ssoo_tls_ca`)가 아직 없던 것이다.
  - 잠시 뒤 같은 bind가 정상임을 확인하고 공식 `maintain.ps1 -Mode Recover`로 `recovered`를 받았다. marker는 자동으로 지워졌다.
  - 압축 전 기준과 비교해 37개 컨테이너의 ID·이미지·실행 상태 차이가 0이었고, 6개 health가 200이었다.
- 반영 후: 빌드가 만든 캐시 16.78GB를 정리하고 다시 압축했다. VHDX는 59.42 → 45.89GB가 되었고, C: 여유는 25,945,841,664 → 38,950,305,792bytes(24.16 → 36.27GiB, 실제 반환 13,004,464,128bytes)가 되었다. 이번에는 복원까지 자동으로 끝났다(`runtimeRestored=true`). 35개 컨테이너 차이 0, health 6개 200.
- 목표 60GiB에는 못 미친다(`targetMet=false`).
  - 남은 큰 항목은 Ubuntu VHDX 안의 이전 동결 빌드 사본(`output/private/*/build-context`, 각 5~8GB)과 Postgres의 이전 QA 데이터베이스들이다.
  - 둘 다 지워도 Ubuntu 압축이나 다음 Docker 압축 없이는 C:로 돌아오지 않는다. 삭제는 사용자 확인 대상이다.
- 근거: `output/checkpoints/space-reclaim-20261217/`(`result.json`, `recover.log`, `verified.json`), `output/checkpoints/space-reclaim-20261217-post/`(`result.json`, `verified.json`).

## 2026-12-07 재부팅 복구와 공간 반환 결과

재부팅 후 devmux의 이전 작업 세션을 복원하고 현재 대화를 `dev:1.1`의 실행 소유자로 전환했다. 첫 정리에서는 미참조 QA 이미지, 데이터·마운트가 없고 writable layer 변경도 없는 종료 웹 QA 컨테이너, 사용하지 않는 Windows 설치 다운로드 캐시를 개별 대조하여 정리했다. Docker 전용 압축 두 번을 포함한 해당 구간의 C: 여유 공간은 9.89GiB에서 24.41GiB로 증가했다. 데이터가 있는 QA API 컨테이너, 현재·복구용 이미지, 볼륨, 소스와 첨부파일은 보존했다.

추가로 재생성 가능한 Turbo·npm·pnpm 캐시 9,632개(논리 크기 21,108,945,450bytes)를 정리했다. Linux 내부 사용량은 약 86GiB에서 66GiB로 줄었지만, 이것을 Windows 반환량으로 계산하지 않는다. 이어진 정확한 Ubuntu VHD 압축 시도는 Ubuntu 종료 후 디스크 독점 열기에서 실패하여 `CompactVirtualDisk`를 호출하지 않았다. 해당 시도의 C: 전후 값은 26,370,224,128 → 26,332,172,288bytes이며 추가 공간 반환 성공으로 기록하지 않는다. 압축은 반복 실행하지 않았다.

실패 후 기존 69개 컨테이너의 ID·이미지·설정·볼륨과 19개 실행 상태를 대조하고, 소스 8,659개·서버 마운트 파일·첨부파일 및 서버와 5개 웹 앱의 응답/readiness를 검증했다. 현재 대화와 나머지 유휴 작업 세션도 복원했다. DB 검증은 readiness이며 전체 데이터 무결성 검증을 뜻하지 않는다. 실행 증거는 `output/checkpoints/space-max-recovery-20261207/post-restore/`와 Windows `SSOO\Storage\ubuntu-reclaim-20261207-max`에 보존한다.

등록된 Reclaim 작업에 실제 실행 이력이 없음을 확인해 위의 매시간 조건 재확인, trim 절대 경로, 복원 후 완료 기록을 설치본까지 적용했다. 설치본 해시와 배터리·깨우기 제한을 확인했고 Check는 `below-target`, Reclaim DryRun은 `deferred-user-active`였다. 예약 등록과 DryRun 통과는 실제 자동 압축 성공 증거가 아니다. Ubuntu 디스크 독점 접근 실패의 원인과 실제 C: 추가 반환은 아직 해결되지 않았다.

## 2026-11-09 자동 점검 진입 오류와 수동 공간 반환

예약 작업의 `powershell.exe -File` 실행에서 매개변수 기본값의 `$PSScriptRoot`가 비어 `Join-Path`가 실패했다. `-Command`에서 스크립트를 호출하는 기존 점검은 이 오류를 드러내지 못했다. 설정 경로 초기화를 스크립트 본문으로 옮기고 실제 `-File` 자식 프로세스 회귀 검사를 추가했다. 설치된 복사본도 갱신했고 예약 Check 작업의 종료 코드 0을 확인했다.

Docker 캐시 삭제와 C: 용량 반환은 별도 단계다. 2026-11-09 미사용 캐시 6.659GB를 삭제했지만 C: 여유 공간은 즉시 늘지 않았다. VHDX의 실제 크기와 C: 전후 값을 함께 확인해야 한다.

이번 수동 유지보수는 별도 실행 기록으로 보존한다. Docker 종료 시 WSL에서 연결된 Windows 프로세스가 함께 끊겨 Windows 예약 작업으로 복원 기록을 인계했다. 운영 중인 WSL에서 직접 호출한 PowerShell 프로세스가 Docker 종료 후에도 유지된다고 가정하지 않는다. 실제 데이터 VHDX의 독점 접근 가능 여부를 검사하고, 다른 디스크의 잠금은 강제로 해제하지 않는다. 컨테이너 ID·이미지·실행/정상 상태를 확인한 뒤 복원 완료를 판정한다.

자동 Reclaim의 유휴 조건과 실제 실행 이력도 구분한다. 예약 등록·DryRun 통과만으로 압축 완료를 보고하지 않는다. `latest-DockerReclaim.json`의 `runtimeRestored`, `reclaimedBytes`, `targetMet`과 현재 C: 값을 확인한다.

수동 정리에서 현재·이전 정상 배포와 모든 컨테이너의 참조를 제외한 10월 초 수동 태그 28개(서로 다른 이미지 20개)를 삭제했다. 추가 캐시 정리는 12.31GB를 회수했다. 이 예전 태그는 현행 관리형 배포의 자동 보존 목록 밖에 남아 있던 자료다. 볼륨·업무 데이터·다른 프로젝트 이미지는 삭제하지 않았다.

두 번째 압축은 Windows의 독립 예약 작업에서 Docker 데이터 VHDX만 대상으로 실행했다. 2026-11-09 09:14 완료 보고의 실제 C: 여유 공간은 35,375,427,584 bytes(32.9GiB), 이 실행의 반환량은 26,939,027,456 bytes다. 컨테이너 23개의 이미지와 실행 상태를 대조했고 기존 실행 20개를 복원했다. `status=compacted`, `runtimeRestored=true`이며 빌드 기준 8GiB를 충족했다. 유지보수 목표 60GiB에는 미달하므로 `targetMet=false`를 그대로 남긴다. 이는 수동 반환의 증거이며 유휴 자동 Reclaim의 실제 성공으로 확대하지 않는다. 이후 최종 앱 빌드·재배포까지 마친 실측 여유 공간은 29,209,538,560 bytes(27.2GiB)다.

증거: `output/playwright/admin-boundaries-20261106/storage-final-reclaim.json`, `storage-container-baseline.json`, `legacy-image-plan.json`, `legacy-image-cleanup.json`. Windows 테스트와 실제 예약 Check 성공은 확인했지만, 전체 WSL을 종료하는 주간 자동 압축은 이번 작업 중 실행하지 않았다.

캐시를 비운 뒤 재배포에서는 별도로 대형 런타임 패키지 다운로드가 60초 제한에 걸렸다. `pnpm-workspace.yaml`의 `fetchTimeout`을 600000ms, `networkConcurrency`를 8로 설정해 캐시 재구축 시 반복 중단을 줄인다. pnpm 11에서는 전체 요청 시간이 제한 대상이다([pnpm 요청 설정](https://pnpm.io/settings/network#fetchtimeout)). lockfile, 무결성·TLS 검사와 공급망 정책은 유지한다.

## 2026-11-10 설치 다운로드 캐시 정리

사용자 승인 후 Visual Studio의 다운로드 캐시를 정리했다. `setup.exe modify --nocache --quiet --norestart --noUpdateInstaller`는 종료 코드 0이었지만 기존 캐시가 대부분 남아 있어 실제 파일과 C: 공간을 별도로 확인했다. [Microsoft 캐시 정책](https://learn.microsoft.com/en-us/visualstudio/install/disable-or-move-the-package-cache)에 따라 삭제한 다운로드 패키지는 이후 수정·복구 시 다시 받아야 한다.

설치 관리자 메타데이터에서 내려받은 압축 파일을 선별했다. 경로·파일명·크기가 일치한 압축 파일 111개와 단일 VSIX 다운로드 항목에 대응하는 정규화된 `payload.vsix` 1,105개를 정리했다. 설치 정보 디렉터리, 실제 프로그램, MSI/EXE 파일, 프로젝트와 활성 가상 디스크는 대상에서 제외했다. Community 18.8.12023.21, Build Tools 17.14.37516.0, SSMS 22.8.12023.21의 버전과 complete/launchable 상태를 전후 확인했다.

삭제한 캐시는 총 8,121,336,669 bytes(약 7.56GiB)다. 실제 C: 여유 공간은 첫 삭제 직전 5,298,946,048 bytes에서 정리 후 13,421,809,664 bytes(약 12.50GiB)로 늘었다. 이는 해당 시점 실측이며 후속 빌드 중에도 다시 측정한다. 증거는 `output/playwright/platform-grid-20261110/storage/{summary.json,cache-archives-receipt.json,cache-vsix-receipt.json}`에 보존했다. 기존 자동 정리 정책의 범위나 빌드 최소 공간 기준은 바꾸지 않았다.

후속 5앱 빌드로 공간이 다시 줄어 같은 다운로드 캐시의 MSI/EXE 160개와 설치 관리자가 정규화한 MSI 98개를 추가 정리했다. MSI는 `C:\ProgramData\Microsoft\VisualStudio\Packages` 아래 다운로드 메타데이터에 대응하는 파일만 대상으로 삼았으며, `C:\Windows\Installer`와 실제 설치 디렉터리는 보존했다. Visual Studio 다운로드 캐시 정리 합계는 1,474개/10,470,917,597 bytes다. 별도로 8시간 이상 갱신되지 않은 브라우저 HTTP 캐시와 진단 파일 2,047개/767,196,200 bytes를 정리했다. 조회 후 변경된 파일 등 56개는 건너뛰었다. 쿠키·로그인 데이터·프로젝트·실행 중인 가상 디스크는 포함하지 않는다.

전체 삭제량은 11,238,113,797 bytes(약 10.47GiB), 마지막 정리 직후 실제 C: 여유 공간은 9,170,575,360 bytes(약 8.54GiB)다. 동시에 빌드가 진행됐으므로 삭제량과 최종 순증가량을 혼동하지 않는다. 추가 증거는 `storage/summary-final.json`, `cache-installers-receipt.json`, `cache-normalized-msi-receipt.json`, `disposable-cache-receipt.json`이다.

## Windows 호출 장애 시 조회

2026-11-10 WSL의 Windows 실행 연결이 `UtilAcceptVsock ... 110`으로 실패해 정상 앱 배포 후에도 저장 공간 검사가 실패했다. 유지보수 중 차단과 최소 8GiB 검사를 유지하면서 파일시스템 조회를 대체 경로로 추가했다. 기본 PowerShell 경로는 그대로 사용한다.

운영자가 `SSOO_WINDOWS_STORAGE_DIR`에 설치된 `/mnt/c/Users/<사용자>/AppData/Local/SSOO/Storage`를 명시한 경우에만 호출 실패 후 대체 조회한다. 실제 C: 드라이브의 drvfs 마운트, 정확한 설치 경로와 realpath, 일반 파일인 설정·스크립트를 확인한다. `maintenance.json`은 ENOENT만 부재로 인정하고, 존재·접근 오류·경로 불일치는 차단한다. PowerShell이 유지보수 중을 나타내는 종료 코드 75를 반환하면 대체하지 않는다. 성공 응답의 잘못된 용량 값도 통과시키지 않는다.

용량은 확인된 C: 마운트의 사용 가능 블록으로 계산하고 기존 일반 빌드 기준 8GiB와 비교한다. lock 전·후 유지보수 검사를 유지한다. `pnpm run verify:storage`는 마운트·표시 파일·접근 실패·용량 경계와 shell 분기를 포함한 27개 검사를 통과했다. 이 보완은 디스크 압축이나 자동 정리 성공을 의미하지 않는다.

## 2026-11-10 Docker 공간 반환과 복원

미사용 빌드 캐시 11.34GB를 정리했지만 Docker 내부의 공간 반환만으로 C: 여유 공간은 늘지 않았다. 첫 Docker 전용 압축은 반환량이 작았고 재시작 중 디스크 공유 오류가 발생했다. Docker 전용 배포판의 연결을 해제하고 공식 Desktop 정지·재시작 및 `Recover` 절차로 복원했다. 실패 보고는 `storage/docker-reclaim-first.json`에 보존했다.

이후 Docker 데이터 파일시스템의 TRIM을 실행했다. 도구가 출력한 835.9GiB는 가상 디스크의 비사용 범위이며 실제 C: 반환량이 아니다. 사용자의 대기 지시에 따라 다른 프로젝트의 연속 빌드가 끝난 것을 확인한 뒤 두 번째 압축을 실행했다. 실행 직전에도 활성 Docker 빌드를 검사했고 Ubuntu 전체나 다른 WSL 배포판은 종료하지 않았다. Docker 데이터 VHDX 하나의 독점 접근을 확인한 뒤 압축했다.

2026-11-10 16:20:59 완료 보고에서 C: 여유 공간은 5,601,374,208 → 14,017,916,928 bytes(약 5.22→13.06GiB), 순반환량은 8,416,542,720 bytes였다. `status=compacted`, `runtimeRestored=true`를 확인했다. 일반 빌드 기준 8GiB는 충족했지만 유지보수 목표 60GiB에는 미달하여 `targetMet=false`를 보존한다. 이는 수동 유지보수의 결과이며 자동 예약 작업의 성공 증거로 확대하지 않는다.

23개 컨테이너의 이전 실행·정상 상태를 대조해 복원을 확인했다. SSOO 컨테이너는 ID·이미지도 일치했다. 다른 프로젝트의 BUDD 웹/API 두 컨테이너는 해당 프로젝트 작업으로 교체된 상태여서 이전 이미지로 되돌리지 않았다. 증거는 `output/playwright/platform-grid-20261110/storage/{docker-reclaim-second.json,docker-reclaim-baseline-second.json,runtime-restored-second.json}`이다. 후속 앱 빌드는 이 시점의 여유 공간을 사용하므로 최종 배포 후 용량을 다시 기록한다.

후속 앱 검수 중 다른 프로젝트의 연속 빌드가 함께 진행되어 C:가 다시 기준 아래로 감소했다. Admin 앱 자체는 Healthy였으나 관리형 명령의 후처리 공간 검사에서 실패하여 다음 앱 배포를 중단했다. 다른 빌드 종료를 기다린 뒤 미사용 캐시 11.32GB를 추가 정리하고 TRIM·세 번째 Docker 전용 압축을 수행했다.

세 번째 압축은 성공했지만 Docker 재시작의 WSL integration 오류로 자동 복원 단계가 실패했다. 실패 보고는 수정하지 않고 보존했다. 공식 `docker desktop restart --timeout 60` 후 설치된 `maintain.ps1 -Mode Recover`가 16:51:41에 `recovered`로 종료했다. 23개 컨테이너 실행·정상 상태와 SSOO ID·이미지를 대조했다. Lineup 웹은 해당 프로젝트 작업으로 교체되어 이전 이미지로 되돌리지 않았다. 유지보수 표시 파일 제거도 확인했다.

이 실행의 C: 여유 공간은 압축 직전 6,361,858,048 bytes에서 복원 후 19,085,070,336 bytes(약 17.77GiB), 순증가량 12,723,212,288 bytes다. 증거는 `storage/{docker-reclaim-third-before-recovery.json,runtime-recovery-third.json,runtime-restored-third.json,reclaim-third-recovered-summary.json}`이다. `recovery-required` 보고를 압축과 복원 모두의 성공으로 덮어쓰지 않는다.

CRM·DMS·PMS 최종 후속 배포는 모두 관리형 후처리 공간 검사까지 통과했다. DMS에서는 Windows 호출 실패 시 대체 조회가 실제로 사용돼 C: 12,914,503,680 bytes를 확인했다(`storage/mounted-fallback-live.json`). 최종 배포 후 17:30:52 실측 C: 여유 공간은 10,204,454,912 bytes(약 9.50GiB)다. 23개 컨테이너 중 기존 실행20·중지3 및 정상 상태 보존을 다시 대조했다. 앱별 이미지·포트와 소스 변경 여부 기록은 `output/playwright/platform-grid-20261110/deployment-final4.json`이다. 소스 해시는 작업 파일의 변경 여부 검사이며 이미지 내부 파일과의 동일성 증명은 아니다.

## 2026-11-12 연결 동선 보완 전 공간 반환

Admin→PMS 코드 관리의 기존 진입 오류를 보완하기 위한 추가 배포 전에 C:가 약 8GiB까지 감소한 것을 확인했다. 진행 중인 Docker 빌드가 없을 때 미사용 캐시 12.92GB를 정리했다. 이전 WSL 실행 연결은 응답하지 않았으나 기본 `/run/WSL/2_interop` 연결에서 정상 Windows 실행을 확인했고, TRIM 후 Docker 데이터 디스크만 압축했다.

13:48:50 완료 보고의 C: 여유 공간은 8,518,131,712 → 21,688,864,768 bytes(약 20.20GiB), 순반환량은 13,170,733,056 bytes다. `compacted`와 `runtimeRestored=true`, 23개 컨테이너의 기존 실행·정상 상태 및 SSOO ID·이미지 일치를 확인했다. 교체된 컨테이너는 없었고 기존20실행·3중지를 보존했다. 60GiB 목표에는 미달하므로 `targetMet=false`다. 증거는 `output/playwright/platform-grid-20261112/storage/{docker-reclaim-final.json,docker-reclaim-baseline.json,runtime-restored.json}`에 분리 보존했다.

이후 PMS→Admin 및 조회 전용 표시를 보완한 PMS 최종본을 기존 포트에 배포했고 모두 Healthy·후처리 공간 검사까지 통과했다. 14:16:34 최종 C: 실측은 20,998,676,480 bytes(19.56GiB)다. 기존 23개 컨테이너의 실행20·중지3과 정상 상태를 유지했으며 교체된 컨테이너는 이번 배포의 Admin/PMS뿐이다. `output/playwright/platform-grid-20261112/deployment-final.json`에 이미지·포트·실행 상태와 최종 소스70개의 변경 여부를 함께 기록했다. 필수 8GiB는 충족하고 60GiB 목표 미달은 유지한다. 수동 압축 성공을 예약 작업의 자동 실행 성공으로 계산하지 않는다.


## 2026-11-12 공용 그리드 사용성 재배포 중 공간 반환

사용성 수정의 초기 Admin/CRM 배포는 정상 처리됐지만 PMS는 Healthy 후 C: 여유 공간7,687,409,664 bytes로 후처리8GiB 기준에서 실패했다. 다음 배포를 중지하고 실제 브라우저 검사를 멈춘 뒤, 다른 프로젝트의 새 web/api 빌드가 끝날 때까지 기다렸다.

첫 미사용 빌드 캐시 정리(`buildx prune --all --reserved-space 8GB`)의 보고량은4.132GB였다. Docker 데이터 디스크만 압축했으나 복원에서 일시적인3103 포트 충돌이 보고돼 `recovery-required` 결과를 그대로 보존했다. 이후 실제 컨테이너가 정상임을 확인하고 공식 `Recover`를 실행했으며23개 컨테이너의 ID·이미지·실행·정상 상태 일치를 확인했다. 이 실행의 C: 순반환량은2,721,480,704 bytes였다.

남은 배포 공간을 확보하기 위해 진행 중인 Docker 빌드가 없는 상태에서 전체 미사용 빌드 캐시를 추가 정리했다(`buildx prune --all --reserved-space 0`, 보고량149.7GB). 실행 컨테이너·보존 이미지·업무 볼륨은 삭제하지 않았다. TRIM의983.4GiB 표시는 가상 파일시스템의 비사용 범위이며 실제 반환량이 아니다.

두 번째 Docker 전용 압축의16:20:09 보고에서 C: 여유 공간은7,635,054,592→157,957,316,608 bytes(약7.11→147.11GiB), 실제 순반환량150,322,262,016 bytes(약140.00GiB)였다. Docker 데이터 VHDX는185,942,933,504→35,187,064,832 bytes로 줄었다. `status=compacted`, `runtimeRestored=true`, `targetMet=true`와23개 컨테이너의 동일 상태를 확인했다. Ubuntu 전체 종료나 다른 WSL 디스크 압축은 수행하지 않았다.

증거는 `output/playwright/platform-grid-ux-rollout-20261112/storage/`의 `reclaim-before-recovery.json`, `recover-first.json`, `runtime-restored-first.json`, `docker-reclaim-second.json`, `runtime-restored-second.json`이다. 이는 사용자 승인 범위의 수동 공간 확보이며 자동 예약 정책의 성공으로 계산하지 않는다. 이후 최종5앱 재배포가 공간을 사용하므로 최종 여유 공간은 별도로 기록한다.


11월13일 공용 그리드 최종5앱 배포와 추가 서버·DMS 권한 목록 보완 배포를 모두 마친 뒤 C: 여유 공간은115,397,783,552 bytes(약107.47GiB)였다. 모든 관리형 배포는 후처리 공간 검사까지 통과했다. Windows 실행 연결이 응답하지 않는 구간은 설치 경로·유지보수 표시·실제 C: 마운트를 검증하는 기존 대체 경로를 사용했다. 서버·5앱·PostgreSQL은 기존 포트에서 Healthy이며 전체23개 컨테이너 중20개 실행 상태를 확인했다. 이 단계에서 다른 프로젝트의 컨테이너를 교체하거나 종료하지 않았다. 증거는 `output/playwright/platform-grid-ux-rollout-20261112/`의 `deploy-server-dms-revoke.json`, `deploy-dms-dms-revoke.json`, `runtime-revoke-final-summary.json`이다. 동결한 소스64개 변경 없음은 작업 파일 일관성 확인이며 이미지 내부 동일성 증명으로 확대하지 않는다.

마지막 직접 부여 출처·준비도 표시 보완의 서버/DMS 배포도 정상 완료했다. 11월13일10:20 KST 최종 C: 여유 공간은107,614,642,176 bytes(약100.22GiB), 서버·5앱·DB Healthy 및 기존 포트 유지, 동결 소스72개 변경0이다. 추가 증거는 같은 디렉터리의 `deploy-{server,dms}-dms-source.json`, `runtime-closed-summary.json`이다. 위107.47GiB는 직전 회수 보완 배포 시점이고100.22GiB가 최종 보완 후 측정값이다.

## 로컬 서버 기동 준비와 제한된 자동 복구

2026-11-17의 오류는 Docker Desktop 내부 WSL bind mount 경로가 사라져 서버 프로세스 시작 전에 실패한 경우다. `restart: unless-stopped`는 유지하고, 앱 오류를 반복 재시작하는 별도 관리자는 추가하지 않는다. 저장 공간 유지보수의 `Restore-Runtime`은 이제 일반 WSL 배포판을 먼저 준비한 뒤 Docker와 기존 컨테이너를 시작한다. 일반 로그인 이후의 장애 확인은 별도 사용자 작업 `SSOO-Runtime-Check`가 맡는다.

Windows 설치는 기존 Storage 설치를 전제로 한다. 정상 서버의 이미지·환경·마운트와 전체 readiness를 확인한 뒤 현재 엔진·Compose 설정 해시·컨테이너 실행 설정 해시를 등록한다. 비밀값은 해시 입력으로만 사용하며 기준 파일이나 보고서에 저장하지 않는다. 설치 명령은 실제 배포판·저장소·Node 경로를 명시한다.

```powershell
& '\\wsl.localhost\Ubuntu\home\a0122024330\src\ssoo\scripts\storage\windows\install-runtime.ps1' `
  -Distro Ubuntu -Repository /home/a0122024330/src/ssoo `
  -NodeExecutable /home/a0122024330/.nvm/versions/node/v24.14.0/bin/node
```

작업은 사용자 로그인 시와 로그인 상태의5분 간격으로 실행한다. Docker가 꺼져 있으면 시작하지 않는다. 준비된 로컬 Docker를 확인한 후 Ubuntu 안에서 공통 `/tmp/ssoo-app-runtime.lock`을 획득하고 저장 공간·유지보수 상태를 다시 확인한다. Windows 유지보수 mutex도 공유하여 압축·배포와 경합하지 않는다. 필요한 원본 파일이 없을 때 빈 디렉터리를 만들지 않는다.

- 정상 실행 중이면 서버의 전체 플랫폼 readiness(DB·DMS·5개 앱)와5개 웹 health만 읽는다. 인증 토큰·비밀번호를 예약 작업에 저장하지 않으며, 인증·업무 조회 인수는 별도 검사다.
- C: 및 Docker 내부 최소8GiB, bind 원본 존재·읽기 가능, 등록한 이미지·설정 일치가 복구 조건이다. 여유 공간이 부족하면 실패를 기록하며 예약 작업이 임의 삭제나 압축을 하지 않는다. 기존 관리형 정리/Windows 유지보수로 공간을 확보한다.
- 서버가 `exited/127`이고 오류에 Docker Desktop WSL bind 경로·mount 실패·`no such file or directory`가 함께 있는 경우만 복구한다. 일반 종료·수동 중지·OOM·앱 오류·정상 실행 중 unhealthy는 자동 재생성하지 않는다.
- 시도 기록을 먼저 영속화하고 기존 컨테이너 시작을 시도한다. 동일 마운트 오류가 계속되면 등록된 이미지 digest를 고정해 서버만 `--no-build --pull never --no-deps --force-recreate`로 한 번 재생성한다. DB 초기화·migration과 다른 컨테이너 교체는 하지 않는다.
- 실패·중단 후에는 컨테이너 ID가 바뀌어도 자동 재시도를 막는다. 등록한 실행 설정과 전체 readiness가 다시 정상일 때만 시도를 닫는다. 일반 구성/이미지 변경은 자동으로 신뢰하지 않으며 정상 배포 후 명시적으로 재등록한다.

WSL 수동 점검/재등록은 설치된 Windows Storage 경로를 지정한다. 관리형 `pnpm docker:up --no-build --no-deps server`는 이제 강제 `--build`를 붙이지 않으며 기존 정리·용량 검사·잠금을 그대로 적용한다. 자동 복구는 정리 작업을 매5분 반복하지 않고 필요한 용량 확인과 동일 이미지 복원만 수행한다.

```bash
SSOO_WINDOWS_STORAGE_DIR=/mnt/c/Users/A0122024330.000/AppData/Local/SSOO/Storage pnpm docker:runtime:check
# 정상 배포 후 변경된 기준을 명시적으로 승인할 때
SSOO_WINDOWS_STORAGE_DIR=/mnt/c/Users/A0122024330.000/AppData/Local/SSOO/Storage pnpm docker:runtime:enroll
```

Windows의 `%LOCALAPPDATA%\SSOO\Storage\latest-Runtime.json`과 `runtime-alert.json`, WSL의 `~/.local/state/ssoo/runtime/<저장소 해시>/{baseline,attempt,latest-report,alert}.json`에서 상태를 확인한다. 장애는 작업 종료 코드1과 지속되는 alert에 남고, 보류 상태로 과거 장애를 지우지 않는다. 정상 확인 후 alert는 `null`로 바뀐다. 사용자에게 메시지나 이메일을 자동 발송하지 않는다.

의도적으로 장애 상태를 유지하거나 복구를 중단하려면 `Disable-ScheduledTask -TaskName SSOO-Runtime-Check`를 사용한다. Windows Storage 디렉터리에 `runtime-paused` 파일을 두어도 예약 실행이 보류된다. 이 파일을 제거한 뒤 `Enable-ScheduledTask`/`Start-ScheduledTask`로 재개한다. 기존 수동 중지 상태는 시작하지 않지만, 알려진 마운트 실패 상태를 의도적으로 남길 때는 이 명시적 중단 방법을 사용한다. Node 설치 경로나 WSL 배포판이 바뀌면 설치 명령을 다시 실행한다.

검증은 `pnpm verify:storage`와 실제 Windows의 `automation/tests/storage/{windows,runtime-windows}.test.ps1`로 수행한다. 알려진 마운트 실패, 일반 오류·수동 중지 제외, 설정 변경·공간 부족·잠금·중단 후 중복 시도 차단과 readiness 실패를 검사한다. 실제 재부팅 인수는 별도이며 Windows 재로그인 후 작업 실행, 전체 readiness,5앱 인증·조회, 기존 이미지·데이터 보존을 확인해야 한다. 단위 실패주입이나 정상 상태의 예약 작업 성공을 실제 재부팅 복구 성공으로 계산하지 않는다.

2026-11-18 실제 재부팅 후 로그인 트리거와09:38까지 예약 실행10회의 종료 코드0, 서버·5앱·DB healthy, 인증·업무 조회24개 및 PC/모바일10개 화면을 확인했다.08:58 예약 실행 중 기존 서버의 시작 요청과 실제 기동 시각이 일치하며 기존23개 컨테이너 ID·실행/중지 상태가 유지됐다. 최신 상태는 `ready`, alert·열린 시도는 `null`이다. C: 실측64,543,293,440 bytes(60.11GiB)로 추가 공간 정리는 필요하지 않았다.

`latest-Runtime.json`과 WSL `latest-report.json`은 최신 상태로 덮어쓰므로 과거 `recovered`를 계속 보존하는 이력은 아니다. 이번 인수는 Windows 작업 스케줄러 Operational 기록과 Docker host 로그의08:58:32 `start` 요청을 함께 보존했다. 최초 마운트 오류 원문은 확보하지 못했으며 동일 ID로 기동했으므로 실제 재생성 fallback 검증으로 확대하지 않는다. 증거와 세부 범위는 [재부팅 인수 핸드오프](../explanation/architecture/2026-11-13-platform-grid-handoff.md)의2026-11-18 절을 따른다.


## 2026-11-18 그리드 재검수 배포를 위한 공간 반환

사용자의 중단·압축·복구 승인 후, 현재23개 컨테이너의 ID·이미지·실행 상태를 저장했다. 미사용 빌드 캐시11.73GB를 정리하고 Docker 데이터 파일시스템의 TRIM을 수행했다. 캐시·TRIM 표시량을 Windows 반환량으로 계산하지 않았다.

기존 관리자 예약 작업의 Docker 전용 압축 절차를 실행했다. 일반 Ubuntu와 다른 WSL 디스크를 종료·압축하지 않았고 Docker의 다른 프로젝트 컨테이너는 함께 정상 종료 후 복구했다. 13:38:22 완료 보고의 실제 C: 여유는1,198,137,344→12,606,717,952 bytes, 순반환11,408,580,608 bytes(약10.62GiB)였다. Docker 데이터 VHDX는178,714,050,560→167,271,989,248 bytes로 줄었다. `compacted`, `runtimeRestored=true`이며 목표60GiB 미달인 `targetMet=false`를 유지했다.

독립 대조에서23개 컨테이너의 ID·이미지·실행19/중지4·health가 모두 일치했고 복구 marker가 정상 제거됐다. `--unmount`의 이미 분리된 디스크 알림은 원본 보고에 보존했다. 실제 압축 전 파일 독점 접근과 압축 후 복구 검증은 통과했다. 이 결과를 예약 자동 유지보수의 새 성공으로 확대하지 않는다.

증거는 `output/playwright/grid-rework-20261118/storage/`의 `runtime-before.json`, `cache-cleanup.log`, `docker-data-trim.log`, `reclaim-result.json`, `runtime-restored.json`이다. 일반 빌드 최소8GiB는 충족하여 최신5앱 빌드를 재개했으며, 최종 배포 후 공간은 다시 측정한다.

## 2026-11-19 중단된 복구 완료

11월18일 전체 압축의 `restoring` 기록은 정상 진행을 뜻하지 않았다. 기존 관리자 PowerShell(PID20136)의 자식 Docker 시작 명령(PID13940)이 다음 날까지 반환하지 않았고 엔진도 응답하지 않았다. 공식 강제 종료가 성공을 반환해도 기존 핵심 프로세스가 남아 있음을 확인했다. 사용자 승인 범위에서 Windows 관리자 확인을 거쳐 해당 복구 프로세스와 설치 경로를 확인한 Docker 프로세스를 종료하고 Desktop을 다시 기동했다. 추가 압축·이미지 빌드·DB 초기화는 하지 않았다.

일회성 복구 도구는 엔진 기동 후 PowerShell 배열의 `Id` 속성 처리 오류로 종료됐다. 실패 보고를 보존하고 Linux에서 기존 컨테이너를 직접 대조했다. 서버만 WSL 마운트 준비 전 시작 실패가 남았으며 `docker start ssoo-server`로 같은 컨테이너를 기동했다.23개 모두 ID·이미지·실행19/중지4 상태가 복구 전 기록과 일치하고, 기존 healthy18개도 모두 healthy다.10:00:49 KST 설치된 `maintain.ps1 -Mode Recover`가 `recovered`로 완료돼 maintenance/recovery 표시를 정상 해제했다.

자동 점검의 등록 기준은11월17일 이미지여서 현재 정상 서버와 불일치했다. 엔진·Compose 계약은 같고, 현재 서버 이미지가 복구 전 기준 및 로컬 Compose 이미지와 일치함을 검증한 뒤 정상 상태를 재등록했다.10:05:57 Windows 점검이 서버·5앱 `ready`로 완료됐고 Windows/WSL 장애 알림은 `null`로 해제됐다. 당시 C: 여유는12,117,860,352 bytes(약11.29GiB)이며60GiB 유지보수 목표 충족으로 해석하지 않는다.

어드민 실제 로그인 후 사용자 목록을1440×1000·390×844에서 조회하고 한글·데이터 행·주 작업이 표시된 원본 캡처를 확인했다. 해당 구간 pageerror와 API HTTP 오류는0건이다. 이번 검증은 실행 복구 범위이며 최신 어드민 소스 배포·전체54상태 사용성 검증을 대체하지 않는다. 증거는 `output/checkpoints/runtime-recovery-20261119/`의 `container-comparison.json`, `latest-Recover.json`, `latest-Runtime.json`, `admin-browser.log`와 두 원본 PNG다. 인증용 `*-private.log`는 공유 대상에서 제외한다.

### 같은 날 어드민 빌드 재개 전 공간 반환

후속 빌드 시 실제 C: 여유가 약3.5GiB로 줄어 관리형 빌드가 시작 전에 차단됐다. 기존 승인 범위에서 공통 실행 잠금을 잡고 미사용 BuildKit 캐시만 정리했다. 이미지·볼륨은 삭제하지 않았다. 캐시 정리 보고156.6GB는 Windows 반환량으로 계산하지 않는다.

첫 TRIM은 Docker 부팅 파일시스템에 적용돼 데이터 VHD 압축 효과가 작았다. 실제 Docker 호스트 mount namespace의 데이터 디스크를 확인한 뒤 기존 서버 이미지의 일회성 `nsenter`로 `/mnt/docker-desktop-disk`에 TRIM을 실행했다. 설치된 관리자 예약 작업이 Docker만 중지·압축·복원했고 Ubuntu는 유지했다.10:41:31 KST 데이터 VHD는186,628,702,208에서41,072,721,920 bytes로 줄었고, 실제 C: 여유는4,584,517,632에서150,089,224,192 bytes(약139.8GiB)로 늘었다. 반환량은145,504,706,560 bytes다.

유지보수 직전 새로 기록한23개 컨테이너의 ID·이미지·실행/중지·건강 상태가 모두 보존됐다. 다른 작업에서 이미 갱신된 서버/PMS를 과거 복구 기준으로 되돌리지 않았다. 증거는 `output/playwright/admin-final-20261119/storage2/`의 `reclaim-result.json`, `preservation.json`이다. 첫 시도와 일회성 스크립트 경로 오류도 별도 로그로 보존한다. 공간 반환 후 어드민 관리형 빌드를 다시 시작했다.

### 어드민 배포 후 확인된 자동 복구 등록 제한

11:03:50 KST 점검에서 현재 서버 실행 구성이10:05 등록 기준과 달라 `attention-required`가 반환됐다. 설치된 재등록 절차도 `Compose mounts differ from running server`로 거부됐다. 현재 서버의 `/var/lib/ssoo/documents` bind source가 Docker Desktop의 `/run/desktop/mnt/host/wsl/docker-desktop-bind-mounts/Ubuntu/...` 경로이며, Compose 정본의 `.runtime/dms/documents-dev`와 직접 일치하지 않는다. 실제 HostConfig에도 이 임시 경로가 기록돼 있어 단순 출력 표기 차이로 간주하거나 검사를 우회하지 않았다.

어드민 한정 작업에서는 서버를 재생성하거나 등록 파일을 수동 교체하지 않았다. 서버·5앱의 실제 readiness는 모두 HTTP200/`ready`이며 어드민 배포 전후 다른22개 컨테이너는 보존됐다. 따라서 **서비스 실행 복구와 어드민 배포는 정상이나 제한된 자동 복구 재등록은 미완료**다. 서버 배포 담당에서 문서 mount를 정본 경로로 복원·검증한 뒤 재등록해야 한다. 증거는 `output/playwright/admin-final-20261119/`의 `runtime-check.log`, `runtime-enroll.log`, `server-mounts.json`, `server-expected-mounts.json`, `readiness.json`이다.

## 2026-11-26 공용 UX 후보 검수 중 공간 복구

PMS 후보2는 이미지 생성 후 실제 C: 여유 공간이 8GiB 미만이어서 관리형 사후 검사에 실패했다. 원래 실패를 보존하고 후보를 배포하지 않았다. 세 담당의 브라우저·보류 요청·DB 트랜잭션 종료와 이미 시작한 BMS 빌드 종료를 확인한 뒤 공용 runtime 잠금 아래 기존 승인된 유지보수를 수행했다.

미사용 빌드 캐시 정리 보고량은 2.952GB와 101.4GB이며 실제 C: 반환량과 구분한다. 컨테이너·이미지·볼륨은 삭제하지 않았다. Docker 데이터 디스크 TRIM 후 기존 관리자 예약 작업으로 Docker 전용 VHDX만 압축했으며 Ubuntu 작업 세션은 유지했다.

압축은 끝났지만 DB가 준비되기 전에 시작한 PMS/BMS/SNS QA API 세 개가 종료되어 첫 결과는 `recovery-required`였다. DB 정상 상태를 확인하고 공식 `maintain.ps1 -Mode Recover`로 같은 컨테이너를 복원했다. 첫 수동 복구 호출의 PowerShell 실행 정책 오류도 보존했고, 설치된 예약 작업과 같은 프로세스 한정 실행 옵션으로 재실행한 결과는 `recovered`였다. 시스템 실행 정책과 복구 marker를 수동 변경하지 않았다.

최종 대조는 59개 컨테이너의 ID·이미지·실행/중지 상태와 기존 healthy 상태 모두 차이 0이다. 실행26개·중지33개를 유지했고 운영/QA 12개 HTTP health는 모두200이다. 실제 C: 여유 공간은 기준선 6,425,841,664에서 100,430,884,864 bytes로 증가했다. 실제 순증가는 94,005,043,200 bytes이며 최종 약93.53GiB로 목표60GiB를 충족한다. 관리형 cleanup의 별도 사후 검사도 `passed`였다.

증거는 `output/playwright/shared-editor-ux-20261126/storage/`의 `before.json`, `after.json`, `preservation.json`, `health.json`, `reclaim-result.json`, `recover.log`, `recover-r2.log`, `managed-cleanup-report.json`이다. 원래 PMS 사후 실패와 압축 후 첫 복원 실패를 후속 성공으로 덮어쓰지 않는다. 이 결과는 공간·실행 상태 복구이며 앱 UX 최종 인수나 새 제품 배포 완료를 의미하지 않는다.

## 2026-12-02 최종 통합 QA 준비 중 정리·복구

서버·5개 웹·DB 초기화 이미지 7개는 생성됐지만, 관리형 빌드의 사후 실제 C: 검사에서 최소 8GiB 미달로 exit1이 발생했다. 원래 로그·실패 상태와 생성된 이미지 ID를 보존했으며 QA 교체나 DB 초기화는 실행하지 않았다. 빌드 전후 소스 2,598개는 동일했다.

사용자의 정리 및 Docker 일시 중단·압축·복구 승인 후, 대체 완료된 웹 QA44개를 정확 ID로 제거했다. 모두 종료 상태이고 mount 및 writable layer 변경이 없음을 확인했으며 원설정·로그는 private 경로에 보존했다. 다른 프로젝트 컨테이너, API 문서·이미지 원본, 운영·복구 이미지와 데이터 볼륨은 삭제하지 않았다. 컨테이너는95개에서51개로 줄었다.

미사용 BuildKit 캐시 정리 보고량은60.02GB다. 데이터 디스크 TRIM 후 기존 Docker 전용 예약 작업으로 압축했으며 Ubuntu는 종료하지 않았다. 압축 전후 실제 C: 여유는5,519,478,784→57,305,755,648 bytes, 실제 반환량은51,786,276,864 bytes(약48.23GiB)다. `compacted`와 `runtimeRestored=true`를 확인했다. 최소8GiB는 충족하지만 목표60GiB는 미달이므로 `targetMet=false`를 유지한다.

독립 대조에서51개 컨테이너의 ID·이미지·실행/중지·기존 healthy 상태 차이는0이며 maintenance/recovery marker도 없다. 운영4000/3000–3004와 기존QA4401/3401의8개 HTTP 응답은 모두200이다. 이는 정리·서비스 복구 근거이며, 새 최종 후보의 실제 화면 검수를 대체하지 않는다. 최초 빌드 exit1을 성공으로 덮어쓰지 않고, 동일 이미지·소스 대조와 후속 관리형 공간 검사를 별도 인수 근거로 연결한다.

증거는 `output/checkpoints/devmux-recovery-20261130/root/storage-cleanup-20261202/`의 `authorization.json`, `container-plan.json`, `container-cleanup.json`, `reclaim-before.json`, `reclaim-result.json`, `restoration.json`이다. 이미지 최초 실패는 같은 root의 `final-integration-20261202/qa-images-storage-failure.json`에 보존한다.
