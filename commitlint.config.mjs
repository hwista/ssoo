export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',     // 새로운 기능
        'fix',      // 버그 수정
        'docs',     // 문서 변경
        'style',    // 코드 포맷팅 (기능 변경 없음)
        'refactor', // 리팩토링
        'perf',     // 성능 개선
        'test',     // 테스트 추가/수정
        'build',    // 빌드 설정 변경
        'ci',       // CI 설정 변경
        'chore',    // 기타 변경사항
        'revert',   // 커밋 되돌리기
      ],
    ],
    'type-case': [2, 'always', 'lower-case'],
    // CORE-PROC-02: scope 는 워크스페이스 단위로 고정한다. 여러 워크스페이스는 쉼표로 함께 적는다.
    'scope-empty': [2, 'never'],
    'scope-enum': [
      2,
      'always',
      [
        'server',        // apps/server
        'database',      // packages/database
        'types',         // packages/types
        'web-admin',     // apps/web/admin
        'web-bms',       // apps/web/bms
        'web-pms',       // apps/web/pms
        'web-dms',       // apps/web/dms
        'web-sns',       // apps/web/sns
        'web-auth',      // packages/web-auth
        'web-shell',     // packages/web-shell
        'web-ui',        // packages/web-ui
        'eslint-config', // packages/eslint-config
        'platform',      // 여러 워크스페이스에 걸친 공통 변경
        'ci',            // CI·배포·훅·검증 스크립트
        'docs',          // 문서만 변경
        'deps',          // 의존성 갱신
      ],
    ],
    'subject-empty': [2, 'never'],
    'subject-max-length': [2, 'always', 100],
  },
};
