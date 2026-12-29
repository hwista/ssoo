import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { CORE_RULES, UNUSED_VARS_RULE } from './core-rules.mjs';

/**
 * 공용 패키지(packages/*) 프리셋.
 * @param {{ react?: boolean }} [options] React 컴포넌트·훅을 담는 패키지면 react: true
 */
export function createLibraryConfig({ react = false } = {}) {
  return [
    { ignores: ['dist/**', 'node_modules/**', '**/*.d.ts'] },
    js.configs.recommended,
    ...tsPlugin.configs['flat/recommended'],
    {
      files: ['**/*.{ts,tsx,mts,cts}'],
      languageOptions: {
        parserOptions: { ecmaFeatures: { jsx: react }, sourceType: 'module' },
        globals: { ...globals.node, ...(react ? globals.browser : {}) },
      },
      plugins: react ? { 'react-hooks': reactHooks } : {},
      rules: {
        'no-undef': 'off',
        '@typescript-eslint/no-unused-vars': UNUSED_VARS_RULE,
        ...(react ? reactHooks.configs.recommended.rules : {}),
        ...CORE_RULES,
      },
    },
  ];
}
