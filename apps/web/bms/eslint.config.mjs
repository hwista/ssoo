import { createNextAppConfig } from '@ssoo/eslint-config/next-app';

// 규칙은 @ssoo/eslint-config 에서만 정의한다. 앱별 규칙 추가·완화 금지 (verify:lint-presets).
export default createNextAppConfig({ baseDirectory: import.meta.dirname });
