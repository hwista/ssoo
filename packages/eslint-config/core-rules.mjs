/**
 * 모든 워크스페이스(서버·웹앱·공용 패키지)에 같은 수준으로 적용하는 코어 규칙.
 * 규칙 ID 는 .github/standards/rules.json 레지스트리와 일치해야 한다.
 */
const EXPORT_ALL_RESTRICTION = {
  selector: 'ExportAllDeclaration',
  message: '와일드카드 export(export * from) 금지: 명시적 re-export를 사용하세요.',
};

// CORE-API-02: 웹앱 화면은 서버 데이터를 공용 API 클라이언트(@ssoo/web-auth)와 Query 훅으로 다룬다.
// 화면 코드에서 /api 를 직접 fetch 하거나 Authorization 헤더를 직접 넣지 않는다(토큰·401 복원·오류 처리를 클라이언트가 맡는다).
const WEB_DATA_LAYER_MESSAGE = '화면에서 /api 직접 fetch·Authorization 직접 지정 금지(CORE-API-02): lib/api 클라이언트와 hooks/queries 를 사용하세요.';
const WEB_DATA_LAYER_RESTRICTIONS = [
  { selector: "CallExpression[callee.name='fetch'][arguments.0.type='Literal'][arguments.0.value=/^\\/api\\//]", message: WEB_DATA_LAYER_MESSAGE },
  { selector: "CallExpression[callee.name='fetch'][arguments.0.type='TemplateLiteral'][arguments.0.quasis.0.value.raw=/^\\/api\\//]", message: WEB_DATA_LAYER_MESSAGE },
  { selector: "Property[key.name='Authorization']", message: WEB_DATA_LAYER_MESSAGE },
  { selector: "Property[key.value='Authorization']", message: WEB_DATA_LAYER_MESSAGE },
];

/** 웹앱 화면 코드용 no-restricted-syntax. 같은 규칙 키는 덮어쓰이므로 코어 제한을 함께 담는다. */
export const WEB_CLIENT_RESTRICTED_SYNTAX = ['error', EXPORT_ALL_RESTRICTION, ...WEB_DATA_LAYER_RESTRICTIONS];

export const CORE_RULES = {
  // CORE-HYG-01: 와일드카드 export 금지
  'no-restricted-syntax': ['error', EXPORT_ALL_RESTRICTION],
  // CORE-HYG-02: any 금지
  '@typescript-eslint/no-explicit-any': 'error',
  // CORE-HYG-03: 디버그 출력 금지 (warn/error 로그만 허용)
  'no-console': ['warn', { allow: ['warn', 'error'] }],
};

/** 미사용 변수 규칙: `_` 접두 인자와 rest 로 필드를 빼는 형제 변수는 허용한다. */
export const UNUSED_VARS_RULE = ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }];
