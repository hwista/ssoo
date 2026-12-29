/**
 * 모든 워크스페이스(서버·웹앱·공용 패키지)에 같은 수준으로 적용하는 코어 규칙.
 * 규칙 ID 는 .github/standards/rules.json 레지스트리와 일치해야 한다.
 */
export const CORE_RULES = {
  // CORE-HYG-01: 와일드카드 export 금지
  'no-restricted-syntax': [
    'error',
    {
      selector: 'ExportAllDeclaration',
      message: '와일드카드 export(export * from) 금지: 명시적 re-export를 사용하세요.',
    },
  ],
  // CORE-HYG-02: any 금지
  '@typescript-eslint/no-explicit-any': 'error',
  // CORE-HYG-03: 디버그 출력 금지 (warn/error 로그만 허용)
  'no-console': ['warn', { allow: ['warn', 'error'] }],
};

/** 미사용 변수 규칙: `_` 접두 인자와 rest 로 필드를 빼는 형제 변수는 허용한다. */
export const UNUSED_VARS_RULE = ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }];
