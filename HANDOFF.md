## 열린 결함 요약 — 상시 유지

정본: `docs/common/explanation/architecture/defect-register.md`. 결함을 닫을 때 대장 행에 커밋·시험 근거를 적는다.

- 높음 열림: 없음(12-30 #1·N1·N2·R3-1·R4-S1·R4-S3 닫음).
- 중간 열림: BMS·PMS R3-2, SNS N11(이미지 저장 경로가 컨테이너 안, 12-30 발견), 운영 R5-D1. 12-30 닫음: R5-D2(로컬 배포 전 DB 백업)·G-07(게이트 밖 시험, `CORE-GATE-06`), 오판: R5-D3. R5-S1·R5-S4·R5-S5·#8·R4-D7·N9·R4-S2·R5-S2·R5-W1·#3·#13·#10. #6은 원천 동등성 확정에 따른 오판.
- 낮음: 대장 참조(N10·N12 12-30 닫음, N10 함수 교체 migration·N12 빌드 설정은 로컬·준운영 미적용)(R5-S11 12-30 닫음).
- 실행본 반영(12-30 `vsrvnode-20261230`, HEAD `54705aa2`, 서버·db-init만): 서버가 node(UID 1000)로 실행, launch migration 2개 적용(로컬은 `_prisma_migrations`만 바뀜), DB 백업 15.8MB·복원 연습 통과, `.runtime` 세 경로와 모델 캐시의 비 UID 1000 파일 0, 협업 상태 파일 node 소유, readiness(DMS 쓰기 확인 포함)·웹 5개 health 200, 서버 프로세스 환경에서 node로 Git 원격 인증 확인. 이전 서버 `ssoo-server-before-vsrvnode-20261230` 정지 보존(12-29 보존분과 2개). 기록 `output/checkpoints/vsrvnode-20261230/activation/result.json`.
- 12-31 코어(로컬 커밋, push 전): G-06 닫힘(웹앱 5개 `CORE-API-02` 기준선 모두 0, BMS 163→0·Admin 3→0, 공용 클라이언트 blob 오류 본문·상태 문구 보강), G-08 보강(게이트 범위 검사가 실제 실행 경로만 셈, 정적 2개 연결·런타임 22개 등록, 12-02부터 실패하던 `verify-bms-production-runtime-contract` 수정), `verify:static-contracts` 19개, ws·js-yaml 고위험 권고 override(#12, 감사 13/13).
- 12-31 push·실행본: `9c1b2c0d`·`25ce2103` GitHub·GitLab push. 파이프라인 252는 `verify:error-recovery`가 types·web-ui를 빌드하지 않아 실패 → `25ce2103` 수정, 파이프라인 253 verify·plan·build·db_check 통과, deploy_dev(수동) 대기. 로컬 `vcore-20261231`(소스 `9c1b2c0d`): 서버+웹 5개+db-init 교체 complete/passed, N10 migration 적용(바뀐 테이블 `_prisma_migrations`만, 백업·복원 연습 통과), 서버 UID 1000·readiness ready, 웹 5 health 200, 이전 웹 정리·이전 서버 `ssoo-server-before-vcore-20261231` 정지 보존(보존 서버 3개), C: 24GB. 화면 확인(`ssoo.admin`, 읽기만): BMS 14개 화면·Admin 대시보드·PMS 첫 화면 요청 실패 0, 인증 헤더 정상(알림 SSE 제외), 콘솔 오류 0. N13(숨겨진 원가계획 탭 상태) 기록. PMS 인계·종료 승인 화면은 프로젝트 데이터가 없어 미확인.
- 실행본 미반영: 없음(`25ce2103`은 게이트 스크립트만 바뀜)., R4-D7 컨테이너 init(교체 도구가 이전 컨테이너 설정을 복제해 `init`이 꺼진 채, compose로 다시 만들 때 반영). 화면 확인(로그인 필요)은 하지 않음.

## 코어 강제 환경 P0·결정 1~3 적용 — 2026-12-29 (Claude)

- 배경: 사용자 방향(12-28) — 우리 세션은 코어 플랫폼 담당, BMS 도메인 검수는 다른 개발자. 5차 진단서(코어 관점, 규칙 55개 중 강제 15): https://claude.ai/artifact/5yLSAvWRDbFnvJchDDfDdD
- 사용자 결정(12-29): (1) 정식 CI는 GitLab 하나, GitHub는 개인 백업 push(트리거 추가 안 함) (2) 기존 위반은 기준선(ratchet) (3) 규칙 레지스트리 정본 + 에이전트 문서 생성. (4) 이후(스키마 간 FK, soft delete·활성 필터 Extension, BMS 데이터 계층 분담)는 적용 뒤 다시 정리.
- 커밋:
  - `6f9509a3` 서버 lint 3/622 → 622 파일, 경계 규칙 수정(위반 51 기준선), `@ssoo/eslint-config` 프리셋(웹앱 5·패키지 5), 워크스페이스 `typecheck`, `verify:lint-presets`, `verify-ai-rag-platform` 옛 문구 단언 수정
  - `c1bc6695` GitLab verify = `pnpm verify:core`, push-guard push 범위 기준, 감사 기준선(high·critical 13건), commitlint scope 16종 필수, 트리거 목록 시험 TC-DB-13
  - (이 커밋) 규칙 레지스트리 `.github/standards/rules.json`(원칙 12·금지 20·코어 18, 강제 18·부분 8·리뷰 9·미강제 3), `rules:verify`/`rules:write`, preflight 연결, CLAUDE.md·copilot·codex·AGENTS 정본/CI 설명 갱신
- 정정: 4차·5차 진단의 "apply_all_triggers.sql 누락 5건(악화)"은 오판이다. 5건은 launch 마이그레이션이 만드는 트리거라 매니페스트에서 빠지는 것이 설계상 맞다(넣으면 TC-DB-06 중복 실패). 5차 진단서에 정정 반영 필요.
- `d31de117` 원격 교통 정리: GitLab은 사내망 전용이라 사외에서는 `codex:workspace-publish`가 GitHub만 push하고 GitLab 대기 커밋 수를 표시, 사내에서 같은 명령으로 GitLab 반영. 다른 PC의 GitHub 백업이 로컬에 없으면 중단. 가이드 `docs/common/guides/git-remotes.md`, 규칙 `CORE-GATE-05`(판정 39건: 강제 19 · 부분 8 · 리뷰 9 · 미강제 3).
- push 완료(12-29): `771d3799`(팀원 `3ad6d3fa` 준운영 1회 보정 경로 동기화 포함) → GitLab 파이프라인 #251 전 단계 성공, 준운영 배포 완료. 1회 보정은 이미 적용돼 건너뜀.
- `16efa6a2` 사용자 결정(12-29) 권장안: 스키마 간 FK는 도메인→common만 허용(TC-DB-14로 강제, 기존 24건 모두 해당), 미사용 soft delete·활성 필터 Extension 삭제, 돌지 않던 `pr-validation.yml` 삭제(배선 단언 2곳은 GitLab 기준으로 이동).
- `7c29e101` DMS 보안 4건(사용자 결정: legacy-open은 쓰기·관리만 차단, 읽기 차단은 P4에서 동기화 실패 노출과 함께). Git 일괄 커밋·폐기 파일별 쓰기 권한·작성자 고정, `.xml` 다운로드, 첨부 sandbox CSP(PDF 제외), 서버 Helmet CSP. 브라우저 실동작(첨부 열기·PDF 미리보기)은 아직 확인 전. 남은 같은 계열: Git 이력 조회의 경로·메시지 노출, DMS 웹이 무시되는 `author`를 계속 보냄.
- DMS 서버가 D인 나머지 이유(컨트롤러 로직·Body 미검증 31·DI 우회 싱글턴 7·런타임 DDL, 웹 자체 fetch·레이어 역참조)는 P3 이후 P4 DMS 정렬에서 처리.
- 이어서(12-29, 사용자 지시 "작업을 마저 더 진행하고 푸시"):
  - `551494dc` DMS Git 같은 계열 마감: 변경 목록은 읽을 수 있는 문서만(이름변경 양쪽 경로), 저장소 전체 이력은 `canManageSettings`만, DMS 웹 `author` 인자 제거.
  - `8a634bc4` P1 문서 정정: DMS 3계층 → 프록시+NestJS, 레이어 방향 `hooks → stores → lib/api`(5앱 실측: lib/api→stores 0, stores→lib/api 13), 버전·BMS 누락·서버 예시(DatabaseService·전역 JwtAuthGuard)·DB 접두사·테스트 구조·경계 서술·옛 이름 정정, 규칙·안내 문서 깨진 링크 약 40건 수정. `CORE-HYG-04` 링크 검사(`pnpm docs:links:verify`, git 추적 파일 기준, `output/`·`_archive`·`.github/templates` 제외) preflight 연결, 남은 68건 기준선.
  - `4d15a658` P2 1차: `apps/server/test/architecture/core-architecture.spec.ts` — `CORE-PROH-15`·`CORE-PROH-17`(0건, 미강제→강제), `CORE-SEC-02` @Public 10곳 목록, `CORE-API-01` @Body class DTO(74건 기준선: PMS 44·DMS 23·common 7, 이전 진단의 "DMS Body 31"보다 정확한 값). 공용 웹 패키지 규칙 문서 `web-packages.instructions.md`(+codex 미러) 신설, `[정리 대상]` 5건 기록. 레지스트리 판정 42건: 강제 25 · 부분 8 · 리뷰 9 · 미강제 0.
  - 로컬 `pnpm verify:core` exit 0(서버 시험 1355).
- 진행 방식(사용자 지시 12-29): 진단 항목을 하나씩 적용 → 확인 → 다음. push는 어느 정도 모은 뒤 사용자가 판단(push마다 CI·배포가 오래 걸림).
- `7e11ce1b` Admin 규칙 문서(`.github/instructions/admin.instructions.md` + `.codex` 미러).
- 로컬 실행본 교체 2회(사용자 승인): `vdmssec-20261229`(서버+DMS 웹, `7e11ce1b`, DB 백업·복원 연습 통과·변경 테이블 0, 협업 상태 이관, 이전 서버 `ssoo-server-before-vdmssec-20261229` 정지 보존) → `vdmscsp-20261229`(DMS 웹만, `2d2cedc4`, DB·서버 불변). 기록 `output/checkpoints/vdmssec-20261229/`, `output/checkpoints/vdmscsp-20261229/`. 보존 서버 2개(vquote·vdmssec)는 사용자 결정 전까지 둔다. C: 여유 55GB.
- 화면 확인(사용자가 Chromium 창에 로그인, `output/playwright/vdmssec-20261229/`): 첫 확인에서 DMS 웹을 거친 첨부 응답의 sandbox CSP가 공용 Next 헤더(`/:path*`)에 덮어써지는 것을 발견 → `2d2cedc4`(`createSsooSecurityHeaders({ upstreamCspPaths })`, DMS만 serve-attachment 지정, `CORE-SEC-03` 시험 12건 preflight 연결)로 수정·반영. 반영 뒤 `ssoo.admin`: 웹 첨부 응답 `sandbox` CSP·X-Frame DENY·nosniff, 새 탭 이미지 표시, CSP 위반 0·콘솔 오류 0.
- 추가 확인(`verify5/`, 시험 문서 `launch-smoke/core-verify-1798527456944.md` — publish 제외 경로): `.xml` 첨부는 다운로드(+sandbox CSP), 내장 스크립트 미실행 / PDF는 인라인·CSP 없음, Chrome 내장 뷰어 표시 / 편집→저장 200, 내용 반영 / `qa.viewer`: 비공개 문서는 잠금 미리보기(본문 미노출), 첨부 403, Git 변경 목록·이력 403(Git 기능 자체 없음). 미확인: Git 기능은 있으나 관리자가 아닌 계정의 파일별 변경 목록 필터(단위 시험만). 정리: 문서 삭제(DB 행 is_active=false), 첨부 2개·빈 폴더 삭제, 문서 저장소 커밋·push 없음(`0f667ad` 그대로), 세션 든 브라우저 프로필 삭제.
- 환경: WSL Chromium 한글 깨짐 해소용으로 Windows 맑은 고딕 3개를 `~/.local/share/fonts`에 심볼릭 링크(설치·다운로드 없음). `qa.viewer` 비밀번호는 사용자가 Admin에서 새로 설정(12-29).
- `360867dc` 발견 처리: `verify:auth-commonization`(검사 5종)을 preflight에 연결, `CORE-SEC-03` 강제 장치로 등록. 이전부터 실패하던 DMS middleware 검사는 검사 쪽 오류(`'/doc/:path*'`는 점 포함 문서 주소용 의도된 matcher)라 DMS만 허용하도록 수정.
- 공간 정리(사용자 승인): 12-18 보존 서버·vquote db-init 이미지·이전 소스 동결본 4개(약 36GB) 삭제. vquote BMS·서버 이미지는 실행 중 BMS와 `before-vdmssec` 보존 서버가 써서 유지. 다음 교체는 `output/private/vdmscsp-20261229/build-context`를 복사해서 쓴다. C: 회수는 WSL 디스크 압축 필요.
- B4 결정(사용자 12-29): BMS 데이터 계층을 포함한 코어·구조 문제는 모두 우리가 고친다. BMS 담당자는 도메인 지식으로 실제 업무 시나리오를 검증하고 기능을 정렬한다. 단계마다 GitLab 동기화 먼저, 끝나면 영향 화면 목록을 남긴다.
- B4 1단계(이 커밋): BMS 공용 클라이언트(`lib/api/client.ts`, baseURL `/api`, 시간 제한 없음, `bmsRequest`)·QueryClientProvider·사용자 전환 캐시 초기화, 시범으로 사업연도 전환(`lib/api/endpoints/businessYears.ts`, `hooks/queries/useBusinessYears.ts`). 새 규칙 `CORE-API-02`(공용 next-app 프리셋 `WEB_CLIENT_RESTRICTED_SYNTAX`, 기준선 BMS 163·Admin 3). Next 빌드 내장 lint 끔(기준선을 못 읽음). BMS 규칙 문서 신설. 레지스트리 판정 44건: 강제 27 · 부분 8 · 리뷰 9 · 미강제 0.
- 1단계 화면 확인(`output/playwright/bms-dl-20261229/`): 새 빌드를 3011에서 띄우고 `ssoo.admin` 로그인. 사업연도 관리 GET 200(Bearer, 공용 클라이언트가 붙임)·3행 표시, 창 포커스 때 다시 조회 1회, 원가계획 연도 목록 GET 200. 3011은 서버 허용 출처에 없어 시험용 중계(4011, Origin 3011→3001)와 시험 브라우저의 서버 직접 호출 CORS 우회를 썼다(서버 설정·앱 코드 불변). 쓰기(연도 추가·비활성화·삭제)는 아직 확인 전.
- 1단계 쓰기 확인(12-30, 사용자 승인): 3011에서 2099년 추가(POST 201) → 비활성화(PUT 200) → 확인창 → 영구 삭제(DELETE 200), 매번 목록 다시 조회·안내 표시. DB는 2024·2025·2026 그대로, 이력 테이블에 2099 이력 7행이 남음.
- B4 2단계-1(이 커밋): 공통 lib·컴포넌트 7개 파일 전환(공통코드·도메인 권한·노무단가·사업부·실행 팀·자료 공유·견적 불러오기 → `lib/api/endpoints/*` + `hooks/queries/*`), 노무단가 관리 화면 목록·저장 Query 전환, 코드 관리 변경 알림 → 무효화. 훅 이름·반환값 유지, 화면 쪽은 import 경로만 변경. BMS 기준선 163 → 149.
- 2단계-1 화면 확인(`output/playwright/bms-dl-20261229/common/`, 오늘 세션 재사용, 읽기 전용): 사업연도·노무단가(연도 변경)·원가계획(사업부 필터 2개)·영업기회 등록(사업부 선택 → 실행 팀 후보 5개)에서 `/api/bms/*`·`/api/codes` 요청 모두 200·Bearer, 콘솔 오류 0. 미확인: 자료 공유 패널(로컬 DB의 계약 5건이 모두 비활성, 영업기회 0건이라 열 자료 없음), 업체 견적서 추출(AI 호출).
- B4 2단계-2(이 커밋): 고객 화면 호출 11곳 → `lib/api/endpoints/customers.ts`. 복잡한 화면은 상태 처리를 그대로 두고 호출 경로만 바꿨다(Query 전환은 별도 판단). 기준선 149 → 138. 확인(`output/playwright/bms-dl-20261229/customers/`): 유형 '전체'에서 목록 2건(둘 다 비활성 유형이라 기본 필터에서는 0건이 정상)·상세·고객별 권한·담당자 후보 대화상자 모두 200·Bearer, 콘솔 오류 0. 저장·활동 등록은 미확인.
- 남은 것: B4 2단계(도메인별 전환: 기회 → 계약 → 사업계획·실적 → 원가계획 → 운영 → 보고서 → 설정·견적 설정)·3단계(기준선 0 뒤 절대 금지), Admin 기준선 3건, B5(경고 정책: web-shell 7·web-auth 8·web-bms 5)·B6(감사 권고 13건 해소), P2 나머지(목록 DTO `@Max`, HTTP 수준 계약·가드 시험), P3 서버 공통 장치(새 패턴이라 사용자 승인 필요), 브라우저 실동작 확인(첨부·PDF·CSP), `[정리 대상]` 5건.

## C: 공간 반환(Docker 2회·Ubuntu 1회)·견적 불러오기 이식·로컬 이미지 보관 정책 — 2026-12-18 (Claude)

- 커밋(GitHub `launch/rebaseline-20260721`와 일치, 작업 기록상 GitLab `development`도 `d73d9899`까지 push; 이 세션에서는 GitLab 인증 실패로 fetch 확인 못 함):
  - `81e61afc` 팀원 `f73d7723`(공급사 견적서 → 영업기회·계약 원가 행 불러오기, AI 추출, 파일 미저장)을 BMS 경로로 이식. 16:47 로컬 실행본 반영(아래 "견적 불러오기 실행본 반영").
  - `d73d9899` 로컬 개발 PC(`local`, `local-test`)는 이전 릴리스 이미지를 보관하지 않음(`localPreviousSuccessfulReleases: 0`). 원격 CI·`production`은 현재+이전 3개 유지, DB 변경 전 백업은 계속.
- 견적 불러오기 실행본 반영(사용자 지시 "견적 불러오기 실행본에 반영해", `output/checkpoints/vquote-20261218/`, release `vquote-20261218`, 소스 `3b60a2dd` 동결 8,875개):
  - 서버·BMS만 교체. 다른 4웹·`ssoo-db-init`·보호 컨테이너 19개 불변. 새 마이그레이션 0건: 백업(15.6MB)·복원 연습 통과, `db:migrate:deploy`·`db:runtime:verify` exit 0, 바뀐 테이블 0. DMS 협업 상태 파일 이월.
  - 사전 검사 11/11(서버 BMS 견적·영업기회·계약·담당자 조회 테스트, `verify:storage`, 범위 패턴·디자인 등), `codex:platform-guard` 통과, 관리형 빌드(server·bms·db-init) 통과.
  - 이전 교체 도구 대비 변경: 서버+BMS 범위, 기준 실행분의 db-init 이미지가 정리되어 같은 동결 소스로 새로 빌드, 로컬 보관 정책 0에 맞춰 이전 BMS는 기록 직후 정리되는 것을 정상으로 판정하고 기록 이후 실패는 되돌리지 않고 유지보수 실패로 남김.
  - 결과 `activation/result.json` complete/passed/retentionPassed. 서버 `releaseSha=local-vquote-20261218`, 서버+5웹 health 200. 견적 추출 경로 2개(영업기회·계약)는 비로그인 401(없는 경로는 404). 이전 서버는 `ssoo-server-before-vquote-20261218`로 정지 보존(수동 관리), 이전 BMS는 정책대로 정리.
  - 미검수: 로그인 후 실제 견적서 파일 불러오기(AI 추출)와 원가 행 반영 화면. C: 여유 113→92GB(동결 소스 사본 8.9GB·이미지·빌드 캐시).
- Docker 전용 압축 2회(`output/checkpoints/space-reclaim-20261218{,-b}/`): `docker_data.vhdx` 64.6→41.2GB, 41.6→26.6GB. C: 여유 19.0→42.3GB, 42.0→56.9GB. 두 번 모두 복원 통과·marker 정리.
- Ubuntu `ext4.vhdx` 압축(사용자 지시 "니가 지금 해"):
  - 1차(`ubuntu-reclaim-20261218`)는 승인 파일 한국어(BOM 없는 UTF-8)를 PowerShell 5.1이 깨뜨려 확인 단계에서 멈춤. 변경 없음. 승인 파일은 ASCII 이스케이프로만 쓴다.
  - 2차(`ubuntu-reclaim-20261218-b`, 13:01): **압축 성공** 204.1→142.2GB, C: 여유 55.1→121.0GB(13:11 실측 113G). sparse VHD는 켜지 않았다(WSL 2.6은 `--allow-unsafe` 필요, 손상 위험).
  - 복원 단계에서 `docker start`가 exit 1 → `ssoo-server`만 `Exited 137`로 남음(나머지 20개 정상). 결과 `phase: failed`. 12-17과 같은 서버 시작 실패 유형이다.
  - 사용자 승인 후 같은 실행분 `ubuntu-maintenance.ps1 -Mode Recover`(관리자) 실행: 컨테이너 복원 통과, `ssoo-server` healthy, 소스 8,857개·자산 바이트·health 6개(4000 readiness, 3000~3004) 일치. 검증은 실패로 기록됐다(결과 파일 그대로 보존): 다른 프로젝트 `bud-d-api-1`·`bud-d-web-1`의 설정(Config+HostConfig) 해시가 압축 전 기준과 다르다. ID·이미지·실행·healthy는 같고, 기준에는 해시만 있어 바뀐 필드는 특정 못 함. `ssoo-server` 마운트는 순서만 다르다(정렬 비교 일치).
  - bud-d 해시 원인(사용자가 bud-d Codex 세션에 전달해 받은 답, 이 세션에서 재현 확인): Docker 데몬이 재시작 때 기존 컨테이너 설정을 복원하면서 `HostConfig.Dns`·`DnsOptions`·`DnsSearch`를 `null`에서 `[]`로 바꿨다. 세 필드만 `null`로 되돌리면 두 컨테이너 모두 압축 전 해시와 64자리 전부 일치한다. bud-d 쪽 설정 변경·재생성·`docker update`는 없었고, bud-d 쪽은 의도한 정상 상태라고 답했다. **실질 변경 없음.**
  - 표시 파일: 13:23 정기 예약 작업 `SSOO-Storage-Reclaim`이 남은 `recovery.json`을 먼저 처리하는 설계대로 컨테이너 실행·healthy 복원을 확인하고 `status: recovered`로 `maintenance.json`·`recovery.json`을 지웠다. 이 세션이 지운 것이 아니다. 13:33 런타임 점검은 platform·admin·bms·pms·dms·sns 모두 `ready`였고, C: 여유는 120.7GB다. **SSOO 빌드·배포 차단은 풀렸다.**
  - 재발 방지(구현): 비교 코드를 `scripts/storage/windows/runtime-read.py`로 옮겼다. 미설정 DNS 세 필드의 `null`/`[]` 차이만 같은 설정으로 인정하고, 시험 6건을 `verify:storage`에 넣었다. 저장 공간 가이드 "2026-12-18" 절과 CHANGELOG에도 기록했다. 다음 Ubuntu 압축은 이 파일을 실행 폴더로 복사해 쓴다.
  - 근거: `output/checkpoints/ubuntu-reclaim-20261218-b/evidence/`(result·journal·verify-before/after·state·스냅샷 차이·`scheduled-reclaim-20261218-132327.json`·`runtime-check-20261218-1333.json`). 저장 공간 가이드·CHANGELOG에 기록했다.

## 3번 결정 구현: 운영·검증 계정·데모 관리자 비활성화·로그인 조직 처리 — 2026-12-17 저녁 (Claude)

- 사용자 결정: 공용 운영 계정 `ssoo.admin`(LS ITC), `test.id` 비활성화, 검증 전용 계정·조직 신설(**검사 전부** 검증 계정으로), 로그인 조직 자동 생성 중단, 실제 계정 SQL은 **같은 GitLab의 독립 브랜치**, 운영·검증 계정 이메일은 **발송 안 되는 예약 주소**(`@ssoo.invalid`).
- 구현: 서버 사용자 동기화(조직 생성 제거), 데모 시드 `23_demo_verification_accounts.sql`, `61`에 `admin`·`ADMIN`·`test.id`·운영자 확인값, 검사 스크립트·DMS e2e 기본 계정 교체, 입력 폴더에 `ssoo.admin`·`QA` 조직·검증 계정 추가(원본 백업 `output/checkpoints/org-accounts-20261217/*.v3-before-qa.csv`), 데이터 저장소 `~/src/ssoo-org-data`(브랜치 `private/org-data`, GitLab만).
- 검증(`output/checkpoints/qa-accounts-20261217/`): 서버 시험 156묶음 1,324건, 격리 데모 DB 계정 쌍 비교 일치, 실제 DB 사본 리허설 통과(가이드 "검증 기록"). 리허설 DB·덤프·비밀번호는 삭제했다.
- **기존 검사 스크립트 기대값 문제 4건(계정과 무관, 데모 계정도 같은 실패)**: `verify-access-smoke`(`/users/profile`의 `roleCode`를 예전 필드로 판정), `verify-access-dms`(DMS 파일 트리 시험 문서 노출 판정), `verify-bms-core-runtime`(BMS 등록 업무 조직 필수 미반영), `verify-bms-domain-access-runtime`(기능 수 14→18 미반영). 고치지 않았다.
- **실제 로컬 실행본 DB 반영 완료(사용자 승인)**: 백업 → 60 반영(조직 `ORG-000001`~`000009`, 계정 4) → 사용자가 `ssoo.admin`·검증 계정 비밀번호 설정, `ssoo.admin` 로그인 → 재백업 → `61`(`operator_verified=ssoo.admin`). 활성 계정 4개(`ssoo.admin`·`qa.*`), 데모 `admin`·`test.id`·`viewer.han` 로그인 401, server·5웹 200. 백업 `output/private/orgdata-apply-20261217/`(실데이터, 공유 금지), 기록 `output/checkpoints/orgdata-apply-20261217/`. **이 실행본의 관리자는 이제 `ssoo.admin`뿐이다.** 검사 스크립트 4개(스모크·DMS 접근·BMS 핵심·BMS 도메인)는 같은 날 기대값을 고쳐 격리 실행본에서 통과했다. 서버 코드 변경(로그인 조직 처리)은 2026-12-18 로컬 실행본에 반영했다(`srvorg-20261218`: 서버만 교체, 마이그레이션 없음, 교체 중 DB 백업·복원 증명, 표 변경 0, server·5웹 200, 이전 서버는 정지 보존. 기록 `output/checkpoints/srvorg-20261218/`). 준운영은 데모 DB라 61 대상이 아니다.
- 매출 배분(3단계)은 설계 문서를 따로 써서 승인받는다.

## 통합분 로컬 실행본 반영·공간 정리·준운영 전환 준비 — 2026-12-17 오후 (Claude)

- 정리(사용자 승인 "예전 빌드 사본 등 없애도 돼"): 이전 동결 빌드 사본 16개(`output/private/*/build-context`, bmsscope 제외)와 로컬 Postgres의 이전 QA DB 27개를 지웠다(남은 DB: `ssoo_dev`). `output/private` 82G→11G. **C: 여유는 변하지 않았다**: Ubuntu `ext4.vhdx`가 191G(내부 사용 95G)이고 sparse가 아니라 WSL 안에서 지운 공간이 C:로 돌아오지 않는다. 반환하려면 이 세션을 끝낸 뒤 Windows에서 `wsl --shutdown` → `wsl --manage Ubuntu --set-sparse true` → Ubuntu에서 `sudo /usr/sbin/fstrim -av`가 필요하다(12-07 압축 시도는 독점 열기 실패, `docs/common/guides/storage-maintenance.md`). 이미지 빌드 뒤 C: 여유 약 24G.
- 로컬 실행본 반영(사용자 승인, release `gitlabint-20261217`, 원본 `f48888f3` 동결 8,861개): 가드 13단계와 플랫폼 가드(서버 155묶음 1,322건) 통과 → 이미지 4개(server·db-init·bms·admin) → 실제 DB 사본 리허설(마이그레이션 6개, `SI 구축`→`SI`, 검수/IT/테스트→`Z`, `NET30`→`G`, runtime verify 통과, 사본 삭제) → 교체 `complete/passed/retentionPassed`. DB 백업·복원 리허설 후 마이그레이션 6개 적용, 코드 목록(21/5/3/5)·이상 값 0·메뉴 1 확인. server·5웹 200, 새 엔드포인트 무인증 401. 기록: `output/checkpoints/gitlabint-20261217/`. `runtime-admission.json`은 만들지 않았다(사용자 결정 대기).
- 인수인계 문서: [GitLab CRM 작업 → BMS 통합 인수인계](docs/bms/guides/gitlab-crm-integration-handover.md)(`b035274f`). 팀원 커밋 수는 23개(병합 메시지의 26은 오기).
- 준운영(lsiddms01) 조사: 진단에 읽기 전용 DB 형태를 추가(`023d4da1`)해 파이프라인 #233 진단으로 확인. compat DB, 팀원 CRM 마이그레이션 5개 기록, 저장 값 미변환, 변환표에 없는 `업무 시스템` 1건, 조직은 이전 유형 13개, `cms` 스키마 21개 표.
- 사용자 결정: **준운영 DB 전체 새로 구성**("기존 데이터 다 버려도 되는데" → "DB 전체 새로 구성"). CI에 1회 초기화와 이전 이름 release 기록 처리를 넣었다(마커 `scripts/ci/staging-db-reset-from` = `231-b5894b23…`, 배포 가이드 "1회 DB 초기화"). push 뒤 파이프라인이 verify→plan→build→db_check(빈 DB 리허설)까지 자동 실행한다. **`deploy_dev`(실제 초기화)는 결과 보고 후 사용자 승인으로만 누른다.**
- **준운영 전환 완료(사용자 승인 "진행해")**: 파이프라인 #234 verify→plan→build→db_check(reset, 빈 DB 구성+업그레이드 2회 통과)→`deploy_dev` 성공. 백업 `~/.local/state/ssoo/releases/234-acd9ee0a…/staging-backup`(50M), 이전 `crm` 컨테이너 제거, DB 재생성. 직접 확인: server·3000~3004 모두 200, `releaseSha=acd9ee0a`, 3001 제목 `SSOOT Business`, 데모 `admin` 로그인 200, `/api/bms/labor-unit-prices` 200. 화면별 기능은 브라우저로 확인하지 않았다. **준운영 로그인은 이제 데모 계정이다(팀원 안내 필요).** 마커 파일은 사용 후 삭제했다.
- 결정 확정(3번, 2026-12-17): 공용 운영 계정 `ssoo.admin`(LS ITC), `test.id` 비활성화, 검증 전용 계정·조직 신설, 로그인 조직 자동 생성 중단(`87dd0dd6` 해당 부분 반영), 실제 계정 SQL은 GitLab 전용, 매출 배분은 계약별 금액 기본+모든 형태 지원. 기록: `docs/common/guides/org-account-data.md`. **구현은 아직.**
- (이전 보류 항목, 위 결정으로 대체) `87dd0dd6`의 로그인 조직 처리 변경(조직 자동 생성 중단) 반영 여부, 3번 결정 항목(운영자 계정·소속, `test.id`, 검증 스크립트 대체 계정, 매출 배분 단위).

## GitLab CRM 작업 BMS 통합·양쪽 push — 2026-12-17 (Claude)

push 사전검사에서 GitLab `development`(`b5894b23`)가 로컬과 갈라져 있었다. 팀원(seulki.kim)의 커밋 23개(11-10~12-15; 병합 커밋 메시지의 26은 잘못 센 숫자)가 CRM 이름 기준(`bb783855`)으로 올라가 있었고, 12-11에 올린 `98b7b3a8`은 그 브랜치에 없었다. 사용자 지시("머지 해야돼 통합 진행해야 함")로 통합했다.

- 방식: 팀원 변경을 BMS 코드에 기능별로 옮긴 커밋(`343976a8`..`3507d204`, 각 커밋에 `Ported-from`)을 쌓고, `d52fd896`(strategy ours)로 GitLab 이력을 병합했다. 강제 push 없이 GitLab이 fast-forward된다.
- 사용자 결정(2026-12-17):
  - `87dd0dd6` 조직 통합(division 1000) 스크립트는 반영하지 않았다. 조직 범위 설계와 충돌한다.
  - 사업 코드는 고정 목록으로 하고, 저장된 값도 바꾼다(예: SI 구축→SI, NET30→G, 목록 밖 계열→Z). 목록 밖 사업구분·수금조건이 있으면 마이그레이션을 멈춘다.
  - 사업계획 등록 그리드는 원 단위로 바꿨다.
  - 예상 계약일자·계약일자는 저장할 때마다 필수다. 기존 자료는 다음 수정 때 입력해야 한다.
- 새 launch migration 6개(`20261217100000`~`20261217150000`): 업무 코드, 내부인력 단가, 계약일자, 사업계획 고객사, 견적 직인, 내부인력 단가 메뉴.
  - 실제 DB 복사본에서 마이그레이션과 값 변환을 확인했다(1단계 에이전트, 일회용 컨테이너).
  - **실행본(실제 DB·컨테이너)에는 아직 반영하지 않았다.** 다음 반영에서 위 변환이 실제 DB에 적용되므로 백업·리허설 뒤에 진행한다.
- 통합 중 고친 것:
  - worktree에서 커밋하면 훅 자체 시험이 저장소 설정을 덮어썼다(`core.bare=true`, 가짜 작성자). 설정을 복구하고 원인을 고쳤다(`343976a8`).
  - 새로 시드한 DB에 BMS 사업부 매핑이 없어 BMS 등록이 막혔다(12-11 조직 범위 작업부터). 데모 시드 62를 추가했다(`3507d204`).
  - 코드값으로 바뀐 사업구분·계열을 6개 화면이 원시 값으로 보였다. 코드명으로 바꿨다(`561ae00d`).
  - 생성 문서(OpenAPI·DB)를 다시 만들었다. OpenAPI 생성기는 `apps/server/dist`를 읽으므로 Prisma client 생성·서버 빌드 뒤에 실행해야 한다.
- 검증:
  - 플랫폼 가드(서버 155묶음 1,322건, 앱 빌드 전체)와 DB 계약 시험 19건을 통과했다.
  - BMS Ralph 격리 실행(4105/3105/3110, 데모 시드 DB)에서 브라우저 검수 27항목을 확인했다. 내부인력 단가 메뉴·등록, 영업기회·계약 필수 날짜와 저장, 등급 단가 채우기, 견적서 회사 양식과 직인, 사업계획 원 단위·고객사·행 전체 붙여넣기·저장, 실적 병합 셀, Admin 인력등급, 화면별 코드명이 대상이다. 콘솔 오류 0, 실제 실행본 요청 0. 기록은 `output/checkpoints/gitlab-integrate-20261217/`.
  - 관찰(팀원 버전과 같음): 사업계획에 직접 입력한 금액은 저장·재조회 뒤에 천 단위 구분이 붙는다. 사업명이 빈 데모 행은 실적 화면 사업명 칸에 계열 코드가 보인다(서버 대체값).
  - 미검수: 견적 parity 스크립트(BT-06 고정 fixture 필요), 계정별 권한 범위, 모바일 화면.
- 팀원 안내 필요: 팀원 작업은 통합 브랜치(`development` = 이번 push)에서 이어야 한다. CRM 이름 경로(`apps/web/crm` 등)는 더 이상 없다.
- 인수인계 문서: [GitLab CRM 작업 → BMS 통합 인수인계](docs/bms/guides/gitlab-crm-integration-handover.md) — 팀원 커밋별 처리, CRM↔BMS 이름·마이그레이션 대응표, 이어서 작업하는 방법, 스테이징 전환 상태. `87dd0dd6`의 로그인 조직 처리 변경(조직 자동 생성 중단)은 사용자 결정 대기.
- 스테이징: 파이프라인 #232가 verify에서 멈춤(`[release] Manifest must contain all seven services`, 스테이징 배포 기록의 `crm` 서비스). 스테이징은 팀원 CRM 버전(#231)으로 정상. 사용자 결정 "전환 계획 후 진행": 스테이징 DB 읽기 전용 조사 → CI 전환 코드 → 스테이징 DB 사본 리허설 → 보고 후 배포. 전환 전 `development` push는 verify에서 계속 멈춘다.

## 입력 폴더 v3·공간 확보·BMS 조직 범위 실행본 반영·push — 2026-12-17 (Claude)

사용자 지시("4번을 먼저 진행하고 1번과 2번까지 진행해. 그리고 3번 진행할 거야. 필요하다면 당장 c드라이브 공간 확보까지 진행해. 특히, c드라이브의 실제 용량을 확보하도록 해."). 번호는 12-11 오후 인계의 "승인이나 결정이 필요한 일" 순서다.

- 4번 입력 폴더 v3:
  - `C:\dev\ssoo-org-accounts-input`을 v3 열로 바꿨다. v2 원본은 `output/checkpoints/org-accounts-20261217/user-input-v2-backup/`에 있다.
  - "BMS 사업부 키"는 전선/기계ITO사업부에 자기 키, 그 아래 팀 5개에 `CM-ITO-BU`를 넣었고, LS ITC·운영본부는 비웠다.
  - 안내·작성예시는 저장소 v3로 바꿨다. 계정은 아직 없다.
  - `pnpm db:org-accounts /mnt/c/dev/ssoo-org-accounts-input`의 오류는 "사용 중인 관리자 계정 없음" 1건뿐이다(3번 결정 대기).
- C: 공간: Docker 전용 압축을 반영 전·후 두 번 했다. C: 여유는 20.35 → 47.56GiB(반영 전) → 반영 후 24.16 → 36.27GiB다.
  - 첫 압축 뒤 `ssoo-server`가 인증서 bind 준비 전에 시작해 실패했고, 공식 Recover로 복원했다.
  - 상세는 `docs/common/guides/storage-maintenance.md`의 2026-12-17 절.
  - 목표 60GiB 미달. 남은 큰 항목은 이전 동결 빌드 사본(`output/private/*/build-context`)과 Postgres의 이전 QA DB들이다. 삭제와 Ubuntu 디스크 압축은 사용자 확인 대상이다.
- 1번 실행본 반영(release `bmsscope-20261217`, HEAD `89acedb9`):
  - 마이그레이션 `20261211120000_bms_organization_scope`를 적용하고 서버·BMS·Admin을 교체했다.
  - 근거와 화면 결과는 `docs/bms/planning/2026-12-11-organization-scope-design.md`의 "1단계 실행본 반영"과 `output/checkpoints/bmsscope-20261217/`에 있다.
  - 이전 컨테이너는 `ssoo-{server,bms,admin}-before-bmsscope-20261217`로 정지 보존했다. 반영 전 DB 백업은 `output/private/bmsscope-20261217/activation/database-before.dump`다.
  - 정리 단계가 등록된 만료 웹 롤백 5개(`*-before-tabbar-ro-20261210-r2`)를 지웠다.
  - 하네스 문제와 보존 기록:
    - 가드 r1은 manifest 사본 누락으로 실패했다.
    - 플랫폼 가드 r1은 install/generate 없이 돌아 Prisma 타입 오류가 났다(`r1-harness/`).
    - 빌드 기록은 `build-images.py`의 문장 위치 오류로 이미지 3개가 빠졌다. 빌드 4개는 모두 exit 0이었고, 태그에서 다시 확인해 기록했다(`build/result.r1-record-bug.json`, `finalize-build-record.py`).
  - 서버 컨테이너 레이어의 DMS 협업 상태 파일(`.dms-collaboration-state.json`, system 템플릿 push-failed 상태)은 새 서버로 옮겼다. 이 파일을 볼륨으로 옮기는 것은 남은 과제다.
  - 남은 것:
    - `runtime-admission.json`(다음 반영의 기준 파일)은 만들지 않았다. 이전 절차는 `reviewed-source-overlay.json`에 `approved: true`를 요구하는데, 별도 검토 없이 이를 쓰는 것을 도구가 막았다. 사용자가 검토 기록 방식을 정해야 한다.
    - 그때까지 다음 반영의 기준은 `output/checkpoints/bmsscope-20261217/activation/result.json`과 `plan.json`이다.
    - 실행본에서 저장 흐름(매핑·공유·실행 팀 변경)과 다른 계정 범위는 검수하지 않았다.
    - `ssoo-db-init` 컨테이너는 이전 이미지 그대로다.
- 2번 push: 사용자 결정("그대로 양쪽 push", 실제 조직명 공개 허용). GitLab development가 갈라져 있어 먼저 통합했다(위 "GitLab CRM 작업 BMS 통합" 절).
- 3번 결정 대기:
  - (1) 시스템 운영자 계정·소속 방식
  - (3) `test.id` 처리
  - (4) 데모 계정을 쓰는 검증 스크립트의 대체 계정
  - 매출 배분 단위

## 남은 점 처리·조직/계정 실데이터 준비 — 2026-12-11 오후 (Claude)

사용자 지시("남은 점 모두 처리하도록 하고 … 조직 구조와 계정쪽을 실제 데이터에 맞게 넣고 시드 데이터 스크립트 등도 만들어서 데이터 한번 정리"). 답변: 실계정은 시드 SQL에 넣어 커밋, 데모는 비활성(삭제 아님), 운영자 계정 방식은 검토 필요, 조직도는 입력 양식부터. push·실행본 교체 없음.

- 사업부 첫 조회: 사업계획(등록·Preview)·원가/AMS가 사업부 칸에는 ADMIN을 보여 주면서 첫 조회는 무범위로 보내던 문제를 `useBmsDivisionQueryDefault`(`apps/web/bms/src/components/common/BusinessOrganizationField.tsx`)로 고쳤다. 사업부가 없는 경로에서는 기본 사업부를 확인할 때까지 첫 조회를 미루고 `router.replace`로 경로에 넣는다. 사업부 확인 불가 시 기존 동작을 유지한다. 로컬 빌드 3011(origin 3001 유지, 쓰기 차단): 무범위 요청 교체 전 10 → 0, 명시 사업부 경로 유지, 탭 중복·오류 0, 정상 로그아웃(`output/checkpoints/bms-division-query-20261211/`). 하네스 r1·r2는 Chromium 로컬망 차단 플래그·SSE 처리 누락으로 실패해 보존했고, PMS 하네스와 같은 설정으로 r3가 통과했다. 실행본 미반영(승인 필요). 실적 화면은 기존 필드 `onChange`→`router.replace` 방식이라 범위에서 제외했다.
- 임포트 실제 DB 원자성: 격리 사본(`ssoo-qa-importdb-20261211`, tmpfs, 127.0.0.1:55433, 개발 DB 읽기 전용 덤프 복원, 실행 후 삭제)에서 서비스를 직접 호출하는 `output/checkpoints/bms-import-db-20261211/import-db.spec.ts`가 2/2 통과했다(r7). 3건 동시 임포트 ×3회는 매번 1건만 등록됐다(라인 9). 5번째 라인 쓰기를 실패시키면 라인·원장·이력이 그대로 유지되고, 주입을 제거한 재임포트는 정상이다. r1~r6은 jest ESM/타입 재수출/DI 설정 누락 등 하네스 문제였고 보존했다. 체크포인트 전용 jest/tsconfig를 썼으며 저장소 설정은 바꾸지 않았다.
- 조직·계정: 양식을 실제 권한 모델에 맞게 고쳤다. 서비스별 관리자는 DB 제약상 없다(approval은 viewer/user/manager). 플랫폼 관리자는 공통 역할 `admin`이다. 직위 시트를 추가하고, 테이블에 없는 정렬순서 열은 뺐다. 이전 양식은 `output/checkpoints/org-accounts-20261211/*.r1.*`로 보존했다.
  - 변환기 `apps/server/scripts/org-accounts-seed.mjs`와 시험 5개, 데모 비활성화 `61_demo_accounts_deactivate.sql`을 추가했다. 절차는 `docs/common/guides/org-account-data.md`.
  - 격리 사본(`ssoo-qa-orgaccounts-20261211`, 삭제됨) 검증은 `output/checkpoints/org-accounts-20261211/isolated/`(`apply-log.txt`, `access-r2/access.json`, `guard-variant.out`)에 있다. access-r1은 비활성 데모 계정에서 BMS 작업자 거절 예외를 값으로 기록하지 않아 실패했다(예상 동작).
  - 사실 정정: Microsoft 로그인은 이메일이 아니라 tenant+oid 외부 식별로 찾는다. 시드 계정은 가입 신청 승인 때 같은 이메일로 연결된다. SMTP·Microsoft 연결은 보류 상태라, 비밀번호 계정은 관리자가 사용자 관리에서 초기 비밀번호를 정한다.
- 텍스트판 양식: 사용자 PC에 오피스가 없어("cvc 든 뭐 플레인 텍스트류로") CSV 폴더 양식 `packages/database/prisma/seeds/input/org-accounts-csv/`를 추가했다. 변환기는 폴더도 받으며, 겸직 구분자로 `;`도 받는다. 시험 8/8 통과. 작성이 끝나면 `pnpm db:org-accounts /mnt/c/dev/ssoo-org-accounts-input`으로 검증한다(아래 v2 참고).
- 양식 v2: 사용자 지적("조직코드는 내부에 채번 체계가 있지 않았나?")에 따라, 양식 코드를 영구 `org_code`로 쓰던 오류를 고쳤다.
  - 조직코드는 DB가 `ORG-######`로 발급하고, 양식은 "조직 키"(`source_code`)만 받는다. 데모 조직 키는 거절한다.
  - 격리 재검증 `output/checkpoints/org-accounts-20261211/isolated-r2/`에서 upsert의 시퀀스 소비(6→12)를 발견했다. r1은 보존했다. 갱신과 신규 등록을 분리한 뒤 6을 유지했다.
  - 이전 xlsx와 생성기는 `*.r2.*`로 보존했다.
  - 사용자 PC 보안 정책상 `\\wsl.localhost` 경로에 저장할 수 없다. 편집 폴더를 `C:\dev\ssoo-org-accounts-input`(`/mnt/c/dev/...`)으로 옮겼다. 이전 WSL 사본은 미편집 상태를 확인한 뒤 삭제했다.
  - WSL에서는 Windows 바탕 화면·문서 폴더 접근이 거부된다.
- 실조직 입력 진행: `C:\dev\ssoo-org-accounts-input\조직.csv`에 사용자 메시지 기준으로 8개 조직을 채웠다.
  - LS ITC > 운영본부 > 전선/기계ITO사업부 > 전선사업팀·엠트론사업팀·FCM운영팀·SCM운영팀·Ext.ERP운영1팀
  - 키는 `LSITC`, `OPS-HQ`, `CM-ITO-BU`, `*-TEAM`이다. 계정은 아직 없다.
- BMS 범위 재설계: 사용자 결정으로, 사업부를 조직별 명시 매핑과 직책(AM·조직장) 기준으로 정한다.
  - 상위 조직장은 조회만 하고, 팀원은 목표 조회가 가능하다.
  - 업무 권한은 신청 후 허용하는 방식이다. 참여 조직·매출 배분은 따로 다룬다.
  - 정정 사항:
    - 소유는 사업부로 유지하고, 팀은 영업기회·계약의 "실행 팀"으로 둔다.
    - 참여 조직은 그 조직의 AM만, 할당 직원은 본인만 본다(PMS 멤버 패턴).
    - 업무 권한 승인자는 플랫폼 관리자와 대상·상위 조직의 조직장이다.
  - 설계 `docs/bms/planning/2026-12-11-organization-scope-design.md`의 1단계는 승인되었다("조회/수정 고르는 방식으로 하고 1단계 진행해").
  - 1단계 서버·DB를 구현했다(로컬 커밋).
    - 내용: 매핑·공유 테이블, `ORG_DUTY/AM`, 범위 판정, 목록 필터, 실행 팀·공유·조직 매핑·사업부 선택 API, 배포 호환 매핑.
    - 격리 DB `ssoo-qa-bmsscope-20261211`(127.0.0.1:55434, tmpfs, dev 읽기 전용 덤프 복원)에서 migrate/runtime/baseline 검증을 통과했다. 실제 DB에는 반영하지 않았다.
  - 1단계 화면·Admin 직책 선택·입력 양식 v3도 구현했다(로컬 커밋, 실행본 미반영).
    - 격리 통합 확인(`output/checkpoints/bms-scope-20261211/`): 계정 9종과 관리자, 공유 전·조회·수정·할당·해제가 설계와 같았다.
    - 이 과정에서 자료별 권한 판정이 사업부를 대상 조직으로 넘겨 팀·상위 소속자의 조회·수정을 막던 결함을 고쳤다. 사업부 자신은 실행 팀 후보에서 뺐다.
    - 화면은 격리 서버 4400, BMS 3401, Admin 3400에서 PC와 390px로 확인했다.
      - 격리 사본만 DMS 경로를 scratch로 바꾸고, 메일·임베딩 연동을 끄고, QA 계정 비밀번호를 넣었다.
      - 확인 뒤 프로세스를 정지했다. 실행 중인 컨테이너는 그대로다.
    - 사용자의 작성 폴더 `C:\dev\ssoo-org-accounts-input`은 아직 v2다. 변환기는 v2를 받지만 BMS 매핑과 직책을 넣으려면 v3 열이 필요하다.
  - 실행본 반영(서버 마이그레이션 + BMS·Admin 웹)은 사용자 승인 대상이다. 반영 직후 매핑은 배포 호환 매핑뿐이다. 실조직 반영 전에 BMS 설정이나 양식 v3로 팀을 사업부에 붙여야 한다.
  - 남은 질문: 매출 배분 단위(3단계).
- 결정 대기(사용자): (1) 시스템 운영자 계정·소속 방식. (2) [해결: 조직별 BMS 사업부 매핑] (3) `test.id`(관리 화면 생성, 개인 메일) 처리. (4) 데모 계정을 쓰는 검증 스크립트(`verify:access-smoke`/`verify-access-dms` 기본 `viewer.han`, BMS 실행본 검증 `pm.kim`·`am.park`·`viewer.han`)의 대체 계정. 실제 양식 수신 후 `60_org_accounts.sql` 생성 → 격리 반영 → 실제 반영 승인 순서로 진행한다.
- push 대기: `d0aa969e` 이후 로컬 커밋들(승인 필요).

## 공간 확보·BMS 사업계획 임포트 실행본 반영 — 2026-12-11 (Claude)

사용자 지시("실행본 반영하고 화면 검수까지 해. 근데 그 전에 … 실제 압축까지 진행해서 용량 확보부터 하자. 이후 원격 양쪽에 모두 푸시까지").

- 공간: 빌드 캐시 정리(`docker builder prune -a --filter until=20h`, 32GB)를 먼저 했다. 이어 Docker 디스크만 관리자 예약 작업 `SSOO-Storage-GridUxReclaim-20261112`로 압축했다(Ubuntu·이 세션 유지). VHDX 94.6→65.3GB, C: 여유 13.8→39.8GiB, 컨테이너 36개·실행 19개 복원, 6개 health 200. 근거: `output/checkpoints/space-reclaim-20261211/`(`result.json`, `verified.json`).
- 현재 기준: `output/checkpoints/ui-layer-bmsplan-20261211/runtime-admission.json`(SHA `961afe5af1c12beb4dfbe7e7f65b131eff8ba70bc1aa8fc42aca6fbc09e52248`). 동결본 `output/private/ui-layer-bmsplan-20261211/build-context`는 직전 8789 동결본을 HEAD `b0f40881` 빌드 입력과 맞춘 것이다(26파일 변경, 8798개, manifest `281c45d4…`). 로컬 도구 파일(`.tmp-bin`, `.vscode`, `output/`, `.env.production.example`)은 계속 제외한다.
- 검사: guard 13단계 통과(사업계획 서버 시험 53, 정확 원 5, 금액 표시 9, 프록시 13, bms-template, frame, pattern/design, docs, sync, preflight). platform-guard도 통과했다.
- 빌드: 1차 서버 빌드는 동결본에 `.env`가 없어 `SSOO_TLS_CA_CERT_FILE`이 `/dev/null`이 되었고, 사내 TLS 중계(LSITC_ePrism) 때문에 `cdn.sheetjs.com` xlsx 다운로드가 실패했다(`build-r1-tls-ca-missing/`). 이전 웹 빌드는 캐시에 xlsx가 있어서 통과했고, 오늘 캐시 정리 후 드러났다. 원본 `.env`의 같은 공개 CA 경로만 `build-images.py`에 넘겨 2차 빌드가 통과했다. 이후 동결본 빌드에는 이 값을 넘겨야 한다.
- 교체: 서버도 교체할 수 있도록 `activate.py`(release `bmsplan-20261211`)를 썼다. 서버 복제본은 기존 6개 bind/volume 마운트·별칭·포트를 그대로 쓰고, 바뀐 환경값은 `SSOO_RELEASE_SHA` 하나뿐이다. 결과 complete/passed/retentionPassed. 이전 서버·BMS는 `ssoo-{server,bms}-before-bmsplan-20261211`로 정지 보존했다. 서버는 마운트가 있어 보존 이력의 자동 만료에서 빠진다(수동 정리 대상). 만료된 `ssoo-bms-before-bms-empty-scroll-20261209` 1개만 정리됐고 보호 33개는 바뀌지 않았다. DB는 변경하지 않았다.
- 화면 검수: `ui-layer-bmsplan-20261211/qa/bmsplan.mjs`로 BMS 사업계획 1280/390 화면을 교체 전·후 비교했고 값이 같으며 오류는 0이다. 새 import template/validate 경로는 교체 전 웹 404였고, 교체 후 서버 JSON 404 "BMS business plan not found"(없는 ID 999999999, 쓰기 없음)를 받는다. 서버 교체 회귀로 `observer-delivery-20261210/qa/shell5.mjs` 5앱을 돌렸다. 직전 실행과 같은 조건(글꼴 설정 없음)에서 admin·PMS 차이 0이고, 글꼴 설정을 켠 실행의 차이는 사용자 메뉴 글자 폭 등 글꼴 차이다. BMS 설정 1280 첫 캡처에서 이력 표가 3회 중 2회 아직 로딩 중이었다. 원인은 변경 없는 `/api/bms/operations/overview`(약 1.7초)가 캡처 대기(1.8초) 경계에 걸린 것이며, 같은 실행의 이후 캡처와 3회차는 일치한다. 정상 로그아웃, 남은 브라우저 0, 6개 health 200.
- 임포트 흐름 검수(사용자 지시 "테스트 데이터 만들어서 임포트 흐름까지 검수해"): 시작 전 사업계획 4개 테이블은 모두 0이었고 백업을 남겼다(`output/private/bmsplan-import-qa-20261211/before-business-plan-data.sql`).
  - 계정: admin은 주 소속이 ADMIN(org 4) 하나이고 플랫폼 관리자라 새 계정·권한 없이 진행했다.
  - 흐름: `/business-plan?mode=source-compatible`에서 `조회`(조직 연결) → `최초 차수 생성`(빈 2026년 1차) → 양식 받기(35열, 계획 ID·사업부·연도 바인딩) → 국내외 오류·수식 파일 거절(저장 0, 임포트 비활성) → 정상 3행 검증(합계 일치, 저장 0, 390px 넘침 없음) → 임포트(3행, 라인 9 = 3행 × 3개 연도, 연도별 합계 정확) → 재임포트 400 "빈 사업계획에만" → 일반 보기 1.84억/0.75억·3행 → `최신 차수 삭제`.
  - 정리: 원장·라인·실적 0, 이력 `bms_business_plan_h` 8건만 남았다. 허용한 쓰기는 생성·검증·임포트·삭제뿐이며 그 밖의 차단 0, 콘솔 오류는 의도한 400 3건, 정상 로그아웃.
  - r1(계획 107)은 스크립트가 라인 수를 3으로 잘못 기대해 중단됐지만 정리까지 완료됐다. r2(계획 108)는 전체 통과했다(`ui-layer-bmsplan-20261211/import-qa/`, `summary.json`).
- 남은 것: (1) 동시 임포트와 쓰기 도중 실패 시의 실제 DB 롤백은 재현하지 않았다. `사업계획 등록`은 사업부 ADMIN을 표시하지만 첫 조회에 조직이 빠지는 기존 미해결 항목이 그대로다(`조회`를 눌러야 연결). (2) 교체 후 C: 여유가 약 20GiB로 다음 guard 시작 기준(28GiB)에 못 미친다. (3) admin 세션은 12/16에 자연 만료된다.

## 관찰 콜백 수정 실행본 교체·5앱 검수 — 2026-12-11 (Claude)

사용자 승인("실행본 교체 진행하고 5앱 검수까지 해")으로 `4ec406e7`의 공용 관찰 콜백 4곳 수정을 5웹 실행본에 반영했다. push 없음, 서버·DB 변경 없음.

- 현재 기준: `output/checkpoints/ui-layer-observer-20261210/runtime-admission.json`(SHA `74dd07d6296fcaefdc67de37586e2452bf62101dc7ee9739317b3da7ef55eb75`). 동결본 `output/private/ui-layer-observer-20261210/build-context`(직전 8788 동결본 + web-shell 4파일·`package.json`·`scripts/verify-observer-state-delivery.test.mjs`, 8789, manifest `01632d4d…`). HEAD 미배포 BMS 사업계획 변경은 계속 제외.
- 동결본 guard 1차는 C: 여유 21.8GiB < 시작 기준 28GiB로 시작 전 중단(`guard-r1-start-reserve/`, 변경 없음). 사용자 지시("니가해")로 Windows `%TEMP%`의 Visual Studio 설치 다운로드 캐시 `lajwt0ft`·`1mnl1tnc`(8.3GB, 설치 프로그램 미실행, 12/09 13:54 이후 미변경)만 삭제해 29.7GiB 확보(`space-recovery/temp-cleanup.json`). WSL swap·원격 데스크톱 추적 로그(사용 중)는 유지. 그 뒤 guard 9단계·platform-guard·관리형 빌드 통과.
- 교체(`activation/`, release `observer-20261210`) complete/passed/retentionPassed. 이전 5웹은 `ssoo-*-before-observer-20261210`로 정지 보존. 보존 이력 현재+이전3(observer·tabbar-r2·bms-empty-scroll·rounding-scroll 이미지)=4. record-release가 이전 이미지(롤백 포함)와 현재 이미지를 각각 기록하므로 같은 receipt 해시 2건은 정상. 만료된 `ssoo-*-before-rounding-scroll-20261209` 5개만 삭제, 보호 26개 불변. 교체 후 C: 여유 약 15GiB.
- 실제 실행본 검수: 5앱 `observer-delivery-20261210/qa/shell5.mjs` 교체 전·후 13/13씩 65개 값 동일(목록 카드/표, 템플릿 영역, 사용자 메뉴, 알림 패널이 헤더 아래 정렬), 오류 0, 정상 로그아웃·익명 확인. DMS 방문 경로에는 목록 없음, DMS `POST /api/home/seen` 1건은 검수 쓰기 차단. 탭바 `tabbar5.mjs`는 오전과 같은 글꼴 설정(`FONTCONFIG_FILE`)에서 판정·폭 25/25 동일(`after-observer-font-*`). 글꼴 설정 없이 돌린 `after-observer-*`는 자체 판정은 통과했고 폭 차이는 글꼴 차이다. PMS 수행 목록→상세→복귀 일반 0/10·trace 0/3, 대상·복귀·로그아웃 10/10. 남은 브라우저 0, 6개 health 200.
- 남은 것: (1) admin 세션 활성 15개(진단 10개 포함)는 사용자 전체 일괄 회수만 가능해 보류, 12/16 자연 만료. (2) C: 여유 약 15GiB로 다음 교체 시작 기준(28GiB)에 못 미친다. 다음 교체 전 Windows 유지보수(VHDX 압축, WSL 종료 필요) 또는 다른 공간 확보가 필요하다. (3) 이번 검수는 공용 shell 소비 화면·탭바·상세 전환 범위다.

## 남은 일 정리 — 2026-12-10 오후 (Claude)

사용자 지시("1차 후보 컨테이너 5개 정리해 남은 일까지 모두 정리하고"). push·실행본 교체 없음.

- 1차 정지 후보 `ssoo-*-candidate-tabbar-ro-20261210` 5개 삭제: 공용 실행 잠금 안에서 정지 상태 재확인 후 `docker rm`(마운트 0, 이력 미등록, 이미지는 현재 실행본과 공유되어 이미지 삭제 없음). 삭제 전 inspect·전후 목록 `output/checkpoints/ui-layer-tabbar-ro-20261210/r1-candidate-cleanup/`. 서버+5웹 health 200.
- 관찰 콜백 동기 setState 남은 곳: 실제로 React 상태를 바꾸는 4곳(`data-grid/grid.tsx`, `content-page-template.tsx`, `header.tsx`, `header-notification-center.tsx`)을 탭바와 같은 다음 frame 병합으로 수정. `view-tabs.tsx`·PMS `CodeManagementPage.tsx`는 스크롤 위치만 바꾸므로 제외. 회귀 `scripts/verify-observer-state-delivery.test.mjs`(수정 전 0/8, 후 8/8)를 `verify:ssoo-frame:raw`에 연결. web-shell·5웹 tsc, lint, verify:ssoo-frame, preflight 통과.
- 로컬 PMS 빌드(3012, origin 3002 유지): 수행 목록→상세→복귀 0/10(`claude-pms-ro-20261209/runs/observer-fix-local`). 목록 카드/표 전환, 사용자 메뉴 위치, 알림 패널 위치(900px에서 헤더 104px로 커질 때 패널 추종), 설정 색인 700px 숨김 11개 값이 현재 실행본과 동일·오류 0, 정상 로그아웃(`output/checkpoints/observer-delivery-20261210/runs/{before-runtime,after-local}`). 로컬 3012 종료, 남은 브라우저 0.
- 남은 것: (1) 이 4곳 수정의 실행본 반영은 사용자 승인 필요(5웹 공용 변경, 반영 시 4앱 실제 화면 검수 포함). (2) admin 세션 15개(진단 10개 포함)가 활성 상태다. 회수 수단이 사용자 전체 세션 일괄 회수(`POST /api/auth/admin/users/:id/sessions/revoke`)뿐이라 실사용 로그인까지 끊을 수 있어 실행하지 않았다. 진단 세션은 12/16 16:39~16:44 KST에 자연 만료된다. (3) `scripts/qa/dms-floating-reserve/__pycache__` 바이트코드 캐시는 삭제했다.

## 실행본 교체·5앱 검수 — 2026-12-10 (Claude)

사용자 승인("실행본 교체 진행하고 5앱 검수까지 해")으로 탭바 수정을 5웹 실행본에 반영했다. push 없음, 서버·DB 변경 없음.

- 현재 기준: `output/checkpoints/ui-layer-tabbar-ro-20261210/runtime-admission.json`(SHA `2f32d0d94ed1769703882a86beb78595723d58e92678c5604d0803db1b7bdb7e`). 동결본 `output/private/ui-layer-tabbar-ro-20261210/build-context`(이전 8787 동결본 + `tabbar.tsx`·`package.json`·`scripts/verify-tabbar-resize-delivery.test.mjs`, 8788, manifest `29c3516d…`). HEAD의 미배포 BMS 사업계획 변경은 의도적으로 제외. 동결본 guard 9단계·platform-guard·관리형 빌드 통과.
- 1차 교체(`activation/`)는 새 5웹 healthy·복구 등록·보존 기록 후 만료 롤백 `ssoo-dms-before-panelheight-20261209` 정리에서 "Rollback container changed"로 거부되어 전체 자동 롤백(삭제 0, 보호 컨테이너 불변). 원인: 12/10 05:57 재부팅 후 Docker가 미설정 `HostConfig.Dns/DnsOptions/DnsSearch`를 `null`→`[]`로 보고. 어긋난 6개 모두 이 3값만 되돌리면 기록 지문과 일치함을 실측. 사용자 선택에 따라 `scripts/storage/local-release.mjs` 정리 검사에서 그 표현 차이만 동일로 인정하도록 보정(커밋 `568313d0`, 회귀 82개·platform-guard 통과).
- 2차 교체(`activation-r2/`, release `tabbar-ro-20261210-r2`) complete/passed/retentionPassed. 이력 현재+이전3=4, 만료된 panelheight 롤백 1개만 제거, 보호 31개 불변. 이전 5웹은 `ssoo-*-before-tabbar-ro-20261210-r2`로 정지 보존. 1차 교체에서 만든 정지 후보 `ssoo-*-candidate-tabbar-ro-20261210` 5개(새 이미지, 미등록)는 증거로 남겨 두었으며 삭제하지 않았다.
- 실제 실행본 검수: PMS 수행 목록→상세→복귀 일반 0/10·trace 0/3 오류·토스트 없음, 대상 URL·목록 복귀 정상(`claude-pms-ro-20261209/runs/after-runtime-r2*`). 탭바 6지점 판정 교체 전과 동일(`tabcheck-after-r2*`, 기본 글꼴 재실행으로 폭도 일치). 5앱 탭바 390↔1280·이전 화살표·탭 전환 판정이 교체 전 기준선과 동일, window 오류 0, 정상 로그아웃·익명 확인(`ui-layer-tabbar-ro-20261210/qa/runs/{before,after}-*`). BMS 직접 주소 `/opportunities`·`/operations`는 교체 전·후 모두 계약 원장에 머물러 탭 2개로 검사. DMS `POST /api/home/seen` 1건은 검수 쓰기 차단에 걸린 것으로 탭바와 무관.
- 남은 것: (1) 관찰 콜백 내 동기 setState 동일 패턴 5곳(`data-grid/grid.tsx`, `content-page-template.tsx`, `header.tsx`, `header-notification-center.tsx`, PMS `CodeManagementPage.tsx`)은 미재현으로 미수정. (2) 1차 정지 후보 5개 정리 여부는 사용자 판단. (3) 이번 검수는 탭바·상세 전환 범위이며 다른 화면 전수·업무 저장 검수가 아니다. (4) 초기 진단 실패로 로그아웃 못한 admin 세션 약 11개는 7일 만료 대기.

## Claude 재개 결과 — 2026-12-09

아래 Claude 인계의 다음 순서 1~5를 수행했다. push·실행본 교체는 하지 않았다(사용자 승인 대기).

- 런타임: 서버+5웹 컨테이너/이미지가 `ui-layer-bms-empty-scroll-20261209/runtime-admission.json`과 일치, 6개 healthy·health200, 이전 BMS 롤백 컨테이너·이미지 보존. 정리되지 않은 브라우저 없음. 작업 전 `codex:preflight` 통과.
- PMS 원인 확정: 관찰자를 감싸지 않은 Chrome trace 4/4에서 상세 클릭 → 지연 로드 상세 화면 렌더 대기 → 다음 frame ResizeObserver 전달의 첫 콜백인 공용 탭바(`packages/web-shell/src/tabbar.tsx`) 스크롤 버튼 상태 변경 → React 마이크로태스크가 대기 렌더를 전달 도중 커밋(43~72ms, AG Grid setColumnDefs 포함) → 얕은 관찰 대상 크기 변경 → 오류. 앞선 "비활성 수행 목록 변경146/200"은 이 커밋의 결과. `resizeobserver-source-hypotheses.json`의 탭바 소유 추정은 맞았지만 기전은 화살표 폭 루프가 아니라 대기 렌더의 전달 중 커밋이다.
- 수정: 탭바 관찰 콜백만 다음 animation frame으로 미룸(frame 병합·cleanup 취소). 바깥 폭 reveal·안쪽 폭 스크롤 버튼 갱신 유지. 회귀 테스트 `scripts/verify-tabbar-resize-delivery.test.mjs`(수정 전 0/3, 후 3/3)를 `verify:ssoo-frame:raw`에 연결.
- A/B(같은 로컬 빌드 경로, 수정 전 번들 해시가 현재 실행본과 동일, 3012에서 실행하고 브라우저 origin은 3002 유지): 수정 전 trace 6/6·일반 3/10 재현 → 수정 후 0/6·0/10. 탭 스크롤 버튼·active 노출·화면 크기 왕복·상세/복귀 6지점 값이 기존 실행본과 동일. 증거 `output/checkpoints/claude-pms-ro-20261209/`(run.mjs, tabcheck.mjs, runs/*).
- BMS 운영 카드: 새 정상 세션에서 codes6·boundaries6 첫 식별값·마지막 정의 실제 휠 도달, 12장 직접 읽음(한글 글꼴은 진단 브라우저 전용 fontconfig). 원 재개 스크립트는 끝까지 스크롤된 내부 Grid(overscroll contain) 위 휠 좌표로 실패(r1 원본 보존), 휠 지점을 페이지 본문이 실제 받는 곳으로 고른 판정으로 2회 연속 12/12. 업무 쓰기0, 정상 로그아웃·익명 확인. 증거 `output/checkpoints/claude-bms-ops-20261209/`.
- 남은 것: (1) 수정 반영 실행본 교체(5웹 공용 변경 — 사용자 승인 필요) 후 실제 실행본 PMS 재검수와 Admin/BMS/DMS/SNS 탭바 화면 검수. (2) 같은 패턴(관찰 콜백 내 동기 setState)이 `data-grid/grid.tsx`·`content-page-template.tsx`·`header.tsx`·`header-notification-center.tsx`·PMS `CodeManagementPage.tsx`에 있으나 이번 재현 흐름에서는 발생하지 않아 미수정(별도 판단 대상). (3) 진단용 로컬 빌드는 `apps/web/pms/.next`와 `packages/web-shell/dist`(둘 다 git 무시)에 남아 있음.

## Claude 인계 — 2026-12-09 16:14 KST

인계 내용 보존 커밋: `ba681d1f41e7a697ae00f3ad2ade80c755598ef6` (4개 문서, lint/preflight 통과, push 없음). 이 해시를 남기는 후속 기록 커밋이 있으며 코드 checkpoint는 아래 `d033f9df`이다.

### 목표·사용자 확정

WSL 회사 정책 예외 재부팅 후 중단된 5앱 공통 폼·목록·팝업 후속 구현/검수를 마무리한다. 프로그램별 변경 책임, 핵심 작업 노출, 판단 정보·이동 문맥·실패 복구를 보존한다. 표시용 fixture와 실제 데이터, 기능 성공과 사용성 성공을 구분하고 일부 화면 결과를 전수 통과로 확대하지 않는다. 주간 사용률95% 이상에서는 새 단계/실행본 교체를 하지 않는다. 로컬 커밋만 남기며 push하지 않는다.

### 보존 커밋·현재 실행본

- 코드 checkpoint: `d033f9dfdc719cbc17816d07d9796126f85e12cc` (누적344파일, lint/preflight 통과). 진행 기록 checkpoint: `5b5f1d6b24490798a6f10e0279947abbdbc782b0` (lint/preflight/docs/sync 통과). 이후 인계 기록은 이 섹션을 추가하는 커밋에 보존한다.
- 최신 기준: `output/checkpoints/ui-layer-bms-empty-scroll-20261209/runtime-admission.json`, SHA `f2710bbaf08d8566ab97f20a134f0e36a5b6254a95dccd7632083a76dc1c0db8`. BMS만 교체 완료, 다른4웹·서버는 기존ID/이미지/시작시각 유지. 서버+5웹 health200. 이전 `ui-layer-rounding-scroll-20261209/runtime-admission.json`은 교체 전 기준이다.
- BMS 이미지 `sha256:98d09a9413cf11ee948f1d32644f194813b0bde1bce6a2766b6d45fe2274c999`; 컨테이너 `0d1f4b7e4fa6fa71385b62d9f3f5cbf121b3b41ed4c6badfe5d4cb32d6522bfb`. 동결소스8787 manifest `a1d1d95f7f99198d37f94b858859105a4f0f3dc6e17de7d270687cc318b0ada0`. `activation/result.json` complete/passed/retentionPassed=true; `post-activation-state.json` 현재+이전3=4배포 보존.
- 이전BMS 컨테이너 `9f22c27a1ac6b49129d19fb75b9ae74b3e9752b8615001688618764ea3ca9b3d`와 이미지 `sha256:a00d4448278547a391f2101e5b4ffc7b962ba6e01b6d908d82693ac1914f440f` 보존. 롤백 판단: BMS 건강 상태·소유권/이미지 불일치 또는 이번2줄로 인한 실제 동작 회귀를 확인하면 `activation/plan.json`, 이전 컨테이너 identity를 재검증해 BMS만 복구한다. 정상 draft 보호나 QA 선택자 오류만으로 되돌리지 않는다.

### 앱별 완료·검수 한계

- Admin: 담당62+root17=79문맥 중78한정 검수 완료, 호출 화면에서 실제 업무 대상 선택지가 없는1문맥 검증불가. 긴 이력/대상 이름 미수집 fallback 한계 보존. `ui-layer-rounding-scroll-20261209/admin-reboot-r3/report.json`, `admin-partition-literal-20261209-r1/completion-review.json`, `admin-partition-identity-20261209-r1/`.
- DMS:8뷰포트16패널상태+4문맥. SNS:7문맥57확인·44직접검토캡처. `ui-layer-rounding-scroll-20261209/{dms,sns}-completion-review.json`. DMS 뷰어 템플릿1개/SNS긴공유신청1개는 표시용자료, 저장/승인/AI요청 미검증.
- BMS: 계약현황·계약청구실적 `SsooWorkspacePage`의 `scrollBody`2줄 추가. 실제GET200/0건인2목록×4뷰포트에서 빈안내/하단요약/검색 접근 확인. 필터2, 실제고객731 상세, 메뉴편집취소, 계약등록담당자선택/취소를 보강했다. 최종보고와 잔여운영카드 상태는 아래 마지막 갱신을 따른다. `ui-layer-bms-empty-scroll-20261209/regression-plan.json`, `bms/`.
- PMS:80문맥(79표시자료/1실제BMS후보빈조회),7521높이표본 불일치0. 자식 WBS·목표 상위 선택 보강2건. `ui-layer-followup-20261209-afternoon/pms/reboot-r2/current-coverage.json`, `reboot-root-native-r2/supplementary-review.json`. 원래30문맥104직접검토캡처는 `reboot-root30/completion-review.json`.
- PMS 수행/제안참조/전환의 native휠→정확한projectId·프로젝트명→이름 있는 목록복귀 기능3/3 확인. 하지만 수행 상세/복귀에서 ResizeObserver loop 오류toast가 헤더를 가려 **사용성 미완료**. `reboot-root-native-r3`, `reboot-root-native-r4/semantic-review.json`, `reboot-ro-listener-r3/diagnostic-review.json`에 독립4세션 재현. raw complete=false의 잘못된 URL/active본문ID assertion과 실제 toast 문제를 구분하고 원실패를 덮어쓰지 않았다.
- PMS observer Proxy 계측5흐름은 미재현, nativeRO 유지+window.error listener는 첫 상세클릭에 재현. 미재현은 해결 증거가 아니다. 원인 observer는 미확정. `resizeobserver-source-hypotheses.json`의 탭바 arrow폭 변경은 **추정**이며 이번 누적커밋에서 해당파일 변경없음. 원인확정 없이 오류알림을 숨기거나 소스를 변경하지 않았다.

### 검증 상태·주의

- 실행함/통과: BMS managed build, 후보 preflight/BMS 계약/docs/sync, `pnpm run codex:platform-guard`(서버+5웹build/서버test, 최종exit0), BMS-only activation/retention, root `pnpm run docs:verify`, `pnpm run codex:verify-sync`, 두checkpoint lint/preflight.
- 실패/보존: 초기 frozen .git 부재 guard; 플랫폼 supervisor 종료receipt 누락은 `platform-guard-r1-supervisor-interrupted/`; 후속 직접실행 exit0. PMS 잘못된 selector/URL/body-ID검수 실패와 BMS 비클릭안내hit-test/hiddenfilter/중첩wheel좌표 실패는 별도 raw 유지.
- 미실행/미완료: PMS 오류 원인 수정·수정 후 실제실행본 검수, 전체업무 저장/승인/AI요청 및 실제 데이터 없는 populated분기. 일부계산검사 성공을 사용성완료로 확대하지 않는다.
- 이 재개에서 DB 변경/마이그레이션 실행 없음. checkpoint에는 `20261202090000_organization_type_scope`, `20261202100000_organization_permanent_code`와 schema 변경이 포함된다. `docs/common/explanation/architecture/2026-12-02-organization-hierarchy.md`에12/2적용완료 기록이 있으나 이번에는 실DB migration상태를 재조회하지 않았다. 소스커밋만 보고 재적용하지 말 것.
- `.env`/토큰/`output/`원자료·개인정보는 커밋 제외. 검수 증거와 비공개로그는 이 WSL 작업공간에만 있으므로 작업공간을 보존한다. `scripts/qa/dms-floating-reserve/__pycache__/`는 생성캐시여서 미커밋.
- 새 사용자 확정이 필요한 사항 없음. 오류숨김/업무동작삭제·축소로 우회하려면 기존 Behavior Impact Gate를 따라야 하며 현재 계획은 원인수정이다.

### 다음 순서·완료 기준

1. 아래 최종세션상태와 git상태/최신admission을 읽고 실제 런타임identity를 확인한다. 완료 기준:6서비스healthy, BMS새이미지, 타서비스미변경, 본인미정리browser/callback없음.
2. PMS 마지막진단 및 `resizeobserver-source-hypotheses.json`을 검토해 원인확정. 완료 기준: nativeRO의 재현흐름에 대응하는 원인 증거와 변경 전 실패/최소 수정 후 성공을 확보한다. Proxy계측 미재현만으로 종결하지 않는다.
3. 원인 소스만 수정·관련회귀검증, source-bound 후보로 필요한 플랫폼guard/관리형build/실행본검수. 완료 기준: 수행→상세→목록복귀에서windowerror/toast없고대상/상태/주작업·탭선택/스크롤/초점 보존, 공통변경이면5앱 영향동선검수.
4. BMS 잔여운영카드(`codes`, `boundaries`) 및 최종보고의 미완료 항목을 정상조회/nativewheel로 완료. 완료 기준: 마지막 긴정의 전체를 실제스크롤로 읽고 다른카드와구분, 이미지직접검토, 정상draft폐기/로그아웃/close.
5. 공통검수대장/BMSbacklog/changelog/HANDOFF 동기화, 문서·규칙검사, 로컬커밋. 완료 범위와 실제대상 부재·미검증 범위를 분리하고 push하지 않는다.

### Claude가 먼저 읽고 실행할 것

`AGENTS.md` → `.codex/instructions/codex-instructions.md` → `.codex/instructions/project.instructions.md` → `.codex/skills/ssoo-doc-aware-dev/SKILL.md` → `docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md` → PMS `reboot-r2/final-report.md`와 최신진단 → BMS최종보고/`regression-plan.json`.

첫 명령: `git status --short` 및 `git log -3 --oneline`. 이어 `python3 -m json.tool output/checkpoints/ui-layer-bms-empty-scroll-20261209/runtime-admission.json`으로 대상 확인. 코드수정 전 `pnpm run codex:preflight`. 브라우저는 기존 immutable binding을 수정하지 않고 최신승인/본인전용세션/정상logout·close 계약으로 진행한다. 원본스크린샷/검수스크립트hash를 보존한다.

### 인계 시점 마지막 갱신

- 2026-12-09 16:13 KST 지정 명령 결과 `"used_percent":95.0`. Admin/BMS/PMS 담당에 즉시 신규작업 중단을 통지했고, BMS잔여2개 검수는 시작하지 않았다. 이후 실행본 교체 없음.
- 진행 중인 검증 없음. 앞서 종료 receipt가 없던 platform guard는 실패/중단 기록을 보존하고 이미 재실행exit0를 확보했다. 이 인계의 로컬 커밋 hook 검증 결과는 커밋 결과를 따른다.
- Admin/DMS/SNS/root PMS 및 모든 PMS 진단 세션 정상로그아웃/연결종료 완료. BMS `bms/final-report.json` cleanup passed=true: 본인6탭 정상닫기, 미저장계약초안1개 정상폐기, logout200/anonymous/token없음/finite0/SSE0/CLIclose0. 새BMS세션 미시작.
- BMS최종보고: `output/checkpoints/ui-layer-bms-empty-scroll-20261209/bms/final-report.json`, SHA `5f16817b1f767c1947c611473364bbef0194ad1cd1c8e8b1128b34fb5ae3c29a`. 운영 codes6/boundaries6 마지막정의읽기만 추가잔여; 같은bms폴더의 `operations-codes-clipped.js`, `operations-boundaries-clipped.js` 및 보고서 재개지침을 확인한다. beforeunload1은 본인draft가 남은 검수순서였으며 정상폐기 완료, 제품결함으로 판정하지 않는다.
- PMS최종보고: `output/checkpoints/ui-layer-followup-20261209-afternoon/pms/reboot-r2/final-report.{json,md}`와 `resume-handoff.json`. nativeRO4독립세션 오류재현, Proxy계측5흐름 미재현. 모든PMS진단 cleanup5/5, 소스수정/오류숨김 없음.
- 최신원인단서: `pms/reboot-ro-mutations-r5/diagnostic-review.json`와 `output/playwright/ui-layer-pms-afternoon-20261209/reboot-ro-mutations-r5/s013-diagnostic-run/result.json`. nativeRO를 바꾸지 않은 MutationObserver 진단에서도 첫 execution상세클릭 오류재현. 직전200변경 중146개가 비활성 전환되는 기존 `pms.execution.projects` 그리드의 header/column/style/scroll 크기 변경. 따라서 **inactive MDI pane으로 바뀔 때 기존 그리드 resize/layout 경계**를 먼저 조사한다. 탭바는 앞선 추정이고 인과확정 아님.
- 마지막 root정적확인: `packages/web-shell/src/content-area.tsx:147` 비활성pane display:none; `data-grid/layout.ts:55`는 clientWidth0이면측정반환, `data-grid/mobile.tsx:93`는rect0측정반환. AG내부관찰자/그리드속성재설정 원인까지는 미확정. source-bound후속실험 없이 자동수정하지 않았다.


## 재개 진행 — 2026-12-09 16:00 KST

- 누적 코드 보존: `d033f9dfdc719cbc17816d07d9796126f85e12cc` (lint/preflight 통과, push 없음). 주간 사용률 마지막 확인92%.
- **현재 실행본 기준은 `output/checkpoints/ui-layer-bms-empty-scroll-20261209/runtime-admission.json`** (SHA `f2710bbaf08d8566ab97f20a134f0e36a5b6254a95dccd7632083a76dc1c0db8`). BMS만 교체했고 다른4웹·서버는 이전 ID/이미지·시작시각을 유지한다. 서버+5웹 health200. DB 변경 없음.
- BMS 이미지 `sha256:98d09a9413cf11ee948f1d32644f194813b0bde1bce6a2766b6d45fe2274c999`, 컨테이너 `0d1f4b7e4fa6fa71385b62d9f3f5cbf121b3b41ed4c6badfe5d4cb32d6522bfb`. `activation/result.json` complete/passed/retentionPassed=true, 이전BMS rollback 보존. 플랫폼 guard 재실행 exit0 통과; 첫 supervisor 종료결과누락은 `platform-guard-r1-supervisor-interrupted/`에 보존.
- BMS 새 실행본의 실제 빈 계약/청구 목록, 하단요약, 필터·고객대상·메뉴·운영 긴카드 검수는 담당세션에서 진행 중이다. `regression-plan.json`, `bms/`를 확인한다.
- PMS 자식 WBS/목표2문맥 보강 포함80문맥(79표시자료/1실제BMS빈조회), 7521높이표본 불일치0. 실제업무저장 검증은 아님. `pms/reboot-r2/current-coverage.json`, `pms/reboot-root-native-r2/supplementary-review.json`.
- PMS `reboot-root-native-r4`는 수행/제안참조/전환 세 목록에서 native휠→올바른projectId/프로젝트이름→이름있는목록복귀 성공. raw complete=false는 ID가active본문에있다는 잘못된검수assertion 때문이며 원본은수정하지않는다. **수행 상세/복귀 캡처2장에 ResizeObserver loop 오류toast가 헤더를가림**: 기능동선과사용성판정을분리하고, 생산 SsooToaster 경로 확인. 발생observer·기존vs새회귀는미확정이라원인진단중. 오류숨김은하지않음.
- root r4는 audit/probe-cleanup/logout/cleanup/close 모두exit0. 새진단/PMS·BMS세션의정리여부는각최신기록확인. 95%도달시새단계·실행본교체금지, 진행중검증기다리지않고기록, 브라우저정상로그아웃·종료후Claude인계.
- 다음순서: BMS후속결과확인 및 PMS ResizeObserver발생원인진단 → 필요한최소수정·검증 → 문서/검수한계동기화·로컬커밋. 현재 전체작업완료아님.

## 작업 checkpoint — 2026-12-09 15:49 KST

코드 보존 커밋: `d033f9dfdc719cbc17816d07d9796126f85e12cc` (344파일, lint/preflight 통과, push 없음). 이후 실행본 교체·검수 결과는 아래 최신 기록을 확인한다.

- 사용자 요청: WSL 정책 예외 재부팅 후 중단된 공통 폼·목록·팝업 후속 검수를 이어서 완료. 주간 사용률 95% 이상이면 새 단계/실행본 교체를 중단하고 Claude 인계. 현재 마지막 확인 91%. 먼저 누적 변경을 로컬 checkpoint로 보존하며 push하지 않는다.
- 현재 실행본: `output/checkpoints/ui-layer-rounding-scroll-20261209/runtime-admission.json`의 서버+5웹. 재부팅 후 동일 컨테이너/이미지·건강 상태를 확인했다. 새 BMS 후보는 아직 교체하지 않았다. DB 변경/마이그레이션 실행 없음.
- Admin: 79문맥 중78한정검수 완료·실제선택지 부재1. DMS:8뷰포트16패널상태+4문맥. SNS:7문맥57확인/44캡처. 실제/표시 fixture 및 업무저장 미검증은 각 보고서에 명시. 해당 검수 브라우저 정상로그아웃/연결종료 완료.
- PMS:현재80문맥/7,487수치표본 불일치0, root추가30문맥104캡처 검토와 정상정리 완료. 상위WBS/목표 자식항목 보강2건 성공. 프로젝트3목록 상세이동 보강은 URL검증식이 MDI 주소를 고려하지 않아 실패했으며, 수행 상세화면에는 올바른 프로젝트99001303이 보임. 나머지2목록과 URL의미 검증은 남음. 원실패 보존, `reboot-root-native-r2` 정리 결과를 다시 확인할 것.
- 새 BMS 소스: `ContractWorkspaceClient.tsx` 계약현황·계약청구실적에 기존 `scrollBody` 연결2줄. 실제0건 안내/하단요약 접근불가를 고침. 기존 소스에도 있던 누락이며 새회귀라고 단정하지 않음.
- BMS 후보: `output/checkpoints/ui-layer-bms-empty-scroll-20261209/`, frozen8,787개 중단1파일 변경. manifest `a1d1d95f7f99198d37f94b858859105a4f0f3dc6e17de7d270687cc318b0ada0`. 관리형 BMS이미지 빌드통과(`98d09a9413cf...`), preflight/BMS계약/docs/sync통과. `platform-guard/result.json`은 진행중이며 완료로 읽지 말 것. 초기.git없는guard실패는 `guard-r1-missing-git/`에 보존.
- 다음 순서: (1)사용률확인 (2)PMS 상세이동 주소의 `entry`/MDI 계약과 대상ID를 검증하고정리 (3)새후보 플랫폼guard결과확인 (4)95%미만이고 모든브라우저정리 후만 BMS-only 전환계획 `activate-bms.py --prepare` 검토·실행·`publish-admission.py` (5)BMS regression-plan.json 실제재검수 (6)공통대장·changelog 최신결과와 미검증범위 기록, docs/sync확인.
- 전환 스크립트 정적검토: `activation-publication-review-admin-r2.json`. BMS만교체/실패시복구, 다른4웹+서버/DB보호,7서비스보존이력과6건복구등록. 실제prepare/execute는 아직없다. 현재+이전3배포 유지정책 준수.
- 먼저 읽기: `AGENTS.md`, `.codex/instructions/{codex-instructions,project.instructions}.md`, `docs/common/explanation/architecture/2026-12-04-form-layout-standardization.md`, 위두checkpoint와 `output/checkpoints/ui-layer-followup-20261209-afternoon/pms/reboot-r2/final-report-draft.json`.
- 새 checkpoint는 12월2일 이후 누적 소스·문서·테스트를 함께 보존한다. 커밋됨과 실제실행본반영/전수업무검증은 다르다. `.env`,토큰과 `output/` 개인정보·브라우저원본은커밋하지않고이작업공간에보존한다. 미적용 DB마이그레이션 여부는 최신 DB검증기록을확인할것(이번재개에서는조회/수정/적용하지않음).

Handoff: DMS refactor & next steps

2026-10-06 게시 직전 GitLab `6115462b`의 배포 범위 AI review·실패 시 자동 진단·jq CI 의존성을 통합했다. 실제 앱 소스와 배포 이미지의 변경은 없다.

2026-10-06 GitLab `4bc0af35`의 DB 복구·선택 빌드·DMS 진단 이력을 현재 immutable release 계약에 통합했다. [통합 기준](docs/common/explanation/architecture/2026-10-06-repo-local-release.md).

Overview
--------
This document summarizes recent progress, current state, and recommended next steps for the DMS refactor work in this repository. It is intended for a maintainer to pick up work from the CLI or another environment.

Context
-------
- Monorepo: apps/{server,web/*} + shared packages
- DMS is integrated as the canonical document store (git-backed working tree + DB metadata)
- Primary goal: refactor large files, stabilize auto-commit/publish pipeline, and add tests for core DMS logic

Local onboarding deployment complete — 2026-10-06
-----------------------------------------------------
The user authorized rehearsal and local Docker deployment. Release `onboarding-20261006-a3f472f22995` now runs on local server + Admin/BMS/PMS/DMS/SNS with the dev DMS role. Migrated the cleansed unmanaged DB into the real 19-migration/90-trigger/drift-0 contract while preserving 11 accounts, 13 organizations, permissions, login/password records and 159 DMS documents. Existing users have 11 enrollments/44 service grants; cleaned BMS/PMS business data remains empty. The isolated onboarding API, two-browser approval workflow, 24-check platform smoke in both rehearsal/live and native localhost browser checks passed. Original DB `ssoo_before_onboarding_20261006`, full dump/runtime backup and prior images remain available. Owned rehearsal containers/volumes and three scratch DBs were removed; other containers retained their identities. See [local handoff and test steps](docs/common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md#로컬-docker-배포-완료--2026-10-06) and private `output/checkpoints/onboarding-local-deploy-20261002/`. Source was frozen before later concurrent common-code/Admin/BMS edits; preserve those current workspace edits. No remote push/deployment. Ordinary local startup uses strict/upgrade without demo reseeding. The sections below describe earlier checkpoints.

Deployment session recovery — 2026-10-02
-----------------------------------------------------
Deployment continuation has moved to the current session at the user's request. Read [deployment design §20](docs/common/explanation/architecture/2026-10-01-deployment-design.md#20-devmux-작업-복구와-격리-리허설-완료--2026-10-02) and private checkpoint `output/checkpoints/deployment-20261002-resumed/`. The retained-image rehearsal now passes all 24 server/five-web checks after a fresh PG17 backup/restore and two DB initializations. This is NOT a current integrated release candidate; latest BMS/onboarding code remains owner work. The recovered 13:17 source snapshot passed the platform guard: 49 deployment contracts, server/five production web builds, and 96 suites/734 tests. Three later source edits and one new onboarding test are excluded; see the snapshot delta in §20. Both disposable projects were cleaned and all 26 original container IDs retained (18 running, 17 healthy). No remote push/deployment or production success pointer was issued.

WSL restart checkpoint — onboarding session, 2026-10-02
-----------------------------------------------------
Resumed after WSL recovery at the user's request. See [onboarding resume checkpoint](docs/common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md). Real disposable DB baseline/restore (19 migrations, 90 triggers, drift 0), onboarding/BMS/PMS/sharing scenarios, two-account DMS/SNS UI, expiry, SSE/WebSocket/notification and AI source ACL checks passed within the documented scope. Fixed stale DMS request state, canonical visibility reversion, mobile settings measurement and duplicate SNS keys. Browser fixture DB was removed and its absence verified; owned browser/dev/API processes stopped. Final platform guard passed server + all five app production builds and 98 suites/742 tests; latest preflight, changed-scope lint and docs checks passed. Evidence: `output/playwright/onboarding-resume-20261002/final-checks.json`; deployment is separate. Preserve other sessions’ working-tree changes and the historical archive `output/checkpoints/onboarding-20261002-wsl-resume/`.

Authorized legacy data cleansing — 2026-10-02
-----------------------------------------------------
The user corrected the premise: past BMS/PMS business records were agent-generated disposable data, not user-authored or user test data, and explicitly authorized cleansing. Removed local `ssoo_dev` demo opportunities (9), contracts (9), customers (11), business plan (1), projects (6), related details/history/notifications/AI indexes and three already-fileless BMS-generated DMS document records. Verified rollback rehearsal, backup archive, atomic deletion, zero remaining target rows and unchanged contents of 63 protected tables plus untargeted rows. Accounts, organizations, permissions, reference/master data, unrelated DMS/SNS content and other sessions' databases remain. Evidence/private backup: `output/checkpoints/onboarding-cleansing-20261002/`. Legacy-to-new-contract conversion is excluded from onboarding requirements. Do not reseed this database with demo seeds. Onboarding code/migrations have not been deployed; see the resume document for exact scope.

Common onboarding implementation — 2026-10-01 (historical; superseded by completion and cleansing above)
-----------------------------------------------------------------------------------
- The earlier attribution of these records to the user was incorrect. The user authorized cleansing agent-generated business data; no legacy conversion requirement remains. Do not infer or bulk reassign historical business organizations.
- Added enrollment/request/service-grant/approval-authority masters and histories, approved organization/service onboarding, delegated reviews, five-app shared entry, server admission and current search/AI/notification source checks. Self-signup endpoints are still unimplemented.
- PMS basic create/update/list/detail/search now validates approved business organizations and scoped service roles; changing the responsible user preserves the organization. Existing migration/bootstrap grants retain original object policy.
- BMS opportunity/customer/contract masters and histories now carry business organization. New writes validate approved write scope; versions/source-linked contracts inherit it. Basic lists/details, dashboard/monthly contract performance and contract approvals are scoped. Shared organization selection is present in the three basic forms. Isolated onboarding/BMS integration passes 15 scenarios; baseline/restore passes 17 migrations and 89 triggers. Browser opportunity/customer saves return 201 with organization 13, and contract desktop/mobile fields work. Final platform guard passes server + five builds and 90 suites/677 tests. Fixture DB, API/BMS servers and browser are cleaned up.
- BMS follow-up: business-plan versions/history/carry-forward, manual actuals, cost/AMS inputs, report confirmations, accounting handoffs and execution evidence are organization scoped. Operations counts/details/retries recheck current source scope; PMS contract handoff checks both apps, same organization and the current server preview. Migration/restore passes 18 migrations, 89 triggers and zero drift; isolated integration passes 24 scenarios and platform guard passes 90 suites/692 tests. Browser report confirmation exposed a dropped proxy body; fixed, rebuilt BMS and verified confirmation/reopen, cost save, scoped previews and viewer-disabled actions. Desktop/mobile evidence and source hashes are in the canonical ledger. Disposable DB, API/BMS processes and browser are cleaned up; main Docker is unchanged.
- 2026-10-02 sharing follow-up: implemented DMS/SNS approved organization selection, personal ownership/source organization for BMS-generated documents, SNS individual request/decision/history and AI ACL, and DMS WebSocket delivery-time rechecks. New migration makes 19 migrations/90 triggers. Platform guard passes server + five web builds and 92 suites/712 tests; preflight, server lint and 9 DB contract tests pass. Runtime verification is NOT complete: baseline exposed a missing trigger installer entry (fixed), then PostgreSQL filenode I/O failure and Docker API 500 stopped isolated DB/browser tests. See `/tmp/ssoo-sharing-*.log` and canonical ledger. Re-run baseline/restore + onboarding/sharing fixture and browser acceptance after Docker recovery; verify failed-run disposable DB cleanup. No main deployment or Docker restart performed.
- Main Docker and its pre-baseline database have NOT been migrated. Sharing runtime/browser acceptance was subsequently completed in the resume section above. Legacy unassigned-source transition is excluded by the user's correction. Object-scoped notification revocation is implemented locally; see the follow-up below.
- Notification follow-up (2026-10-02): DMS/SNS list, read-state responses and SSE now recheck current source ACL; denied objects retain generic status/read history and omit private fields. Source change events invalidate old client notification text even when refetch fails; SNS panel ignores stale responses. Related 4 suites/22 tests and controlled-API browser checks pass; full platform guard passes 96 suites/733 tests plus server/five-app builds. Final server build/lint, preflight and Nest shared-registry wiring check pass. Actual DB/two-account sharing acceptance is still pending; environment recovery belongs to the deployment session.
- Canonical status, evidence and next steps: [onboarding implementation ledger](docs/common/explanation/architecture/2026-10-01-onboarding-implementation.md).

Platform deployment implementation — 2026-10-01 (local; remote activation pending)
--------------------------------------------------------------------------------
- **Recovery complete — 2026-10-02 after Windows reboot:** See [Docker recovery and resume record](docs/common/explanation/architecture/2026-10-02-docker-recovery.md). User rebooted Windows at 11:02:57 KST; two existing server containers needed a start after Ubuntu bind mounts became ready. All original 18 IDs are running, 17 healthchecks healthy; all 48 images and 21 remaining volumes verified. PostgreSQL 4 transaction probes, Redis, API readiness, five-app/BUDD/Lineup HTTP, five-app real browser login screens and session POST 200 passed. Backend PIDs remained unchanged for more than 6 minutes after startup during verification. C: free 139.55 GB; Docker VHD 38.99 GB after compaction. Existing main SQL backup retained. Development can resume from each owner checkpoint; current containers/database predate pending BMS/onboarding changes. New migrations/build/deployment acceptance and remote push are outside this recovery. Historical failures below remain failed evidence; no reboot or RunOnce action remains pending.
- **Historical recovery ownership — 2026-10-02 (superseded by follow-up above):** user explicitly assigned Docker normalization and disk cleanup to THIS session; the earlier deferral to another session is superseded. All this session's builds are stopped. Normal `docker desktop restart --timeout 90` failed. Targeted Docker process shutdown + `wsl --terminate docker-desktop` + relaunch failed twice: backend `0xc0000374`, bootstrap cannot read offline `/dev/sde` (WWID `naa.60022480462e071cff11f060ca241436`), automatic mkfs refused the in-use device. No user-data formatting succeeded. Docker VHDX remains at `%LOCALAPPDATA%\Docker\wsl\disk\docker_data.vhdx` (~146 GiB); C: free ~10 GiB. Targeted detach, including UAC, failed flushing the offline device; device-state recovery also failed. User conditionally authorized full WSL restart only AFTER other sessions finish their current work and save exact continuation records. Both owners explicitly confirmed restart readiness at 2026-10-02 10:10 KST and stopped new work. BMS resume: output/playwright/bms-business-plan-performance-20261002/restart.md. Onboarding resume: docs/common/explanation/architecture/2026-10-02-onboarding-wsl-resume.md; checkpoint includes 577 changed files and 46 logs. This session checkpoint: output/checkpoints/deployment-20261002-wsl-resume/. The user condition is satisfied; next action is the Windows-independent recovery script. On reconnection, inspect Windows logs before retrying any shutdown. Prepared guarded script `/tmp/ssoo-gate-rehearsal-p1qhqx_b/recover-docker.ps1` and Windows copy `%LOCALAPPDATA%\Temp\ssoo-docker-recovery-20261002\recover-docker.ps1`. It shuts down WSL only with `-AllowWslShutdown`, starts Docker, restores the 18 previously running containers by existing IDs, records Windows-side results and restarts Ubuntu. No images/volumes are deleted by that script. After recovery, verify DB/API/web health, clean only this attempt's disposable project, reclaim unused build cache/images while preserving DB volumes/running/recovery images, and verify actual C: free space. Do not resume mass builds.
- **Isolated rehearsal interrupted — 2026-10-02:** source `dac3d22c6431cf7559c07e755dfcb026b633e58a` contains the prior `a36e84e4` snapshot plus four approved deployment code/test files, excluding ongoing BMS/onboarding changes. Admin image finished; server/BMS Docker image copies failed with SIGBUS. Docker Desktop's WSL CLI now returns I/O errors and its engine socket times out. A disposable PostgreSQL restore exists under project `ssoo-gate-source-p1qhqx_b`; cleanup and existing-container after-state are unconfirmed until the engine returns. Do not claim a passed rehearsal or restart all local services without approval. Evidence and cleanup script: `/tmp/ssoo-gate-rehearsal-p1qhqx_b/`; design §19. Shared-tree preflight separately failed the SNS AI owner-scope contract; no duplicate domain edits were made.
- **User execution boundary:** report finished work, brief remaining/next work, and obtain approval before the next scope. Production deployment is triggered through GitLab remote commits/push and its CI/CD pipeline; this local rehearsal authorization does not include remote push or direct server deployment.
- **Cross-session coordination — 2026-10-02 09:45:** user reported the same Docker failure blocking another session. Stopped this session's remaining isolated host builds and confirmed no matching build processes remain. Frozen preflight and 49 deployment tests passed, but platform guard was interrupted during DMS build and is NOT passed. Kernel evidence maps repeated READ I/O errors to `/dev/loop0`, Docker Desktop's read-only CLI ISO; no OOM kill was found in captured logs. Causation by concurrent builds is unproved and cannot be excluded. This was the initial coordination state, superseded by the active recovery ownership and user condition above. Docker recovery, existing-service verification and disk cleanup are authorized here; restarting WSL waits for all relevant session checkpoints. A new build/deployment scope still needs approval.
- **Current gate correction — 2026-10-02:** user approved separating BMS business readiness from technical deployment. Platform health now checks BMS schema access without importing its business launch service; authenticated smoke reads `/bms/opportunities`. Logo/template approvals and existing business quality findings remain BMS-owned and are not deployment prerequisites. DB/auth/API/DMS runtime failures still block. Health 15 tests and deployment contract 49 tests pass; see design §18 and `/tmp/ssoo-runtime-gate-_0n0x2zj/`. No BMS domain/seed/settings/database changes, new full-stack candidate, or remote deployment. Historical BMS blockers below describe earlier runs only; they do not direct this session to work on BMS. Previous full-stack failure evidence is not retroactively marked passed.
- Fetched GitLab development `2a2fbd7a` and content-merged the nine recovery commits (17 files), preserving the current uncommitted development work. No merge commit/push/deployment has been performed.
- Added core and five-app readiness, immutable release planning, affected image builds, strict DB checks, isolated backup rehearsal and all-app authenticated smoke. Retained DMS owner checks and recovery behavior.
- Added `pnpm run codex:platform-guard`; DMS-specific guard remains available. See [implementation and activation runbook](docs/common/explanation/architecture/2026-10-01-deployment-design.md#12-2026-10-01-구현-현황과-활성화-절차).
- `CI_DEPLOY_MODE=plan-only` and `CI_INCREMENTAL_BUILD=false` remain the rollout defaults. Local follow-up built all seven images, verified a real clone backup/restore and two strict initializations, and exercised 36 release tests. Full-stack rehearsal correctly failed on BMS owner readiness (seller/CI, unreviewed templates, billing-total mismatch). Five web auth proxies passed in a separate diagnostic clone. See design §13 for evidence and limits; staging recovery is still unproved.
- Fixed swallowed Bash smoke failures, durable interrupted-deploy detection, project-scoped container checks, offline Prisma generation, symbolic-link input hashing and copied Git mirror ownership. No old db-init is replayed. Local evidence is private under `/tmp/ssoo-deployment-lab-20261001/`; it does not include later concurrent onboarding changes.
- The historical "switch health to liveness" suggestion below is superseded: Compose uses core readiness, and deployment success requires all five app runtimes, including strict DMS readiness. BMS business launch readiness is separate (§18). Never replay the old db-init as rollback.
- User prohibited duplicate BMS changes while another session owns BMS. Deployment seed audit found 39 included scripts that can overwrite auth/seller settings and recreate sample details. Approved follow-up now separates upgrade (no seeds), fresh reference bootstrap (20 files, no accounts/business demos), and local disposable demo provisioning; production/rehearsal force upgrade. BMS seed originals and readiness policy remain unchanged. See design §15 and the DB guide. First administrator/admission provisioning stays with the onboarding owner. Technical-versus-business gates remain proposals; keep rollout plan-only. The billing mismatch previously reported as an operational violation is a pre-existing UI reference fixture.
- Real Docker orchestration fixture checks passed all five scenarios, including distinct-image rollback and partial SQL failure with all old writers stopped. Evidence: `/tmp/ssoo-release-docker-PKwhmx/report.json`; cleanup passed. These use synthetic prerequisite evidence and test-only HTTP/SQL services, and do not establish product readiness or staging recovery.
- Seed separation actual-db-init verification passed five checks: fresh/bootstrap guards, reference-only provisioning, full 228-table/120-sequence preservation under managed upgrade, and restored dump migration 12→17 with protected auth/seller/contract data preserved. Evidence: `/tmp/ssoo-db-init-test-Yon7Fw/report.json`; cleanup passed. Current DB source was frozen in `/tmp/ssoo-seed-split-i0h_6uee/`; this is not a new seven-app release build. CI contract 40, DB contract 9, Compose self-test, preflight, docs and instruction sync passed. Whole-app rehearsal with the completed BMS/onboarding work and staging baseline recovery remain outstanding.
- Follow-up full Docker rehearsal: frozen local SHA `a36e84e4667733e6f7e291b262380a133cd2c87b` built all seven images, passed cloned DB 12→17 migration/89 triggers/drift 0, verified backup restore, two upgrade initializations, six app image/source identities and five authenticated web proxies. Core/Admin/PMS/DMS/SNS readiness passed; whole rehearsal correctly failed on four BMS prerequisites: CI status `dms-planned`, unconfirmed quote/contract templates, one pre-existing UI reference billing mismatch. Evidence: `/tmp/ssoo-platform-rehearsal-5axu244l/summary.json`, design §16. Test resources cleaned; all 18 pre-existing container IDs preserved. Parallel work changed 42 app/package files and added the BMS planning organization migration after capture; those changes are NOT covered. No BMS code/settings edits or remote deployment. Freeze a new completed candidate after owner prerequisites are resolved.
- User confirmed BMS work is still in progress: verify completed scope only. DB-only follow-up passed 12→18 migrations/89 triggers/drift 0, preserved existing columns across 37 BMS tables/27 sequences, and repeat-upgrade preserved all 228 application tables/120 sequences. Evidence `/tmp/ssoo-db-init-test-S6fCQx/report.json`; cleanup passed. CI reference `assets/images/ci.png` is an invalid storage URI, so a status flip is insufficient: use actual upload then profile save. Both blocked template DOCX files pass CRC/XML/registry checksum checks, but human/business review remains absent. See design §17; no new full-app release, BMS edits, approval writes, or remote deployment.

GitLab staging deploy recovery — 2026-09-30 (staging restored 2026-10-06)
-------------------------------------------------------------------------

Late evening 2026-10-06 (23:40 KST) — READ FIRST
- Staging now serves release `6968564f` (pipeline #196). All jobs passed: build 17:33–17:54, `db_check` 17:55 (two db-init runs on a live-DB copy: 7 launch migrations applied, second run "already applied", db push in sync, 90/90 triggers enabled), `deploy_dev` 23:27–23:28 KST (job 465, 68 s).
- Deploy log (job 465): pre-deploy backup `staging-backup` 50M in the release dir (`/home/lsi_dmsadmin/.local/state/ssoo/releases/196-6968564f…/`), the 7 launch migrations applied to the real staging DB, db push in sync (no drops), server + 5 apps recreated, `verify_staging` passed (every container runs the sealed image and is Docker `healthy`) → `[release] deployed 196-6968564f…`.
- NOT yet verified: HTTP responses of 3000–3004, `/api/health`, `/api/health/readiness`. Checked from home over the Cato VPN and every request got the Cato "WAN Firewall policy violation" 403 page (GitLab API on the same VPN works). `verify_staging` only checks Docker health, so DMS readiness 503 is still unknown after this deploy.
- Next session (from the office network):
  1. Open 3000–3004 and `http://10.125.12.170:4000/api/health`; if anything fails, restore from `staging-backup/` (see "Release state" below).
  2. Read `http://10.125.12.170:4000/api/health/readiness` and DMS settings → operations (`/settings/operations/git`) for the blocked readiness check. `diagnose_runtime` is `when: on_failure` now (`.gitlab-ci.yml`), so it is skipped on a successful pipeline and cannot be played for #196.
  3. (done 2026-10-07) Removed the `ai_review` job, `scripts/ci/ai-review.sh`, its contract scenarios and the CI verify image jq (advisory only, nobody read the report; verify/db_check/health checks are the real gates). Operator follow-up: delete the now-unused GitLab CI/CD variable `GITLAB_API_TOKEN` and revoke that token. Keep `AZURE_OPENAI_*` (app AI runtime).
  3a. 2026-10-07: pipeline #203 (`805dbbd2`) failed in verify with `no space left on device` (runner root 98%, images 41.75GB, build cache 15.27GB; staging still serves #201). Verify now checks `CI_VERIFY_MIN_FREE_KB` (default 10 GiB) before building its image and logs `[release] disk free_kb=...`; tune the value from those logs. If cleanup cannot reach it, reduce image retention or grow the runner disk.
  4. Minor follow-up: `20260930090000_move_crm_business_years` and `20260930100000_move_common_codes` print psql `WARNING: there is already a transaction in progress` / `there is no transaction in progress` (their own BEGIN/COMMIT inside the outer transaction of `apply-compat-launch-migrations.sh`), so the file's COMMIT ends the wrapper transaction early. Harmless this time (applied, in sync); check the atomicity in that script.
- Today's chain on the new release runner: #189/#190 runner state dir and RHEL CA path (teammate fixes), #193/#194 BuildKit cache disk pressure (full prune escalation), #195 deploy stopped safely when db push wanted to drop `cm_code_m`/`cm_code_h` → compat db-init now applies launch migrations newer than `20260917100000` (`packages/database/scripts/apply-compat-launch-migrations.sh`, shims in `prisma/compat/launch-shims/`), verified locally on a DB at the `4bc0af35` schema (7 applied, second run no-op, db push in sync).
- Work from WSL: run Claude Code inside WSL (`~/dev/LSWIKI-src`) or VS Code Remote-WSL; Windows-side writes to `\\wsl.localhost` fail with EPERM.

Status 2026-10-06 (afternoon)
- Pipeline #187 (`4bc0af35`, old runner) restored staging: 3000–3004 and `/api/health` OK. DMS `/api/health/readiness` still 503 (DMS settings → operations shows the blocked check).
- The new release runner (#189, #190) stopped in verify: runner-owned state dir (fixed by the teammate in `61a60516`) and the RHEL CA path (fixed here). By user decision staging deploys with `CI_DEPLOY_MODE=staging` and no `rehearse` stage: pre-deploy DB/DMS dump in the release dir `staging-backup/`, compat db-init without stopping the running apps, then server/app replacement and Docker health checks. The production `apply` path (verified backup evidence, isolated rehearsal, smoke token, `strict` db-init + `db:runtime:verify`) is unchanged; it cannot run on staging until the DB is moved to the launch baseline (`public._prisma_migrations` missing).
- Release state lives in the runner account at `${XDG_STATE_HOME:-$HOME/.local/state}/ssoo/releases/<pipeline>-<sha>/`. A failed staging db-init leaves the old apps serving; restore from `staging-backup/database.dump` (pg_restore) and `dms-runtime.tar.gz` by hand if needed.
- Staging security follow-ups remain (WP-5): rotate the exposed GitLab password/PAT, remove plain credentials from the host `.env` and possibly the DMS document repo origin URL (the 9/30 `LSWIKI_DOC` push came from a personal account), rotate the admin seed password if still in use.

Status at end of day (2026-09-30 21:20 KST)
- The staging server is fully DOWN: 3000–3004 and API 4000 do not respond.
- Pipeline #184 (`704ea3b1`) deploy: the NEW `db-init` completed (exit 0) and upgraded the staging DB. The NEW server started normally (DMS prod role, 17 documents synced, "Nest application successfully started") but its compose healthcheck `GET /api/health/readiness` kept failing, so the five web containers were never started and the deploy failed.
- Rollback to the old images is no longer possible: the old `db-init` (`cbd9d7e0`) runs `prisma db push` against the old schema and Prisma refuses because it would drop new columns that hold data (e.g. `pms.pr_close_condition_group_m.approval_status_code`, `version_no`). Forward-only from here, as the user decided.
- Remaining blocker: one DMS readiness check returns `blocked` (`apps/server/src/modules/dms/settings/settings.service.ts` `buildReadiness`). Suspects: `git-binding` parity (log shows `pullSkipReason: git-not-initialized`; the prod remote `LSWIKI_DOC` has no HTTP credential secret) or a runtime path such as NAS `/mnt/nas/dms`. The readiness body was not captured.
- Proposed next step (awaiting user approval, not implemented): in `compose.staging.yaml` only, switch the server healthcheck to liveness `GET /api/health` (the pre-#160-era gate) so all apps start while DMS shows its readiness warning in the admin UI; add the readiness JSON (`docker exec ssoo-server` fetch of `/api/health/readiness`, masked) to `scripts/ci/diagnose-runtime.sh`; after the deploy, read `http://10.125.12.170:4000/api/health/readiness` and fix the blocked check. One more pipeline (~40 min) is needed.
- Recurrence prevention work is planned in `docs/dms/planning/2026-09-30-staging-deploy-hardening-plan.md` (WP-2 must also handle rollback when the DB has moved forward).

Root causes found today
1. New `db-init` compat path failures, found one by one by the rehearsal:
   - `compat/20260623_ai_rag_legacy_backfill.sql` referenced legacy columns without checking they exist (`cm_ai_acl_snapshot_m.snapshot_json`, `cm_ai_retrieval_log_m.ranker_code`) → psql `ON_ERROR_STOP` exit 3. Now guarded with the file's own `IF EXISTS (information_schema.columns ...)` + `EXECUTE` pattern.
   - Protected baseline migrations create history PKs as `pk_<table>`; Prisma schema/launch baseline expect `<table>_pkey`, and `prisma db push` emits `RENAME CONSTRAINT ..., ALTER COLUMN ...` in one statement (PostgreSQL syntax error). New `compat/post-baseline/normalize_protected_primary_keys.sql` renames them right after the protected migrations (excludes the 3 models that explicitly map `pk_*`).
   - Seeds wrote history rows through the previous trigger functions (unaware of new NOT NULL history columns). The compat path now re-applies `apply_all_triggers.sql` before seeds.
   - Rehearsal result: two consecutive `db-init` runs end with `[db-init] ✅ complete`. Rehearsal script: `wsl-db-rehearsal.sh` pattern described in `docs/common/guides/ai-rag-runtime-runbook.md` (DB Init Modes).
   - Unrelated pre-existing failure noticed: `node scripts/verify-pms-launch-readiness.mjs` fails on "PMS mobile layout removes desktop sidebar offset" with or without these changes.
2. Server config validation: since the base `compose.yaml` was hardened (`AUTH_ALLOW_INSECURE_PRODUCTION_DEFAULTS` default `false`, `DMS_INSTANCE_ENV: ""`), deploying `compose.yaml` alone fails for ANY image on this HTTP server. Fixed in `2b6ca2d6` by `compose.staging.yaml` (bypass confined to staging + DMS `prod` role / `LSWIKI_DOC`) applied via `.gitlab-ci.yml` `COMPOSE_FILE`. Takes effect on the next successful deploy.

Next steps (in order)
1. (done) Local db-init rehearsal. WSL has PostgreSQL 18 + pgvector (`ssoo`/`ssoo_dev_pw` superuser, DB `ssoo_dev`) and `/workspace` → `~/dev/LSWIKI-src` for re-running it.
2. (done) Commit + push the db-init fixes.
3. Pipeline: verify → plan → build → db_check (~30 min). The shell runner runs ONE job at a time — cancel superseded pipelines so the newest starts.
4. The user presses `deploy_dev`. On failure, `scripts/ci/diagnose-runtime.sh` output is in the deploy trace BEFORE the rollback section.
5. After success: check 3000–3004 and `/api/health`, then move `diagnose_runtime` out of the `verify` stage (its manual state makes the verify stage look unfinished in the GitLab UI).

Follow-up plan
- Recurrence prevention work (pre-build deploy rehearsal stage, no-downtime deploy order, rollback compose snapshot, incremental builds, diagnose stage move, staging security follow-ups) is specified in `docs/dms/planning/2026-09-30-staging-deploy-hardening-plan.md`. Start with WP-1.

Environment facts (do not rediscover)
- Develop, commit and push only in WSL `~/dev/LSWIKI-src`. The Windows checkout `D:\dev\LSWIKI-src` cannot run the pnpm hooks (64-bit `cmd.exe` spawn is blocked there) and is stale.
- GitLab is 10.4.4: pipeline API `variables` are IGNORED (dry-run via API does not work); `-o ci.skip` is unsupported (use `[ci skip]` in the commit body). SSH port 22 to 10.125.31.72 and 10.125.12.170 is blocked from this PC, so there is no direct host access; the `diagnose_runtime` job (read-only, no runtime lock, masks secrets) now runs only when an earlier job fails (`when: on_failure`).
- GitLab API from WSL: the PAT in `~/.git-credentials` works as `PRIVATE-TOKEN` (never print it). Project `LSITC_WEB%2FLSWIKI`; `POST /jobs/:id/play` and `/pipelines/:id/cancel` work with Developer access.
- From home over the Cato VPN, staging HTTP (10.125.12.170:3000–3004, 4000) is blocked by a Cato "WAN Firewall policy violation" page; GitLab 10.125.31.72:8010 stays reachable. Do HTTP checks from the office network.
- Corporate TLS root `LSITC_ePrism` is trusted in WSL (`/usr/local/share/ca-certificates/lsitc-eprism.crt`, `NODE_EXTRA_CA_CERTS` via `/etc/profile.d/node-extra-ca.sh`).

Security follow-ups (owner: user/operator)
- A GitLab password embedded in the host `.env` `DMS_GIT_BOOTSTRAP_REMOTE_URL` was exposed in diagnose job #383's trace; the trace was erased and URL-userinfo masking was added. Rotate that account's password and remove the credential from the host `.env` (the new compose no longer reads it).
- Staging hardening still open: HTTPS + `AUTH_SESSION_COOKIE_SECURE=true`, a real `AUTH_CONFIG_ENCRYPTION_KEY` (check for data encrypted with the current placeholder key before rotating), DMS Git HTTP credential secret (`DMS_GIT_HTTP_CREDENTIALS_FILE` + `DMS_GIT_HTTP_AUTH_SCOPE`) for pushes to `LSWIKI_DOC`.

Publish/handoff snapshot — 2026-06-11 16:53 KST
-----------------------------------------------

Purpose
- This snapshot closes the current repo-wide SSOO workspace slice so the next operator can continue immediately from `main`.
- Scope is intentionally whole-workspace: shared auth/user lifecycle convergence, common web shell/sidebar/settings primitives, DMS settings/runtime terminology cleanup, Docker runtime path normalization, generated docs alignment, and launch/rebaseline documentation.

Current runtime state
- Docker `ssoo-server` and `ssoo-dms` were rebuilt from the current workspace and recreated with `docker compose up -d --no-deps server dms`.
- `ssoo-server` and `ssoo-dms` are healthy. DMS web `http://localhost:3003` returned HTTP 200.
- `ssoo-server` runtime env now points to document-neutral paths:
  - `DMS_MARKDOWN_ROOT=/var/lib/ssoo/documents`
  - `DMS_INGEST_QUEUE_PATH=/var/lib/ssoo/document-ingest`
  - `DMS_STORAGE_LOCAL_BASE_PATH=/var/lib/ssoo/document-storage/local`
  - `DMS_STORAGE_NAS_BASE_PATH=/mnt/nas/documents`
- Docker bind mounts now use `.runtime/documents`, `.runtime/document-ingest`, and `.runtime/document-storage/local`.
- Existing Docker Postgres `dms.dm_config_m` system settings were updated from legacy `.runtime/dms/*`, `/sites/dms`, `/mnt/nas/dms` values to the same document-neutral paths. Fresh deploy seed defaults were updated as well.

User-facing DMS settings cleanup
- The DMS user menu settings entry is now just `설정`; do not reintroduce `DMS 설정`, `내 DMS 설정`, `DMS 시스템 설정`, or `문서 설정` for that entry.
- DMS settings surface still owns DMS-specific system/personal config behavior. The cleanup only removes repeated app/domain naming from the settings label and related user-facing copy.
- Docker image rebuild is required for future DMS UI copy changes because the Next standalone output bakes the string into `ssoo-dms`.

Verification completed in this closeout
- `docker compose config --quiet`
- `docker compose build server`
- `docker compose build dms`
- `docker compose up -d --no-deps server dms`
- Runtime DB/env/mount checks against Docker containers and Postgres
- Built DMS image grep: no `DMS 설정`, `문서 설정`, `내 DMS 설정`, or `DMS 시스템 설정`
- `curl --max-time 10 -I http://localhost:3003` returned HTTP 200
- `pnpm run codex:verify-sync`
- `pnpm run codex:preflight` — passed with one existing warning for `apps/server/src/main.ts` `console.log`
- `pnpm run codex:dms-guard`
- `DMS_MARKDOWN_ROOT=/tmp/ssoo-documents-test DMS_INGEST_QUEUE_PATH=/tmp/ssoo-document-ingest-test DMS_STORAGE_LOCAL_BASE_PATH=/tmp/ssoo-document-storage-test pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js test/dms/collaboration.service.spec.ts --runInBand`

Remote/publish procedure for continuation
- GitHub remote is `origin` (`https://github.com/hwista/ssoo.git`) and target branch is `main`.
- GitLab workspace remote is `gitlab` (`http://10.125.31.72:8010/LSITC_WEB/LSWIKI.git`) and workspace branch is `development`.
- Direct unauthenticated `git fetch gitlab` fails by design in this environment. Use `pnpm run codex:workspace-sync-from-gitlab` and `pnpm run codex:workspace-publish -- main`; these scripts read local `codex.gitlabUser` / `codex.gitlabToken` or `GL_USER` / `GL_TOKEN` without printing the token.
- `codex:workspace-sync-from-gitlab` refuses dirty worktrees. Commit the current checkpoint first, run the sync script, resolve/verify if it merges new GitLab commits, then rerun Docker reflection for changed services.
- If GitLab `development` has new commits, merge content must be reported explicitly in the next handoff/final note and Docker must be refreshed before publishing.

Known notes
- `packages/web-auth` now declares `@types/node` because shared login code reads `process.env` during app builds; without this, Docker `web-dms` production build fails in `@ssoo/web-auth`.
- Do not print GitLab tokens or credential-bearing URLs in logs, docs, or final reports.

Publish/handoff snapshot — 2026-06-08 14:50 KST
---------------------------------------

Purpose
- This snapshot closes the current SSOO workspace session so the whole repository can be resumed from `main` after publishing to GitHub and the GitLab workspace branch.
- It records both the broad dirty-tree baseline already present in the repo and the DMS file-list startup fix completed in this session.

Repository state before final publish
- Branch: `main`.
- GitHub remote: `origin` (`hwista/ssoo.git`). Local `HEAD` matched `origin/main` before this closeout commit.
- GitLab workspace remote: `gitlab` / publish script target branch `development`. Direct unauthenticated `git fetch --all` cannot fetch GitLab; use `pnpm run codex:workspace-sync-from-gitlab` and `pnpm run codex:workspace-publish -- main`, which read local `codex.gitlabUser` / `codex.gitlabToken` without printing the token.
- Worktree scope at closeout was intentionally repo-wide: legacy content-app naming removal, SNS and BMS introduction, PMS launch-readiness updates, common docs/instructions alignment, compose/workspace/package updates, and DMS hydration hardening.

DMS critical fix completed in this session
- Symptom: after PC/Docker startup, DMS could initially show an empty file list even though documents existed on the host/runtime repository.
- Evidence captured during diagnosis:
  - Container document root temporarily showed only template markdown files while the host/runtime document tree had the real workspace documents.
  - DB active documents were observed as `sync_status_code='missing'` in the broken state, which can make the file tree appear empty.
  - After Docker rebuild/recreate and sync, DB returned `synced=34` and browser `/api/files` returned HTTP 200 with a non-empty tree.
- Code change: `DocumentHydrationService` now skips DB `missing` downgrades when the runtime document root is not a Git working tree but a Git bootstrap remote is configured. This prevents startup/bind-mount/bootstrap races from erasing the control-plane view.
- Regression test added: `apps/server/test/dms/document-hydration.service.spec.ts`.

Verification performed before this handoff
- `pnpm --filter server test -- document-hydration.service.spec.ts` — passed.
- `pnpm run codex:preflight` — passed.
- `pnpm run verify:access-dms:raw` — passed.
- Docker runtime after rebuild/recreate: server/dms/postgres healthy; server health returned HTTP 200; DMS browser `/api/files` returned a non-empty tree.

Known operational boundaries
- Do not show or commit GitLab tokens or remote credential-bearing URLs. The publish scripts inject auth via `http.extraHeader` and should be used instead of embedding credentials in remotes.
- If GitLab `development` has advanced, first merge it into a clean local worktree with `pnpm run codex:workspace-sync-from-gitlab`, rerun verification, then publish.
- The DMS settings-screen IA analysis is not implemented in this closeout. Its retained decision is: split 운영 상태 / 시스템 설정 / 관리 업무 / 내 설정, promote 문서 저장소 연결 상태 to a masked 운영 상태 card, and keep sensitive runtime details collapsed/masked.

Recommended next pickup
1. Start from `HANDOFF.md`, `AGENTS.md`, `.codex/instructions/project.instructions.md`, and this snapshot.
2. Confirm remote alignment: `git status --short --branch`, then `pnpm run codex:workspace-sync-from-gitlab` only from a clean worktree.
3. For DMS startup regressions, first check DB active document sync counts and `/api/files` response before changing UI.
4. For the broader SSOO repo, treat the current large workspace delta as a launch closeout/rebaseline slice; avoid adding new feature scope until publish verification is green.

Completed
---------
- **DMS collaboration/permission closeout (2026-05-29)**: sidecar status/permission/comment UX, notification read-state controls, DB-backed comments, AI summary attachment preservation, internal/external link routing, WebSocket soft-lock flow, and lock release request lifecycle are complete and Docker-reflected.
- **DMS launch gate closeout (2026-05-27)**: unreadable search result redaction, locked document preview, Search/Ask blocked-source summary UI, access request approve/reject/revoke/ownership regression coverage, and formal search history migration artifact are complete for the DMS search/permission launch gate.
- **Phase A (project-level closure, 2026-04-30)**: GitLab `LSWIKI_DOC.git` push policy confirmed (canonical `master`, direct push verified — `b963f14` already on `origin/master`). `versionHistory` dead feature removed (server -50 lines + types -10 lines); intent re-registered as `DMS-FE-versionHistory` backlog item for future git-history-based on-demand projection. Closes Tracks 2/5/7 of the integration project at 100%.
- C-1: DocumentPage hooks extraction and cleanup (DocumentPage.tsx reduced to ~1997 lines)
- C-2: Collaboration service decomposition into 4 util files (paths, sanitizers, isolation, state IO) — `353094c`, `db77869`, `34094f7`, `f156d90`, `2dc45a4`
- D-2: Collaboration unit and integration tests added (110 tests across 6 suites; passed) — `6fb2cdb`, `f41854d`
- C-3: git.service.ts decomposition complete — 1285 → ~1150 lines (-263, -20.5%)
  - Slice 1: extracted git path/format helpers → `git-paths.util.ts` (`4c5df24`)
  - Slice 2: extracted git sync/parity helpers → `git-sync.util.ts` (`eedb751`)
  - Slice 3: extracted git binary probe + sync inspection → `git-inspect.util.ts` (`47f2cc0`)
  - Slice 4: extracted repository binding status (proxy maintained) → `git-inspect.util.ts` (`00127c8`)
- C-4: access-request.service.ts decomposition complete — 2150 → 1121 lines (-1029, -48%)
  - Slice 1: extracted 16 stateless metadata utils → `access-request.util.ts` (`49ef29f`)
  - Slice 2: extracted 8 normalize/summary functions → `access-request.util.ts` (`4081ea4`)
  - Slice 3: extracted document projection sync → `DocumentProjectionService` (`c9b13be`)
  - Slice 4: extracted document record bootstrap → `DocumentRecordService` (`2d9f2e5`)
  - Slice 5: extracted control plane sync → `ControlPlaneSyncService` (`4d98ca2`)

Current branch/commit
---------------------
- Branch: main
- Publish target for this snapshot: GitHub `origin/main` and GitLab workspace branch `development`
- This handoff belongs to the DMS launch closeout commit plus the GitLab workspace sync merge created from the current working tree.
- Recent committed:
  - `79fbb6f` feat(dms): close launch search permission gate
  - `959c42f` feat(dms): close out search access launch slice
  - `e3f8678` feat(dms): finalize notification baseline
  - `6e2f83a` docs: realign CLAUDE.md with current monorepo state
  - `c1497ec` docs(dms): align HANDOFF, changelogs, backlog, roadmap, README with C-3/C-4
  - `4d98ca2` refactor(dms): extract ControlPlaneSyncService (C-4 slice 5)

Files of interest
-----------------
- apps/server/src/modules/dms/access/access-request.service.ts (1121 lines, post-C-4)
- apps/server/src/modules/dms/access/access-request.util.ts (447 lines, 24 utils + constants)
- apps/server/src/modules/dms/access/document-record.service.ts (311 lines, record bootstrap)
- apps/server/src/modules/dms/access/document-projection.service.ts (126 lines, projection sync)
- apps/server/src/modules/dms/access/control-plane-sync.service.ts (260 lines, repo sync orchestration)
- apps/server/src/modules/dms/runtime/git.service.ts (~1150 lines, post-C-3)
- apps/server/src/modules/dms/runtime/git-paths.util.ts
- apps/server/src/modules/dms/runtime/git-sync.util.ts
- apps/server/src/modules/dms/runtime/git-inspect.util.ts (297 lines)
- apps/web/dms/src/components/pages/markdown/DocumentPage.tsx (1997 lines — pending C-5)
- apps/server/src/modules/dms/collaboration/collaboration.service.ts (858 lines — partial via C-2)
- apps/server/test/dms/*.spec.ts (110 tests, 6 suites)

Build & test
------------
- TypeScript: `pnpm --filter server exec tsc --noEmit`
- Lint: `pnpm --filter server lint`
- Tests: `pnpm --filter server test` (110 tests pass)
- Docker server health: `docker compose build server && docker compose up -d server && curl http://localhost:4000/api/health`

Current in-progress todo
------------------------
None. DMS collaboration/permission/comment closeout implementation, final gates, and Docker rebuild/health verification are complete for this slice.

Publish snapshot — 2026-05-29 17:50 KST
---------------------------------------
- Scope: DMS launch collaboration/permission/comment closeout.
- Core implementation: sidecar status cleanup, permission section owner/viewer flows, access grant/request realtime refresh, notification read/unread controls and target-document auto-read, DB-backed comments, AI summary source attachment retention, link routing, WebSocket soft-lock updates, and lock release request approval lifecycle.
- Critical lock fix: lock release requests now dedupe server-side by document/requester/lock owner, expose pending state for page reload recovery, restore requester `요청 중` and owner handling dialog, and notify/requester state through WebSocket/SSE fallback.
- Docs synced: root handoff, DMS launch collaboration handoff, backlog, roadmap, README, API guide, changelog.
- GitLab branch rule: GitLab workspace target is `development`; fetch/merge it before pushing and never force-push over workspace history.
- Verification passed:
  - `pnpm --filter web-dms build`
  - `pnpm --filter server build`
  - `pnpm --filter server test -- collaboration.service.spec.ts`
  - `pnpm run codex:dms-guard`
  - `pnpm run codex:preflight`
  - Docker `server` and `dms` rebuild
  - DMS web `http://127.0.0.1:3001` returned HTTP 200
  - server health `http://127.0.0.1:4000/api/health` returned HTTP 200
- Runtime state: Docker `server` and `dms` are healthy.
- Handoff detail: `docs/dms/planning/2026-05-29-launch-collaboration-handoff.md`

Publish snapshot — 2026-05-27 10:04 KST
---------------------------------------
- Scope: DMS search/permission launch gate closeout.
- Core implementation: unreadable search redaction, Search/Ask blocked-source summaries, permission workflow regression automation, and search history migration artifact.
- Docs synced: root handoff, DMS launch closeout handoff, backlog, roadmap, changelog.
- GitLab sync note: GitLab `development` contained additional workspace hardening and Copilot issue-operator commits, so it was merged locally before final publish. Do not force-push over GitLab workspace history.
- Verification passed:
  - `pnpm --filter @ssoo/types build`
  - `pnpm --filter server build`
  - `pnpm --filter web-dms build`
  - `pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js test/dms/path-and-search.helpers.spec.ts --runInBand`
  - `pnpm run verify:access-dms:raw`
  - `pnpm run codex:dms-guard`
  - `pnpm run codex:verify-sync`
  - `pnpm run codex:preflight`
  - GitLab sync merge follow-up: `pnpm --filter server build`, `pnpm --filter web-dms build`, `pnpm run codex:preflight`
- Runtime state: Docker `server` and `dms` were rebuilt and are healthy; DMS web and API health both returned HTTP 200.
- DB runtime check: `dms.dm_search_query_m` exists in the running Postgres database.

Next recommended actions (in priority order)
--------------------------------------------

**DMS launch smoke (P1, same-day)**

1. Perform final browser launch smoke: login, AI search, locked document entry, access request CTA, approve/reject/revoke path, comment create/delete/restore, and soft-lock release request approve/reject.
2. Freeze operating seed/account/document-root state for launch.
3. Track any browser-only regression as a new bug; do not reopen the completed search/permission/collaboration closeout unless a regression is reproduced.

**Phase C — Operational polish (P2, ~3-5 days)**

4. Storage error message standardization (NAS — permission vs timeout vs expired) — `DMS-STO-02-A`
5. Resync → Settings refresh end-to-end verification — `DMS-STO-02-B`

**Phase D — Test safety net (P2, ~1 week, NOT closure-critical)**

6. **D-3** controller HTTP integration tests for `file.controller`, `collaboration.controller`, `content.controller`, `access-request.controller`. Adds `supertest` dep + `@nestjs/testing` HTTP bootstrap. Strengthens regression safety net.
7. Admin spec: `dms-admin.service.spec.ts` + admin page smoke

**Phase E — Track 6 unimplemented slots (P3, ~2-3 weeks)**

8. System schedulers, template marketplace, personal activity dashboard

**Cleanup (low priority)**:
- `DMS-REF-C5` DocumentPage decomposition (1997 lines, frontend context)
- `DMS-REF-C6` `ensureRepoControlPlaneSynced` proxy removal (21 controller migration)
- `DMS-REF-C7` `normalizeRelativePath` consolidation

Environment notes
-----------------
- GH remote configured; pushes to main are automated via workflow
- GitLab workspace publish target is `development`; the standard publish script refuses non-fast-forward pushes, so run workspace sync/fetch first when GitLab has new commits.
- Commit footer: this session used `Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>`. Earlier sessions used `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`. Mixed convention currently — pick one going forward.

How to pick up from CLI
-----------------------
1. `git pull origin main`
2. `pnpm install`
3. `pnpm --filter server test` (expect 110 pass, 6 suites)
4. Pick a candidate from "Next recommended actions" above
5. For test work (D-3): create new spec files under `apps/server/test/dms/`, follow existing patterns in `collaboration.service.spec.ts`
6. For refactor work: same pattern as recent slices — Plan mode → extract → tsc/lint/test → commit → docker rebuild + /api/health 200

Architecture summary (post-C-4)
-------------------------------
DMS access module (`apps/server/src/modules/dms/access/`) is now decomposed into:
- `AccessRequestService` — control-plane API surface (createReadRequest, listManagedDocuments, syncDocumentProjection, etc.); injects the 4 cohesive sub-services below
- `ControlPlaneSyncService` — repo↔DB sync orchestration with throttle + parity + scan
- `DocumentRecordService` — document record bootstrap + canonical owner resolution + repair-needed handling
- `DocumentProjectionService` — DB projection sync (source files / path history / comments)
- `DocumentControlPlaneService` (existing) — control-plane cache layer
- `DocumentAclService` (existing) — ACL evaluation
- `access-request.util.ts` — 24 stateless metadata/transform utilities + 2 shared constants

Recovery snapshot — 2026-05-07 10:06 KST
-----------------------------------------

Purpose of this snapshot
- This section is a reboot/session-recovery handoff only.
- Do not treat it as a request to start new implementation automatically.
- Resume by reading this section first, then the rest of this HANDOFF, `.codex/instructions/*`, and the relevant DMS planning docs.

1) Current goal / last completed slice
- Current active goal at handoff time: preserve the DMS workstream state after a diagnostic pass, especially DMS document-repo/control-plane cutover readiness and the Copilot-era DMS refactor handoff.
- No new implementation slice was started in the handoff request.
- Last completed slice visible in current Git history: `6c26b89 fix(web-dms): user-scope cleanup 일괄 정렬 — 9 stores cross-user 잔존 차단`.
- Existing HANDOFF state below also records earlier closed DMS refactor tracks:
  - C-3 `git.service.ts` decomposition complete.
  - C-4 `access-request.service.ts` decomposition complete.
- Diagnostic finding from the immediately preceding session: DMS cutover is not fully green yet because `verify:access-dms:raw` fails on storage-backed image serving and sidecar/runtime-root cleanup remains unresolved.

2) Git status / commit / push state
- SSOO repo path: `/home/a0122024330/src/ssoo`
- Current branch/status at snapshot:
  - `## main...origin/main [ahead 1]`
- Latest local commits at snapshot:
  - `6c26b89 fix(web-dms): user-scope cleanup 일괄 정렬 — 9 stores cross-user 잔존 차단`
  - `6b9e110 feat(web-dms): 내 요청 페이지 + 사이드바 진입점 + 권한 UX 용어 통일`
  - `192ee1a fix(web-dms): tab dedup, dropdown ssoo tokens, user-scoped tab persistence`
  - `d042991 feat(dms): cross-client access invalidation + visibility UI polish (Phase B)`
  - `a128ce0 fix(web-dms): permission UX correctness — search cache + socket self-filter`
- Commit/push state:
  - There is one local commit ahead of `origin/main`.
  - This handoff request did not push.
  - After saving this HANDOFF section, the working tree will include this documentation edit until committed or reverted.
- Runtime document repo status at snapshot:
  - `.runtime/documents`: default Docker/local runtime document root after the current path normalization.
  - Previous `.runtime/dms/documents` snapshots may still exist locally from older runs.
  - `/home/a0122024330/src/lswiki-docs`: `## master...origin/master`, with many modified/untracked `.sidecar.json` files.

3) Changed files / verification results
- This handoff request intentionally performed no implementation changes.
- File changed by this handoff request:
  - `HANDOFF.md` — appended this recovery snapshot section.
- Verification commands run during this handoff request:
  - `date '+%Y-%m-%d %H:%M:%S %Z' && git status --short --branch && git log --oneline -5` — success.
  - `git -C .runtime/documents status --short --branch && git -C /home/a0122024330/src/lswiki-docs status --short --branch` — success.
- Verification known from the immediately preceding diagnostic pass, not re-run in this handoff request:
  - `pnpm run codex:verify-sync` — passed.
  - `pnpm run docs:verify:raw` — passed.
  - `pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand` — passed: 6 suites, 110 tests.
  - `pnpm run build:server` — passed.
  - `pnpm run build:web-dms` — passed.
  - `pnpm --filter server test -- --runInBand` — failed because Jest received `--runInBand` as a pattern via the extra `--`; direct Jest command above passed.
  - `pnpm run verify:access-dms:raw` — failed: `/dms/file/raw` returned 404 for a probe image path like `_assets/images/verify-*.png`.
- Important diagnostic conclusion:
  - `upload-image` stores files through `storageAdapterService.upload(...)` under the configured storage provider/root.
  - 당시 config의 폐기된 기본 provider 때문에 probe 이미지가 잘못된 외부 root에 기록되었고, 2026-07-22 Local 기본 계약과 migration으로 해소했습니다.
  - `GET /dms/file/raw` only resolves against markdown root via `fileCrudService.resolveFilePath(...)`, so it misses storage-backed images.
  - `GET /dms/file/serve-attachment` already has a storage-backed fallback path; raw image serving needs equivalent behavior or a deliberate alternative contract.

4) Re-entry commands / next small step
- Recommended re-entry commands:
  1. `cd /home/a0122024330/src/ssoo`
  2. `git status --short --branch`
  3. `git log --oneline -5`
  4. `git -C .runtime/documents status --short --branch`
  5. `git -C /home/a0122024330/src/lswiki-docs status --short --branch`
  6. Read: `HANDOFF.md`, `.codex/instructions/codex-instructions.md`, `.codex/instructions/project.instructions.md`
- Next smallest implementation step, if the user asks to proceed:
  - Fix DMS raw image serving contract in `apps/server/src/modules/dms/file/file.controller.ts` so `/dms/file/raw` can serve storage-backed images referenced by a readable document, matching the policy that binary assets are external storage and not markdown Git-root truth.
  - Prefer a small helper shared with or parallel to `resolveStorageBackedAttachmentPath(...)`.
  - Then run, in order:
    1. `pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand`
    2. `pnpm run build:server`
    3. `pnpm run verify:access-dms:raw`
- Do not start the broader refactor track again before the red DMS cutover gate is understood or intentionally deferred.

5) Unresolved risks / user confirmation needed
- Push confirmation needed:
  - Current branch is ahead of `origin/main` by 1 commit. Confirm before pushing.
- Runtime source-of-truth risk:
  - Docker server now binds `.runtime/documents`, while `/home/a0122024330/src/lswiki-docs` also exists as a GitLab document clone and is dirty. Confirm which path should be treated as the canonical local runtime working tree.
- Sidecar risk:
  - `.sidecar.json` files remain in document repos despite the current no-sidecar runtime contract. Need a deliberate cleanup/archival policy before deleting or committing them.
- Raw binary risk:
  - `verify:access-dms:raw` is red until raw image endpoint supports storage-backed assets or the upload/materialization contract is changed.
- Storage provider risk (resolved 2026-07-22):
  - SharePoint provider를 폐기하고 DB/runtime 기본 업로드를 Local로 고정했으며 NAS는 명시적 활성화 전까지 비활성입니다.
- Test-command risk:
  - Use the direct Jest command for `--runInBand`; `pnpm --filter server test -- --runInBand` is known to fail due to argument forwarding.
- Documentation edit risk:
  - This HANDOFF update itself is a working-tree documentation change and should be committed, amended into the local ahead commit, or reverted based on the next operator’s intent.

Launch closeout snapshot — 2026-05-27 08:30 KST
------------------------------------------------

Purpose of this snapshot
- This section is the current re-entry handoff for DMS launch-prep work.
- Scope is DMS only. PMS/SNS integration acceptance is intentionally out of scope.
- Detailed task handoff lives in `docs/dms/planning/2026-05-20-launch-closeout-handoff.md`.

1) Current goal / last completed slice
- Last completed slice: DMS AI search/history/popular keywords + unreadable search redaction + locked document preview UX closeout.
- Locked preview behavior is implemented and verified: unreadable search/AI result opens an existing document page, server returns preview-only data, document page shows locked preview, and access request CTA lives in the document header left action area.
- Search result redaction is implemented and tested: unreadable results keep AI summary but replace original-content excerpt with a safe message, clear snippets, and set snippet count to 0.
- Locked sidecar behavior is implemented with existing section components, not a separate placeholder UI. Sensitive sections remain collapsed and show a lock icon where the collapse/expand icon normally appears.
- Docker reflection completed for server and DMS web. server/dms are healthy and DMS web returns 200.
- Current remaining P1: 권한 UX 회귀 검증 자동화 and Search/Ask 전체 차단 소스 수/제외 사유 요약 UI.

2) Git / remote state at snapshot
- Repo path: `/home/a0122024330/src/ssoo`
- Branch at documentation time: `main`
- Latest published base before this closeout commit: `959c42f feat(dms): close out search access launch slice`
- Remotes:
  - GitHub: `origin` / `main`
  - GitLab workspace publish target: `development` via the workspace publish script
- Working tree at this snapshot contains the DMS locked-preview/redaction implementation plus documentation updates. Commit and publish should happen after final gates pass.

3) Verification completed before this handoff update
- `pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js test/dms/path-and-search.helpers.spec.ts --runInBand` passed.
- `pnpm --filter server exec node --experimental-vm-modules node_modules/jest/bin/jest.js test/dms/file-crud.service.spec.ts --runInBand` passed earlier in the slice.
- `pnpm run build:server` passed earlier in the slice.
- `pnpm run build:web-dms` passed after the sidecar existing-section lock rewrite.
- `pnpm run verify:access-dms:raw` passed after the sidecar existing-section lock rewrite.
- `pnpm run codex:preflight` passed earlier in the slice; re-run before publication if this section is stale.
- Docker rebuild/restart completed with `DOCKER_CONFIG=/tmp/ssoo-docker-config docker compose up -d --build server dms`.
- `docker inspect` showed `ssoo-server=healthy` and `ssoo-dms=healthy`.
- `curl -I -fsS http://localhost:3001/` returned `HTTP/1.1 200 OK`.

4) Re-entry commands
```bash
cd /home/a0122024330/src/ssoo
git status --short --branch
git log --oneline --decorate -8
sed -n '1,260p' docs/dms/planning/2026-05-20-launch-closeout-handoff.md
```

5) Next smallest implementation step
- Add 권한 UX 회귀 검증 automation for request create → approve/reject → grant reflected → revoke/ownership-transfer boundaries.
- Add Search/Ask blocked-source count and exclusion reason summary UI.
- Confirm the DB migration status for the search history model before production deployment.
- Preserve the requirements that AI summaries can remain visible for included search results, while original markdown snippets/excerpts for unreadable results remain redacted.

6) Important constraints
- Do not implement CSS-only blur over full downloaded content.
- Do not replace locked sidecar sections with a new placeholder UI; reuse existing section components with locked collapsed state.
- Do not broaden this session into PMS/SNS unless explicitly instructed.
- Do not close a DMS runtime change without Docker rebuild and health/browser verification.

Contact
-------
For questions about decisions or tests, check `docs/dms/guides/`, `docs/dms/planning/`, and recent commits.
