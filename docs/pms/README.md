# PMS 문서

> 2026-11-23 최신: 서버42/PMS49 반영 및 기능별 실화면 재검증 완료. [최종 대조표](planning/2026-11-23-ralph-acceptance.md)에서36개 업무·10개 횡단/기반 단위의 처리 결과, 사용성 관찰, 검수 제외 범위를 확인한다. 아래 진행 기록은 당시 상태다. 최종 필수 검사·정리 감사 완료.

> 2026-11-23 후속 검수: 공통 계정/SNS 권한 분리, 모바일 검색·설정 색인·오류 표시, 검색어 복원, 로그인 복구 문맥을 실제 화면으로 검증했다. 완료 프로젝트의 미처리 승인·발행 노출 보완과 전체 인수·검수 자료 정리를 계속 진행한다. [최신 실행 기록](planning/2026-11-20-ralph-execution.md).

> 2026-11-23 진행 중: 사용자 승인에 따라 전체 보완 대장을 구현하고 [실화면 Ralph 실행 기록](planning/2026-11-20-ralph-execution.md)으로 재현·수정·재검증을 추적한다. 전체 인수는 아직 미완료다.

> 최종 업데이트: 2026-07-08

프로젝트 관리 시스템(PMS) 관련 문서를 관리합니다.

---

최신 완료: [프로젝트 사용 설정 실행 결과](../common/explanation/architecture/2026-09-17-project-settings-handoff.md). 네 옵션 **4/4** 실제 반영·검증 완료. [사용 가이드](guides/project-settings.md)와 [승인 범위](planning/2026-09-17-settings-approval-proposal.md)를 함께 관리한다.

## 🚀 시작하기

- **[getting-started.md](../getting-started.md)** - 개발 환경 설정 가이드

---

## 📁 문서 구조

### 수동 관리 문서

| 폴더 | 설명 | 주요 내용 |
|------|------|----------|
| **[explanation/architecture/](explanation/architecture/)** | 아키텍처/개발 표준 | 기술 스택, 모듈 구조, 보안 정책 |
| **[explanation/domain/](explanation/domain/)** | 비즈니스 개념 | 서비스 개요, 워크플로우, 액션 |
| **[explanation/design/](explanation/design/)** | UI/UX 설계 | 디자인 시스템, 레이아웃, 컴포넌트 계층 |
| **[guides/](guides/)** | 사용 가이드 (How-to) | API, DB, BigInt 처리 가이드 |
| **[tutorials/](tutorials/)** | 학습 자료 | 튜토리얼 |
| **[planning/](planning/)** | 프로젝트 관리 | 백로그, 로드맵, 변경 이력 |
| **[tests/](tests/)** | 테스트 시나리오 | 인증 테스트 케이스 |

### 자동 생성 문서 (reference/)

| 문서 | 설명 | 생성 도구 |
|------|------|----------|
| **[API 문서](reference/api/index.html)** | REST API 명세 | OpenAPI/Redoc |
| **[ERD](reference/db/erd.svg)** | 테이블 구조도 | Prisma DBML |
| **[TypeDoc](reference/typedoc/server/index.html)** | 코드 API 레퍼런스 | TypeDoc |
| **[Storybook](reference/storybook/index.html)** | UI 컴포넌트 카탈로그 | Storybook |

---

## 📚 핵심 문서

| 문서 | 설명 |
|------|------|
| [docs-management.md](../common/explanation/architecture/docs-management.md) | **문서 관리 전략** - 자동/수동 구분, 중복 방지 (공용) |
| [tech-stack.md](explanation/architecture/tech-stack.md) | PMS 기술 스택 |
| [modular-monolith.md](../common/explanation/architecture/modular-monolith.md) | 모듈러 모놀리스 아키텍처 (공용) |
| [service-overview.md](explanation/domain/service-overview.md) | 서비스 개요 |
| [pms-bms-boundary-launch-rebaseline.md](planning/pms-bms-boundary-launch-rebaseline.md) | BMS 분리 이후 PMS 런칭 책임 경계 |
| [api-error-codes.md](guides/api-error-codes.md) | PMS API 오류 응답 상세 코드와 런칭 운영 기준 |

---

## 관련 링크

- [전체 CHANGELOG](/docs/CHANGELOG.md) - 자동 생성 릴리스 노트
- [공통 도메인 문서](../common/) - common 스키마 관련

검증 명령의 범위: `node scripts/verify-pms-launch-readiness.mjs --skip-runtime`은 정적 검사, `--runtime-readonly`는 조회 검사다. 데이터 변경 검사는 `--runtime-project-id=<검수 프로젝트 ID>` 또는 `PMS_VERIFY_PROJECT_ID`를 명시해야 하며 폐기 가능한 전용 데이터를 사용한다.
