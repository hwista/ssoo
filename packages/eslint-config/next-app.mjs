import { FlatCompat } from '@eslint/eslintrc';
import { CORE_RULES, WEB_CLIENT_RESTRICTED_SYNTAX } from './core-rules.mjs';

/**
 * Next.js 웹앱 공용 프리셋. 앱의 eslint.config.mjs 는 이 함수만 호출하고 규칙을 덧붙이지 않는다.
 * @param {{ baseDirectory: string }} options 앱 디렉토리 (eslint-config-next 해석 기준)
 */
export function createNextAppConfig({ baseDirectory }) {
  const compat = new FlatCompat({ baseDirectory });
  return [
    { ignores: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts'] },
    ...compat.extends('next/core-web-vitals', 'next/typescript'),
    { rules: { ...CORE_RULES } },
    // 서버로 넘기는 Next route handler(src/app/api)는 서버 API를 직접 호출하는 경계라 제외한다.
    { files: ['src/**/*.{ts,tsx}'], ignores: ['src/app/api/**'], rules: { 'no-restricted-syntax': WEB_CLIENT_RESTRICTED_SYNTAX } },
  ];
}
