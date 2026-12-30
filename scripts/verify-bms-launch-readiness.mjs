#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function readText(relativePath) {
  const absolutePath = path.join(rootDir, relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Missing required file: ${relativePath}`);
  }
  return fs.readFileSync(absolutePath, 'utf-8');
}

function assertIncludes(content, pattern, message) {
  if (!content.includes(pattern)) {
    throw new Error(message);
  }
}

function assertNotIncludes(content, pattern, message) {
  if (content.includes(pattern)) {
    throw new Error(message);
  }
}

function assertFile(relativePath) {
  readText(relativePath);
}

function assertRouteProxy(relativePath, upstreamPath, method = 'GET') {
  const route = readText(relativePath);
  assertIncludes(route, upstreamPath, `${relativePath} must proxy ${upstreamPath}`);
  assertIncludes(route, `method: '${method}'`, `${relativePath} must proxy with ${method}`);
}

function assertForwardBmsJsonRoute(relativePath, upstreamPath, method = 'GET') {
  const route = readText(relativePath);
  assertIncludes(route, 'forwardBmsJson', `${relativePath} must use the shared BMS JSON proxy`);
  assertIncludes(route, upstreamPath, `${relativePath} must proxy ${upstreamPath}`);
  assertIncludes(route, `'${method}'`, `${relativePath} must proxy with ${method}`);
}

function assertOpenApiOperation(document, pathValue, method) {
  if (!document.paths?.[pathValue]?.[method.toLowerCase()]) {
    throw new Error(`BMS OpenAPI must expose ${method.toUpperCase()} ${pathValue}`);
  }
}

[
  'apps/server/src/modules/bms/bms.module.ts',
  'apps/server/src/modules/bms/access/access.service.ts',
  'apps/server/src/modules/bms/access/access.service.spec.ts',
  'apps/server/src/modules/bms/opportunity/opportunity.controller.ts',
  'apps/server/src/modules/bms/opportunity/dto/opportunity.dto.ts',
  'apps/server/src/modules/bms/opportunity/dto/opportunity.dto.spec.ts',
  'apps/server/src/modules/bms/opportunity/opportunity.service.ts',
  'apps/server/src/modules/bms/opportunity/opportunity.service.spec.ts',
  'apps/server/src/modules/bms/customer/customer.controller.ts',
  'apps/server/src/modules/bms/customer/customer.service.ts',
  'apps/server/src/modules/bms/customer/customer.service.spec.ts',
  'apps/server/src/modules/bms/contract/contract.controller.ts',
  'apps/server/src/modules/bms/contract/contract.service.ts',
  'apps/server/src/modules/bms/contract/contract.service.spec.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.controller.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.service.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.service.spec.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.controller.ts',
  'apps/server/src/modules/bms/cost-plan/accounting-payment-external-executor.service.ts',
  'apps/server/src/modules/bms/cost-plan/accounting-payment-external-executor.service.spec.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.service.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.service.spec.ts',
  'apps/server/src/modules/bms/reports/reports.controller.ts',
  'apps/server/src/modules/bms/reports/reports.service.ts',
  'apps/server/src/modules/bms/reports/reports.service.spec.ts',
  'apps/server/src/modules/bms/dashboard/dashboard.controller.ts',
  'apps/server/src/modules/bms/dashboard/dashboard.service.ts',
  'apps/server/src/modules/bms/dashboard/dashboard.service.spec.ts',
  'apps/server/src/modules/bms/operations/operations.controller.ts',
  'apps/server/src/modules/bms/operations/operations.service.ts',
  'apps/server/src/modules/bms/operations/operations.service.spec.ts',
  'apps/server/src/modules/bms/operations/data-quality.service.ts',
  'apps/server/src/modules/bms/operations/data-quality.service.spec.ts',
  'apps/server/src/modules/bms/operations/readiness.service.ts',
  'apps/server/src/modules/bms/operations/readiness.service.spec.ts',
  'apps/server/src/modules/bms/operations/launch-readiness.service.ts',
  'apps/server/src/modules/bms/operations/launch-readiness.service.spec.ts',
  'apps/server/src/modules/bms/operations/settings.controller.ts',
  'apps/server/src/modules/bms/operations/settings.service.ts',
  'apps/server/src/modules/bms/operations/settings.service.spec.ts',
  'apps/server/src/modules/bms/operations/operation-attempt.module.ts',
  'apps/server/src/modules/bms/operations/operation-attempt.service.ts',
  'apps/server/src/modules/bms/operations/operation-attempt.service.spec.ts',
  'apps/server/src/modules/bms/operations/operation-retry.service.ts',
  'apps/server/src/modules/bms/operations/dto/attempts.dto.ts',
  'apps/server/src/modules/bms/operations/dto/settings.dto.ts',
  'apps/server/src/modules/bms/access/bms-operations-feature.guard.ts',
  'apps/server/src/modules/bms/access/require-bms-operations-feature.decorator.ts',
  'apps/server/src/modules/bms/search/bms-ai-index.adapter.ts',
  'apps/server/src/modules/bms/search/bms-ai-index.adapter.spec.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.spec.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.spec.ts',
  'apps/server/src/modules/pms/project/project-handoff-contract.service.ts',
  'apps/server/src/modules/pms/project/project-handoff-contract.service.spec.ts',
  'apps/web/pms/src/lib/api/endpoints/bmsHandoff.ts',
  'apps/web/pms/src/hooks/queries/useBmsHandoff.ts',
  'packages/types/src/bms/access.ts',
  'packages/types/src/bms/business-plan.ts',
  'packages/types/src/bms/contract.ts',
  'packages/types/src/bms/cost-plan.ts',
  'packages/types/src/bms/customer.ts',
  'packages/types/src/bms/dashboard.ts',
  'packages/types/src/bms/operations.ts',
  'packages/types/src/bms/opportunity.ts',
  'packages/types/src/bms/quote.ts',
  'packages/types/src/bms/reports.ts',
  'packages/types/src/bms/index.ts',
  'packages/types/src/common/launch-readiness.ts',
  'packages/types/src/index.ts',
  'packages/database/prisma/migrations/20260702090000_add_crm_opportunity_ledger/migration.sql',
  'packages/database/prisma/migrations/20260706170000_add_crm_contract_ledger/migration.sql',
  'packages/database/prisma/migrations/20260707090000_add_crm_quote_workflow/migration.sql',
  'packages/database/prisma/migrations/20260707100000_add_crm_quote_seller_profile/migration.sql',
  'packages/database/prisma/migrations/20260707110000_add_crm_opportunity_owner_user/migration.sql',
  'packages/database/prisma/migrations/20260707123000_add_crm_business_plan_ledger/migration.sql',
  'packages/database/prisma/migrations/20260707133000_add_crm_customer_activity_ledger/migration.sql',
  'packages/database/prisma/migrations/20260708110000_add_crm_business_plan_monthly_input/migration.sql',
  'packages/database/prisma/migrations/20260708123000_add_crm_cost_plan_internal_monthly/migration.sql',
  'packages/database/prisma/migrations/20260708133000_add_crm_cost_plan_ams_vendor_wbs_mapping/migration.sql',
  'packages/database/prisma/migrations/20260708143000_add_crm_cost_plan_ams_external_monthly/migration.sql',
  'packages/database/prisma/migrations/20260708150000_add_crm_cost_plan_internal_confirmation/migration.sql',
  'packages/database/prisma/migrations/20260708160000_add_crm_cost_plan_ams_external_confirmation/migration.sql',
  'packages/database/prisma/migrations/20260709100000_add_crm_business_plan_performance_actual/migration.sql',
  'packages/database/prisma/migrations/20260709110000_add_crm_report_confirmation/migration.sql',
  'packages/database/prisma/migrations/20260709120000_add_crm_contract_dms_handoff/migration.sql',
  'packages/database/prisma/migrations/20260709133000_add_crm_cost_plan_accounting_handoff/migration.sql',
  'packages/database/prisma/migrations/20260709143000_add_crm_cost_plan_accounting_execution_evidence/migration.sql',
  'packages/database/prisma/migrations/20260710100000_add_crm_quote_dms_handoff/migration.sql',
  'packages/database/prisma/seeds/18_bms_access_policy_foundation.sql',
  'packages/database/prisma/seeds/52_bms_opportunities.sql',
  'packages/database/prisma/seeds/53_bms_quote_seller_profile.sql',
  'packages/database/prisma/seeds/54_bms_business_plan.sql',
  'packages/database/prisma/seeds/55_bms_customer_activity.sql',
  'packages/database/prisma/seeds/56_bms_source_contracts.sql',
  'packages/database/prisma/seeds/57_bms_launch_operations.sql',
  'packages/database/prisma/seeds/apply_all_seeds.sql',
  'packages/database/prisma/triggers/66_bms_opportunity_h_trigger.sql',
  'packages/database/prisma/triggers/67_bms_opportunity_line_h_trigger.sql',
  'packages/database/prisma/triggers/73_bms_quote_seller_profile_h_trigger.sql',
  'packages/database/prisma/triggers/74_bms_business_plan_h_trigger.sql',
  'packages/database/prisma/triggers/75_bms_customer_h_trigger.sql',
  'packages/database/prisma/triggers/76_bms_customer_activity_h_trigger.sql',
  'packages/database/prisma/triggers/79_bms_config_h_trigger.sql',
  'packages/database/prisma/triggers/80_bms_operation_attempt_h_trigger.sql',
  'packages/database/prisma/launch-migrations/20260813090000_add_crm_launch_operations/migration.sql',
  'scripts/verify-bms-migration-completion.mjs',
  'scripts/verify-bms-local-evidence.mjs',
  'scripts/verify-bms-core-runtime.mjs',
  'scripts/verify-bms-current-demo-parity.mjs',
  'scripts/repository-worktree-identity.mjs',
  'scripts/bms-ralph-build-provenance.mjs',
  'scripts/build-bms-ralph-runtime.mjs',
  'scripts/prepare-bms-ralph-runtime.mjs',
  'scripts/run-bms-ralph-process.mjs',
  'scripts/bms-source-prototype-root.mjs',
  'scripts/capture-bms-source-uiux-reference.mjs',
  'scripts/verify-bms-goal-contract.mjs',
  'scripts/verify-bms-uiux-parity-evidence.mjs',
  'scripts/verify-bms-quote-parity.mjs',
  'scripts/verify-bms-test-isolation.mjs',
  'scripts/verify-bms-launch-operations-evidence.mjs',
  'scripts/verify-bms-go-live.mjs',
  'scripts/verify-bms-go-live-browser-evidence.mjs',
  'scripts/verify-bms-source-sample.mjs',
  'scripts/verify-bms-domain-access-runtime.mjs',
  'scripts/verify-bms-readiness-consistency.mjs',
  'scripts/verify-bms-production-runtime-contract.mjs',
  'scripts/verify-bms-accounting-payment-provider.mjs',
  'scripts/verify-bms-accounting-payment-provider-report.mjs',
  'scripts/verify-bms-ai-rag-runtime-evidence.mjs',
  'scripts/verify-bms-ai-rag-runtime-report.mjs',
  'scripts/verify-bms-protected-source-reflection-report.mjs',
  'scripts/inspect-bms-migration-inputs.mjs',
  'scripts/prepare-bms-migration-evidence-bundle.mjs',
  'scripts/prepare-bms-local-evidence-bundle.mjs',
  'scripts/verify-bms-migration-evidence-bundle.mjs',
  'docs/bms/README.md',
  'docs/bms/planning/backlog.md',
  'docs/bms/planning/source-parity-matrix.md',
  'docs/bms/planning/source-uiux-parity-spec.md',
  'docs/bms/planning/demo-100-verification-contract.md',
  'docs/bms/planning/source-migration-prd.md',
  'docs/bms/planning/launch-operations-prd.md',
  'docs/bms/planning/launch-operations-test-plan.md',
  'docs/bms/planning/launch-operations-handoff.md',
  'docs/bms/reference/source-demo-test-guide.md',
  'docs/crm/reference/source-identity-mapping.json',
  'docs/bms/reference/source-sample-baseline.json',
  'docs/bms/reference/bms-domain-access-policy.md',
  'docs/bms/reference/bms-readiness-snapshot-contract.md',
  'docs/bms/reference/bms-production-runtime-contract.md',
  'docs/bms/guides/go-live-external-inputs.md',
  'docs/bms/reference/api/openapi.json',
  'apps/web/bms/src/app/(main)/operations/settings/page.tsx',
  'apps/web/bms/src/lib/bmsWorkspaceRoutes.ts',
  'apps/web/bms/src/components/pages/operations/LaunchOperationsSurface.tsx',
  'apps/web/bms/src/components/pages/settings/BmsSettingsWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/settings/BmsSettingsWorkspaceMdiPage.tsx',
  'apps/web/bms/src/app/api/bms/operations/launch-readiness/route.ts',
  'apps/web/bms/src/app/api/bms/quote-seller-profile/ci/route.ts',
  'apps/web/bms/src/app/api/bms/quote-seller-profile/seal/route.ts',
  'apps/web/admin/src/app/api/launch-readiness/route.ts',
  'apps/web/admin/src/app/api/launch-readiness/readinessContract.ts',
  'apps/web/admin/src/components/pages/dashboard/LaunchReadinessPanel.tsx',
  'apps/server/src/modules/dms/settings/settings-readiness-cache.service.spec.ts',
  'apps/web/dms/src/components/pages/settings/_components/RuntimeReadinessSurface.tsx',
  'apps/web/dms/src/app/(main)/settings/operations/git/page.tsx',
  'apps/web/dms/src/lib/constants/routes.ts',
  'apps/web/dms/src/middleware.ts',
].forEach(assertFile);

const bmsOpportunitySeed = readText('packages/database/prisma/seeds/52_bms_opportunities.sql');
[
  "'삼성전자', 'ERP 시스템 구축 프로젝트'",
  "'현대자동차', 'SCM 플랫폼 고도화'",
  "'LG화학', 'MES 고도화 및 스마트팩토리 구현'",
  "'SK하이닉스', '하이브리드 클라우드 인프라 전환'",
  "'카카오', 'AI 기반 데이터 분석 플랫폼 구축'",
  "'포스코', '스마트팩토리 2단계 구축'",
].forEach((marker) => assertIncludes(bmsOpportunitySeed, marker, `BMS source opportunity seed must preserve ${marker}`));
assertNotIncludes(bmsOpportunitySeed, "'cost', 'product-cost'", 'BMS source cost product rows must use the shared product category');

const bmsContractSeed = readText('packages/database/prisma/seeds/56_bms_source_contracts.sql');
[
  "'bms-source-ct-001'",
  "'bms-source-ct-002'",
  "'bms-source-ct-003'",
  "'bms-source-ct-004'",
  "'bms-source-ct-005'",
].forEach((marker) => assertIncludes(bmsContractSeed, marker, `BMS source contract seed must preserve ${marker}`));

const bmsSourceSampleVerifier = readText('scripts/verify-bms-source-sample.mjs');
assertIncludes(bmsSourceSampleVerifier, 'source-sample-baseline.json', 'BMS source sample verifier must load the fixed value baseline');
assertIncludes(bmsSourceSampleVerifier, 'source-identity-mapping.json', 'BMS source sample verifier must load the explicit identity mapping');
assertIncludes(bmsSourceSampleVerifier, 'two-pass idempotency', 'BMS source sample verifier must prove isolated two-pass idempotency');
assertIncludes(bmsSourceSampleVerifier, 'ssoo_bms_ralph_', 'BMS source sample reseed must be restricted to an isolated Ralph database');
const bmsSourceSampleBaseline = readText('docs/bms/reference/source-sample-baseline.json');
assertNotIncludes(bmsSourceSampleBaseline, '"pending"', 'BMS source sample baseline must contain fixed hashes');
const bmsSourceIdentityMapping = readText('docs/crm/reference/source-identity-mapping.json');
assertIncludes(bmsSourceIdentityMapping, '"createsProductionAccounts": false', 'BMS source identity mapping must not create production accounts');
assertIncludes(bmsSourceIdentityMapping, '"identityEquivalenceClaimed": false', 'BMS source identity mapping must distinguish functional aliases from real identities');

const allSeeds = readText('packages/database/prisma/seeds/apply_all_seeds.sql');
assertIncludes(allSeeds, '\\i 52_bms_opportunities.sql', 'all BMS seeds must apply source opportunity samples');
assertIncludes(allSeeds, '\\i 56_bms_source_contracts.sql', 'all BMS seeds must apply source contract samples');

const packageJson = readText('package.json');
assertIncludes(packageJson, '"verify:bms-launch": "pnpm run verify:bms-launch:observed"', 'root package must expose observed BMS launch verifier');
assertIncludes(packageJson, '"verify:bms-launch:raw": "node scripts/verify-bms-launch-readiness.mjs"', 'root package must expose raw BMS launch verifier');
assertIncludes(packageJson, '"verify:bms-goal-contract": "pnpm run verify:bms-goal-contract:observed"', 'root package must expose observed BMS goal-contract verifier');
assertIncludes(packageJson, '"verify:bms-goal-contract:raw": "node scripts/verify-bms-goal-contract.mjs"', 'root package must expose raw BMS goal-contract verifier');
assertIncludes(packageJson, '"verify:bms-goal-contract:structure": "node scripts/verify-bms-goal-contract.mjs --structure-only"', 'root package must expose diagnostic-only BMS goal-contract structure verifier');
assertIncludes(packageJson, '"verify:bms-goal-contract:self-test": "node scripts/verify-bms-goal-contract.mjs --self-test"', 'root package must expose BMS goal-contract positive/negative self-test');
assertIncludes(packageJson, '"verify:bms-uiux-parity": "pnpm run verify:bms-uiux-parity:observed"', 'root package must expose observed BMS source/target UI/UX evidence verification');
assertIncludes(packageJson, '"verify:bms-uiux-parity:raw": "node scripts/verify-bms-uiux-parity-evidence.mjs"', 'root package must expose raw BMS source/target UI/UX evidence verification');
assertIncludes(packageJson, '"verify:bms-uiux-parity:all": "node scripts/verify-bms-uiux-parity-evidence.mjs --require-all"', 'root package must expose the final all-UX evidence gate');
assertIncludes(packageJson, '"verify:bms-uiux-parity:self-test": "node scripts/verify-bms-uiux-parity-evidence.mjs --self-test"', 'root package must expose BMS UI/UX evidence positive/negative self-test');
assertIncludes(packageJson, '"verify:bms-worktree-identity:self-test": "node scripts/repository-worktree-identity.mjs --self-test"', 'root package must expose BMS worktree identity self-test');
assertIncludes(packageJson, '"verify:bms-core-runtime": "node scripts/verify-bms-core-runtime.mjs"', 'root package must expose isolated BMS core runtime verifier');
assertIncludes(packageJson, '"verify:bms-current-demo": "node scripts/verify-bms-current-demo-parity.mjs"', 'root package must expose current-revision strict BMS demo parity verifier');
assertIncludes(packageJson, '"verify:bms-current-demo:self-test": "node scripts/verify-bms-current-demo-parity.mjs --self-test"', 'root package must expose strict BMS demo parity negative self-test');
assertIncludes(packageJson, '"build:bms-ralph-runtime": "node scripts/build-bms-ralph-runtime.mjs"', 'root package must expose current-revision BMS Ralph production build preparation');
assertIncludes(packageJson, '"verify:bms-source-sample": "pnpm run verify:bms-source-sample:observed"', 'root package must expose observed BMS source-sample verifier');
assertIncludes(packageJson, '"verify:bms-source-sample:raw": "node scripts/verify-bms-source-sample.mjs"', 'root package must expose raw BMS source-sample verifier');
assertIncludes(packageJson, '"verify:bms-source-sample:reseed": "node scripts/verify-bms-source-sample.mjs --reseed"', 'root package must expose isolated two-pass BMS source-sample verifier');
assertIncludes(packageJson, '"verify:bms-domain-access-runtime": "node scripts/verify-bms-domain-access-runtime.mjs"', 'root package must expose isolated BMS domain access runtime verifier');
assertIncludes(packageJson, '"verify:bms-readiness-consistency": "node scripts/verify-bms-readiness-consistency.mjs"', 'root package must expose BMS/DMS/Admin readiness consistency verifier');
assertIncludes(packageJson, '"verify:bms-secret-masking": "node scripts/verify-bms-secret-masking.mjs"', 'root package must expose the BMS secret masking verifier');
assertIncludes(packageJson, '"verify:bms-operation-recovery": "node scripts/verify-bms-operation-recovery.mjs run"', 'root package must expose isolated BMS operation recovery verification');
assertIncludes(packageJson, '"verify:bms-production-runtime-contract": "node scripts/verify-bms-production-runtime-contract.mjs"', 'root package must expose BMS production runtime contract verification');
assertIncludes(packageJson, '"verify:bms-quote-parity": "node scripts/verify-bms-quote-parity.mjs"', 'root package must expose BMS quote artifact parity verification');
assertIncludes(packageJson, '"verify:bms-test-isolation": "node scripts/verify-bms-test-isolation.mjs audit"', 'root package must expose BMS test isolation audit');
assertIncludes(packageJson, '"verify:bms-test-residue": "node scripts/verify-bms-test-isolation.mjs verify-destroyed"', 'root package must expose BMS destroyed-state residue verification');
assertIncludes(packageJson, '"record:bms-launch-repo-evidence": "node scripts/verify-bms-launch-operations-evidence.mjs record-bt25"', 'root package must expose BMS launch repository evidence recording');
assertIncludes(packageJson, '"verify:bms-launch-operations": "node scripts/verify-bms-launch-operations-evidence.mjs verify"', 'root package must expose BMS launch operations evidence verification');
assertIncludes(packageJson, '"verify:bms-go-live": "node scripts/verify-bms-go-live.mjs"', 'root package must expose BMS production go-live verification');
assertIncludes(packageJson, '"verify:bms-go-live:input": "node scripts/verify-bms-go-live.mjs --input-only"', 'root package must expose BMS go-live input verification');
assertIncludes(packageJson, '"verify:bms-go-live:self-test": "node scripts/verify-bms-go-live.mjs --self-test"', 'root package must expose BMS go-live verifier self-test');
assertIncludes(packageJson, '"prepare:bms-go-live-input": "node scripts/verify-bms-go-live.mjs --template"', 'root package must expose BMS go-live input packet template');
assertIncludes(packageJson, '"verify:bms-go-live:final": "node scripts/verify-bms-go-live-browser-evidence.mjs"', 'root package must expose BMS final browser evidence verification');
assertIncludes(packageJson, '"verify:bms-go-live:final:self-test": "node scripts/verify-bms-go-live-browser-evidence.mjs --self-test"', 'root package must expose BMS final browser evidence verifier self-test');
assertIncludes(packageJson, '"prepare:bms-go-live-browser-evidence": "node scripts/verify-bms-go-live-browser-evidence.mjs --template"', 'root package must expose BMS browser evidence manifest template');

const bmsGoLiveApiVerifier = readText('scripts/verify-bms-go-live.mjs');
assertIncludes(bmsGoLiveApiVerifier, "contract: 'BMS-S15-GO-LIVE-API'", 'BMS live API verifier must use the API-only evidence contract');
assertIncludes(bmsGoLiveApiVerifier, "status: 'PASS_LIVE_API_READY'", 'BMS live API verifier must not claim final go-live');
assertIncludes(bmsGoLiveApiVerifier, 'finalGoLive: false', 'BMS live API verifier must mark final go-live false');
assertIncludes(bmsGoLiveApiVerifier, 'browserRequired: true', 'BMS live API verifier must require final browser evidence');

const bmsGoLiveFinalVerifier = readText('scripts/verify-bms-go-live-browser-evidence.mjs');
assertIncludes(bmsGoLiveFinalVerifier, "contract: 'BMS-S15-FINAL-GO-LIVE'", 'BMS final verifier must own the final go-live contract');
assertIncludes(bmsGoLiveFinalVerifier, "'desktop-1440x1000'", 'BMS final verifier must require the desktop viewport');
assertIncludes(bmsGoLiveFinalVerifier, "'mobile-390x844'", 'BMS final verifier must require the mobile viewport');
assertIncludes(bmsGoLiveFinalVerifier, "'quote-print-pdf'", 'BMS final verifier must require the browser quote PDF');
assertIncludes(bmsGoLiveFinalVerifier, "'dms-quote-docx'", 'BMS final verifier must require the DMS quote DOCX');
assertIncludes(bmsGoLiveFinalVerifier, "'dms-quote-pdf'", 'BMS final verifier must require the DMS quote PDF');
assertIncludes(bmsGoLiveFinalVerifier, 'DMS_GO_LIVE_TRACK_IDS', 'BMS final verifier must require the canonical DMS five-track final GO evidence');
assertIncludes(bmsGoLiveFinalVerifier, 'consoleLog', 'BMS final verifier must bind the Playwright console log for each viewport');
assertIncludes(bmsGoLiveFinalVerifier, 'networkLog', 'BMS final verifier must bind the Playwright network log for each viewport');
assertIncludes(bmsGoLiveFinalVerifier, "path.join(root, 'manifest.json')", 'BMS final verifier must bind the adjacent DMS evidence manifest');
assertIncludes(bmsGoLiveFinalVerifier, "schemaVersion: 3", 'BMS browser evidence template must use the derived surface-proof schema');
assertIncludes(bmsGoLiveFinalVerifier, 'resolveContainedEvidencePath', 'BMS final verifier must contain browser and DMS evidence paths inside their real evidence roots');
assertIncludes(bmsGoLiveFinalVerifier, 'requiredOrigins', 'BMS final verifier must bind network logs to all production app origins');
assertIncludes(bmsGoLiveFinalVerifier, 'validateApiReadiness', 'BMS final verifier must bind browser readiness surfaces to validated API snapshot identities');
assertIncludes(bmsGoLiveFinalVerifier, 'assertions is forbidden', 'BMS final verifier must reject submitter-authored surface assertion booleans');
assertIncludes(bmsGoLiveFinalVerifier, 'seller CI image request', 'BMS final verifier must observe the seller CI request in each browser run');
assertIncludes(bmsGoLiveFinalVerifier, 'assertSnapshotContainsCiImage', 'BMS final verifier must derive visible CI presence from accessibility snapshots');
assertIncludes(bmsGoLiveFinalVerifier, 'dimensions must equal', 'BMS final verifier must compare PNG IHDR dimensions with the declared viewport');
assertIncludes(bmsGoLiveFinalVerifier, 'manifest.quoteVerification', 'BMS final verifier must bind the verified quote identity and amount equation');
assertIncludes(bmsGoLiveFinalVerifier, 'getDocumentProxy', 'BMS final verifier must reopen and text-extract PDF artifacts');
assertIncludes(bmsGoLiveFinalVerifier, 'word/document.xml', 'BMS final verifier must reopen and inspect DOCX document XML');
assertIncludes(bmsGoLiveFinalVerifier, 'unresolved template placeholders', 'BMS final verifier must derive unresolved placeholder count from artifact content');
const bmsSourcePrototypeRoot = readText('scripts/bms-source-prototype-root.mjs');
const bmsSourceUiuxCapture = readText('scripts/capture-bms-source-uiux-reference.mjs');
const bmsTargetUiuxCapture = readText('scripts/capture-bms-target-uiux-parity.mjs');
const bmsUiuxEvidenceVerifier = readText('scripts/verify-bms-uiux-parity-evidence.mjs');
const bmsWorktreeIdentity = readText('scripts/repository-worktree-identity.mjs');
const bmsGoalContract = readText('scripts/verify-bms-goal-contract.mjs');
const bmsCoreRuntime = readText('scripts/verify-bms-core-runtime.mjs');
const bmsCurrentDemoParity = readText('scripts/verify-bms-current-demo-parity.mjs');
const bmsRalphBuildProvenance = readText('scripts/bms-ralph-build-provenance.mjs');
const bmsRalphBuild = readText('scripts/build-bms-ralph-runtime.mjs');
const bmsRalphRuntimePreparation = readText('scripts/prepare-bms-ralph-runtime.mjs');
const bmsRalphProcess = readText('scripts/run-bms-ralph-process.mjs');
assertIncludes(bmsSourcePrototypeRoot, "resolution: 'single-wrapper'", 'BMS source resolver must support one unambiguous wrapper directory');
assertIncludes(bmsSourcePrototypeRoot, 'entries.length === 1', 'BMS source resolver must reject wrapper directories with sibling entries');
assertIncludes(bmsSourceUiuxCapture, 'resolveBmsSourcePrototypeRoot', 'BMS source capture must share the fail-closed prototype root resolver');
assertIncludes(bmsGoalContract, 'resolveBmsSourcePrototypeRoot', 'BMS goal contract must share the fail-closed prototype root resolver');
assertIncludes(bmsTargetUiuxCapture, 'worktreeIdentity', 'BMS target UI/UX capture must bind evidence to repository file contents');
assertIncludes(bmsUiuxEvidenceVerifier, 'targetManifest.version !== 2', 'BMS UI/UX evidence verifier must require the revision-bound schema');
assertIncludes(bmsUiuxEvidenceVerifier, 'assertRepositoryWorktreeIdentity', 'BMS UI/UX evidence verifier must reject stale worktree evidence');
assertIncludes(bmsWorktreeIdentity, 'git-tracked-and-untracked-working-files', 'BMS worktree identity must hash tracked and untracked working files');
assertIncludes(bmsWorktreeIdentity, 'same-status tracked content change', 'BMS worktree identity self-test must reject same-status content changes');
assertIncludes(bmsCoreRuntime, 'ssoo_bms_ralph_', 'BMS core runtime verifier must be restricted to an isolated database');
assertIncludes(bmsCoreRuntime, 'BT-05-opportunity-core', 'BMS core runtime verifier must execute opportunity CRUD/calculation/version semantics');
assertIncludes(bmsCoreRuntime, 'BT-11-business-plan-core', 'BMS core runtime verifier must execute business-plan workflow semantics');
assertIncludes(bmsCoreRuntime, 'activeResidue', 'BMS core runtime verifier must enforce scoped residue cleanup');
assertIncludes(bmsCurrentDemoParity, "rangeIds('SRC', 1, 28)", 'BMS current-demo gate must fix the 28-point functional denominator');
assertIncludes(bmsCurrentDemoParity, "rangeIds('UX', 1, 17)", 'BMS current-demo gate must fix the 17-point UI/UX denominator');
assertIncludes(bmsCurrentDemoParity, 'completed === 45', 'BMS current-demo gate must require exact 45/45 completion');
assertIncludes(bmsCurrentDemoParity, 'target UI/UX manifest must contain exactly 83 states', 'BMS current-demo gate must require all 83 target states');
assertIncludes(bmsCurrentDemoParity, 'runtime-provenance', 'BMS current-demo gate must bind live builds to runtime provenance');
assertIncludes(bmsCurrentDemoParity, 'changed worktree identity did not invalidate all current points', 'BMS current-demo self-test must reject stale worktree evidence');
assertIncludes(bmsCurrentDemoParity, 'runtime-provenance-final', 'BMS current-demo gate must recheck build provenance after every runtime command');
assertIncludes(bmsCurrentDemoParity, 'A pre-runtime local report proves', 'BMS current-demo gate must consume local evidence without rebuilding a live runtime');
assertIncludes(bmsRalphBuildProvenance, 'compiledPublicRuntime', 'BMS Ralph build provenance must inspect compiled public runtime values');
assertIncludes(bmsRalphBuildProvenance, "collectFiles(repoRoot, `${root}/static`)", 'BMS Ralph build fingerprint must cover Next static chunks');
assertIncludes(bmsRalphBuildProvenance, "collectFiles(repoRoot, `${root}/server`)", 'BMS Ralph build fingerprint must cover Next server chunks');
assertIncludes(bmsRalphBuild, 'NEXT_PUBLIC_API_URL: publicApiUrl', 'BMS Ralph build must compile the isolated public API URL');
assertIncludes(bmsRalphBuild, "'--force'", 'BMS Ralph build must bypass stale build caches');
assertIncludes(bmsRalphRuntimePreparation, 'readBmsRalphBuildReport', 'BMS Ralph database preparation must reject missing or stale builds before creating a database');
assertIncludes(bmsRalphProcess, 'assertBmsRalphBuildArtifact', 'BMS Ralph process launch must reject a changed production artifact');
assertIncludes(packageJson, '"cleanup:bms-operation-recovery": "node scripts/verify-bms-operation-recovery.mjs cleanup"', 'root package must expose exact BMS operation recovery cleanup');
assertIncludes(packageJson, '"capture:bms-source-uiux": "node scripts/capture-bms-source-uiux-reference.mjs"', 'root package must expose deterministic BMS source UI/UX capture');
assertIncludes(packageJson, '"verify:bms-local": "pnpm run verify:bms-local:observed"', 'root package must expose observed BMS local verifier');
assertIncludes(packageJson, '"verify:bms-local:raw": "node scripts/verify-bms-local-evidence.mjs"', 'root package must expose raw BMS local verifier');
assertIncludes(packageJson, '"verify:bms-local:observed": "bash scripts/run-observed-command.sh --command \'pnpm run verify:bms-local:raw\' --verification-command-label \'pnpm run verify:bms-local:raw\'"', 'root package must expose observed BMS local verifier wrapper');
assertIncludes(packageJson, '"verify:bms-migration-completion": "node scripts/verify-bms-migration-completion.mjs"', 'root package must expose BMS migration completion audit');
assertIncludes(packageJson, '"verify:bms-migration-completion:with-extensions": "node scripts/verify-bms-migration-completion.mjs --require-extensions"', 'root package must expose explicit BMS extension readiness audit');
assertIncludes(packageJson, '"inspect:bms-migration-inputs": "node scripts/inspect-bms-migration-inputs.mjs"', 'root package must expose BMS migration input inspector');
assertIncludes(packageJson, '"inspect:bms-migration-inputs:self-test": "node scripts/inspect-bms-migration-inputs.mjs --self-test"', 'root package must expose BMS migration input inspector self-test');
assertIncludes(packageJson, '"prepare:bms-migration-evidence": "node scripts/prepare-bms-migration-evidence-bundle.mjs"', 'root package must expose BMS migration evidence bundle preparer');
assertIncludes(packageJson, '"prepare:bms-migration-evidence:self-test": "node scripts/prepare-bms-migration-evidence-bundle.mjs --self-test"', 'root package must expose BMS migration evidence bundle preparer self-test');
assertIncludes(packageJson, '"prepare:bms-local-evidence-bundle": "node scripts/prepare-bms-local-evidence-bundle.mjs"', 'root package must expose BMS local evidence bundle preparer');
assertIncludes(packageJson, '"prepare:bms-local-evidence-bundle:self-test": "node scripts/prepare-bms-local-evidence-bundle.mjs --self-test"', 'root package must expose BMS local evidence bundle preparer self-test');
assertIncludes(packageJson, '"verify:bms-migration-evidence-bundle": "node scripts/verify-bms-migration-evidence-bundle.mjs"', 'root package must expose BMS migration evidence bundle verifier');
assertIncludes(packageJson, '"verify:bms-migration-evidence-bundle:self-test": "node scripts/verify-bms-migration-evidence-bundle.mjs --self-test"', 'root package must expose BMS migration evidence bundle verifier self-test');
assertIncludes(packageJson, '"verify:bms-accounting-payment-provider": "node scripts/verify-bms-accounting-payment-provider.mjs"', 'root package must expose BMS accounting/payment provider verifier');
assertIncludes(packageJson, '"verify:bms-accounting-payment-provider:ready-precheck": "node scripts/verify-bms-accounting-payment-provider.mjs --dry-run --provider-mode=ready --check-provider-env"', 'root package must expose BMS accounting/payment provider-ready precheck verifier');
assertIncludes(packageJson, '"verify:bms-accounting-payment-provider-report": "node scripts/verify-bms-accounting-payment-provider-report.mjs"', 'root package must expose BMS accounting/payment provider execution report verifier');
assertIncludes(packageJson, '"verify:bms-accounting-payment-provider-report:template": "node scripts/verify-bms-accounting-payment-provider-report.mjs --template"', 'root package must expose BMS accounting/payment provider execution report template');
assertIncludes(packageJson, '"verify:bms-accounting-payment-provider-report:self-test": "node scripts/verify-bms-accounting-payment-provider-report.mjs --self-test"', 'root package must expose BMS accounting/payment provider execution report verifier self-test');
assertIncludes(packageJson, '"verify:bms-ai-rag-runtime-report": "node scripts/verify-bms-ai-rag-runtime-report.mjs"', 'root package must expose BMS AI/RAG provider-ready runtime report verifier');
assertIncludes(packageJson, '"verify:bms-ai-rag-runtime-report:template": "node scripts/verify-bms-ai-rag-runtime-report.mjs --template"', 'root package must expose BMS AI/RAG provider-ready runtime report template');
assertIncludes(packageJson, '"verify:bms-ai-rag-runtime-report:self-test": "node scripts/verify-bms-ai-rag-runtime-report.mjs --self-test"', 'root package must expose BMS AI/RAG provider-ready runtime report verifier self-test');
assertIncludes(packageJson, '"verify:bms-protected-source-reflection-report": "node scripts/verify-bms-protected-source-reflection-report.mjs"', 'root package must expose BMS protected source reflection report verifier');
assertIncludes(packageJson, '"verify:bms-protected-source-reflection-report:template": "node scripts/verify-bms-protected-source-reflection-report.mjs --template"', 'root package must expose BMS protected source reflection report template');
assertIncludes(packageJson, '"verify:bms-protected-source-reflection-report:self-test": "node scripts/verify-bms-protected-source-reflection-report.mjs --self-test"', 'root package must expose BMS protected source reflection report verifier self-test');

[
  'apps/web/bms/src/app/(main)/page.tsx',
  'apps/web/bms/src/app/(main)/customers/page.tsx',
  'apps/web/bms/src/app/(main)/contracts/page.tsx',
  'apps/web/bms/src/app/(main)/contract-performance/page.tsx',
  'apps/web/bms/src/app/(main)/reports/page.tsx',
  'apps/web/bms/src/app/(main)/business-plan/page.tsx',
  'apps/web/bms/src/app/(main)/business-plan-performance/page.tsx',
  'apps/web/bms/src/app/(main)/cost-plan/page.tsx',
  'apps/web/bms/src/app/(main)/quote-settings/page.tsx',
  'apps/web/bms/src/app/(main)/operations/page.tsx',
  'apps/web/bms/src/components/layout/ContentArea.tsx',
  'apps/web/bms/src/components/pages/opportunities/OpportunityWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/customers/CustomerWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/contracts/ContractWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/contracts/ContractPerformanceWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/reports/ReportsPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/reports/reportsPreviewQuery.ts',
  'apps/web/bms/src/components/pages/business-plan/BusinessPlanPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/business-plan-performance/BusinessPlanPerformancePreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/cost-plan/CostPlanPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/quote-settings/QuoteSellerProfileWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/operations/OperationsPreviewWorkspaceClient.tsx',
].forEach(assertFile);

const bmsRouteConstants = readText('apps/web/bms/src/lib/constants/routes.ts');
for (const workspacePath of [
  '/customers',
  '/quote-settings',
  '/contracts',
  '/contract-performance',
  '/reports',
  '/business-plan',
  '/business-plan-performance',
  '/cost-plan',
  '/operations',
  '/operations/settings',
]) {
  assertIncludes(bmsRouteConstants, `'${workspacePath}'`, `BMS middleware must allow direct workspace entry ${workspacePath}`);
}

const bmsWorkspaceRoutes = readText('apps/web/bms/src/lib/bmsWorkspaceRoutes.ts');
assertIncludes(bmsWorkspaceRoutes, "{ pathname: '/operations/settings', title: 'BMS 시스템 설정' }", 'BMS settings owner route must have deterministic MDI metadata');
assertIncludes(bmsWorkspaceRoutes, "{ pathname: '/settings', title: 'BMS 시스템 설정' }", 'BMS legacy settings owner route must render the same deterministic content');

const bmsContentArea = readText('apps/web/bms/src/components/layout/ContentArea.tsx');
assertIncludes(bmsContentArea, "pathname === '/operations/settings' || pathname === '/settings'", 'BMS settings owner URLs must render the same content');

const contractWorkspace = readText('apps/web/bms/src/components/pages/contracts/ContractWorkspaceClient.tsx');
assertIncludes(contractWorkspace, 'const refreshWorkspace = useCallback', 'BMS contract refresh must reload the complete workspace');
assertIncludes(contractWorkspace, 'loadDmsDocumentPreview(refreshedSelected.id)', 'BMS contract refresh must reload DMS readiness after seller-profile changes');
assertIncludes(contractWorkspace, 'loadPmsHandoffPreview(refreshedSelected.id)', 'BMS contract refresh must reload PMS readiness');
assertIncludes(contractWorkspace, 'loadBillingActual(refreshedSelected.id)', 'BMS contract refresh must reload billing actuals');
assertIncludes(contractWorkspace, 'if (!active || !selected?.id || !accessToken)', 'BMS contract MDI tab must refetch supporting data when it becomes active');
assertNotIncludes(contractWorkspace, 'router.refresh()', 'BMS contract mutations must not overwrite authenticated client truth with unauthenticated server fallback data');

assertRouteProxy('apps/web/bms/src/app/api/bms/dashboard/route.ts', '/bms/dashboard');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/route.ts', '/bms/opportunities');
assertRouteProxy('apps/web/bms/src/app/api/bms/customers/route.ts', '/bms/customers');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/route.ts', '/bms/contracts');
assertRouteProxy('apps/web/bms/src/app/api/bms/reports/preview/route.ts', '/bms/reports/preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/business-plan/preview/route.ts', '/bms/business-plan/preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/business-plan/performance-preview/route.ts', '/bms/business-plan/performance-preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/cost-plan/preview/route.ts', '/bms/cost-plan/preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/operations/preview/route.ts', '/bms/operations/preview');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/operations/access/route.ts', '/bms/operations/access');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/operations/overview/route.ts', '/bms/operations/overview');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/operations/attempts/route.ts', '/bms/operations/attempts');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/operations/attempts/[id]/route.ts', '/bms/operations/attempts/');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/operations/attempts/[id]/retry/route.ts', '/retry', 'POST');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/settings/route.ts', '/bms/settings');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/settings/route.ts', '/bms/settings', 'PUT');
assertForwardBmsJsonRoute('apps/web/bms/src/app/api/bms/settings/history/route.ts', '/bms/settings/history');
assertRouteProxy('apps/web/bms/src/app/api/bms/quote-seller-profile/route.ts', '/bms/quote-seller-profile');
const quoteSellerCiRoute = readText('apps/web/bms/src/app/api/bms/quote-seller-profile/ci/route.ts');
assertIncludes(quoteSellerCiRoute, "createServerApiUrl('/bms/quote-seller-profile/ci')", 'BMS seller CI binary proxy must use the authenticated server endpoint');
const quoteSellerSealRoute = readText('apps/web/bms/src/app/api/bms/quote-seller-profile/seal/route.ts');
assertIncludes(quoteSellerSealRoute, "createServerApiUrl('/bms/quote-seller-profile/seal')", 'BMS seller seal binary proxy must use the authenticated server endpoint');
assertIncludes(quoteSellerCiRoute, 'response.arrayBuffer()', 'BMS seller CI proxy must preserve binary bytes');
assertIncludes(quoteSellerCiRoute, "method: 'GET'", 'BMS seller CI proxy must support authenticated reads');
assertIncludes(quoteSellerCiRoute, "method: 'POST'", 'BMS seller CI proxy must support authenticated uploads');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/route.ts', '/bms/opportunities/', 'DELETE');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/confirm/route.ts', '/confirm', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/reopen/route.ts', '/reopen', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/versions/route.ts', '/versions', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/convert-contract/route.ts', '/convert-contract', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-workflow/route.ts', '/quote-workflow', 'PUT');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-draft/route.ts', '/quote-dms-document-draft', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-lifecycle-execution/route.ts', '/quote-dms-document-lifecycle-execution', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/[id]/billing-actual/route.ts', '/billing-actual', 'PUT');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/[id]/pms-handoff-preview/route.ts', '/pms-handoff-preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-preview/route.ts', '/dms-document-preview');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-draft/route.ts', '/dms-document-draft', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-lifecycle-execution/route.ts', '/dms-document-lifecycle-execution', 'POST');
for (const contractDmsJsonProxyPath of [
  'apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-draft/route.ts',
  'apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-execution-evidence/route.ts',
  'apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-lifecycle-execution/route.ts',
]) {
  const contractDmsJsonProxy = readText(contractDmsJsonProxyPath);
  assertIncludes(contractDmsJsonProxy, "'Content-Type': 'application/json'", `${contractDmsJsonProxyPath} must preserve JSON request bodies upstream`);
  assertIncludes(contractDmsJsonProxy, 'body: body || undefined', `${contractDmsJsonProxyPath} must forward its JSON request body upstream`);
}
assertRouteProxy('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoff/route.ts', '/bms/cost-plan/accounting-payment-handoff', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execute/route.ts', '/execute', 'POST');
assertRouteProxy('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execution-evidence/route.ts', '/execution-evidence', 'POST');

const bmsModule = readText('apps/server/src/modules/bms/bms.module.ts');
[
  'OpportunityModule',
  'CustomerModule',
  'ContractModule',
  'DashboardModule',
  'ReportsModule',
  'BusinessPlanModule',
  'CostPlanModule',
  'OperationsModule',
  'QuoteSettingsModule',
  'BmsSearchModule',
].forEach((moduleName) => assertIncludes(bmsModule, moduleName, `BMS root module must import ${moduleName}`));

const accessService = readText('apps/server/src/modules/bms/access/access.service.ts');
assertIncludes(accessService, 'resolveObjectPermissionContext', 'BMS access must use object permission resolution');
assertIncludes(accessService, 'isOwnerUserMatch', 'BMS access must keep ownerUserId matching');
assertIncludes(accessService, 'isOwnerNameMatch', 'BMS access must keep ownerName compatibility matching');
assertIncludes(accessService, "read: 'bms.operations.read'", 'BMS access must resolve the operations read permission');
assertIncludes(accessService, "execute: 'bms.operations.execute'", 'BMS access must resolve the operations execute permission');
assertIncludes(accessService, "manageSettings: 'bms.settings.manage'", 'BMS access must resolve the BMS settings permission');

const bmsAccessSeed = readText('packages/database/prisma/seeds/18_bms_access_policy_foundation.sql');
for (const permissionCode of ['bms.operations.read', 'bms.operations.execute', 'bms.settings.manage']) {
  assertIncludes(bmsAccessSeed, permissionCode, `BMS access seed must define ${permissionCode}`);
}
assertIncludes(bmsAccessSeed, "('manager', 'bms.operations.read')", 'BMS manager baseline must be operations read-only');
assertNotIncludes(bmsAccessSeed, "('manager', 'bms.operations.execute')", 'BMS manager baseline must not execute operations');
assertNotIncludes(bmsAccessSeed, "('manager', 'bms.settings.manage')", 'BMS manager baseline must not manage settings');

const opportunityService = readText('apps/server/src/modules/bms/opportunity/opportunity.service.ts');
assertIncludes(opportunityService, 'addOpportunityVersion', 'BMS opportunity service must support version add');
assertIncludes(opportunityService, 'deleteOpportunity', 'BMS opportunity service must support latest unconfirmed opportunity deletion');
assertIncludes(opportunityService, '확정된 영업기회는 삭제할 수 없습니다.', 'BMS opportunity deletion must reject confirmed rows');
assertIncludes(opportunityService, '이전 차수 영업기회는 삭제할 수 없습니다.', 'BMS opportunity deletion must reject previous versions');
assertIncludes(opportunityService, 'convertOpportunityToContract', 'BMS opportunity service must support contract conversion');
assertIncludes(opportunityService, 'createQuoteDmsDocumentDraft', 'BMS quote DMS draft handoff must be implemented');
assertIncludes(opportunityService, 'executeQuoteDmsDocumentLifecycle', 'BMS quote DMS lifecycle execution must be implemented');
assertIncludes(opportunityService, 'ownerUserId', 'BMS opportunities must keep common user owner mapping');

const opportunityController = readText('apps/server/src/modules/bms/opportunity/opportunity.controller.ts');
assertIncludes(opportunityController, "@Delete(':id')", 'BMS opportunity controller must expose deletion');
assertIncludes(opportunityController, "@RequireBmsOpportunityFeature('canEditOpportunity', { opportunityIdParam: 'id' })", 'BMS opportunity deletion must use object edit capability');

const opportunityDto = readText('apps/server/src/modules/bms/opportunity/dto/opportunity.dto.ts');
assertIncludes(opportunityDto, 'paymentTermCode', 'BMS opportunity upsert DTO must accept the shared payment term field');
assertIncludes(opportunityDto, 'specialDiscountType', 'BMS opportunity upsert DTO must accept the shared Special DC type field');
assertIncludes(opportunityDto, 'specialDiscountValue', 'BMS opportunity upsert DTO must accept the shared Special DC value field');
assertIncludes(opportunityDto, 'BMS_OPPORTUNITY_DISCOUNT_TYPES', 'BMS opportunity upsert DTO must validate supported Special DC types');

const opportunityWorkspace = readText('apps/web/bms/src/components/pages/opportunities/OpportunityWorkspaceClient.tsx');
assertIncludes(opportunityWorkspace, 'const deleteOpportunity = async', 'BMS opportunity workspace must expose deletion workflow');
assertIncludes(opportunityWorkspace, 'opportunitiesApi.remove(', 'BMS opportunity workspace must call the deletion API');
const opportunityEndpoints = readText('apps/web/bms/src/lib/api/endpoints/opportunities.ts');
assertIncludes(opportunityEndpoints, "remove: (id: string) => bmsRequest<BmsOpportunityDeleteResult>({ url: opportunityPath(id), method: 'DELETE' }", 'BMS opportunity deletion must use the DELETE endpoint');
assertIncludes(opportunityWorkspace, 'deletedOpportunityIdRef', 'BMS opportunity deletion must suppress stale detail reloads for the deleted id');
assertNotIncludes(opportunityWorkspace, '삭제 API 연결 후 활성화됩니다.', 'BMS opportunity deletion must not remain a disabled placeholder');
assertIncludes(opportunityWorkspace, 'openQuotePrintPreview', 'BMS opportunity workspace must expose the source quote print workflow');
assertIncludes(opportunityWorkspace, 'onclick="window.print()"', 'BMS quote print preview must support browser print/PDF saving');
assertIncludes(opportunityWorkspace, '인쇄 / PDF 저장', 'BMS quote preview must expose a user-visible print/PDF action');
assertIncludes(opportunityWorkspace, 'hydrateQuotePreviewImages', 'BMS quote preview must hydrate seller CI and seal through an authenticated binary request');
assertIncludes(opportunityWorkspace, 'quoteSellerProfileApi.image(kind, signal)', 'BMS quote CI hydration must fetch seller images through the authenticated shared client');
assertIncludes(readText('apps/web/bms/src/lib/api/endpoints/quoteSellerProfile.ts'), "apiClient.request<ArrayBuffer>({ url: `${BASE}/${kind}`, method: 'GET', responseType: 'arraybuffer', signal })", 'BMS seller image reads must use the shared client that injects the bearer token');

const contractService = readText('apps/server/src/modules/bms/contract/contract.service.ts');
assertIncludes(contractService, 'createDmsDocumentDraft', 'BMS contract DMS draft handoff must be implemented');
assertIncludes(contractService, 'executeDmsDocumentLifecycle', 'BMS contract DMS lifecycle execution must be implemented');
assertIncludes(contractService, 'resolveSellerCiReference', 'BMS contract DMS packet must verify seller CI references');
assertIncludes(contractService, 'getPmsHandoffPreview', 'BMS contract PMS handoff preview must be implemented');
assertIncludes(contractService, 'confirmContract', 'BMS contract confirmation must be implemented');
assertIncludes(contractService, 'replaceBillingActual', 'BMS contract billing actual entry must be implemented');

const costPlanService = readText('apps/server/src/modules/bms/cost-plan/cost-plan.service.ts');
assertIncludes(costPlanService, 'createAccountingPaymentHandoff', 'BMS cost plan must create accounting/payment handoff snapshots');
assertIncludes(costPlanService, 'executeAccountingPayment', 'BMS cost plan must create demo execution evidence');
assertIncludes(costPlanService, 'executeAccountingPaymentThroughExternalApi', 'BMS cost plan must support provider-gated external ERP/API execution');
assertIncludes(costPlanService, 'recordAccountingPaymentExecutionEvidence', 'BMS cost plan must receive external execution evidence paths');

const costPlanModule = readText('apps/server/src/modules/bms/cost-plan/cost-plan.module.ts');
assertIncludes(costPlanModule, 'AccountingPaymentExternalExecutorService', 'BMS cost plan module must register the external ERP/API executor');

const costPlanDto = readText('apps/server/src/modules/bms/cost-plan/dto/cost-plan.dto.ts');
assertIncludes(costPlanDto, "'external-api'", 'BMS cost plan execution DTO must expose explicit external-api mode');

const costPlanTypes = readText('packages/types/src/bms/cost-plan.ts');
assertIncludes(costPlanTypes, "BmsCostPlanAccountingPaymentExecutionMode = 'demo' | 'external-api'", 'BMS cost plan shared types must expose execution modes');

const costPlanExternalExecutor = readText('apps/server/src/modules/bms/cost-plan/accounting-payment-external-executor.service.ts');
assertIncludes(costPlanExternalExecutor, 'BMS_ACCOUNTING_PAYMENT_API_URL', 'BMS external accounting/payment executor must support configured direct API URL');
assertIncludes(costPlanExternalExecutor, 'BMS_ACCOUNTING_PAYMENT_API_BASE_URL', 'BMS external accounting/payment executor must support configured base URL');
assertIncludes(costPlanExternalExecutor, 'external-system-sync', 'BMS external accounting/payment executor must require sync evidence');

const accountingPaymentProviderVerifier = readText('scripts/verify-bms-accounting-payment-provider.mjs');
assertIncludes(accountingPaymentProviderVerifier, 'providerEnvReady', 'BMS accounting/payment provider verifier must report provider environment readiness');
assertIncludes(accountingPaymentProviderVerifier, 'BMS_ACCOUNTING_PAYMENT_API_URL', 'BMS accounting/payment provider verifier must validate direct API URL');
assertIncludes(accountingPaymentProviderVerifier, 'BMS_ACCOUNTING_PAYMENT_API_BASE_URL', 'BMS accounting/payment provider verifier must validate base API URL');
assertIncludes(accountingPaymentProviderVerifier, 'external-system-sync', 'BMS accounting/payment provider verifier must keep required sync evidence visible');

const accountingPaymentProviderReportVerifier = readText('scripts/verify-bms-accounting-payment-provider-report.mjs');
assertIncludes(accountingPaymentProviderReportVerifier, 'BMS_ACCOUNTING_PAYMENT_PROVIDER_EXECUTION_REPORT_PATH', 'BMS accounting/payment provider report verifier must read provider execution report path env');
assertIncludes(accountingPaymentProviderReportVerifier, '--template', 'BMS accounting/payment provider report verifier must expose an authoring template');
assertIncludes(accountingPaymentProviderReportVerifier, 'reconciliation.amountDifference', 'BMS accounting/payment provider report verifier must validate operation reconciliation difference');
assertIncludes(accountingPaymentProviderReportVerifier, 'external-system-sync', 'BMS accounting/payment provider report verifier must require external sync evidence');
assertIncludes(accountingPaymentProviderReportVerifier, 'synthetic/self-test evidence marker', 'BMS accounting/payment provider report verifier must reject synthetic self-test evidence by default');

const bmsAiRagRuntimeReportVerifier = readText('scripts/verify-bms-ai-rag-runtime-report.mjs');
assertIncludes(bmsAiRagRuntimeReportVerifier, 'BMS_AI_RAG_PROVIDER_READY_REPORT_PATH', 'BMS AI/RAG runtime report verifier must read provider-ready report path env');
assertIncludes(bmsAiRagRuntimeReportVerifier, '--template', 'BMS AI/RAG runtime report verifier must expose an authoring template');
assertIncludes(bmsAiRagRuntimeReportVerifier, 'providerMode', 'BMS AI/RAG runtime report verifier must validate provider mode');
assertIncludes(bmsAiRagRuntimeReportVerifier, 'retrievalLogId', 'BMS AI/RAG runtime report verifier must validate retrieval audit evidence');
assertIncludes(bmsAiRagRuntimeReportVerifier, 'embeddingCount', 'BMS AI/RAG runtime report verifier must validate embedding evidence');
assertIncludes(bmsAiRagRuntimeReportVerifier, 'synthetic/self-test evidence marker', 'BMS AI/RAG runtime report verifier must reject synthetic self-test evidence by default');

const protectedSourceReflectionVerifier = readText('scripts/verify-bms-protected-source-reflection-report.mjs');
assertIncludes(protectedSourceReflectionVerifier, 'BMS_PROTECTED_SOURCE_REFLECTION_REPORT_PATH', 'BMS protected source reflection verifier must read reflection report path env');
assertIncludes(protectedSourceReflectionVerifier, '--template', 'BMS protected source reflection verifier must expose an authoring template');
assertIncludes(protectedSourceReflectionVerifier, 'sourceSha256', 'BMS protected source reflection verifier must validate source digest');
assertIncludes(protectedSourceReflectionVerifier, 'unmappedSourceItemCount', 'BMS protected source reflection verifier must require no unmapped source items');
assertIncludes(protectedSourceReflectionVerifier, 'docs/bms/planning/source-migration-prd.md', 'BMS protected source reflection verifier must require PRD reflection');
assertIncludes(protectedSourceReflectionVerifier, 'synthetic/self-test evidence marker', 'BMS protected source reflection verifier must reject synthetic self-test evidence by default');

const migrationInputInspector = readText('scripts/inspect-bms-migration-inputs.mjs');
assertIncludes(migrationInputInspector, 'BMS_MIGRATION_INPUT_ROOT_DIR', 'BMS migration input inspector must support root dir env');
assertIncludes(migrationInputInspector, 'BMS_ACCOUNTING_PAYMENT_PROVIDER_EXECUTION_REPORT_PATH', 'BMS migration input inspector must check accounting/payment report path');
assertIncludes(migrationInputInspector, 'BMS_AI_RAG_PROVIDER_READY_REPORT_PATH', 'BMS migration input inspector must check BMS AI/RAG report path');
assertIncludes(migrationInputInspector, 'BMS_PROTECTED_SOURCE_REFLECTION_REPORT_PATH', 'BMS migration input inspector must check protected source reflection report path');
assertIncludes(migrationInputInspector, 'blocked-rms-protected', 'BMS migration input inspector must detect RMS protected Office candidates');
assertIncludes(migrationInputInspector, 'sidecarSources', 'BMS migration input inspector must preserve sidecar source metadata');
assertIncludes(migrationInputInspector, 'protectedSourceCandidateSummary', 'BMS migration input inspector must summarize protected source candidates');
assertIncludes(migrationInputInspector, 'requiredExternalInputs', 'BMS migration input inspector must structure remaining external input requests');
assertIncludes(migrationInputInspector, 'duplicateGroups', 'BMS migration input inspector must group duplicate candidate digests');

const migrationEvidenceBundlePreparer = readText('scripts/prepare-bms-migration-evidence-bundle.mjs');
const bmsLocalEvidenceVerifier = readText('scripts/verify-bms-local-evidence.mjs');
assertIncludes(bmsLocalEvidenceVerifier, 'schemaVersion: 2', 'BMS local verification report must use the revision-bound schema');
assertIncludes(bmsLocalEvidenceVerifier, 'worktree-identity-unchanged', 'BMS local verification must fail when repository contents change during the run');
assertIncludes(bmsLocalEvidenceVerifier, 'assertReportPathDoesNotAffectIdentity', 'BMS local verification report path must not invalidate its own worktree identity');
assertIncludes(migrationEvidenceBundlePreparer, 'BMS_MIGRATION_EVIDENCE_BUNDLE_DIR', 'BMS migration evidence bundle preparer must support output directory env');
assertIncludes(migrationEvidenceBundlePreparer, 'BMS_MIGRATION_INPUT_ROOT_DIR', 'BMS migration evidence bundle preparer must support input root inspection env');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-migration-completion.env.template', 'BMS migration evidence bundle preparer must write completion env template');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-migration-input-inspection.json', 'BMS migration evidence bundle preparer must write input inspection JSON');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-migration-input-inspection.md', 'BMS migration evidence bundle preparer must write input inspection Markdown');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-migration-required-external-inputs.json', 'BMS migration evidence bundle preparer must write required external inputs JSON');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-migration-required-external-inputs.md', 'BMS migration evidence bundle preparer must write required external inputs Markdown');
assertIncludes(migrationEvidenceBundlePreparer, 'inspectInputs', 'BMS migration evidence bundle preparer must reuse the input inspector');
assertIncludes(migrationEvidenceBundlePreparer, 'diagnostic-only', 'BMS migration evidence bundle preparer must mark input inspection as diagnostic-only');
assertIncludes(migrationEvidenceBundlePreparer, 'request-only', 'BMS migration evidence bundle preparer must mark required external inputs as request-only');
assertIncludes(migrationEvidenceBundlePreparer, 'completionCheckId', 'BMS migration evidence bundle preparer must expose completion check ids in the request packet');
assertIncludes(migrationEvidenceBundlePreparer, 'verificationCommand', 'BMS migration evidence bundle preparer must expose verification commands in the request packet');
assertIncludes(migrationEvidenceBundlePreparer, 'manifest.json', 'BMS migration evidence bundle preparer must write manifest');
assertIncludes(migrationEvidenceBundlePreparer, 'verify:bms-migration-completion', 'BMS migration evidence bundle preparer must include completion audit command');
assertIncludes(migrationEvidenceBundlePreparer, 'verify:bms-local', 'BMS migration evidence bundle preparer must include local build/test verification command');
assertIncludes(migrationEvidenceBundlePreparer, 'localVerification', 'BMS migration evidence bundle manifest must include local verification metadata');
assertIncludes(migrationEvidenceBundlePreparer, 'bms-local-verification-report.json', 'BMS migration evidence bundle must document the local verification report path');
assertIncludes(migrationEvidenceBundlePreparer, 'local-verification-report-path', 'BMS migration evidence bundle preparer must accept a copied local verification report');
assertIncludes(migrationEvidenceBundlePreparer, 'included', 'BMS migration evidence bundle manifest must record whether local verification evidence is included');
assertIncludes(migrationEvidenceBundlePreparer, 'report?.schemaVersion !== 2', 'BMS migration evidence bundle must reject legacy unbound local verification reports');
assertIncludes(migrationEvidenceBundlePreparer, 'assertRepositoryWorktreeIdentity', 'BMS migration evidence bundle must reject local reports from another worktree');
assertIncludes(migrationEvidenceBundlePreparer, 'runNodeExpectFailure', 'BMS migration evidence bundle preparer self-test must prove draft templates do not pass');

const migrationEvidenceBundleVerifier = readText('scripts/verify-bms-migration-evidence-bundle.mjs');
assertIncludes(migrationEvidenceBundleVerifier, 'validateAccountingPaymentProviderReport', 'BMS migration evidence bundle verifier must reuse accounting/payment report validator');
assertIncludes(migrationEvidenceBundleVerifier, 'validateBmsAiRagRuntimeReport', 'BMS migration evidence bundle verifier must reuse BMS AI/RAG report validator');
assertIncludes(migrationEvidenceBundleVerifier, 'validateProtectedSourceReflectionReport', 'BMS migration evidence bundle verifier must reuse protected source report validator');
assertIncludes(migrationEvidenceBundleVerifier, 'bms-local-verification-report.json', 'BMS migration evidence bundle verifier must require local verification report');
assertIncludes(migrationEvidenceBundleVerifier, 'assertEquals(report.schemaVersion, 2', 'BMS migration evidence bundle verifier must reject legacy unbound local reports');
assertIncludes(migrationEvidenceBundleVerifier, 'assertRepositoryWorktreeIdentity', 'BMS migration evidence bundle verifier must bind the local report to the current worktree');
assertIncludes(migrationEvidenceBundleVerifier, 'verify:bms-migration-completion', 'BMS migration evidence bundle verifier must point to final completion audit');
assertIncludes(migrationEvidenceBundleVerifier, 'does not replace verify:bms-migration-completion', 'BMS migration evidence bundle verifier must not replace completion audit');

const bmsLocalEvidenceBundlePreparer = readText('scripts/prepare-bms-local-evidence-bundle.mjs');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'verify-bms-local-evidence.mjs', 'BMS local evidence bundle preparer must run the local verifier when no report is supplied');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'prepare-bms-migration-evidence-bundle.mjs', 'BMS local evidence bundle preparer must prepare the migration evidence bundle');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'verify-bms-migration-evidence-bundle.mjs', 'BMS local evidence bundle preparer must verify the prepared bundle');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'local-ready-pending-external', 'BMS local evidence bundle preparer must identify the local-ready pending external state');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'accounting-payment-report-path', 'BMS local evidence bundle preparer must accept an accounting/payment evidence report path');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'bms-ai-rag-report-path', 'BMS local evidence bundle preparer must accept a BMS AI/RAG evidence report path');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'protected-source-reflection-report-path', 'BMS local evidence bundle preparer must accept a protected-source reflection report path');
assertIncludes(bmsLocalEvidenceBundlePreparer, 'does not replace verify:bms-migration-completion', 'BMS local evidence bundle preparer must not replace the completion audit');

const migrationCompletionVerifier = readText('scripts/verify-bms-migration-completion.mjs');
assertIncludes(migrationCompletionVerifier, 'verify:bms-current-demo', 'BMS migration completion audit must require the current-revision strict demo gate');
assertIncludes(migrationCompletionVerifier, 'verify-bms-current-demo-parity.mjs', 'BMS migration completion audit must execute the strict 45-point verifier');
assertIncludes(migrationCompletionVerifier, 'inspectInputs', 'BMS migration completion audit must include diagnostic input inspection');
assertIncludes(migrationCompletionVerifier, 'diagnostic-only', 'BMS migration completion audit must mark input inspection as diagnostic-only');
assertIncludes(migrationCompletionVerifier, 'formatInputInspectionSummary', 'BMS migration completion audit must print input inspection summary on failure');
assertIncludes(migrationCompletionVerifier, 'bms-demo-source-migration-current-revision', 'BMS migration completion audit must default to the current-revision demo scope');
assertIncludes(migrationCompletionVerifier, '--require-extensions', 'BMS migration completion audit must make external provider/protected-source checks explicit');
assertIncludes(migrationCompletionVerifier, 'extensionReadiness', 'BMS migration completion audit must report external provider/protected-source readiness separately');
assertIncludes(migrationCompletionVerifier, 'Extension readiness only', 'BMS migration completion audit must label provider/protected-source checks as extension readiness');
assertIncludes(migrationCompletionVerifier, 'blocking: config.requireExtensions', 'BMS migration completion audit must keep extension checks non-blocking by default');
assertIncludes(migrationCompletionVerifier, 'synthetic/self-test evidence marker', 'BMS migration completion audit must reject synthetic self-test evidence reports');

assertIncludes(migrationInputInspector, 'completionCheckId', 'BMS migration input inspector must include completion check ids in required external inputs');
assertIncludes(migrationInputInspector, 'verificationCommand', 'BMS migration input inspector must include verification commands in required external inputs');
assertIncludes(migrationInputInspector, 'verify:bms-accounting-payment-provider:ready-precheck', 'BMS migration input inspector must point to accounting/payment provider precheck');
assertIncludes(migrationInputInspector, 'verify:bms-ai-rag-runtime:ready-precheck', 'BMS migration input inspector must point to BMS AI/RAG provider precheck');

const bmsLocalVerifier = readText('scripts/verify-bms-local-evidence.mjs');
assertIncludes(bmsLocalVerifier, 'verify-bms-launch-readiness.mjs', 'BMS local verifier must include the static readiness gate');
assertIncludes(bmsLocalVerifier, 'src/modules/bms', 'BMS local verifier must run BMS server Jest suites');
assertIncludes(bmsLocalVerifier, 'src/modules/dms/bms-contract-lifecycle', 'BMS local verifier must run DMS BMS contract boundary tests');
assertIncludes(bmsLocalVerifier, 'src/modules/dms/bms-quote-lifecycle', 'BMS local verifier must run DMS BMS quote boundary tests');
assertIncludes(bmsLocalVerifier, 'project-handoff-contract.service.spec.ts', 'BMS local verifier must run PMS BMS handoff boundary tests');
assertIncludes(bmsLocalVerifier, 'build:web-bms', 'BMS local verifier must run the web-bms production build');

const businessPlanService = readText('apps/server/src/modules/bms/business-plan/business-plan.service.ts');
assertIncludes(businessPlanService, 'createCarryForwardSnapshot', 'BMS business plan must support prior-year carry-forward');
assertIncludes(businessPlanService, 'updateMonthlyPlanLine', 'BMS business plan must support monthly plan input');
assertIncludes(businessPlanService, 'savePerformanceActualInput', 'BMS business performance must support manual actual input');

const reportsService = readText('apps/server/src/modules/bms/reports/reports.service.ts');
assertIncludes(reportsService, 'confirmReport', 'BMS reports must support snapshot confirmation');
assertIncludes(reportsService, 'reopenReportConfirmation', 'BMS reports must support confirmation reopen');

const operationsService = readText('apps/server/src/modules/bms/operations/operations.service.ts');
assertIncludes(operationsService, 'BMS_OPERATIONS_BOUNDARY_NOTICE', 'BMS operations preview must expose ownership boundary notice');
assertIncludes(operationsService, 'BMS 내부가 아니라 공용 Admin', 'BMS operations preview must keep account/admin ownership outside BMS');
assertIncludes(operationsService, 'CI 파일과 문서 템플릿은 DMS가 소유', 'BMS operations preview must keep CI/template ownership in DMS');

const operationsController = readText('apps/server/src/modules/bms/operations/operations.controller.ts');
for (const routeMarker of [
  "@Get('access')",
  "@Get('overview')",
  "@Get('readiness')",
  "@Get('launch-readiness')",
  "@Get('data-quality')",
  "@Get('attempts')",
  "@Get('attempts/:id')",
  "@Post('attempts/:id/retry')",
]) {
  assertIncludes(operationsController, routeMarker, `BMS operations controller must expose ${routeMarker}`);
}
assertIncludes(operationsController, "@RequireBmsOperationsFeature('canExecuteOperations')", 'BMS retry must require execute permission');

const launchReadinessService = readText('apps/server/src/modules/bms/operations/launch-readiness.service.ts');
assertIncludes(launchReadinessService, 'BMS_READINESS_REFRESH_WINDOW_MS = 5_000', 'BMS owner readiness must publish the five-second refresh window');
assertIncludes(launchReadinessService, 'BMS_READINESS_MAX_AGE_MS = 30_000', 'BMS owner readiness must expire snapshots after thirty seconds');
assertIncludes(launchReadinessService, "status: 'unknown'", 'BMS probe failure must remain unknown');
assertIncludes(launchReadinessService, 'blockerCount: null', 'BMS unknown readiness must not fall back to zero blockers');
assertIncludes(launchReadinessService, 'invalidate(): void', 'BMS owner readiness must support explicit invalidation');

const settingsController = readText('apps/server/src/modules/bms/operations/settings.controller.ts');
assertIncludes(settingsController, "@Controller('bms/settings')", 'BMS settings controller must own the BMS settings API');
assertIncludes(settingsController, "@RequireBmsOperationsFeature('canManageSettings')", 'BMS settings writes must require settings permission');

const settingsDto = readText('apps/server/src/modules/bms/operations/dto/settings.dto.ts');
assertIncludes(settingsDto, 'expectedRevision', 'BMS settings writes must use optimistic concurrency');
assertIncludes(settingsDto, '@Equals(true', 'BMS settings must keep the required DMS handoff enabled');

const attemptService = readText('apps/server/src/modules/bms/operations/operation-attempt.service.ts');
assertIncludes(attemptService, 'unresolvedFailedCount', 'BMS attempt summary must distinguish unresolved failures');
assertIncludes(attemptService, 'recoveredFailedCount', 'BMS attempt summary must distinguish recovered failures');
assertIncludes(attemptService, 'rootAttemptId', 'BMS attempt records must preserve retry chains');
assertIncludes(attemptService, 'runWithContext(', 'BMS attempt execution must keep one correlation across the whole operation boundary');
assertIncludes(attemptService, 'correlationId', 'BMS attempt contract must publish a stable correlation');
assertIncludes(attemptService, 'ownerHref', 'BMS failed attempts must publish the owner recovery route');
assertIncludes(attemptService, 'sourceHref', 'BMS failed attempts must publish the source business route');
assertIncludes(attemptService, 'retryable:', 'BMS attempt contract must expose server-owned retryability');
assertIncludes(attemptService, 'toSafeHttpException', 'BMS failed execution must throw only a sanitized HTTP error');

const retryService = readText('apps/server/src/modules/bms/operations/operation-retry.service.ts');
assertIncludes(retryService, 'retryOfAttemptId', 'BMS retry execution must link the new attempt to its failed source');
assertIncludes(attemptService, '같은 retry chain에 ${completedOrRunning.statusCode} attempt가 있어 중복 실행을 차단했습니다.', 'BMS attempt recorder must reject duplicate success or running work in one chain');

const launchOperationsSurface = readText('apps/web/bms/src/components/pages/operations/LaunchOperationsSurface.tsx');
assertIncludes(launchOperationsSurface, '미복구 실패', 'BMS operations UI must show unresolved failures');
assertIncludes(launchOperationsSurface, '복구 완료', 'BMS operations UI must show recovered failures');
assertIncludes(launchOperationsSurface, 'correlation', 'BMS operations UI must show the recovery correlation');
assertIncludes(launchOperationsSurface, 'ownerHref', 'BMS operations UI must expose the owner recovery link');
assertIncludes(launchOperationsSurface, 'sourceHref', 'BMS operations UI must expose the BMS source link');
assertIncludes(launchOperationsSurface, 'Date.parse(launchReadiness.expiresAt) <= now', 'BMS operations UI must expire stale owner snapshots');
assertIncludes(launchOperationsSurface, "stale ? 'unknown' : launchReadiness.status", 'BMS operations UI must render stale snapshots as unknown');

const operationsPreviewSurface = readText('apps/web/bms/src/components/pages/operations/OperationsPreviewWorkspaceClient.tsx');
assertIncludes(operationsPreviewSurface, '원천 데모 운영 항목 Preview', 'BMS source Preview must remain visibly distinct from the launch gate');
assertIncludes(operationsPreviewSurface, '런칭 차단 여부는 위 Live 런칭 운영 상태만 판정', 'BMS source Preview must not impersonate Live readiness');

const adminLaunchRoute = readText('apps/web/admin/src/app/api/launch-readiness/route.ts');
assertIncludes(adminLaunchRoute, "'/bms/operations/launch-readiness'", 'Admin launch summary must consume the BMS owner snapshot');
assertIncludes(adminLaunchRoute, "'/dms/settings/readiness'", 'Admin launch summary must consume the DMS owner snapshot');
assertIncludes(adminLaunchRoute, 'normalizeOwnerSnapshot', 'Admin launch summary must validate owner snapshot freshness');

const adminReadinessContract = readText('apps/web/admin/src/app/api/launch-readiness/readinessContract.ts');
assertIncludes(adminReadinessContract, "source: 'admin.bridge.unavailable'", 'Admin upstream failure must remain explicitly unavailable');
assertIncludes(adminReadinessContract, "source: 'admin.bridge.stale'", 'Admin stale owner snapshots must remain explicitly stale');
assertIncludes(adminReadinessContract, "status: 'unknown'", 'Admin bridge failure must never become ready');
assertIncludes(adminReadinessContract, 'blockerCount: null', 'Admin unknown readiness must not fall back to zero blockers');

const dmsSettingsService = readText('apps/server/src/modules/dms/settings/settings.service.ts');
assertIncludes(dmsSettingsService, 'READINESS_REFRESH_WINDOW_MS = 5_000', 'DMS owner readiness must publish the five-second refresh window');
assertIncludes(dmsSettingsService, 'READINESS_MAX_AGE_MS = 30_000', 'DMS owner readiness must expire snapshots after thirty seconds');
assertIncludes(dmsSettingsService, "status: 'unknown'", 'DMS probe failure must remain unknown');
assertIncludes(dmsSettingsService, 'blockerCount: status === \'unknown\' ? null', 'DMS unknown readiness must not fall back to zero blockers');
assertIncludes(dmsSettingsService, 'invalidateReadiness(): void', 'DMS owner readiness must support explicit invalidation');

const readinessConsistencyVerifier = readText('scripts/verify-bms-readiness-consistency.mjs');
assertIncludes(readinessConsistencyVerifier, 'assertSameSnapshot', 'BMS readiness verifier must compare owner and consumer snapshots exactly');
assertIncludes(readinessConsistencyVerifier, "staleAndMalformedFallback: 'unknown/null'", 'BMS readiness verifier must cover stale and malformed fallback');
assertIncludes(readinessConsistencyVerifier, "unavailableUpstreamFallback", 'BMS readiness verifier must cover disconnected upstream fallback');

const recoveryVerifier = readText('scripts/verify-bms-operation-recovery.mjs');
assertIncludes(recoveryVerifier, "contract: 'BT-21'", 'BMS recovery verifier must identify the BT-21 contract');
assertIncludes(recoveryVerifier, "statuses: [409]", 'BMS recovery verifier must prove repeat retry conflict');
assertIncludes(recoveryVerifier, 'duplicateAttempts: 0', 'BMS recovery verifier must prove zero duplicate attempts');
assertIncludes(recoveryVerifier, 'PASS_CLEANED', 'BMS recovery verifier must audit exact database and file cleanup');

const secretMaskingVerifier = readText('scripts/verify-bms-secret-masking.mjs');
assertIncludes(secretMaskingVerifier, 'bms-s10-secret-marker', 'BMS secret verifier must use a synthetic credential marker');
assertIncludes(secretMaskingVerifier, 'viewerSystemConfig', 'BMS secret verifier must prove viewer system config hiding');
assertIncludes(secretMaskingVerifier, 'openApiMarkerLeaks: 0', 'BMS secret verifier must audit OpenAPI output');

const secretRedaction = readText('apps/server/src/common/security/secret-redaction.ts');
assertIncludes(secretRedaction, 'redactSecretsInText', 'server must provide shared text secret redaction');
assertIncludes(secretRedaction, 'redactSecretsInValue', 'server must provide recursive structured secret redaction');
const httpExceptionFilter = readText('apps/server/src/common/filters/http-exception.filter.ts');
assertIncludes(httpExceptionFilter, 'redactSecretsInText(request.url)', 'global HTTP errors must redact sensitive query values');
const dmsLogger = readText('apps/server/src/modules/dms/runtime/dms-logger.ts');
assertIncludes(dmsLogger, 'redactSecretsInValue(context)', 'DMS structured logs must redact secret context values');
const commonColumns = readText('packages/database/src/extensions/common-columns.extension.ts');
assertIncludes(commonColumns, 'record.transactionId ?? ctx.transactionId', 'explicit workflow correlation must win over the per-request transaction default');

const recoveryMaskingContract = readText('docs/bms/reference/bms-operation-recovery-and-secret-masking-contract.md');
assertIncludes(recoveryMaskingContract, 'BT-21', 'BMS recovery and masking contract must document BT-21');
assertIncludes(recoveryMaskingContract, 'BT-22', 'BMS recovery and masking contract must document BT-22');

const dmsRouteConstants = readText('apps/web/dms/src/lib/constants/routes.ts');
assertIncludes(dmsRouteConstants, "OPERATIONS_GIT_SETTINGS_PATH = '/settings/operations/git'", 'DMS must expose the Admin operations deep-link contract');
assertIncludes(dmsRouteConstants, 'OPERATIONS_GIT_SETTINGS_PATH,', 'DMS root entry policy must allow the Admin operations deep link');

const bmsOpenApi = JSON.parse(readText('docs/bms/reference/api/openapi.json'));
for (const [pathValue, method] of [
  ['/api/bms/operations/preview', 'get'],
  ['/api/bms/operations/access', 'get'],
  ['/api/bms/operations/overview', 'get'],
  ['/api/bms/operations/readiness', 'get'],
  ['/api/bms/operations/launch-readiness', 'get'],
  ['/api/bms/operations/data-quality', 'get'],
  ['/api/bms/operations/attempts', 'get'],
  ['/api/bms/operations/attempts/{id}', 'get'],
  ['/api/bms/operations/attempts/{id}/retry', 'post'],
  ['/api/bms/settings', 'get'],
  ['/api/bms/settings', 'put'],
  ['/api/bms/settings/history', 'get'],
  ['/api/bms/quote-seller-profile/ci', 'get'],
  ['/api/bms/quote-seller-profile/ci', 'post'],
]) {
  assertOpenApiOperation(bmsOpenApi, pathValue, method);
}

const launchOperationsPrd = readText('docs/bms/planning/launch-operations-prd.md');
assertIncludes(launchOperationsPrd, '이는 구현 잔여가 아니라 배포 입력 상태', 'BMS launch PRD must distinguish seller deployment data from implementation completeness');
assertIncludes(launchOperationsPrd, '기존 `bms.opportunity.write` 계약을 유지', 'BMS launch PRD must record the preserved seller-profile permission');
assertIncludes(launchOperationsPrd, '데모 100%와 이 운영 Goal의 필수 완료 조건에서 제외', 'BMS launch PRD must keep the out-of-source accounting extension outside the required denominator');

const launchOperationsTestPlan = readText('docs/bms/planning/launch-operations-test-plan.md');
assertIncludes(launchOperationsTestPlan, '미복구 0/복구 1', 'BMS operations test plan must record recovered retry evidence');
assertIncludes(launchOperationsTestPlan, '전체 17개 치환 surface의 모든 상태 조합', 'BMS operations test plan must preserve the remaining full-surface fresh role regression');
assertIncludes(launchOperationsTestPlan, 'BT-27 원천 UI/UX 구조·시각 패리티', 'BMS operations test plan must include source UI/UX parity verification');

const sourceUiuxParity = readText('docs/bms/planning/source-uiux-parity-spec.md');
const demoVerificationContract = readText('docs/bms/planning/demo-100-verification-contract.md');
assertIncludes(demoVerificationContract, '문서상 폐쇄 원장', 'BMS demo verification contract must separate the historical ledger');
assertIncludes(demoVerificationContract, '현재 revision에 결합된 엄격 증명', 'BMS demo verification contract must separate current revision proof');
assertIncludes(demoVerificationContract, 'worktreeIdentity', 'BMS demo verification contract must require one worktree identity');
assertIncludes(demoVerificationContract, 'DDL 23개 table', 'BMS demo verification contract must keep DDL tables outside the point denominator');
assertIncludes(demoVerificationContract, 'verify:bms-current-demo', 'BMS demo verification contract must name the current-revision strict gate');
assertIncludes(demoVerificationContract, '실제 production build artifact fingerprint', 'BMS demo verification contract must bind live runtimes to current build artifacts');
assertIncludes(sourceUiuxParity, 'UX-01', 'BMS source UI/UX parity spec must define the first UI/UX denominator row');
assertIncludes(sourceUiuxParity, 'UX-17', 'BMS source UI/UX parity spec must define the last UI/UX denominator row');
assertIncludes(sourceUiuxParity, 'BMS_SOURCE_UIUX_MANIFEST', 'BMS source UI/UX parity spec must document REF-01 manifest input');
assertIncludes(sourceUiuxParity, 'BMS_TARGET_UIUX_MANIFEST', 'BMS source UI/UX parity spec must document target evidence input');
assertIncludes(sourceUiuxParity, 'verify:bms-uiux-parity:all', 'BMS source UI/UX parity spec must document the final all-UX evidence gate');
assertIncludes(sourceUiuxParity, '100% 증거로 사용할 수 없다', 'BMS source UI/UX parity spec must reject structure-only verification as completion evidence');
assertIncludes(sourceUiuxParity, '단일 wrapper', 'BMS source UI/UX parity spec must document deterministic single-wrapper source resolution');

const pmsBmsHandoff = readText('apps/server/src/modules/pms/project/project-handoff-contract.service.ts');
assertIncludes(pmsBmsHandoff, 'bms-handoff-snapshot', 'PMS BMS handoff must persist explicit snapshot acceptance');
assertNotIncludes(pmsBmsHandoff, 'createOpportunity', 'PMS BMS handoff must not write BMS opportunities');

const pmsBmsHandoffApi = readText('apps/web/pms/src/lib/api/endpoints/bmsHandoff.ts');
assertIncludes(pmsBmsHandoffApi, '/bms/contracts', 'PMS BMS handoff must list BMS contract candidates through the BMS API boundary');
assertIncludes(pmsBmsHandoffApi, '/pms-handoff-preview', 'PMS BMS handoff must consume BMS handoff preview through the BMS API boundary');

const bmsReadme = readText('docs/bms/README.md');
assertIncludes(bmsReadme, 'verify:bms-launch', 'BMS README must document the BMS launch readiness gate');
assertIncludes(bmsReadme, 'verify:bms-goal-contract', 'BMS README must document the strict goal-contract gate');
assertIncludes(bmsReadme, 'verify:bms-uiux-parity:all', 'BMS README must document the final source/target UI/UX evidence gate');
assertIncludes(bmsReadme, 'verify:bms-source-sample', 'BMS README must document the fixed source-sample runtime gate');
assertIncludes(bmsReadme, 'verify:bms-domain-access-runtime', 'BMS README must document the isolated BMS domain access runtime gate');
assertIncludes(bmsReadme, 'BMS 원천 UI/UX 패리티 명세', 'BMS README must link the source UI/UX parity specification');
assertIncludes(bmsReadme, 'verify:bms-local', 'BMS README must document the BMS local build/test gate');
assertIncludes(bmsReadme, 'build:web-bms', 'BMS README must document the web-bms build evidence');
assertIncludes(bmsReadme, 'verify:bms-migration-completion', 'BMS README must document the BMS migration completion audit');
assertIncludes(bmsReadme, 'verify:bms-migration-evidence-bundle', 'BMS README must document the BMS migration evidence bundle verifier');
assertIncludes(bmsReadme, 'verify:bms-accounting-payment-provider-report', 'BMS README must document the external ERP/API execution report verifier');
assertIncludes(bmsReadme, 'verify:bms-ai-rag-runtime-report', 'BMS README must document the BMS AI/RAG provider-ready runtime report verifier');
assertIncludes(bmsReadme, 'verify:bms-protected-source-reflection-report', 'BMS README must document the protected source reflection report verifier');
assertIncludes(bmsReadme, 'inspect:bms-migration-inputs', 'BMS README must document the BMS migration input inspector');
assertIncludes(bmsReadme, 'prepare:bms-migration-evidence', 'BMS README must document the BMS migration evidence bundle preparer');
assertIncludes(bmsReadme, 'prepare:bms-local-evidence-bundle', 'BMS README must document the BMS local evidence bundle preparer');
assertIncludes(bmsReadme, 'local-ready-pending-external', 'BMS README must document the BMS local-ready pending external state');
assertIncludes(bmsReadme, 'accounting-payment-report-path', 'BMS README must document external accounting/payment report application');
assertIncludes(bmsReadme, 'bms-ai-rag-report-path', 'BMS README must document BMS AI/RAG report application');
assertIncludes(bmsReadme, 'protected-source-reflection-report-path', 'BMS README must document protected-source report application');
assertIncludes(bmsReadme, 'synthetic/self-test evidence marker', 'BMS README must document synthetic self-test evidence rejection');
assertIncludes(bmsReadme, 'bms-migration-input-inspection', 'BMS README must document bundled BMS migration input inspection artifacts');
assertIncludes(bmsReadme, 'bms-migration-required-external-inputs', 'BMS README must document required external input request artifacts');
assertIncludes(bmsReadme, 'verify:bms-go-live', 'BMS README must document the production go-live verifier');
assertIncludes(bmsReadme, 'verify:bms-core-runtime', 'BMS README must document the actual isolated DB/API core runtime gate');
assertIncludes(bmsReadme, 'verify:bms-current-demo', 'BMS README must document the current-revision strict demo gate');

const codexPreflight = readText('.codex/hooks/preflight.sh');
assertIncludes(codexPreflight, 'verify:bms-worktree-identity:self-test', 'Codex preflight must run the BMS worktree evidence identity self-test');
assertIncludes(codexPreflight, 'verify:bms-current-demo:self-test', 'Codex preflight must run the BMS current-demo strict gate self-test');

const bmsGoLiveGuide = readText('docs/bms/guides/go-live-external-inputs.md');
assertIncludes(bmsGoLiveGuide, 'EXT-01', 'BMS go-live guide must document the seller legal profile and CI input');
assertIncludes(bmsGoLiveGuide, 'EXT-02', 'BMS go-live guide must document production endpoint and credential input');
assertIncludes(bmsGoLiveGuide, 'credentialsStored', 'BMS go-live guide must document credential-free evidence');
assertIncludes(bmsGoLiveGuide, 'BMS_GO_LIVE_ADMIN_PASSWORD', 'BMS go-live guide must document runtime-only verification credential injection');
assertIncludes(bmsGoLiveGuide, 'BMS-S15-FINAL-GO-LIVE', 'BMS go-live guide must reserve final PASS for the browser and artifact evidence gate');
assertIncludes(bmsGoLiveGuide, 'prepare:bms-go-live-browser-evidence', 'BMS go-live guide must document the Playwright CLI evidence template');
assertIncludes(bmsGoLiveGuide, '--dms-evidence', 'BMS go-live guide must bind the same-release DMS final GO evidence');
assertIncludes(bmsReadme, 'diagnostic-only input inspection', 'BMS README must document completion audit diagnostic input inspection output');
assertIncludes(bmsReadme, 'protectedSourceCandidateSummary', 'BMS README must document protected source candidate summary output');
assertIncludes(bmsReadme, 'requiredExternalInputs', 'BMS README must document structured external input requests');
assertIncludes(bmsReadme, 'completionCheckId', 'BMS README must document external input completion check ids');
assertIncludes(bmsReadme, 'verificationCommand', 'BMS README must document external input verification commands');
assertIncludes(bmsReadme, 'verify:bms-accounting-payment-provider:ready-precheck', 'BMS README must document the external ERP/API provider precheck gate');
assertIncludes(bmsReadme, '실제 ERP/API 반영은 외부 회계·지급 시스템 경계', 'BMS README must keep real ERP/API as an external boundary');
assertIncludes(bmsReadme, 'provider-gated 외부 API 실행 mode', 'BMS README must document provider-gated external ERP/API execution mode');
assertIncludes(bmsReadme, 'SSOO 공통 AI/RAG provider', 'BMS README must keep provider-ready RAG evidence separate');
assertIncludes(
  bmsReadme,
  'DRM 보호 발표자료는 사용자 지시에 따라 현재 완료 범위에서 제외',
  'BMS README must keep excluded DRM material outside the demo completion denominator',
);

// Historical command names in Changelog stay verbatim. This documentation
// coverage check recognizes their renamed command identities; fresh runtime
// evidence is still checked by the separate build/browser/worktree gates.
const bmsBacklogSource = readText('docs/bms/planning/backlog.md');
const bmsBacklog = bmsBacklogSource.replace(/(\n## Changelog[\s\S]*)$/, section => section.replaceAll('crm', 'bms').replaceAll('CRM', 'BMS'));
assertIncludes(bmsBacklog, 'verify:bms-launch', 'BMS backlog must record the BMS launch readiness gate');
assertIncludes(bmsBacklog, 'verify:bms-local', 'BMS backlog must record the BMS local build/test gate');
assertIncludes(bmsBacklog, 'build:web-bms', 'BMS backlog must record the web-bms build evidence');
assertIncludes(bmsBacklog, 'verify:bms-migration-completion', 'BMS backlog must record the BMS migration completion audit');
assertIncludes(bmsBacklog, 'verify:bms-migration-evidence-bundle', 'BMS backlog must record the BMS migration evidence bundle verifier');
assertIncludes(bmsBacklog, 'verify:bms-accounting-payment-provider-report', 'BMS backlog must record the external ERP/API execution report verifier');
assertIncludes(bmsBacklog, 'verify:bms-ai-rag-runtime-report', 'BMS backlog must record the BMS AI/RAG provider-ready runtime report verifier');
assertIncludes(bmsBacklog, 'verify:bms-protected-source-reflection-report', 'BMS backlog must record the protected source reflection report verifier');
assertIncludes(bmsBacklog, 'inspect:bms-migration-inputs', 'BMS backlog must record the BMS migration input inspector');
assertIncludes(bmsBacklog, 'prepare:bms-migration-evidence', 'BMS backlog must record the BMS migration evidence bundle preparer');
assertIncludes(bmsBacklog, 'prepare:bms-local-evidence-bundle', 'BMS backlog must record the BMS local evidence bundle preparer');
assertIncludes(bmsBacklog, 'local-ready-pending-external', 'BMS backlog must record the BMS local-ready pending external state');
assertIncludes(bmsBacklog, 'accounting-payment-report-path', 'BMS backlog must record external accounting/payment report application');
assertIncludes(bmsBacklog, 'bms-ai-rag-report-path', 'BMS backlog must record BMS AI/RAG report application');
assertIncludes(bmsBacklog, 'protected-source-reflection-report-path', 'BMS backlog must record protected-source report application');
assertIncludes(bmsBacklog, 'synthetic/self-test evidence marker', 'BMS backlog must record synthetic self-test evidence rejection');
assertIncludes(bmsBacklog, 'bms-migration-input-inspection', 'BMS backlog must record bundled BMS migration input inspection artifacts');
assertIncludes(bmsBacklog, 'bms-migration-required-external-inputs', 'BMS backlog must record required external input request artifacts');
assertIncludes(bmsBacklog, 'diagnostic-only input inspection', 'BMS backlog must record completion audit diagnostic input inspection output');
assertIncludes(bmsBacklog, 'protectedSourceCandidateSummary', 'BMS backlog must record protected source candidate summary output');
assertIncludes(bmsBacklog, 'requiredExternalInputs', 'BMS backlog must record structured external input requests');
assertIncludes(bmsBacklog, 'completionCheckId', 'BMS backlog must record external input completion check ids');
assertIncludes(bmsBacklog, 'verificationCommand', 'BMS backlog must record external input verification commands');
assertIncludes(bmsBacklog, 'verify:bms-accounting-payment-provider:ready-precheck', 'BMS backlog must record the external ERP/API provider precheck gate');
assertIncludes(bmsBacklog, 'provider-gated 외부 회계·지급 API 실행 mode', 'BMS backlog must record provider-gated external ERP/API execution mode');
assertIncludes(bmsBacklog, 'provider execution report', 'BMS backlog must document provider execution report evidence');
assertIncludes(bmsBacklog, 'provider-ready runtime report', 'BMS backlog must document provider-ready AI/RAG runtime evidence');
assertIncludes(bmsBacklog, '보호 발표자료 reflection report', 'BMS backlog must document protected source reflection evidence');
assertIncludes(bmsBacklog, '반영 marker 제거', 'BMS backlog must document completion marker removal');

const bmsPrd = readText('docs/bms/planning/source-migration-prd.md').replace(/(\n## Changelog[\s\S]*)$/, section => section.replaceAll('crm', 'bms').replaceAll('CRM', 'BMS'));
assertIncludes(bmsPrd, 'verify:bms-launch', 'BMS PRD must record the BMS launch readiness gate');
assertIncludes(bmsPrd, 'verify:bms-local', 'BMS PRD must record the BMS local build/test gate');
assertIncludes(bmsPrd, 'build:web-bms', 'BMS PRD must record the web-bms build evidence');
assertIncludes(bmsPrd, 'verify:bms-migration-completion', 'BMS PRD must record the BMS migration completion audit');
assertIncludes(bmsPrd, 'verify:bms-migration-evidence-bundle', 'BMS PRD must record the BMS migration evidence bundle verifier');
assertIncludes(bmsPrd, 'verify:bms-accounting-payment-provider-report', 'BMS PRD must record the external ERP/API execution report verifier');
assertIncludes(bmsPrd, 'verify:bms-ai-rag-runtime-report', 'BMS PRD must record the BMS AI/RAG provider-ready runtime report verifier');
assertIncludes(bmsPrd, 'verify:bms-protected-source-reflection-report', 'BMS PRD must record the protected source reflection report verifier');
assertIncludes(bmsPrd, 'inspect:bms-migration-inputs', 'BMS PRD must record the BMS migration input inspector');
assertIncludes(bmsPrd, 'prepare:bms-migration-evidence', 'BMS PRD must record the BMS migration evidence bundle preparer');
assertIncludes(bmsPrd, 'prepare:bms-local-evidence-bundle', 'BMS PRD must record the BMS local evidence bundle preparer');
assertIncludes(bmsPrd, 'local-ready-pending-external', 'BMS PRD must record the BMS local-ready pending external state');
assertIncludes(bmsPrd, 'accounting-payment-report-path', 'BMS PRD must record external accounting/payment report application');
assertIncludes(bmsPrd, 'bms-ai-rag-report-path', 'BMS PRD must record BMS AI/RAG report application');
assertIncludes(bmsPrd, 'protected-source-reflection-report-path', 'BMS PRD must record protected-source report application');
assertIncludes(bmsPrd, 'synthetic/self-test evidence marker', 'BMS PRD must record synthetic self-test evidence rejection');
assertIncludes(bmsPrd, 'bms-migration-input-inspection', 'BMS PRD must record bundled BMS migration input inspection artifacts');
assertIncludes(bmsPrd, 'bms-migration-required-external-inputs', 'BMS PRD must record required external input request artifacts');
assertIncludes(bmsPrd, 'diagnostic-only input inspection', 'BMS PRD must record completion audit diagnostic input inspection output');
assertIncludes(bmsPrd, 'protectedSourceCandidateSummary', 'BMS PRD must record protected source candidate summary output');
assertIncludes(bmsPrd, 'requiredExternalInputs', 'BMS PRD must record structured external input requests');
assertIncludes(bmsPrd, 'completionCheckId', 'BMS PRD must record external input completion check ids');
assertIncludes(bmsPrd, 'verificationCommand', 'BMS PRD must record external input verification commands');
assertIncludes(bmsPrd, 'verify:bms-accounting-payment-provider:ready-precheck', 'BMS PRD must record the external ERP/API provider precheck gate');
assertIncludes(bmsPrd, 'BMS_ACCOUNTING_PAYMENT_PROVIDER_EXECUTION_REPORT_PATH', 'BMS PRD must document the accounting/payment provider execution report path');
assertIncludes(bmsPrd, 'BMS_AI_RAG_PROVIDER_READY_REPORT_PATH', 'BMS PRD must document the BMS AI/RAG provider-ready runtime report path');
assertIncludes(bmsPrd, 'BMS_PROTECTED_SOURCE_REFLECTION_REPORT_PATH', 'BMS PRD must document the protected source reflection report path');
assertIncludes(bmsPrd, 'provider-gated 외부 회계·지급 API 실행 mode', 'BMS PRD must record provider-gated external ERP/API execution mode');
assertIncludes(bmsPrd, '반영 marker 제거', 'BMS PRD must document completion marker removal');

console.log('✓ BMS launch readiness source verification passed');
