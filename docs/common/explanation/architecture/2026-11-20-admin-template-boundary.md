# Admin 템플릿 경계 강화

2026-11-20. 사용자 지적: 템플릿을 사용해도 업무·설정 화면 폭이 다르고, 본문을 각 화면이 다시 조립해 여백·목록·필터·빈 상태가 달라진다.

후속 재검수: 이 문서의 프레임·일부 collection 검증을 Admin 내부 조립 전체의 완료로 확대하지 않는다. 필터·보기 전환·후보 선택·팝업·상태별 목록의 추가 결함과 조치는 [본문 계약 대장](2026-11-20-admin-body-contract-audit.md)에 기록한다.

## 원인과 수정

| 원인 | 수정한 소유 경계 |
| --- | --- |
| 공용 템플릿이 설정 단일 본문·프로필에975px, 업무 화면에1325px를 적용 | 공용 `platformContentWidthPx`1325px로 업무·설정·프로필의 breadcrumb/header/body 폭 통일. 외곽 좌우16px는 frame만 적용 |
| 설정 scroll surface와 내부 폼 카드가 모두 border/padding 소유 | 설정 surface는 스크롤·구역 간격만, Section panel은 테두리·패딩만 적용 |
| Approvals가 조건·빈 상태·건수·pagination을 별도 조립 | `SsooWorkspaceCollection`이 목록 전체 조립 소유. Approvals·RequestHistory·MyOrganizations·MyServices 적용 |
| Admin 구역·접힘 패널이 각자 radius/border/padding 정의 | `SsooWorkspaceSection` panel/plain, `SsooWorkspaceDisclosure`로 공통 배치 적용 |
| 기존 검사가 템플릿 이름 사용 여부 중심 | import alias/namespace, JSX spread, 외곽 폭 래퍼, 로컬 panel 재생성, 단독 pagination을 AST 검사. 공용 설정 폭/중복 패딩 회귀도 검사 |

업무 조건, 데이터 조회, 권한, 승인·반려·신청·취소·저장·재조회 callback은 각 모듈에 유지했다. 공용 컴포넌트에 프로그램별 조건 분기를 넣지 않았다. 폼 필드, 상태 배지, 도메인 상세 배치는 화면이 소유한다.

`verify:admin-template`는 루트 build, Admin 개별 build, Admin Docker build, frame/preflight/push 검증에 연결한다. Admin77개 TSX를 검사하고 회귀 테스트15개(차단 사례13개, 정상 사례2개)를 실행한다. 잘못된 코드 예시는 라이브 소스를 바꾸지 않는 인메모리 fixture다.

## 검증

증거: `output/playwright/admin-template-20261120/`. 스크린샷과 측정 결과를 함께 확인하며 자동 좌표 통과를 업무 사용성 전체 통과로 해석하지 않는다.

- 최종 Admin 이미지 `sha256:20e7f17e86258839e165aac6ae70de559386e5aa6a3270e50cc6422ed7f1724c` 적용, `2026-11-20T00:51:56Z` 기동/healthy. Docker 내부에서도77파일 경계 검사와15개 회귀 테스트를 실행했다.
- Admin 타입 검사·린트 통과.
- 5앱 frame 검사, 전체 preflight, 규칙 동기화, 문서 검사 통과.
- platform guard: 서버+5앱 빌드11개 작업 통과(캐시7개). 서버124개 suite /926개 test 통과. Turbo 출력 선언 경고는 남는다.
- 새 이미지의 애플리케이션 기준·공통 신청 처리·인증 정책:1920px에서 본문 폭1325px, 시작점467.5px로 동일. 인증 정책의 중첩 바깥 카드 제거를 실제 캡처로 확인.
- Admin33개 화면·내부 보기 ×1920/1280/390px =99개 프레임 측정 통과. 폭·좌우16px·제목/본문 정렬·하단 경계·페이지 가로 넘침을 검사하고 캡처를 검토했다. 측정 결과는 `audit-1920/1280/390.json`이다.
- 공용 목록·폼11개 조작 흐름 통과(`collection-result.json`). 실제 조회 상태에서 빈 목록 복구/조건 변경, 소속·서비스 신청 창 열기/닫기, 인증 정책 미저장 변경 되돌리기와 마지막 이력 작업 접근을 검증했다. 읽기 응답 fixture에서는 로딩/레코드/오류 재조회/페이지 이동/신청 사유 필수/이전 페이지 초안 분리를 검증했고 승인·반려 mutation은0회다.
- 공용 구역 관련10개 흐름(조직 연결→소속 관리, 계정 세션 마지막 구역, 역할 영향 사용자→5앱 접근 진단, 홈 운영 상태의 소유 프로그램 링크, 최초 설정 완료 안내)을1280/390px에서 확인했다. 초기 검수의 접근성 이름/사이드바와 동일한 버튼 이름 선택 오류는 선택자 범위를 고쳐 재검증했다(`panel-results.json`; 초기 실패 로그와 재검수 로그도 보존).
- 최종 이미지에서 핵심 세 화면을 다시 측정하고 그리드5개 흐름을 확인했다: 기본 필터 접힘→BMS1건→접은 상태 조건 유지→초기화5건,1920→1280→1024→390→1920 전환 및 행 높이 복원, 열 보기 저장/재로드/원복, 변경 이력 상세1280/390px의 마지막 행 접근과 닫기.
- 통합 검색은 검수 중 timeout 오류 상태였다. 해당 상태의 frame 측정 통과이며 검색 결과 조회 성공으로 집계하지 않는다.

