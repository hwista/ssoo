import eslint from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import globals from 'globals';
import pluginImport from 'eslint-plugin-import';
import { CORE_RULES, UNUSED_VARS_RULE } from '@ssoo/eslint-config/core-rules';

const DOMAIN_MODULES = ['bms', 'dms', 'pms', 'sns'];

// common 은 도메인을 참조하지 않고, 도메인끼리는 서로의 내부를 참조하지 않는다.
// 기존 위반은 eslint-suppressions.json 기준선에 기록되어 있으며 줄어들기만 해야 한다.
const MODULE_BOUNDARY_ZONES = [
  ...DOMAIN_MODULES.map((domain) => ({
    target: './src/modules/common',
    from: `./src/modules/${domain}`,
    message: `common 모듈은 도메인(${domain})을 참조할 수 없습니다. 도메인 -> common 방향만 허용됩니다.`,
  })),
  ...DOMAIN_MODULES.flatMap((target) =>
    DOMAIN_MODULES.filter((from) => from !== target).map((from) => ({
      target: `./src/modules/${target}`,
      from: `./src/modules/${from}`,
      message: `도메인 모듈(${target})은 다른 도메인(${from}) 내부를 직접 참조할 수 없습니다.`,
    })),
  ),
];

export default [
  {
    ignores: ['dist/**', 'node_modules/**', '**/*.d.ts'],
  },
  eslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.test.json'],
        tsconfigRootDir: import.meta.dirname,
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      import: pluginImport,
    },
    settings: {
      // `.js` 확장자로 쓴 TS import 를 실제 파일로 해석해야 경계 규칙이 동작한다.
      'import/resolver': {
        typescript: { project: ['./tsconfig.json', './tsconfig.test.json'] },
      },
    },
    rules: {
      // TypeScript ESLint rules
      '@typescript-eslint/interface-name-prefix': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-unused-vars': UNUSED_VARS_RULE,
      'no-unused-vars': 'off', // Use @typescript-eslint/no-unused-vars instead
      'no-undef': 'off', // TypeScript handles this

      // CORE-HYG-01~03: 와일드카드 export·any·console 은 공용 코어 규칙을 그대로 쓴다.
      ...CORE_RULES,

      // CORE-BND-03/04: 서버 모듈 의존 방향 (도메인 -> common 만 허용)
      'import/no-restricted-paths': ['error', { zones: MODULE_BOUNDARY_ZONES }],
    },
  },
];
