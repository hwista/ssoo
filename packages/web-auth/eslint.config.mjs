import { createLibraryConfig } from '@ssoo/eslint-config/library';

// 규칙은 @ssoo/eslint-config 에서만 정의한다 (verify:lint-presets).
export default createLibraryConfig({ react: true });
