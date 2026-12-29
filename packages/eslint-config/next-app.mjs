import { FlatCompat } from '@eslint/eslintrc';
import { CORE_RULES } from './core-rules.mjs';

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
  ];
}