### 화면별 프레임 검수

| 경로·보기 | 1920 / 1280 / 390px |
| --- | --- |
| /users | 통과 / 통과 / 통과 |
| /accounts | 통과 / 통과 / 통과 |
| /users?mode=source-compatible | 통과 / 통과 / 통과 |
| /organizations | 통과 / 통과 / 통과 |
| /memberships | 통과 / 통과 / 통과 |
| /service-grants | 통과 / 통과 / 통과 |
| /applications | 통과 / 통과 / 통과 |
| /organization-permissions | 통과 / 통과 / 통과 |
| /user-permissions | 통과 / 통과 / 통과 |
| /user-permissions?tab=exceptions | 통과 / 통과 / 통과 |
| /roles | 통과 / 통과 / 통과 |
| /roles?tab=catalog | 통과 / 통과 / 통과 |
| /access-diagnosis | 통과 / 통과 / 통과 |
| /operation-history | 통과 / 통과 / 통과 |
| /operation-history?view=events | 통과 / 통과 / 통과 |
| /approvals?view=registration | 통과 / 통과 / 통과 |
| /email-operations · email-recent | 통과 / 통과 / 통과 |
| /email-operations · email-records | 통과 / 통과 / 통과 |
| /ai-operations · ai-jobs | 통과 / 통과 / 통과 |
| /ai-operations · ai-sources | 통과 / 통과 / 통과 |
| /codes | 통과 / 통과 / 통과 |
| /codes?mode=source-compatible | 통과 / 통과 / 통과 |
| / | 통과 / 통과 / 통과 |
| /my-organizations | 통과 / 통과 / 통과 |
| /my-services | 통과 / 통과 / 통과 |
| /approvals | 통과 / 통과 / 통과 |
| /approval-authorities | 통과 / 통과 / 통과 |
| /auth | 통과 / 통과 / 통과 |
| /email-operations · mail-connection | 통과 / 통과 / 통과 |
| /ai-operations · ai-readiness | 통과 / 통과 / 통과 |
| /ssoo/search?q=관리 | 통과 / 통과 / 통과 |
| /__user/profile/me | 통과 / 통과 / 통과 |
| /__user/settings | 통과 / 통과 / 통과 |

## 범위와 한계

- 변경·배포 대상은 Admin과 사용 공용 패키지다. 다른 앱의 도메인 편집이나 배포는 하지 않는다. PMS의 새 import 때문에 실패한 기존 검사 로더2곳만 실제 모듈 로딩으로 보완했다.
- 다른 앱 호환을 위해 Workspace의 기존 override API는 유지한다. 이를 Admin에서 소비하지 못하도록 검사한다. 전체 저장소의 임의 동적 CSS 우회를 완전히 증명하는 검사는 아니다.
- 검색은 sidecar를 가진 별도 공용 recipe이고 public 최초 설정/로그인은 인증 전용 frame이다. 문서형975px 계약을 업무·설정에 재사용하지 않는다.
- 기존에 보고한 사용자 식별, 이력 신호, 조회 한도 등 업무 사용성 미해결 항목은 이 레이아웃 수정으로 완료 처리하지 않는다. 실제 운영 데이터에 승인·반려·저장·신청 변경을 실행한 검수와 조회 fixture 검수를 구분한다.

## Changelog

| 날짜 | 변경 내용 |
| --- | --- |
| 2026-11-20 | 공용 프레임/본문 조립 소유 경계와 Admin 재정의 방지, 배포·검수 증거 기록 |
