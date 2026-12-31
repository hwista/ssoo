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

const requiredFiles = [
  'packages/types/src/common/ai.ts',
  'packages/types/src/common/ai-index.ts',
  'packages/types/src/common/ai-retrieval.ts',
  'packages/types/src/common/search.ts',
  'packages/types/src/bms/access.ts',
  'packages/types/src/bms/business-plan.ts',
  'packages/types/src/bms/contract.ts',
  'packages/types/src/bms/cost-plan.ts',
  'packages/types/src/bms/customer.ts',
  'packages/types/src/bms/index.ts',
  'packages/types/src/bms/opportunity.ts',
  'packages/types/src/bms/quote.ts',
  'packages/types/src/dms/template.ts',
  'packages/types/src/dms/bms-contract-lifecycle.ts',
  'packages/types/src/dms/bms-quote-lifecycle.ts',
  'packages/types/src/dms/index.ts',
  'packages/types/src/pms/project.ts',
  'packages/types/src/pms/task.ts',
  'packages/types/src/pms/index.ts',
  'packages/database/prisma/compat/20260623_ai_rag_legacy_backfill.sql',
  'packages/database/prisma/migrations/20260623053000_add_common_ai_rag_platform/migration.sql',
  'packages/database/prisma/migrations/20260702090000_add_crm_opportunity_ledger/migration.sql',
  'packages/database/prisma/migrations/20260708110000_add_crm_business_plan_monthly_input/migration.sql',
  'packages/database/prisma/migrations/20260708123000_add_crm_cost_plan_internal_monthly/migration.sql',
  'packages/database/prisma/migrations/20260708133000_add_crm_cost_plan_ams_vendor_wbs_mapping/migration.sql',
  'packages/database/prisma/migrations/20260708143000_add_crm_cost_plan_ams_external_monthly/migration.sql',
  'packages/database/prisma/migrations/20260708150000_add_crm_cost_plan_internal_confirmation/migration.sql',
  'packages/database/prisma/migrations/20260708160000_add_crm_cost_plan_ams_external_confirmation/migration.sql',
  'packages/database/prisma/migrations/20260709100000_add_crm_business_plan_performance_actual/migration.sql',
  'packages/database/prisma/migrations/20260709120000_add_crm_contract_dms_handoff/migration.sql',
  'packages/database/prisma/migrations/20260709133000_add_crm_cost_plan_accounting_handoff/migration.sql',
  'packages/database/prisma/migrations/20260709143000_add_crm_cost_plan_accounting_execution_evidence/migration.sql',
  'packages/database/prisma/migrations/20260710100000_add_crm_quote_dms_handoff/migration.sql',
  'packages/database/prisma/triggers/63_cm_ai_source_h_trigger.sql',
  'packages/database/prisma/triggers/64_cm_ai_object_h_trigger.sql',
  'packages/database/prisma/triggers/65_cm_ai_index_state_h_trigger.sql',
  'packages/database/prisma/triggers/66_bms_opportunity_h_trigger.sql',
  'packages/database/prisma/triggers/67_bms_opportunity_line_h_trigger.sql',
  'packages/database/prisma/seeds/18_bms_access_policy_foundation.sql',
  'packages/database/prisma/seeds/21_demo_project_statuses.sql',
  'packages/database/prisma/seeds/52_bms_opportunities.sql',
  'scripts/db-init-entrypoint.sh',
  'apps/server/src/modules/common/ai-index/ai-index.module.ts',
  'apps/server/src/modules/common/ai-index/ai-azure-provider.ts',
  'apps/server/src/modules/common/ai-index/ai-azure-provider.spec.ts',
  'apps/server/src/modules/common/ai-index/ai-conversation.service.ts',
  'apps/server/src/modules/common/ai-index/ai-embedding-provider.service.ts',
  'apps/server/src/modules/common/ai-index/ai-index-projection.validator.ts',
  'apps/server/src/modules/common/ai-index/ai-index-projection.validator.spec.ts',
  'apps/server/src/modules/common/ai-index/ai-index-scheduler.service.ts',
  'apps/server/src/modules/common/ai-index/ai-index-scheduler.service.spec.ts',
  'apps/server/src/modules/common/ai-index/ai-indexing.service.ts',
  'apps/server/src/modules/common/ai-index/ai-indexing.service.spec.ts',
  'apps/server/src/modules/common/ai-index/ai-index-worker.service.ts',
  'apps/server/src/modules/common/ai-index/ai-index-worker.service.spec.ts',
  'apps/server/src/modules/common/ai-index/ai-model-gateway.service.ts',
  'apps/server/src/modules/common/ai-index/ai-retrieval.service.ts',
  'apps/server/src/modules/common/search/search-utils.ts',
  'apps/server/src/modules/common/search/search.controller.ts',
  'apps/server/src/modules/dms/ask/ask.module.ts',
  'apps/server/src/modules/dms/ask/ask.service.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.controller.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.module.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.spec.ts',
  'apps/server/src/modules/dms/bms-contract-lifecycle/dto/bms-contract-lifecycle.dto.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.controller.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.module.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.spec.ts',
  'apps/server/src/modules/dms/bms-quote-lifecycle/dto/bms-quote-lifecycle.dto.ts',
  'apps/server/src/modules/dms/dms.module.ts',
  'apps/server/src/modules/dms/file/file.module.ts',
  'apps/server/src/modules/dms/runtime/dms-config.service.ts',
  'apps/server/src/modules/dms/search/dms-ai-index.adapter.ts',
  'apps/server/src/modules/dms/templates/template.service.ts',
  'apps/server/src/modules/dms/templates/template.types.ts',
  'apps/server/src/modules/dms/templates/templates.controller.ts',
  'apps/server/src/modules/bms/access/access.module.ts',
  'apps/server/src/modules/bms/access/access.service.ts',
  'apps/server/src/modules/bms/access/access.service.spec.ts',
  'apps/server/src/modules/bms/access/bms-customer-feature.guard.ts',
  'apps/server/src/modules/bms/access/bms-opportunity-feature.guard.ts',
  'apps/server/src/modules/bms/access/require-bms-customer-feature.decorator.ts',
  'apps/server/src/modules/bms/access/require-bms-opportunity-feature.decorator.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.controller.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.service.ts',
  'apps/server/src/modules/bms/business-plan/business-plan.service.spec.ts',
  'apps/server/src/modules/bms/business-plan/dto/business-plan.dto.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.controller.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.service.ts',
  'apps/server/src/modules/bms/cost-plan/cost-plan.service.spec.ts',
  'apps/server/src/modules/bms/cost-plan/dto/cost-plan.dto.ts',
  'apps/server/src/modules/bms/customer/customer.controller.ts',
  'apps/server/src/modules/bms/customer/customer.service.ts',
  'apps/server/src/modules/bms/customer/customer.service.spec.ts',
  'apps/server/src/modules/bms/contract/contract.controller.ts',
  'apps/server/src/modules/bms/contract/contract.service.ts',
  'apps/server/src/modules/bms/contract/contract.service.spec.ts',
  'apps/server/src/modules/bms/contract/dto/contract.dto.ts',
  'apps/server/src/modules/bms/opportunity/opportunity.service.ts',
  'apps/server/src/modules/bms/opportunity/opportunity.service.spec.ts',
  'apps/server/src/modules/bms/reports/reports.controller.ts',
  'apps/server/src/modules/bms/reports/reports.service.ts',
  'apps/server/src/modules/bms/reports/reports.service.spec.ts',
  'apps/server/src/modules/bms/reports/dto/reports.dto.ts',
  'apps/web/bms/src/app/api/bms/opportunities/access/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/access/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/history/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/quote-preview/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-draft/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-execution-evidence/route.ts',
  'apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-lifecycle-execution/route.ts',
  'apps/web/bms/src/app/api/bms/customers/access/route.ts',
  'apps/web/bms/src/app/api/bms/customers/[id]/access/route.ts',
  'apps/web/bms/src/app/api/bms/business-plan/plans/carry-forward/route.ts',
  'apps/web/bms/src/app/api/bms/business-plan/plans/[id]/lines/[lineId]/monthly-plan/route.ts',
  'apps/web/bms/src/app/api/bms/business-plan/performance-preview/route.ts',
  'apps/web/bms/src/app/api/bms/business-plan/performance-actual/monthly/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/[id]/confirm/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/[id]/reopen/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/ams/vendor-wbs/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/[id]/confirm/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/[id]/reopen/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-preview/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoff/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execute/route.ts',
  'apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execution-evidence/route.ts',
  'apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-draft/route.ts',
  'apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-lifecycle-execution/route.ts',
  'apps/web/bms/src/app/api/bms/reports/confirm/route.ts',
  'apps/web/bms/src/app/api/bms/reports/confirmations/[id]/reopen/route.ts',
  'apps/web/bms/src/components/pages/business-plan/BusinessPlanPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/business-plan/businessPlanPreviewFallback.ts',
  'apps/web/bms/src/components/pages/business-plan-performance/BusinessPlanPerformancePreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/business-plan-performance/businessPlanPerformancePreviewFallback.ts',
  'apps/web/bms/src/components/pages/cost-plan/CostPlanPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/cost-plan/costPlanPreviewFallback.ts',
  'apps/web/bms/src/components/pages/reports/ReportsPreviewWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/reports/reportsPreviewFallback.ts',
  'apps/web/bms/src/components/pages/contracts/ContractWorkspaceClient.tsx',
  'apps/web/bms/src/components/pages/customers/CustomerWorkspaceClient.tsx',
  'apps/web/bms/src/lib/api/endpoints/customers.ts',
  'apps/web/dms/src/app/api/templates/[id]/review-confirmation/route.ts',
  'apps/web/dms/src/components/pages/settings/SettingsPage.tsx',
  'apps/web/dms/src/components/pages/settings/_components/ApprovalRoutePolicySection.tsx',
  'apps/web/dms/src/components/pages/settings/_components/ContractExportPolicySection.tsx',
  'apps/web/dms/src/components/pages/settings/_components/SettingsCustomSlot.tsx',
  'apps/web/dms/src/components/pages/settings/_components/TemplateSection.tsx',
  'apps/web/dms/src/components/pages/settings/_config/settingsPageConfig.ts',
  'apps/web/dms/src/lib/api/settingsApi.ts',
  'apps/web/dms/src/lib/api/templateApi.ts',
  'apps/server/src/modules/bms/search/search.module.ts',
  'apps/server/src/modules/bms/search/bms-ai-index.adapter.ts',
  'apps/server/src/modules/bms/search/bms-ai-index.adapter.spec.ts',
  'apps/server/src/modules/pms/project/project.controller.ts',
  'apps/server/src/modules/pms/project/project-handoff-contract.service.ts',
  'apps/server/src/modules/pms/project/project-handoff-contract.service.spec.ts',
  'apps/server/src/modules/pms/project/project.module.ts',
  'apps/server/src/modules/pms/project/project.service.ts',
  'apps/server/src/modules/pms/project/project.service.spec.ts',
  'apps/server/src/modules/pms/search/pms-ai-index.adapter.ts',
  'apps/server/src/modules/pms/search/pms-ai-index.adapter.spec.ts',
  'apps/server/src/modules/pms/task/task.controller.ts',
  'apps/server/src/modules/pms/task/task.module.ts',
  'apps/server/src/modules/pms/task/task.service.ts',
  'apps/server/src/modules/pms/task/task.service.spec.ts',
  'apps/web/pms/src/components/pages/project/tabs/HandoffsTab.tsx',
  'apps/web/pms/src/hooks/queries/useProjects.ts',
  'apps/web/pms/src/lib/api/endpoints/projects.ts',
  'docs/common/explanation/architecture/ai-rag-platform-roadmap.md',
  'docs/common/guides/ai-rag-runtime-runbook.md',
  '.github/workflows/ai-rag-runtime.yml',
  'compose.yaml',
  'scripts/verify-ai-rag-central-foundation.mjs',
  'scripts/verify-ai-rag-runtime-smoke.mjs',
  'scripts/verify-pms-ai-rag-runtime-evidence.mjs',
  'scripts/complete-pms-ai-rag-provider-ready.mjs',
  'scripts/record-pms-ai-rag-provider-ready-evidence.mjs',
  'scripts/verify-bms-ai-rag-runtime-evidence.mjs',
  'scripts/verify-bms-launch-readiness.mjs',
  'scripts/verify-ai-rag-runtime-report.mjs',
  'scripts/record-ai-rag-provider-ready-evidence.mjs',
  'scripts/complete-ai-rag-central-foundation.mjs',
];

for (const file of requiredFiles) {
  readText(file);
}

const commonTypesIndex = readText('packages/types/src/common/index.ts');
assertIncludes(commonTypesIndex, "from './ai'", 'common types index must export AI conversation contracts');
assertIncludes(commonTypesIndex, "from './ai-index'", 'common types index must export AI index contracts');
assertIncludes(commonTypesIndex, "from './ai-retrieval'", 'common types index must export AI retrieval contracts');
assertIncludes(commonTypesIndex, 'AiLegacyRetrievalRequest', 'common types index must expose explicit legacy AI retrieval aliases');
assertIncludes(commonTypesIndex, 'CommonAiRetrievalRequest', 'common types index must expose explicit common AI retrieval aliases');
assertIncludes(commonTypesIndex, 'AiIndexSourceRegistrationStatus', 'common type index must export AI index source registration status');
assertIncludes(commonTypesIndex, 'AiIndexJobQueueMetrics', 'common type index must export AI index job queue observability contract');
assertIncludes(commonTypesIndex, 'AiIndexJobSchedulerStatus', 'common type index must export AI index scheduler status contract');

const rootTypesIndex = readText('packages/types/src/index.ts');
assertIncludes(rootTypesIndex, "from './common/ai-index'", 'root types index must export AI index contracts');
assertIncludes(rootTypesIndex, 'AiLegacyRetrievalRequest', 'root types index must expose explicit legacy AI retrieval aliases');
assertIncludes(rootTypesIndex, 'CommonAiRetrievalRequest', 'root types index must expose explicit common AI retrieval aliases');
assertIncludes(rootTypesIndex, 'AiIndexSourceRegistrationStatus', 'root type index must export AI index source registration status');
assertIncludes(rootTypesIndex, 'AiIndexJobQueueMetrics', 'root type index must export AI index job queue observability contract');
assertIncludes(rootTypesIndex, 'AiIndexJobSchedulerStatus', 'root type index must export AI index scheduler status contract');
assertIncludes(rootTypesIndex, 'ProjectAiIndexBackfillRequest', 'root type index must export PMS AI index backfill request');
assertIncludes(rootTypesIndex, 'ProjectAiIndexBackfillResponse', 'root type index must export PMS AI index backfill response');
assertIncludes(rootTypesIndex, 'TaskAiIndexBackfillRequest', 'root type index must export PMS task AI index backfill request');
assertIncludes(rootTypesIndex, 'TaskAiIndexBackfillResponse', 'root type index must export PMS task AI index backfill response');
assertIncludes(rootTypesIndex, 'BmsCustomerAiIndexBackfillRequest', 'root type index must export BMS customer/activity AI index backfill request');
assertIncludes(rootTypesIndex, 'BmsCustomerAiIndexBackfillResponse', 'root type index must export BMS customer/activity AI index backfill response');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleExecutionRequest', 'root type index must export DMS BMS contract lifecycle execution requests');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleExecutionResult', 'root type index must export DMS BMS contract lifecycle execution results');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleGovernance', 'root type index must export DMS BMS contract lifecycle governance evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleAttachmentFinalizationLedger', 'root type index must export DMS BMS contract lifecycle attachment finalization ledger evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleAttachmentFinalizationStatus', 'root type index must export DMS BMS contract lifecycle attachment finalization status');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleApprovalRoute', 'root type index must export DMS BMS contract lifecycle approval route evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleApprovalRouteActor', 'root type index must export DMS BMS contract lifecycle approval route actor evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleApprovalRouteLedger', 'root type index must export DMS BMS contract lifecycle approval route ledger evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleApprovalRouteLedgerSyncStatus', 'root type index must export DMS BMS contract lifecycle approval route ledger sync status');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleDirectorySyncStatus', 'root type index must export DMS BMS contract lifecycle directory sync status evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractApprovalRoutePolicy', 'root type index must export editable DMS BMS contract approval route policies');
assertIncludes(rootTypesIndex, 'DmsBmsContractExportPolicy', 'root type index must export editable DMS BMS contract export policies');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleExportPolicyRecord', 'root type index must export DMS BMS contract lifecycle export policy evidence');
assertIncludes(rootTypesIndex, 'DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY', 'root type index must export the default DMS BMS contract approval route policy');
assertIncludes(rootTypesIndex, 'DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY', 'root type index must export the default DMS BMS contract export policy');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleTemplateChangeReview', 'root type index must export DMS BMS contract lifecycle template change review evidence');
assertIncludes(rootTypesIndex, 'DmsBmsContractLifecycleTemplateChangeRequestLedger', 'root type index must export DMS BMS contract lifecycle template change request ledger evidence');
assertIncludes(rootTypesIndex, 'DmsBmsQuoteLifecycleExecutionRequest', 'root type index must export DMS BMS quote lifecycle execution requests');
assertIncludes(rootTypesIndex, 'DmsBmsQuoteLifecycleExecutionResult', 'root type index must export DMS BMS quote lifecycle execution results');
assertIncludes(rootTypesIndex, 'DmsBmsQuoteLifecycleGovernance', 'root type index must export DMS BMS quote lifecycle governance evidence');
assertIncludes(rootTypesIndex, 'BmsQuoteSellerCiReferenceStatus', 'root type index must export BMS seller CI reference verification statuses');
assertIncludes(rootTypesIndex, 'BmsContractDmsDocumentLifecycleExecutionRequest', 'root type index must export BMS DMS document lifecycle execution requests');
assertIncludes(rootTypesIndex, 'BmsContractDmsDocumentLifecycleExecutionResult', 'root type index must export BMS DMS document lifecycle execution results');
assertIncludes(rootTypesIndex, 'BmsQuoteDmsDocumentLifecycleExecutionRequest', 'root type index must export BMS quote DMS lifecycle execution requests');
assertIncludes(rootTypesIndex, 'BmsQuoteDmsDocumentLifecycleExecutionResult', 'root type index must export BMS quote DMS lifecycle execution results');

const rootPackageJson = readText('package.json');
assertIncludes(rootPackageJson, '"verify:ai-rag-runtime": "node scripts/verify-ai-rag-runtime-smoke.mjs"', 'root package must expose AI/RAG runtime smoke verifier');
assertIncludes(rootPackageJson, '"verify:pms-ai-rag-runtime": "node scripts/verify-pms-ai-rag-runtime-evidence.mjs"', 'root package must expose PMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"verify:pms-ai-rag-runtime:unavailable": "node scripts/verify-pms-ai-rag-runtime-evidence.mjs --provider-mode=unavailable"', 'root package must expose provider-unavailable PMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"verify:pms-ai-rag-runtime:ready-precheck": "node scripts/verify-pms-ai-rag-runtime-evidence.mjs --dry-run --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready PMS AI/RAG precheck verifier');
assertIncludes(rootPackageJson, '"verify:pms-ai-rag-runtime:ready": "node scripts/verify-pms-ai-rag-runtime-evidence.mjs --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready PMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"record:pms-ai-rag-provider-ready-evidence": "node scripts/record-pms-ai-rag-provider-ready-evidence.mjs"', 'root package must expose PMS AI/RAG provider-ready evidence recorder');
assertIncludes(rootPackageJson, '"verify:pms-ai-rag-evidence-recorder": "node scripts/record-pms-ai-rag-provider-ready-evidence.mjs --self-test"', 'root package must expose PMS AI/RAG provider-ready evidence recorder self-test');
assertIncludes(rootPackageJson, '"complete:pms-ai-rag-provider-ready": "node scripts/complete-pms-ai-rag-provider-ready.mjs"', 'root package must expose PMS AI/RAG provider-ready completion runner');
assertIncludes(rootPackageJson, '"complete:pms-ai-rag-provider-ready:self-test": "node scripts/complete-pms-ai-rag-provider-ready.mjs --self-test"', 'root package must expose PMS AI/RAG provider-ready completion runner self-test');
assertIncludes(rootPackageJson, '"verify:bms-ai-rag-runtime": "node scripts/verify-bms-ai-rag-runtime-evidence.mjs"', 'root package must expose BMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"verify:bms-ai-rag-runtime:unavailable": "node scripts/verify-bms-ai-rag-runtime-evidence.mjs --provider-mode=unavailable"', 'root package must expose provider-unavailable BMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"verify:bms-ai-rag-runtime:ready-precheck": "node scripts/verify-bms-ai-rag-runtime-evidence.mjs --dry-run --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready BMS AI/RAG precheck verifier');
assertIncludes(rootPackageJson, '"verify:bms-ai-rag-runtime:ready": "node scripts/verify-bms-ai-rag-runtime-evidence.mjs --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready BMS AI/RAG runtime evidence verifier');
assertIncludes(rootPackageJson, '"verify:bms-launch": "pnpm run verify:bms-launch:observed"', 'root package must expose observed BMS launch readiness verifier');
assertIncludes(rootPackageJson, '"verify:bms-launch:raw": "node scripts/verify-bms-launch-readiness.mjs"', 'root package must expose raw BMS launch readiness verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-central-foundation": "node scripts/verify-ai-rag-central-foundation.mjs"', 'root package must expose AI/RAG central foundation verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-central-foundation:complete": "node scripts/verify-ai-rag-central-foundation.mjs --require-provider-ready-report"', 'root package must expose AI/RAG central foundation completion verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-runtime:unavailable": "node scripts/verify-ai-rag-runtime-smoke.mjs --provider-mode=unavailable"', 'root package must expose provider-unavailable AI/RAG runtime smoke verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-runtime:ready-precheck": "node scripts/verify-ai-rag-runtime-smoke.mjs --dry-run --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready AI/RAG precheck verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-runtime:ready": "node scripts/verify-ai-rag-runtime-smoke.mjs --provider-mode=ready --check-provider-env"', 'root package must expose provider-ready AI/RAG runtime smoke verifier');
assertIncludes(rootPackageJson, '"verify:ai-rag-runtime-report": "node scripts/verify-ai-rag-runtime-report.mjs"', 'root package must expose AI/RAG runtime smoke report verifier');
assertIncludes(rootPackageJson, '"record:ai-rag-provider-ready-evidence": "node scripts/record-ai-rag-provider-ready-evidence.mjs"', 'root package must expose AI/RAG provider-ready evidence recorder');
assertIncludes(rootPackageJson, '"verify:ai-rag-evidence-recorder": "node scripts/record-ai-rag-provider-ready-evidence.mjs --self-test"', 'root package must expose AI/RAG provider-ready evidence recorder self-test');
assertIncludes(rootPackageJson, '"complete:ai-rag-central-foundation": "node scripts/complete-ai-rag-central-foundation.mjs"', 'root package must expose AI/RAG central completion flow runner');
assertIncludes(rootPackageJson, '"verify:ai-rag-central-foundation:flow": "node scripts/complete-ai-rag-central-foundation.mjs --self-test"', 'root package must expose AI/RAG central completion flow self-test');
assertNotIncludes(rootPackageJson, '"langchain"', 'current AI/RAG workstream must not add LangChain dependency');
assertNotIncludes(rootPackageJson, '"@langchain/', 'current AI/RAG workstream must not add @langchain dependency');
assertNotIncludes(rootPackageJson, '"@langchain/langgraph"', 'current AI/RAG workstream must not add LangGraph dependency');

const serverPackageJson = readText('apps/server/package.json');
assertNotIncludes(serverPackageJson, '"langchain"', 'server must not add LangChain dependency for current AI/RAG workstream');
assertNotIncludes(serverPackageJson, '"@langchain/', 'server must not add @langchain dependency for current AI/RAG workstream');
assertNotIncludes(serverPackageJson, '"@langchain/langgraph"', 'server must not add LangGraph dependency for current AI/RAG workstream');

const dbInitEntrypoint = readText('scripts/db-init-entrypoint.sh');
assertIncludes(dbInitEntrypoint, 'DB_INIT_PRISMA_PUSH_MODE', 'db-init must expose an explicit Prisma push mode for legacy AI/RAG volumes');
assertIncludes(dbInitEntrypoint, 'legacy_ai_rag_schema_count', 'db-init must detect legacy AI/RAG schema before Prisma db push');
assertIncludes(dbInitEntrypoint, 'legacy common.cm_ai_* schema detected', 'db-init must explain legacy AI/RAG skip behavior');
assertIncludes(dbInitEntrypoint, 'PROTECTED_BASELINE_MIGRATIONS', 'db-init must keep non-destructive baseline migrations available when Prisma db push is skipped');
assertIncludes(dbInitEntrypoint, '20260702090000_add_crm_opportunity_ledger/migration.sql', 'db-init must apply BMS opportunity ledger baseline before BMS seeds');
assertIncludes(dbInitEntrypoint, '20260709120000_add_crm_contract_dms_handoff', 'db-init must protect the BMS contract DMS handoff migration');
assertIncludes(dbInitEntrypoint, '20260710100000_add_crm_quote_dms_handoff', 'db-init must protect the BMS quote DMS handoff migration');
assertNotIncludes(dbInitEntrypoint, '--accept-data-loss', 'db-init must not use destructive Prisma db push flags for AI/RAG compat');

const preflightHook = readText('.codex/hooks/preflight.sh');
assertIncludes(preflightHook, 'NEED_AI_RAG', 'preflight must detect AI/RAG platform changes');
assertIncludes(preflightHook, 'pnpm run verify:ai-rag-platform', 'preflight must run the AI/RAG platform verifier for AI/RAG changes');
assertIncludes(preflightHook, 'pnpm run verify:ai-rag-evidence-recorder', 'preflight must run the AI/RAG evidence recorder self-test for AI/RAG changes');
assertIncludes(preflightHook, 'pnpm run verify:ai-rag-central-foundation:flow', 'preflight must run the AI/RAG central completion flow self-test for AI/RAG changes');
assertIncludes(preflightHook, 'complete-ai-rag-', 'preflight must detect AI/RAG completion runner changes');

const pushGuardHook = readText('.codex/hooks/push-guard.sh');
assertIncludes(pushGuardHook, 'NEED_AI_RAG', 'push guard must detect AI/RAG platform changes');
assertIncludes(pushGuardHook, 'pnpm run verify:ai-rag-platform', 'push guard must run the AI/RAG platform verifier for AI/RAG changes');
assertIncludes(pushGuardHook, 'pnpm run verify:ai-rag-evidence-recorder', 'push guard must run the AI/RAG evidence recorder self-test for AI/RAG changes');
assertIncludes(pushGuardHook, 'pnpm run verify:ai-rag-central-foundation:flow', 'push guard must run the AI/RAG central completion flow self-test for AI/RAG changes');
assertIncludes(pushGuardHook, 'complete-ai-rag-', 'push guard must detect AI/RAG completion runner changes');

const aiIndexTypes = readText('packages/types/src/common/ai-index.ts');
assertIncludes(aiIndexTypes, 'AiIndexJobSafetySnapshot', 'AI index types must expose job safety policy snapshots');
assertIncludes(aiIndexTypes, 'AiIndexJobQueueMetrics', 'AI index types must expose job queue observability snapshots');
assertIncludes(aiIndexTypes, 'AiIndexJobSchedulerStatus', 'AI index types must expose scheduler status snapshots');
assertIncludes(aiIndexTypes, 'runOnStart', 'AI index scheduler status must expose startup execution policy');
assertIncludes(aiIndexTypes, 'retryWaitingCount', 'AI index job queue metrics must expose retry waiting backlog counts');
assertIncludes(aiIndexTypes, 'AiIndexEmbeddingSyncSnapshot', 'AI index types must expose embedding sync snapshots');
assertIncludes(aiIndexTypes, 'AiIndexSourceRegistrationStatus', 'AI index source status must expose source registration coverage status');
assertIncludes(aiIndexTypes, 'missing_adapter', 'AI index source status must distinguish planned sources without adapters');
assertIncludes(aiIndexTypes, 'embedding_runtime_failed', 'AI index types must distinguish embedding runtime failure');
assertIncludes(aiIndexTypes, 'embedding_provider_unavailable', 'AI index types must distinguish provider unavailable');

const aiTypes = readText('packages/types/src/common/ai.ts');
assertIncludes(aiTypes, 'AiConversationUpdateRequest', 'AI types must expose conversation update contracts');
assertIncludes(aiTypes, 'AiRunStartRequest', 'AI types must expose model run start audit contracts');
assertIncludes(aiTypes, 'AiRunCompleteRequest', 'AI types must expose model run completion audit contracts');
assertIncludes(aiTypes, 'AiLegacyRetrievalRequest', 'AI types must label legacy retrieval contracts explicitly');

const aiRetrievalTypes = readText('packages/types/src/common/ai-retrieval.ts');
assertIncludes(aiRetrievalTypes, 'CommonAiRetrievalRequest', 'AI retrieval types must label common retrieval contracts explicitly');
assertIncludes(aiRetrievalTypes, 'CommonAiRetrievalResponse', 'AI retrieval types must expose an explicit common response alias');

const commonSearchTypes = readText('packages/types/src/common/search.ts');
assertIncludes(commonSearchTypes, "| 'activity'", 'common search entity types must include BMS customer activity rows');

const commonSearchUtils = readText('apps/server/src/modules/common/search/search-utils.ts');
assertIncludes(commonSearchUtils, "activity: '고객 활동'", 'common search labels must include BMS customer activity rows');

const commonSearchController = readText('apps/server/src/modules/common/search/search.controller.ts');
assertIncludes(commonSearchController, "'activity'", 'common search controller must accept BMS activity entity filters');

const commonAiRetrievalService = readText('apps/server/src/modules/common/ai-index/ai-retrieval.service.ts');
assertIncludes(commonAiRetrievalService, "'activity'", 'common AI retrieval must accept BMS activity entity filters');

const webShellGlobalSearch = readText('packages/web-shell/src/global-search.tsx');
assertIncludes(webShellGlobalSearch, "activity: '고객 활동'", 'web shell global search labels must include BMS activity rows');

const pmsProjectTypes = readText('packages/types/src/pms/project.ts');
assertIncludes(pmsProjectTypes, 'ProjectAiIndexBackfillRequest', 'PMS project types must expose AI index backfill request contract');
assertIncludes(pmsProjectTypes, 'ProjectAiIndexBackfillResponse', 'PMS project types must expose AI index backfill response contract');
assertIncludes(pmsProjectTypes, "jobType: 'backfill'", 'PMS project AI index backfill response must identify backfill jobs');
assertIncludes(pmsProjectTypes, 'ApplyBmsContractHandoffSnapshotDto', 'PMS project types must expose BMS handoff snapshot apply requests');
assertIncludes(pmsProjectTypes, 'BmsContractPmsHandoffPreview', 'PMS BMS handoff snapshot request must consume the shared BMS preview contract');
assertIncludes(pmsProjectTypes, "sourceApp: 'bms'", 'PMS BMS handoff snapshot result must identify BMS as the source app');

const pmsTaskTypes = readText('packages/types/src/pms/task.ts');
assertIncludes(pmsTaskTypes, 'TaskAiIndexBackfillRequest', 'PMS task types must expose AI index backfill request contract');
assertIncludes(pmsTaskTypes, 'TaskAiIndexBackfillResponse', 'PMS task types must expose AI index backfill response contract');
assertIncludes(pmsTaskTypes, "entityType: 'task'", 'PMS task AI index backfill response must identify task entity jobs');
assertIncludes(pmsTaskTypes, "jobType: 'backfill'", 'PMS task AI index backfill response must identify backfill jobs');

const pmsTypesIndex = readText('packages/types/src/pms/index.ts');
assertIncludes(pmsTypesIndex, 'ProjectAiIndexBackfillRequest', 'PMS type index must export AI index backfill request contract');
assertIncludes(pmsTypesIndex, 'ProjectAiIndexBackfillResponse', 'PMS type index must export AI index backfill response contract');
assertIncludes(pmsTypesIndex, 'ApplyBmsContractHandoffSnapshotDto', 'PMS type index must export BMS handoff snapshot apply requests');
assertIncludes(pmsTypesIndex, 'ApplyBmsContractHandoffSnapshotResult', 'PMS type index must export BMS handoff snapshot apply results');
assertIncludes(pmsTypesIndex, 'TaskAiIndexBackfillRequest', 'PMS type index must export task AI index backfill request contract');
assertIncludes(pmsTypesIndex, 'TaskAiIndexBackfillResponse', 'PMS type index must export task AI index backfill response contract');

const bmsCustomerTypes = readText('packages/types/src/bms/customer.ts');
assertIncludes(bmsCustomerTypes, 'BmsCustomerAiIndexBackfillRequest', 'BMS customer types must expose customer/activity AI index backfill request contract');
assertIncludes(bmsCustomerTypes, 'BmsCustomerAiIndexBackfillResponse', 'BMS customer types must expose customer/activity AI index backfill response contract');
assertIncludes(bmsCustomerTypes, "jobType: 'backfill'", 'BMS customer/activity AI index backfill response must identify backfill jobs');
assertIncludes(bmsCustomerTypes, "BmsCustomerAiIndexBackfillEntityType = 'customer' | 'activity'", 'BMS customer/activity backfill must scope supported entity types');

const bmsOpportunityTypes = readText('packages/types/src/bms/opportunity.ts');
assertIncludes(bmsOpportunityTypes, "'draft-created'", 'BMS integration status must represent created DMS markdown drafts');

const bmsQuoteTypes = readText('packages/types/src/bms/quote.ts');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentDraftRequest', 'BMS quote types must expose DMS quote draft request contract');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentDraft', 'BMS quote types must expose DMS quote draft response contract');
assertIncludes(bmsQuoteTypes, "BmsQuoteDmsDocumentHandoffStatus = 'draft-created' | 'execution-evidence-updated' | 'replaced'", 'BMS quote types must expose DMS quote handoff states');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentLifecycleStep', 'BMS quote types must expose DMS quote lifecycle steps');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentExecutionEvidenceRequest', 'BMS quote types must expose DMS quote execution evidence requests');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentExecutionEvidenceResult', 'BMS quote types must expose DMS quote execution evidence results');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentLifecycleExecutionRequest', 'BMS quote types must expose DMS quote lifecycle execution requests');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentLifecycleExecutionResult extends BmsQuoteDmsDocumentExecutionEvidenceResult', 'BMS quote lifecycle execution result must extend DMS evidence recording result');
assertIncludes(bmsQuoteTypes, 'dmsExecution: DmsBmsQuoteLifecycleExecutionResult', 'BMS quote lifecycle execution result must preserve DMS execution output');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsDocumentPreview', 'BMS quote preview must expose DMS document readiness');
assertIncludes(bmsQuoteTypes, 'dmsDocument: BmsQuoteDmsDocumentPreview', 'BMS quote preview response must include DMS document handoff readiness');
assertIncludes(bmsQuoteTypes, 'latestHandoff: BmsQuoteDmsDocumentHandoffSummary | null', 'BMS quote DMS preview must expose latest handoff summaries');
assertIncludes(bmsQuoteTypes, 'lifecycle: BmsQuoteDmsDocumentLifecycleStep[]', 'BMS quote DMS preview must expose lifecycle evidence');
assertIncludes(bmsQuoteTypes, 'lifecycleSnapshot: BmsQuoteDmsDocumentLifecycleStep[]', 'BMS quote DMS handoff must preserve lifecycle evidence');
assertIncludes(bmsQuoteTypes, 'draftPathHint: string', 'BMS quote DMS preview must expose deterministic draft path hints');
assertIncludes(bmsQuoteTypes, 'savedDraftPath?: string', 'BMS quote DMS preview must expose saved draft paths');
assertIncludes(bmsQuoteTypes, 'BmsQuoteDmsTemplateEvidence', 'BMS quote DMS preview must expose template registry evidence');
assertIncludes(bmsQuoteTypes, 'templateEvidence: BmsQuoteDmsTemplateEvidence', 'BMS quote DMS document preview must include DMS template evidence');

const bmsOpportunityIntegrationService = readText('apps/server/src/modules/bms/opportunity/opportunity.service.ts');
assertIncludes(bmsOpportunityIntegrationService, "value === 'draft-created'", 'BMS opportunity service must preserve draft-created integration status values');
assertIncludes(bmsOpportunityIntegrationService, 'FileCrudService', 'BMS opportunity service must use the DMS file service for quote draft writes');
assertIncludes(bmsOpportunityIntegrationService, 'TemplateService', 'BMS opportunity service must use DMS TemplateService for quote template evidence');
assertIncludes(bmsOpportunityIntegrationService, 'loadQuoteDmsTemplateEvidence', 'BMS opportunity service must load quote DMS template evidence');
assertIncludes(bmsOpportunityIntegrationService, 'createQuoteDmsDocumentDraft', 'BMS opportunity service must expose quote DMS draft creation');
assertIncludes(bmsOpportunityIntegrationService, 'recordQuoteDmsDocumentExecutionEvidence', 'BMS opportunity service must receive quote DMS execution evidence');
assertIncludes(bmsOpportunityIntegrationService, 'DmsBmsQuoteLifecycleService', 'BMS opportunity service must call the DMS quote lifecycle execution service');
assertIncludes(bmsOpportunityIntegrationService, 'executeQuoteDmsDocumentLifecycle', 'BMS opportunity service must expose quote DMS lifecycle artifact execution');
assertIncludes(bmsOpportunityIntegrationService, 'dmsExecution', 'BMS opportunity service must return DMS quote lifecycle execution artifacts');
assertIncludes(bmsOpportunityIntegrationService, 'mergeQuoteDmsExecutionLifecycleEvidence', 'BMS opportunity service must merge quote DMS lifecycle evidence');
assertIncludes(bmsOpportunityIntegrationService, "'execution-evidence-updated'", 'BMS opportunity service must preserve quote DMS execution evidence status');
assertIncludes(bmsOpportunityIntegrationService, 'bms.bms_quote_dms_handoff_m', 'BMS opportunity service must persist quote DMS handoff snapshots');
assertIncludes(bmsOpportunityIntegrationService, 'quote_dms_draft_created', 'BMS opportunity service must queue AI projection updates after quote DMS draft creation');
assertIncludes(bmsOpportunityIntegrationService, 'quote_dms_execution_evidence_', 'BMS opportunity service must queue AI projection updates after quote DMS evidence recording');
assertIncludes(bmsOpportunityIntegrationService, 'BMS_QUOTE_DMS_TEMPLATE_KEY', 'BMS opportunity service must use a stable quote DMS template key');

const bmsOpportunityModule = readText('apps/server/src/modules/bms/opportunity/opportunity.module.ts');
assertIncludes(bmsOpportunityModule, 'FileModule', 'BMS opportunity module must import DMS FileModule for quote draft writes');
assertIncludes(bmsOpportunityModule, 'TemplatesModule', 'BMS opportunity module must import DMS TemplatesModule for quote template evidence');
assertIncludes(bmsOpportunityModule, 'DmsBmsQuoteLifecycleModule', 'BMS opportunity module must import the DMS quote lifecycle execution boundary');

const bmsOpportunityDto = readText('apps/server/src/modules/bms/opportunity/dto/opportunity.dto.ts');
assertIncludes(bmsOpportunityDto, 'BmsQuoteDmsDocumentDraftDto', 'BMS opportunity DTOs must validate quote DMS draft requests');
assertIncludes(bmsOpportunityDto, 'BmsQuoteDmsDocumentExecutionEvidenceDto', 'BMS opportunity DTOs must validate quote DMS execution evidence requests');
assertIncludes(bmsOpportunityDto, 'BmsQuoteDmsDocumentLifecycleExecutionDto', 'BMS opportunity DTOs must validate quote DMS lifecycle execution requests');
assertIncludes(bmsOpportunityDto, 'MaxLength(1000)', 'BMS quote DMS draft memo must keep a bounded input length');

const bmsOpportunityController = readText('apps/server/src/modules/bms/opportunity/opportunity.controller.ts');
assertIncludes(bmsOpportunityController, "@Post(':id/quote-dms-document-draft')", 'BMS opportunity controller must expose quote DMS draft creation');
assertIncludes(bmsOpportunityController, 'createQuoteDmsDocumentDraft', 'BMS opportunity controller must delegate quote DMS draft creation to the service');
assertIncludes(bmsOpportunityController, "@Post(':id/quote-dms-document-execution-evidence')", 'BMS opportunity controller must expose quote DMS execution evidence recording');
assertIncludes(bmsOpportunityController, 'recordQuoteDmsDocumentExecutionEvidence', 'BMS opportunity controller must delegate quote DMS execution evidence recording to the service');
assertIncludes(bmsOpportunityController, "@Post(':id/quote-dms-document-lifecycle-execution')", 'BMS opportunity controller must expose quote DMS lifecycle artifact execution');
assertIncludes(bmsOpportunityController, 'executeQuoteDmsDocumentLifecycle', 'BMS opportunity controller must delegate quote DMS lifecycle execution to the service');

const bmsContractTypes = readText('packages/types/src/bms/contract.ts');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentDraftRequest', 'BMS contract types must expose DMS document draft request contract');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentDraft', 'BMS contract types must expose DMS document draft response contract');
assertIncludes(bmsContractTypes, "BmsContractDmsDocumentHandoffStatus = 'draft-created' | 'execution-evidence-updated' | 'replaced'", 'BMS contract types must expose DMS handoff snapshot workflow states');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentExecutionEvidenceRequest', 'BMS contract types must expose DMS execution evidence request contract');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentExecutionEvidenceResult', 'BMS contract types must expose DMS execution evidence response contract');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentHandoffSummary', 'BMS DMS document preview must expose latest handoff summaries');
assertIncludes(bmsContractTypes, 'latestHandoff: BmsContractDmsDocumentHandoffSummary | null', 'BMS DMS document preview must expose the latest handoff snapshot');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentHandoff extends BmsContractDmsDocumentHandoffSummary', 'BMS contract types must expose DMS handoff snapshot details');
assertIncludes(bmsContractTypes, 'draftPathHint: string', 'BMS DMS document preview must expose deterministic draft path hints');
assertIncludes(bmsContractTypes, 'savedDraftPath?: string', 'BMS DMS document preview must expose saved draft paths after creation');
assertIncludes(bmsContractTypes, 'savedPath: string', 'BMS DMS document draft response must expose saved DMS path');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentLifecycleStep', 'BMS contract types must expose DMS document lifecycle steps');
assertIncludes(bmsContractTypes, 'evidencePath?: string', 'BMS DMS document contracts must expose evidence paths');
assertIncludes(bmsContractTypes, 'evidenceLabel?: string', 'BMS DMS document attachments must expose evidence labels');
assertIncludes(bmsContractTypes, 'referenceStatus?: BmsQuoteSellerCiReferenceStatus', 'BMS DMS document attachments must expose CI reference verification status');
assertIncludes(bmsContractTypes, 'lifecycle: BmsContractDmsDocumentLifecycleStep[]', 'BMS DMS document preview must expose lifecycle steps');
assertIncludes(bmsContractTypes, 'lifecycleSnapshot: BmsContractDmsDocumentLifecycleStep[]', 'BMS DMS handoff snapshots must preserve lifecycle evidence');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentLifecycleExecutionRequest', 'BMS contract types must expose DMS lifecycle execution request contracts');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentLifecycleExecutionArtifact', 'BMS contract types must expose DMS lifecycle execution artifact contracts');
assertIncludes(bmsContractTypes, 'BmsContractDmsDocumentLifecycleExecutionResult extends BmsContractDmsDocumentExecutionEvidenceResult', 'BMS contract lifecycle execution result must extend DMS evidence recording result');
assertIncludes(bmsContractTypes, 'dmsExecution', 'BMS contract lifecycle execution result must expose DMS execution artifacts');
assertIncludes(bmsContractTypes, 'governance: DmsBmsContractLifecycleGovernance', 'BMS contract lifecycle execution result must expose DMS governance evidence');

const dmsBmsContractLifecycleTypes = readText('packages/types/src/dms/bms-contract-lifecycle.ts');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleExecutionRequest', 'DMS BMS contract lifecycle types must expose execution requests');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleExecutionResult', 'DMS BMS contract lifecycle types must expose execution results');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleArtifact', 'DMS BMS contract lifecycle types must expose artifact metadata');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleEvidenceStep', 'DMS BMS contract lifecycle types must expose BMS evidence step outputs');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleAttachmentFinalizationLedger', 'DMS BMS contract lifecycle types must expose attachment finalization ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleAttachmentFinalizationItem', 'DMS BMS contract lifecycle types must expose attachment finalization ledger items');
assertIncludes(dmsBmsContractLifecycleTypes, 'attachmentFinalizationLedger', 'DMS BMS contract lifecycle governance must expose attachment finalization ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleTemplateVersion', 'DMS BMS contract lifecycle types must expose template version evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleApprovalActor', 'DMS BMS contract lifecycle types must expose approval actor evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractApprovalRoutePolicy', 'DMS BMS contract lifecycle types must expose editable approval route policy settings');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractExportPolicy', 'DMS BMS contract lifecycle types must expose editable export policy settings');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleExportPolicyRecord', 'DMS BMS contract lifecycle types must expose export policy evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY', 'DMS BMS contract lifecycle types must expose a default approval route policy');
assertIncludes(dmsBmsContractLifecycleTypes, 'DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY', 'DMS BMS contract lifecycle types must expose a default export policy');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleApprovalRoute', 'DMS BMS contract lifecycle types must expose approval route evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleApprovalRouteActor', 'DMS BMS contract lifecycle types must expose approval route actor evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleApprovalRouteLedger', 'DMS BMS contract lifecycle types must expose approval route ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleApprovalRouteLedgerSyncStatus', 'DMS BMS contract lifecycle types must expose approval route ledger sync status');
assertIncludes(dmsBmsContractLifecycleTypes, 'approvalRouteLedger', 'DMS BMS contract lifecycle governance must expose approval route ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleDirectorySyncStatus', 'DMS BMS contract lifecycle types must expose directory sync status evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'directorySyncStatus', 'DMS BMS contract lifecycle approval route must expose directory sync status');
assertIncludes(dmsBmsContractLifecycleTypes, 'resolvedActors', 'DMS BMS contract lifecycle approval route must expose resolved directory actors');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleTemplateChangeReview', 'DMS BMS contract lifecycle types must expose template change review evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleTemplateChangeRequestLedger', 'DMS BMS contract lifecycle types must expose template change request ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'templateChangeRequestLedger', 'DMS BMS contract lifecycle governance must expose template change request ledger evidence');
assertIncludes(dmsBmsContractLifecycleTypes, 'DmsBmsContractLifecycleGovernance', 'DMS BMS contract lifecycle types must expose governance evidence');
assertIncludes(dmsBmsContractLifecycleTypes, "'template-version-snapshot'", 'DMS BMS contract lifecycle artifact kinds must include template version snapshots');
assertIncludes(dmsBmsContractLifecycleTypes, "'template-change-review-record'", 'DMS BMS contract lifecycle artifact kinds must include template change review records');
assertIncludes(dmsBmsContractLifecycleTypes, "'template-change-request-ledger'", 'DMS BMS contract lifecycle artifact kinds must include template change request ledgers');
assertIncludes(dmsBmsContractLifecycleTypes, "'attachment-finalization-ledger'", 'DMS BMS contract lifecycle artifact kinds must include attachment finalization ledgers');
assertIncludes(dmsBmsContractLifecycleTypes, "'approval-route-record'", 'DMS BMS contract lifecycle artifact kinds must include approval route records');
assertIncludes(dmsBmsContractLifecycleTypes, "'approval-workflow-record'", 'DMS BMS contract lifecycle artifact kinds must include approval workflow records');
assertIncludes(dmsBmsContractLifecycleTypes, "'approval-route-ledger'", 'DMS BMS contract lifecycle artifact kinds must include approval route ledger records');
assertIncludes(dmsBmsContractLifecycleTypes, "'word-export'", 'DMS BMS contract lifecycle types must include Word export execution steps');
assertIncludes(dmsBmsContractLifecycleTypes, "'pdf-export'", 'DMS BMS contract lifecycle types must include PDF export execution steps');
assertIncludes(dmsBmsContractLifecycleTypes, "'approval'", 'DMS BMS contract lifecycle types must include approval execution steps');

const dmsBmsQuoteLifecycleTypes = readText('packages/types/src/dms/bms-quote-lifecycle.ts');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleExecutionRequest', 'DMS BMS quote lifecycle types must expose execution requests');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleExecutionResult', 'DMS BMS quote lifecycle types must expose execution results');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleArtifact', 'DMS BMS quote lifecycle types must expose artifact metadata');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleEvidenceStep', 'DMS BMS quote lifecycle types must expose BMS evidence step outputs');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleTemplateVersion', 'DMS BMS quote lifecycle types must expose template version evidence');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'DmsBmsQuoteLifecycleGovernance', 'DMS BMS quote lifecycle types must expose governance evidence');
assertIncludes(dmsBmsQuoteLifecycleTypes, 'templateReviewPath', 'DMS BMS quote lifecycle governance must preserve template review evidence');
assertIncludes(dmsBmsQuoteLifecycleTypes, "'template-version-snapshot'", 'DMS BMS quote lifecycle artifact kinds must include template version snapshots');
assertIncludes(dmsBmsQuoteLifecycleTypes, "'template-review-record'", 'DMS BMS quote lifecycle artifact kinds must include template review records');
assertIncludes(dmsBmsQuoteLifecycleTypes, "'word-export'", 'DMS BMS quote lifecycle types must include Word export execution steps');
assertIncludes(dmsBmsQuoteLifecycleTypes, "'pdf-export'", 'DMS BMS quote lifecycle types must include PDF export execution steps');

const dmsTypesIndex = readText('packages/types/src/dms/index.ts');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleExecutionRequest', 'DMS type index must export BMS contract lifecycle execution requests');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleExecutionResult', 'DMS type index must export BMS contract lifecycle execution results');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleArtifact', 'DMS type index must export BMS contract lifecycle artifacts');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleEvidenceStep', 'DMS type index must export BMS contract lifecycle evidence steps');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleGovernance', 'DMS type index must export BMS contract lifecycle governance evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleAttachmentFinalizationLedger', 'DMS type index must export BMS contract lifecycle attachment finalization ledger evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleAttachmentFinalizationStatus', 'DMS type index must export BMS contract lifecycle attachment finalization status');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleApprovalRoute', 'DMS type index must export BMS contract lifecycle approval route evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleApprovalRouteActor', 'DMS type index must export BMS contract lifecycle approval route actor evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleApprovalRouteLedger', 'DMS type index must export BMS contract lifecycle approval route ledger evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleApprovalRouteLedgerSyncStatus', 'DMS type index must export BMS contract lifecycle approval route ledger sync status');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleDirectorySyncStatus', 'DMS type index must export BMS contract lifecycle directory sync status evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractApprovalRoutePolicy', 'DMS type index must export editable BMS contract approval route policies');
assertIncludes(dmsTypesIndex, 'DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY', 'DMS type index must export the default BMS contract approval route policy');
assertIncludes(dmsTypesIndex, 'DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY', 'DMS type index must export the default BMS contract export policy');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleTemplateChangeReview', 'DMS type index must export BMS contract lifecycle template change review evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsContractLifecycleTemplateChangeRequestLedger', 'DMS type index must export BMS contract lifecycle template change request ledger evidence');
assertIncludes(dmsTypesIndex, 'DmsBmsQuoteLifecycleExecutionRequest', 'DMS type index must export BMS quote lifecycle execution requests');
assertIncludes(dmsTypesIndex, 'DmsBmsQuoteLifecycleExecutionResult', 'DMS type index must export BMS quote lifecycle execution results');
assertIncludes(dmsTypesIndex, 'DmsBmsQuoteLifecycleArtifact', 'DMS type index must export BMS quote lifecycle artifacts');
assertIncludes(dmsTypesIndex, 'DmsBmsQuoteLifecycleEvidenceStep', 'DMS type index must export BMS quote lifecycle evidence steps');
assertIncludes(dmsTypesIndex, 'DmsBmsQuoteLifecycleGovernance', 'DMS type index must export BMS quote lifecycle governance evidence');

const bmsTypesIndex = readText('packages/types/src/bms/index.ts');
assertIncludes(bmsTypesIndex, 'BmsCustomerAiIndexBackfillRequest', 'BMS type index must export customer/activity AI index backfill request contract');
assertIncludes(bmsTypesIndex, 'BmsCustomerAiIndexBackfillResponse', 'BMS type index must export customer/activity AI index backfill response contract');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentDraft', 'BMS type index must export DMS document draft contracts');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentExecutionEvidenceResult', 'BMS type index must export DMS execution evidence contracts');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentLifecycleExecutionRequest', 'BMS type index must export DMS lifecycle execution request contracts');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentLifecycleExecutionResult', 'BMS type index must export DMS lifecycle execution result contracts');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentHandoff', 'BMS type index must export DMS handoff snapshot contracts');
assertIncludes(bmsTypesIndex, 'BmsContractDmsDocumentLifecycleStep', 'BMS type index must export DMS document lifecycle contracts');
assertIncludes(bmsTypesIndex, 'BmsQuoteDmsDocumentExecutionEvidenceRequest', 'BMS type index must export quote DMS execution evidence request contracts');
assertIncludes(bmsTypesIndex, 'BmsQuoteDmsDocumentLifecycleStep', 'BMS type index must export quote DMS lifecycle contracts');
assertIncludes(bmsTypesIndex, 'BmsQuoteDmsDocumentLifecycleExecutionRequest', 'BMS type index must export quote DMS lifecycle execution request contracts');
assertIncludes(bmsTypesIndex, 'BmsQuoteDmsDocumentLifecycleExecutionResult', 'BMS type index must export quote DMS lifecycle execution result contracts');
assertIncludes(bmsTypesIndex, 'BmsBusinessPlanPerformanceSummary', 'BMS type index must export business plan performance contracts');
assertIncludes(bmsTypesIndex, 'BmsBusinessPlanCarryForwardRequest', 'BMS type index must export business plan carry-forward contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanInternalInputStatus', 'BMS type index must export internal cost input status contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanInternalMonthlyWorkflowResult', 'BMS type index must export internal cost workflow result contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAmsExternalInputStatus', 'BMS type index must export AMS external input status contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAmsExternalMonthlyWorkflowResult', 'BMS type index must export AMS external workflow result contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAccountingPaymentExecutionEvidenceRequest', 'BMS type index must export accounting/payment execution evidence request contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAccountingPaymentExecutionEvidenceResult', 'BMS type index must export accounting/payment execution evidence result contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAccountingPaymentExecutionRequest', 'BMS type index must export accounting/payment execution request contracts');
assertIncludes(bmsTypesIndex, 'BmsCostPlanAccountingPaymentExecutionResult', 'BMS type index must export accounting/payment execution result contracts');
assertIncludes(bmsTypesIndex, 'BmsReportsConfirmRequest', 'BMS type index must export report confirmation request contracts');
assertIncludes(bmsTypesIndex, 'BmsReportsConfirmationResult', 'BMS type index must export report confirmation result contracts');

const bmsReportsTypes = readText('packages/types/src/bms/reports.ts');
assertIncludes(bmsReportsTypes, "BmsReportsConfirmationStatus = 'confirmed' | 'reopened'", 'BMS reports types must expose confirmation workflow states');
assertIncludes(bmsReportsTypes, 'BmsReportsConfirmRequest extends BmsReportsPreviewQuery', 'BMS reports types must expose report confirmation request bodies');
assertIncludes(bmsReportsTypes, 'latestConfirmation: BmsReportsConfirmationSummary | null', 'BMS reports preview summary must expose the active confirmation snapshot');
assertIncludes(bmsReportsTypes, 'summarySnapshot: Omit<BmsReportsPreviewSummary', 'BMS reports confirmation must carry the confirmed summary snapshot');
assertIncludes(bmsReportsTypes, 'BmsReportsConfirmationResult', 'BMS reports types must expose confirmation workflow results');

const bmsBusinessPlanTypes = readText('packages/types/src/bms/business-plan.ts');
assertIncludes(bmsBusinessPlanTypes, "'confirmed-plan' | 'pipeline' | 'contract' | 'confirmed-cost' | 'manual-actual' | 'mixed'", 'BMS business plan performance must expose confirmed-plan, confirmed-cost, and manual-actual row sources');
assertIncludes(bmsBusinessPlanTypes, 'confirmedPlanCode?: string', 'BMS business plan performance summary must expose confirmed plan code');
assertIncludes(bmsBusinessPlanTypes, 'confirmedPlanName?: string', 'BMS business plan performance summary must expose confirmed plan name');
assertIncludes(bmsBusinessPlanTypes, 'costBasisLabel: string', 'BMS business plan performance summary must expose the cost basis label');
assertIncludes(bmsBusinessPlanTypes, 'confirmedCostInputCount: number', 'BMS business plan performance summary must count confirmed cost inputs');
assertIncludes(bmsBusinessPlanTypes, 'directActualInputCount: number', 'BMS business plan performance summary must count direct actual inputs');
assertIncludes(bmsBusinessPlanTypes, 'BmsBusinessPlanPerformanceActualInputRequest', 'BMS business plan performance types must expose direct actual input requests');
assertIncludes(bmsBusinessPlanTypes, 'amsExternalCostAdjustedWbsCount: number', 'BMS business plan performance summary must expose AMS external duplicate WBS adjustments');
assertIncludes(bmsBusinessPlanTypes, 'amsExternalCostAdjustedActualAmountTotal: number', 'BMS business plan performance summary must expose excluded contract external actual costs');
assertIncludes(bmsBusinessPlanTypes, 'BmsBusinessPlanCarryForwardRequest', 'BMS business plan types must expose previous-year carry-forward requests');
assertIncludes(bmsBusinessPlanTypes, 'sourceBaseYear?: number', 'BMS business plan carry-forward requests must identify the source base year');

const dmsFileModule = readText('apps/server/src/modules/dms/file/file.module.ts');
assertIncludes(dmsFileModule, 'exports: [FileCrudService]', 'DMS FileModule must export FileCrudService for controlled BMS draft handoff');

const dmsTemplateTypeContracts = readText('packages/types/src/dms/template.ts');
assertIncludes(dmsTemplateTypeContracts, "TemplateReviewStatus = 'pending' | 'confirmed'", 'DMS template types must expose review confirmation status');
assertIncludes(dmsTemplateTypeContracts, 'TemplateReviewConfirmation', 'DMS template types must expose review confirmation metadata');
assertIncludes(dmsTemplateTypeContracts, 'reviewConfirmation?: TemplateReviewConfirmation', 'DMS templates must carry review confirmation metadata');

assertIncludes(dmsTypesIndex, 'TemplateReviewConfirmation', 'DMS type index must export template review confirmation metadata');

const dmsTemplateService = readText('apps/server/src/modules/dms/templates/template.service.ts');
assertIncludes(dmsTemplateService, "id: 'bms-contract-v1'", 'DMS default templates must include the BMS contract template key');
assertIncludes(dmsTemplateService, 'BMS 계약서 기본 템플릿', 'DMS default templates must include a BMS contract document template');
assertIncludes(dmsTemplateService, '{{contractCode}}', 'DMS BMS contract template must expose contract variables');
assertIncludes(dmsTemplateService, "id: 'bms-quote-v1'", 'DMS default templates must include the BMS quote template key');
assertIncludes(dmsTemplateService, 'BMS 견적서 기본 템플릿', 'DMS default templates must include a BMS quote document template');
assertIncludes(dmsTemplateService, '{{quoteNumber}}', 'DMS BMS quote template must expose quote variables');
assertIncludes(dmsTemplateService, "taskKey: 'bms-quote-document'", 'DMS BMS quote template must have a stable generation task key');
assertIncludes(dmsTemplateService, 'normalizeTemplateReviewConfirmation', 'DMS template service must normalize template review confirmation metadata');
assertIncludes(dmsTemplateService, 'async confirmReview', 'DMS template service must expose a review confirmation mutation');
assertIncludes(dmsTemplateService, "lastActivity: 'dms.templates.review-confirm'", 'DMS template review confirmation must leave a stable activity marker');
assertIncludes(dmsTemplateService, "source: 'dms-settings'", 'DMS template review confirmation must identify the settings UI source');

const dmsTemplateMetadataTypes = readText('apps/server/src/modules/dms/templates/template.types.ts');
assertIncludes(dmsTemplateMetadataTypes, 'TemplateReviewConfirmation', 'DMS template metadata record must persist review confirmation metadata');

const dmsTemplatesController = readText('apps/server/src/modules/dms/templates/templates.controller.ts');
assertIncludes(dmsTemplatesController, "@Post(':id/review-confirmation')", 'DMS templates controller must expose review confirmation');
assertIncludes(dmsTemplatesController, 'templateService.confirmReview', 'DMS templates controller must delegate review confirmation to the service');

const dmsTemplateReviewRoute = readText('apps/web/dms/src/app/api/templates/[id]/review-confirmation/route.ts');
assertIncludes(dmsTemplateReviewRoute, '/review-confirmation', 'DMS template review proxy must forward review confirmation requests');
assertIncludes(dmsTemplateReviewRoute, "method: 'POST'", 'DMS template review proxy must use POST');

const dmsTemplateApi = readText('apps/web/dms/src/lib/api/templateApi.ts');
assertIncludes(dmsTemplateApi, 'confirmReview', 'DMS template API client must expose review confirmation');
assertIncludes(dmsTemplateApi, '/review-confirmation', 'DMS template API client must call the review confirmation proxy');

const dmsSettingsTemplateSection = readText('apps/web/dms/src/components/pages/settings/_components/TemplateSection.tsx');
assertIncludes(dmsSettingsTemplateSection, "template.id === 'bms-quote-v1'", 'DMS settings template list must target the BMS quote template for review confirmation');
assertIncludes(dmsSettingsTemplateSection, "template.generation?.taskKey === 'bms-quote-document'", 'DMS settings template list must recognize BMS quote template generation metadata');
assertIncludes(dmsSettingsTemplateSection, 'reviewConfirmation?.status', 'DMS settings template list must render template review confirmation state');
assertIncludes(dmsSettingsTemplateSection, '검토 확정', 'DMS settings template list must expose a review confirmation action');

const dmsSettingsPage = readText('apps/web/dms/src/components/pages/settings/SettingsPage.tsx');
assertIncludes(dmsSettingsPage, 'handleTemplateReviewConfirm', 'DMS settings page must wire the template review confirmation action');
assertIncludes(dmsSettingsPage, 'templateApi.confirmReview', 'DMS settings page must call the template review confirmation API');
assertIncludes(dmsSettingsPage, 'onUpdateSettings={updateSettings}', 'DMS settings page must pass settings mutation into custom management slots');

const dmsSettingsApi = readText('apps/web/dms/src/lib/api/settingsApi.ts');
assertIncludes(dmsSettingsApi, 'DmsBmsContractApprovalRoutePolicy', 'DMS settings API client must type the BMS contract approval route policy');
assertIncludes(dmsSettingsApi, 'DmsBmsContractExportPolicy', 'DMS settings API client must type the BMS contract export policy');
assertIncludes(dmsSettingsApi, 'bmsContractApprovalRoute', 'DMS settings API client must expose BMS contract approval route settings');
assertIncludes(dmsSettingsApi, 'bmsContractExportPolicy', 'DMS settings API client must expose BMS contract export settings');

const dmsSettingsPageConfig = readText('apps/web/dms/src/components/pages/settings/_config/settingsPageConfig.ts');
assertIncludes(dmsSettingsPageConfig, 'bmsContractApprovalRoute', 'DMS settings config must register the BMS contract approval route section');
assertIncludes(dmsSettingsPageConfig, 'BMS 계약 결재선', 'DMS settings navigation must expose the BMS contract approval route section');
assertIncludes(dmsSettingsPageConfig, "'approval-route-policy'", 'DMS settings config must register the approval route policy custom slot');
assertIncludes(dmsSettingsPageConfig, 'bmsContractExportPolicy', 'DMS settings config must register the BMS contract export policy section');
assertIncludes(dmsSettingsPageConfig, 'BMS 계약 산출 정책', 'DMS settings navigation must expose the BMS contract export policy section');
assertIncludes(dmsSettingsPageConfig, "'contract-export-policy'", 'DMS settings config must register the contract export policy custom slot');

const dmsSettingsCustomSlot = readText('apps/web/dms/src/components/pages/settings/_components/SettingsCustomSlot.tsx');
assertIncludes(dmsSettingsCustomSlot, 'ApprovalRoutePolicySection', 'DMS settings custom slots must render the approval route policy section');
assertIncludes(dmsSettingsCustomSlot, "slotKey === 'approval-route-policy'", 'DMS settings custom slots must dispatch the approval route policy slot');
assertIncludes(dmsSettingsCustomSlot, 'config?.system?.bmsContractApprovalRoute', 'DMS settings custom slot must read the persisted approval route policy');
assertIncludes(dmsSettingsCustomSlot, 'ContractExportPolicySection', 'DMS settings custom slots must render the export policy section');
assertIncludes(dmsSettingsCustomSlot, "slotKey === 'contract-export-policy'", 'DMS settings custom slots must dispatch the export policy slot');
assertIncludes(dmsSettingsCustomSlot, 'config?.system?.bmsContractExportPolicy', 'DMS settings custom slot must read the persisted export policy');

const dmsApprovalRoutePolicySection = readText('apps/web/dms/src/components/pages/settings/_components/ApprovalRoutePolicySection.tsx');
assertIncludes(dmsApprovalRoutePolicySection, 'DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY', 'DMS approval route UI must use the shared default approval policy');
assertIncludes(dmsApprovalRoutePolicySection, 'bmsContractApprovalRoute', 'DMS approval route UI must save the BMS contract approval route policy');
assertIncludes(dmsApprovalRoutePolicySection, 'requiredRoles', 'DMS approval route UI must edit required approval roles');
assertIncludes(dmsApprovalRoutePolicySection, 'onUpdateSettings', 'DMS approval route UI must persist through the settings API');
assertIncludes(dmsApprovalRoutePolicySection, '역할 추가', 'DMS approval route UI must expose role editing');

const dmsContractExportPolicySection = readText('apps/web/dms/src/components/pages/settings/_components/ContractExportPolicySection.tsx');
assertIncludes(dmsContractExportPolicySection, 'DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY', 'DMS export policy UI must use the shared default export policy');
assertIncludes(dmsContractExportPolicySection, 'bmsContractExportPolicy', 'DMS export policy UI must save the BMS contract export policy');
assertIncludes(dmsContractExportPolicySection, 'markdownRecordRootPath', 'DMS export policy UI must edit markdown record roots');
assertIncludes(dmsContractExportPolicySection, 'storageArtifactRootPath', 'DMS export policy UI must edit storage artifact roots');
assertIncludes(dmsContractExportPolicySection, 'onUpdateSettings', 'DMS export policy UI must persist through the settings API');

const dmsConfigService = readText('apps/server/src/modules/dms/runtime/dms-config.service.ts');
assertIncludes(dmsConfigService, 'DmsBmsContractApprovalRoutePolicy', 'DMS config service must type BMS contract approval route settings');
assertIncludes(dmsConfigService, 'DmsBmsContractExportPolicy', 'DMS config service must type BMS contract export settings');
assertIncludes(dmsConfigService, 'bmsContractApprovalRoute: DmsBmsContractApprovalRoutePolicy', 'DMS config must expose BMS contract approval route policy');
assertIncludes(dmsConfigService, 'bmsContractExportPolicy: DmsBmsContractExportPolicy', 'DMS config must expose BMS contract export policy');
assertIncludes(dmsConfigService, 'DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY', 'DMS config defaults must include the shared BMS contract approval route policy');
assertIncludes(dmsConfigService, 'DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY', 'DMS config defaults must include the shared BMS contract export policy');

const dmsBmsContractLifecycleModule = readText('apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.module.ts');
assertIncludes(dmsBmsContractLifecycleModule, 'DmsBmsContractLifecycleService', 'DMS BMS contract lifecycle module must provide the lifecycle execution service');
assertIncludes(dmsBmsContractLifecycleModule, 'DMS_BMS_CONTRACT_LIFECYCLE_STORAGE', 'DMS BMS contract lifecycle module must bind the storage boundary');
assertIncludes(dmsBmsContractLifecycleModule, 'storageAdapterService', 'DMS BMS contract lifecycle module must use the DMS storage adapter boundary');
assertIncludes(dmsBmsContractLifecycleModule, 'TemplatesModule', 'DMS BMS contract lifecycle module must validate the active BMS contract template');
assertIncludes(dmsBmsContractLifecycleModule, 'DatabaseModule', 'DMS BMS contract lifecycle module must use the common user/org directory');

const dmsBmsContractLifecycleController = readText('apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.controller.ts');
assertIncludes(dmsBmsContractLifecycleController, "@Controller('dms/bms-contract-lifecycle')", 'DMS BMS contract lifecycle controller must expose the DMS-owned route namespace');
assertIncludes(dmsBmsContractLifecycleController, "@Post('executions')", 'DMS BMS contract lifecycle controller must expose execution creation');
assertIncludes(dmsBmsContractLifecycleController, "RequireDmsFeature('canWriteDocuments')", 'DMS BMS contract lifecycle controller must require DMS write capability');
assertIncludes(dmsBmsContractLifecycleController, 'DmsBmsContractLifecycleExecutionDto', 'DMS BMS contract lifecycle controller must validate execution requests');

const dmsBmsContractLifecycleService = readText('apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.ts');
assertIncludes(dmsBmsContractLifecycleService, 'DMS_BMS_CONTRACT_LIFECYCLE_STORAGE', 'DMS BMS contract lifecycle service must expose an injectable storage boundary');
assertIncludes(dmsBmsContractLifecycleService, 'renderDocxTemplate', 'DMS BMS contract lifecycle service must render selected DOCX template binaries');
assertIncludes(dmsBmsContractLifecycleService, 'renderPdfArtifact', 'DMS BMS contract lifecycle service must render PDF artifacts');
assertIncludes(dmsBmsContractLifecycleService, 'loadActiveTemplate', 'DMS BMS contract lifecycle service must validate and load active DMS templates');
assertIncludes(dmsBmsContractLifecycleService, 'toTemplateVersionSnapshot', 'DMS BMS contract lifecycle service must capture template version evidence');
assertIncludes(dmsBmsContractLifecycleService, 'getApprovalRoutePolicy', 'DMS BMS contract lifecycle service must read the editable approval route policy');
assertIncludes(dmsBmsContractLifecycleService, 'getExportPolicy', 'DMS BMS contract lifecycle service must read the editable export policy');
assertIncludes(dmsBmsContractLifecycleService, 'configService.getConfig().bmsContractApprovalRoute', 'DMS BMS contract lifecycle service must read approval route policy from DMS settings');
assertIncludes(dmsBmsContractLifecycleService, 'configService.getConfig().bmsContractExportPolicy', 'DMS BMS contract lifecycle service must read export policy from DMS settings');
assertIncludes(dmsBmsContractLifecycleService, 'approvalRoutePolicy.requiredRoles', 'DMS BMS contract lifecycle service must build actors from configured approval roles');
assertIncludes(dmsBmsContractLifecycleService, 'toExportPolicyRecord', 'DMS BMS contract lifecycle service must resolve organization-scoped export paths');
assertNotIncludes(dmsBmsContractLifecycleService, 'const DMS_BMS_CONTRACT_APPROVAL_ROUTE', 'DMS BMS contract lifecycle service must not use a hardcoded approval route constant');
assertIncludes(dmsBmsContractLifecycleService, 'toApprovalRoute', 'DMS BMS contract lifecycle service must capture approval route evidence');
assertIncludes(dmsBmsContractLifecycleService, 'toApprovalRouteLedger', 'DMS BMS contract lifecycle service must capture approval route ledger sync evidence');
assertIncludes(dmsBmsContractLifecycleService, 'loadApprovalDirectoryUser', 'DMS BMS contract lifecycle service must sync approval actors from the common user/org directory');
assertIncludes(dmsBmsContractLifecycleService, 'toApprovalRouteActors', 'DMS BMS contract lifecycle service must return resolved approval route actors');
assertIncludes(dmsBmsContractLifecycleService, 'directorySyncStatus', 'DMS BMS contract lifecycle service must expose approval directory sync status');
assertIncludes(dmsBmsContractLifecycleService, 'common.cm_user_m + common.cm_user_org_r + common.cm_organization_m', 'DMS BMS contract lifecycle service must label the common user/org directory source');
assertIncludes(dmsBmsContractLifecycleService, 'toTemplateChangeReview', 'DMS BMS contract lifecycle service must capture template change review evidence');
assertIncludes(dmsBmsContractLifecycleService, 'toTemplateChangeRequestLedger', 'DMS BMS contract lifecycle service must capture template change request ledger evidence');
assertIncludes(dmsBmsContractLifecycleService, 'toAttachmentFinalizationLedger', 'DMS BMS contract lifecycle service must capture attachment finalization ledger evidence');
assertIncludes(dmsBmsContractLifecycleService, 'renderTemplateVersionRecord', 'DMS BMS contract lifecycle service must write template version evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderExportPolicyRecord', 'DMS BMS contract lifecycle service must write export policy evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderTemplateChangeReviewRecord', 'DMS BMS contract lifecycle service must write template change review evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderTemplateChangeRequestLedgerRecord', 'DMS BMS contract lifecycle service must write template change request ledger evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderAttachmentFinalizationLedgerRecord', 'DMS BMS contract lifecycle service must write attachment finalization ledger records');
assertIncludes(dmsBmsContractLifecycleService, 'renderApprovalRouteRecord', 'DMS BMS contract lifecycle service must write approval route evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderApprovalWorkflowRecord', 'DMS BMS contract lifecycle service must write approval workflow evidence records');
assertIncludes(dmsBmsContractLifecycleService, 'renderApprovalRouteLedgerRecord', 'DMS BMS contract lifecycle service must write approval route ledger sync records');
assertIncludes(dmsBmsContractLifecycleService, 'templateChangeReview', 'DMS BMS contract lifecycle service must return template change governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'exportPolicy', 'DMS BMS contract lifecycle service must return export policy governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'templateChangeRequestLedger', 'DMS BMS contract lifecycle service must return template change request ledger governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'attachmentFinalizationLedger', 'DMS BMS contract lifecycle service must return attachment finalization governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'approvalRoute', 'DMS BMS contract lifecycle service must return approval route governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'approvalRouteLedger', 'DMS BMS contract lifecycle service must return approval route ledger governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'approvalActors', 'DMS BMS contract lifecycle service must return multi-approver governance evidence');
assertIncludes(dmsBmsContractLifecycleService, 'storage.upload', 'DMS BMS contract lifecycle service must upload binary artifacts to DMS storage');
assertIncludes(dmsBmsContractLifecycleService, "'template-review'", 'DMS BMS contract lifecycle service must execute template review evidence');
assertIncludes(dmsBmsContractLifecycleService, "'attachment-confirmation'", 'DMS BMS contract lifecycle service must execute attachment confirmation evidence');
assertIncludes(dmsBmsContractLifecycleService, "'word-export'", 'DMS BMS contract lifecycle service must execute Word export evidence');
assertIncludes(dmsBmsContractLifecycleService, "'pdf-export'", 'DMS BMS contract lifecycle service must execute PDF export evidence');
assertIncludes(dmsBmsContractLifecycleService, "'approval'", 'DMS BMS contract lifecycle service must execute approval evidence');

const dmsBmsContractLifecycleServiceSpec = readText('apps/server/src/modules/dms/bms-contract-lifecycle/bms-contract-lifecycle.service.spec.ts');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'creates BMS contract lifecycle artifacts and returns BMS evidence steps', 'DMS BMS contract lifecycle spec must cover artifact execution');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'export-policy.md', 'DMS BMS contract lifecycle spec must cover export policy evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'template-version.md', 'DMS BMS contract lifecycle spec must cover template version evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'template-change-review.md', 'DMS BMS contract lifecycle spec must cover template change review evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'template-change-request-ledger.md', 'DMS BMS contract lifecycle spec must cover template change request ledger evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'attachment-finalization-ledger.md', 'DMS BMS contract lifecycle spec must cover attachment finalization ledger evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'approval-route.md', 'DMS BMS contract lifecycle spec must cover approval route evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'approval-workflow.md', 'DMS BMS contract lifecycle spec must cover approval workflow evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'approval-route-ledger.md', 'DMS BMS contract lifecycle spec must cover approval route ledger sync evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.templateVersion', 'DMS BMS contract lifecycle spec must assert governance template evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.exportPolicy', 'DMS BMS contract lifecycle spec must assert governance export policy evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.approvalRoute', 'DMS BMS contract lifecycle spec must assert governance approval route evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.approvalRouteLedger', 'DMS BMS contract lifecycle spec must assert governance approval route ledger evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'uses DMS settings approval route policy when building governance evidence', 'DMS BMS contract lifecycle spec must cover editable approval route policy settings');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'enterprise-contract-route', 'DMS BMS contract lifecycle spec must assert a configured approval route policy');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'uses DMS settings export policy when resolving organization-scoped artifact paths', 'DMS BMS contract lifecycle spec must cover editable export policy settings');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'sales-ops-contract-export', 'DMS BMS contract lifecycle spec must assert a configured export policy');
assertIncludes(dmsBmsContractLifecycleServiceSpec, "directorySyncStatus: 'synced'", 'DMS BMS contract lifecycle spec must assert synced common directory route evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, "organizationCode: 'SALES-OPS'", 'DMS BMS contract lifecycle spec must assert resolved organization directory evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.templateChangeReview', 'DMS BMS contract lifecycle spec must assert governance template change review evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.templateChangeRequestLedger', 'DMS BMS contract lifecycle spec must assert governance template change request ledger evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.attachmentFinalizationLedger', 'DMS BMS contract lifecycle spec must assert governance attachment finalization ledger evidence');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'result.governance.approvalActors', 'DMS BMS contract lifecycle spec must assert governance approval actors');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'rejects blocked attachments before artifact creation', 'DMS BMS contract lifecycle spec must cover blocked attachment guards');
assertIncludes(dmsBmsContractLifecycleServiceSpec, 'rejects inactive BMS contract templates', 'DMS BMS contract lifecycle spec must cover inactive template guards');

const dmsBmsQuoteLifecycleModule = readText('apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.module.ts');
assertIncludes(dmsBmsQuoteLifecycleModule, 'DmsBmsQuoteLifecycleService', 'DMS BMS quote lifecycle module must provide the lifecycle execution service');
assertIncludes(dmsBmsQuoteLifecycleModule, 'DMS_BMS_QUOTE_LIFECYCLE_STORAGE', 'DMS BMS quote lifecycle module must bind the storage boundary');
assertIncludes(dmsBmsQuoteLifecycleModule, 'storageAdapterService', 'DMS BMS quote lifecycle module must use the DMS storage adapter boundary');
assertIncludes(dmsBmsQuoteLifecycleModule, 'TemplatesModule', 'DMS BMS quote lifecycle module must validate the active BMS quote template');

const dmsBmsQuoteLifecycleController = readText('apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.controller.ts');
assertIncludes(dmsBmsQuoteLifecycleController, "@Controller('dms/bms-quote-lifecycle')", 'DMS BMS quote lifecycle controller must expose the DMS-owned route namespace');
assertIncludes(dmsBmsQuoteLifecycleController, "@Post('executions')", 'DMS BMS quote lifecycle controller must expose execution creation');
assertIncludes(dmsBmsQuoteLifecycleController, "RequireDmsFeature('canWriteDocuments')", 'DMS BMS quote lifecycle controller must require DMS write capability');
assertIncludes(dmsBmsQuoteLifecycleController, 'DmsBmsQuoteLifecycleExecutionDto', 'DMS BMS quote lifecycle controller must validate execution requests');

const dmsBmsQuoteLifecycleService = readText('apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.ts');
assertIncludes(dmsBmsQuoteLifecycleService, 'DMS_BMS_QUOTE_LIFECYCLE_STORAGE', 'DMS BMS quote lifecycle service must expose an injectable storage boundary');
assertIncludes(dmsBmsQuoteLifecycleService, 'renderDocxTemplate', 'DMS BMS quote lifecycle service must render selected DOCX template binaries');
assertIncludes(dmsBmsQuoteLifecycleService, 'renderPdfArtifact', 'DMS BMS quote lifecycle service must render PDF artifacts');
assertIncludes(dmsBmsQuoteLifecycleService, 'loadActiveTemplate', 'DMS BMS quote lifecycle service must validate and load active DMS templates');
assertIncludes(dmsBmsQuoteLifecycleService, 'toTemplateVersionSnapshot', 'DMS BMS quote lifecycle service must capture template version evidence');
assertIncludes(dmsBmsQuoteLifecycleService, 'renderTemplateVersionRecord', 'DMS BMS quote lifecycle service must write template version evidence records');
assertIncludes(dmsBmsQuoteLifecycleService, 'renderTemplateReviewRecord', 'DMS BMS quote lifecycle service must write template review evidence records');
assertIncludes(dmsBmsQuoteLifecycleService, 'storage.upload', 'DMS BMS quote lifecycle service must upload binary artifacts to DMS storage');
assertIncludes(dmsBmsQuoteLifecycleService, "'template-review'", 'DMS BMS quote lifecycle service must execute template review evidence');
assertIncludes(dmsBmsQuoteLifecycleService, "'word-export'", 'DMS BMS quote lifecycle service must execute Word export evidence');
assertIncludes(dmsBmsQuoteLifecycleService, "'pdf-export'", 'DMS BMS quote lifecycle service must execute PDF export evidence');

const dmsDocxTemplateRenderer = readText('apps/server/src/modules/dms/templates/docx-template-renderer.ts');
assertIncludes(dmsDocxTemplateRenderer, "JSZip.loadAsync", 'DMS DOCX template renderer must operate on real DOCX ZIP binaries');
assertIncludes(dmsDocxTemplateRenderer, 'REQUIRED_DOCX_ENTRIES', 'DMS DOCX template renderer must validate required OOXML entries');
assertIncludes(dmsDocxTemplateRenderer, "'word/document.xml'", 'DMS DOCX template renderer must render the main OOXML document part');
assertIncludes(dmsDocxTemplateRenderer, 'zip.generateAsync(', 'DMS DOCX template renderer must generate a downloadable DOCX binary');
assertIncludes(dmsDocxTemplateRenderer, "type: 'nodebuffer'", 'DMS DOCX template renderer must return a Node Buffer');

const dmsBmsQuoteLifecycleServiceSpec = readText('apps/server/src/modules/dms/bms-quote-lifecycle/bms-quote-lifecycle.service.spec.ts');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'creates BMS quote lifecycle artifacts and returns BMS evidence steps', 'DMS BMS quote lifecycle spec must cover artifact execution');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'template-version.md', 'DMS BMS quote lifecycle spec must cover template version evidence');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'template-review.md', 'DMS BMS quote lifecycle spec must cover template review evidence');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'result.governance.templateVersion', 'DMS BMS quote lifecycle spec must assert governance template evidence');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'rejects blocked quote lifecycle steps before artifact creation', 'DMS BMS quote lifecycle spec must cover blocked lifecycle guards');
assertIncludes(dmsBmsQuoteLifecycleServiceSpec, 'rejects inactive BMS quote templates', 'DMS BMS quote lifecycle spec must cover inactive template guards');

const dmsModule = readText('apps/server/src/modules/dms/dms.module.ts');
assertIncludes(dmsModule, 'DmsBmsContractLifecycleModule', 'DMS root module must expose BMS contract lifecycle execution');
assertIncludes(dmsModule, 'DmsBmsQuoteLifecycleModule', 'DMS root module must expose BMS quote lifecycle execution');

const bmsContractModule = readText('apps/server/src/modules/bms/contract/contract.module.ts');
assertIncludes(bmsContractModule, 'TemplatesModule', 'BMS contract module must import DMS TemplatesModule for template evidence');
assertIncludes(bmsContractModule, 'DmsBmsContractLifecycleModule', 'BMS contract module must import the DMS lifecycle execution boundary');

const bmsContractDto = readText('apps/server/src/modules/bms/contract/dto/contract.dto.ts');
assertIncludes(bmsContractDto, 'BmsContractDmsDocumentDraftDto', 'BMS contract DTOs must validate DMS draft requests');
assertIncludes(bmsContractDto, 'MaxLength(1000)', 'BMS DMS draft memo must keep a bounded input length');
assertIncludes(bmsContractDto, 'BmsContractDmsDocumentExecutionEvidenceDto', 'BMS contract DTOs must validate DMS execution evidence requests');
assertIncludes(bmsContractDto, 'BMS_CONTRACT_DMS_EXECUTION_STEP_KEYS', 'BMS contract DTOs must restrict execution evidence to DMS-owned lifecycle steps');
assertIncludes(bmsContractDto, 'BmsContractDmsDocumentLifecycleExecutionDto', 'BMS contract DTOs must validate DMS lifecycle execution requests');

const bmsContractController = readText('apps/server/src/modules/bms/contract/contract.controller.ts');
assertIncludes(bmsContractController, "@Post(':id/dms-document-draft')", 'BMS contract controller must expose DMS document draft creation');
assertIncludes(bmsContractController, 'createDmsDocumentDraft', 'BMS contract controller must delegate DMS draft creation to the service');
assertIncludes(bmsContractController, "@Post(':id/dms-document-execution-evidence')", 'BMS contract controller must expose DMS execution evidence recording');
assertIncludes(bmsContractController, 'recordDmsDocumentExecutionEvidence', 'BMS contract controller must delegate DMS execution evidence recording to the service');
assertIncludes(bmsContractController, "@Post(':id/dms-document-lifecycle-execution')", 'BMS contract controller must expose DMS lifecycle artifact execution');
assertIncludes(bmsContractController, 'executeDmsDocumentLifecycle', 'BMS contract controller must delegate DMS lifecycle execution to the service');

const bmsContractService = readText('apps/server/src/modules/bms/contract/contract.service.ts');
assertIncludes(bmsContractService, 'FileCrudService', 'BMS contract service must use the DMS file service for draft writes');
assertIncludes(bmsContractService, 'TemplateService', 'BMS contract service must use DMS TemplateService for template evidence');
assertIncludes(bmsContractService, 'DmsBmsContractLifecycleService', 'BMS contract service must call the DMS lifecycle execution service');
assertIncludes(bmsContractService, 'executeDmsDocumentLifecycle', 'BMS contract service must expose DMS lifecycle artifact execution');
assertIncludes(bmsContractService, 'dmsExecution', 'BMS contract service must return DMS lifecycle execution artifacts');
assertIncludes(bmsContractService, 'loadDmsTemplateEvidence', 'BMS contract service must load DMS template registry evidence');
assertIncludes(bmsContractService, 'toDmsTemplateLifecycleStatus', 'BMS contract service must map template evidence into lifecycle status');
assertIncludes(bmsContractService, 'toDmsAttachmentLifecycleStatus', 'BMS contract service must map attachment evidence into lifecycle status');
assertIncludes(bmsContractService, 'toDmsAttachmentEvidencePath', 'BMS contract service must preserve DMS attachment evidence paths');
assertIncludes(bmsContractService, 'resolveSellerCiReference', 'BMS contract service must verify configured DMS CI references');
assertIncludes(bmsContractService, 'resolveDmsWorkingTreeCiReference', 'BMS contract service must resolve dms:// CI references against the DMS working tree');
assertIncludes(bmsContractService, 'storageAdapterService.open', 'BMS contract service must validate storage-backed CI references through the DMS storage adapter');
assertIncludes(bmsContractService, 'referenceStatus', 'BMS contract service must expose CI reference verification status on DMS attachments');
assertIncludes(bmsContractService, 'recordDmsDocumentExecutionEvidence', 'BMS contract service must record DMS-owned execution evidence');
assertIncludes(bmsContractService, 'applyDmsExecutionEvidenceToLifecycle', 'BMS contract service must apply DMS execution evidence to lifecycle snapshots');
assertIncludes(bmsContractService, 'mergeDmsExecutionLifecycleEvidence', 'BMS contract service must preserve recorded DMS execution evidence on preview reload');
assertIncludes(bmsContractService, 'execution-evidence-updated', 'BMS contract service must preserve a distinct DMS execution evidence handoff status');
assertIncludes(bmsContractService, 'toDmsDocumentDraftMarkdown', 'BMS contract service must render a DMS markdown draft');
assertIncludes(bmsContractService, 'draftPathHint', 'BMS contract service must return a stable DMS draft path hint');
assertIncludes(bmsContractService, 'savedDraftPath', 'BMS contract service must preserve saved DMS draft path state on preview reload');
assertIncludes(bmsContractService, 'loadLatestDmsDocumentHandoff', 'BMS contract service must load the latest DMS handoff snapshot');
assertIncludes(bmsContractService, 'persistDmsDocumentHandoff', 'BMS contract service must persist DMS handoff snapshots');
assertIncludes(bmsContractService, 'toDmsDocumentLifecycle', 'BMS contract service must build DMS document lifecycle steps');
assertIncludes(bmsContractService, "'markdown-draft'", 'BMS contract lifecycle must include the BMS markdown draft step');
assertIncludes(bmsContractService, "'word-export'", 'BMS contract lifecycle must include DMS Word export tracking');
assertIncludes(bmsContractService, "'pdf-export'", 'BMS contract lifecycle must include DMS PDF export tracking');
assertIncludes(bmsContractService, 'DMS 문서 lifecycle', 'BMS contract markdown draft must render the lifecycle evidence table');
assertIncludes(bmsContractService, 'bms_contract_dms_handoff_m', 'BMS contract service must persist DMS handoff snapshots to a BMS-owned ledger');
assertIncludes(bmsContractService, "'dms-handoff-create'", 'BMS contract service must record stable DMS handoff create activity');
assertIncludes(bmsContractService, "dms_link_status_code = 'draft-created'", 'BMS contract service must mark contracts with a DMS draft-created status');
assertIncludes(bmsContractService, "last_activity = 'dms-draft-create'", 'BMS contract service must audit DMS draft creation activity');

const bmsContractServiceSpec = readText('apps/server/src/modules/bms/contract/contract.service.spec.ts');
assertIncludes(bmsContractServiceSpec, 'creates a DMS markdown draft from a ready contract document packet', 'BMS contract spec must cover DMS draft creation');
assertIncludes(bmsContractServiceSpec, 'keeps the saved DMS markdown draft path visible after preview reload', 'BMS contract spec must cover saved draft path preview reload');
assertIncludes(bmsContractServiceSpec, 'createDmsHandoffRow', 'BMS contract spec must cover DMS handoff snapshot rows');
assertIncludes(bmsContractServiceSpec, 'result.handoff', 'BMS contract spec must assert DMS handoff snapshot responses');
assertIncludes(bmsContractServiceSpec, 'lifecycleSnapshot', 'BMS contract spec must assert lifecycle snapshot evidence');
assertIncludes(bmsContractServiceSpec, 'fileCrud.write.calls', 'BMS contract spec must verify the DMS file write');
assertIncludes(bmsContractServiceSpec, 'resolveFilePath.calls', 'BMS contract spec must verify DMS CI reference resolution');
assertIncludes(bmsContractServiceSpec, 'referenceStatus: \'verified\'', 'BMS contract spec must assert verified DMS CI reference evidence');
assertIncludes(bmsContractServiceSpec, 'marks the DMS template review step ready', 'BMS contract spec must cover DMS template evidence readiness');
assertIncludes(bmsContractServiceSpec, 'system/bms-contract-v1.md', 'BMS contract spec must assert DMS template source path evidence');
assertIncludes(bmsContractServiceSpec, 'bms-ct-doc#billing-plan:2', 'BMS contract spec must assert billing plan attachment evidence');
assertIncludes(bmsContractServiceSpec, 'records DMS execution evidence on the active document handoff snapshot', 'BMS contract spec must cover DMS execution evidence recording');
assertIncludes(bmsContractServiceSpec, 'dms://contracts/bms-ct-doc.pdf', 'BMS contract spec must assert DMS PDF execution evidence');
assertIncludes(bmsContractServiceSpec, 'executes DMS lifecycle artifacts and records the returned evidence on the active handoff', 'BMS contract spec must cover DMS lifecycle artifact execution');
assertIncludes(bmsContractServiceSpec, 'createDmsBmsContractLifecycleMock', 'BMS contract spec must verify the DMS lifecycle service boundary');
assertIncludes(bmsContractServiceSpec, 'template-change-review.md', 'BMS contract spec must verify DMS template change review evidence propagation');
assertIncludes(bmsContractServiceSpec, 'template-change-request-ledger.md', 'BMS contract spec must verify DMS template change request ledger evidence propagation');
assertIncludes(bmsContractServiceSpec, 'attachment-finalization-ledger.md', 'BMS contract spec must verify DMS attachment finalization ledger evidence propagation');
assertIncludes(bmsContractServiceSpec, 'approval-route.md', 'BMS contract spec must verify DMS approval route evidence propagation');
assertIncludes(bmsContractServiceSpec, 'approval-workflow.md', 'BMS contract spec must verify DMS approval workflow evidence propagation');
assertIncludes(bmsContractServiceSpec, 'approval-route-ledger.md', 'BMS contract spec must verify DMS approval route ledger evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.templateVersion', 'BMS contract spec must verify DMS governance template evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.approvalRoute', 'BMS contract spec must verify DMS governance approval route evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.approvalRouteLedger', 'BMS contract spec must verify DMS governance approval route ledger evidence propagation');
assertIncludes(bmsContractServiceSpec, "directorySyncStatus: 'synced'", 'BMS contract spec must verify synced DMS approval directory evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.templateChangeReview', 'BMS contract spec must verify DMS governance template change review evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.templateChangeRequestLedger', 'BMS contract spec must verify DMS governance template change request ledger evidence propagation');
assertIncludes(bmsContractServiceSpec, 'result.dmsExecution.governance.attachmentFinalizationLedger', 'BMS contract spec must verify DMS governance attachment finalization ledger evidence propagation');

const bmsDmsDocumentDraftRoute = readText('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-draft/route.ts');
assertIncludes(bmsDmsDocumentDraftRoute, '/dms-document-draft', 'BMS web proxy must forward DMS draft creation requests');
assertIncludes(bmsDmsDocumentDraftRoute, "method: 'POST'", 'BMS web proxy must use POST for DMS draft creation');

const bmsQuoteDmsDocumentDraftRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-draft/route.ts');
assertIncludes(bmsQuoteDmsDocumentDraftRoute, '/quote-dms-document-draft', 'BMS web proxy must forward quote DMS draft creation requests');
assertIncludes(bmsQuoteDmsDocumentDraftRoute, "method: 'POST'", 'BMS web proxy must use POST for quote DMS draft creation');

const bmsQuoteDmsLifecycleExecutionRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-dms-document-lifecycle-execution/route.ts');
assertIncludes(bmsQuoteDmsLifecycleExecutionRoute, '/quote-dms-document-lifecycle-execution', 'BMS web proxy must forward quote DMS lifecycle execution requests');
assertIncludes(bmsQuoteDmsLifecycleExecutionRoute, "method: 'POST'", 'BMS web proxy must use POST for quote DMS lifecycle execution');

const bmsDmsExecutionEvidenceRoute = readText('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-execution-evidence/route.ts');
assertIncludes(bmsDmsExecutionEvidenceRoute, '/dms-document-execution-evidence', 'BMS web proxy must forward DMS execution evidence requests');
assertIncludes(bmsDmsExecutionEvidenceRoute, "method: 'POST'", 'BMS web proxy must use POST for DMS execution evidence recording');

const bmsDmsLifecycleExecutionRoute = readText('apps/web/bms/src/app/api/bms/contracts/[id]/dms-document-lifecycle-execution/route.ts');
assertIncludes(bmsDmsLifecycleExecutionRoute, '/dms-document-lifecycle-execution', 'BMS web proxy must forward DMS lifecycle execution requests');
assertIncludes(bmsDmsLifecycleExecutionRoute, "method: 'POST'", 'BMS web proxy must use POST for DMS lifecycle execution');

const bmsContractWorkspaceLifecycle = readText('apps/web/bms/src/components/pages/contracts/ContractWorkspaceClient.tsx');
assertIncludes(bmsContractWorkspaceLifecycle, 'DMS Lifecycle', 'BMS contract UI must render DMS lifecycle steps');
assertIncludes(bmsContractWorkspaceLifecycle, 'lifecycleSteps.map', 'BMS contract UI must iterate lifecycle steps');
assertIncludes(bmsContractWorkspaceLifecycle, 'attachment.evidencePath', 'BMS contract UI must render attachment evidence paths');
assertIncludes(bmsContractWorkspaceLifecycle, 'attachment.referenceStatus', 'BMS contract UI must render DMS CI reference verification status');
assertIncludes(bmsContractWorkspaceLifecycle, 'getAttachmentReferenceStatusLabel', 'BMS contract UI must label CI reference verification states');
assertIncludes(bmsContractWorkspaceLifecycle, 'executeDmsDocumentLifecycle', 'BMS contract UI must expose DMS lifecycle execution action');
assertIncludes(bmsContractWorkspaceLifecycle, 'DMS 산출 실행', 'BMS contract UI must render the DMS lifecycle execution button');
assertIncludes(bmsContractWorkspaceLifecycle, 'dmsExecution.artifacts', 'BMS contract UI must render DMS lifecycle execution artifacts');
assertIncludes(bmsContractWorkspaceLifecycle, 'DMS Governance Evidence', 'BMS contract UI must render DMS lifecycle governance evidence');
assertIncludes(bmsContractWorkspaceLifecycle, 'activeLifecycleExecution.dmsExecution.governance', 'BMS contract UI must consume DMS lifecycle governance evidence from execution results');
assertIncludes(bmsContractWorkspaceLifecycle, 'governance.exportPolicy', 'BMS contract UI must render DMS export policy governance evidence');
assertIncludes(bmsContractWorkspaceLifecycle, 'resolvedArtifactPath', 'BMS contract UI must show organization-scoped DMS artifact paths');
assertIncludes(bmsContractWorkspaceLifecycle, 'attachmentFinalizationLedger', 'BMS contract UI must render DMS attachment finalization ledger evidence');
assertIncludes(bmsContractWorkspaceLifecycle, 'approvalRouteLedger', 'BMS contract UI must render DMS approval route ledger evidence');
assertIncludes(bmsContractWorkspaceLifecycle, 'approvalActors', 'BMS contract UI must render DMS approval actor evidence');

const bmsContractDmsHandoffMigration = readText('packages/database/prisma/migrations/20260709120000_add_crm_contract_dms_handoff/migration.sql');
assertIncludes(bmsContractDmsHandoffMigration, 'crm_contract_dms_handoff_m', 'BMS contract DMS handoff migration must create the handoff snapshot ledger');
assertIncludes(bmsContractDmsHandoffMigration, 'document_snapshot', 'BMS contract DMS handoff migration must persist the document packet snapshot');
assertIncludes(bmsContractDmsHandoffMigration, 'variables_snapshot', 'BMS contract DMS handoff migration must persist variable snapshots');
assertIncludes(bmsContractDmsHandoffMigration, 'attachments_snapshot', 'BMS contract DMS handoff migration must persist attachment snapshots');
assertIncludes(bmsContractDmsHandoffMigration, 'ux_crm_contract_dms_handoff_m_active_contract_template', 'BMS contract DMS handoff migration must keep one active handoff per contract/template');

const bmsQuoteDmsHandoffMigration = readText('packages/database/prisma/migrations/20260710100000_add_crm_quote_dms_handoff/migration.sql');
assertIncludes(bmsQuoteDmsHandoffMigration, 'crm_quote_dms_handoff_m', 'BMS quote DMS handoff migration must create the quote handoff snapshot ledger');
assertIncludes(bmsQuoteDmsHandoffMigration, 'quote_number', 'BMS quote DMS handoff migration must persist quote numbers');
assertIncludes(bmsQuoteDmsHandoffMigration, 'document_snapshot', 'BMS quote DMS handoff migration must persist the quote document snapshot');
assertIncludes(bmsQuoteDmsHandoffMigration, 'variables_snapshot', 'BMS quote DMS handoff migration must persist quote variable snapshots');
assertIncludes(bmsQuoteDmsHandoffMigration, 'ux_crm_quote_dms_handoff_m_active_opportunity_template', 'BMS quote DMS handoff migration must keep one active handoff per opportunity/template');

const bmsContractWorkspace = readText('apps/web/bms/src/components/pages/contracts/ContractWorkspaceClient.tsx');
assertIncludes(bmsContractWorkspace, 'createDmsDocumentDraft', 'BMS contract workspace must expose DMS draft creation action');
assertIncludes(bmsContractWorkspace, 'DMS 초안 저장', 'BMS contract workspace must render the DMS draft save button');
assertIncludes(bmsContractWorkspace, 'DMS 초안 갱신', 'BMS contract workspace must show draft refresh semantics after a saved draft exists');
assertIncludes(bmsContractWorkspace, 'activePreview.draftPathHint', 'BMS contract workspace must show deterministic DMS draft path hints');
assertIncludes(bmsContractWorkspace, 'activePreview?.savedDraftPath', 'BMS contract workspace must show saved DMS draft paths after preview reload');
assertIncludes(bmsContractWorkspace, 'activePreview?.latestHandoff', 'BMS contract workspace must show the latest DMS handoff snapshot');
assertIncludes(bmsContractWorkspace, 'Handoff ID', 'BMS contract workspace must render DMS handoff identifiers');
assertIncludes(bmsContractWorkspace, 'savedPath', 'BMS contract workspace must show the saved DMS path');

const pmsAiRagRuntimeEvidence = readText('scripts/verify-pms-ai-rag-runtime-evidence.mjs');
assertIncludes(pmsAiRagRuntimeEvidence, '/projects/ai-index/backfill', 'PMS AI/RAG runtime evidence must queue project backfill jobs');
assertIncludes(pmsAiRagRuntimeEvidence, '/tasks/ai-index/backfill', 'PMS AI/RAG runtime evidence must queue task backfill jobs');
assertIncludes(pmsAiRagRuntimeEvidence, "sourceApp: 'pms'", 'PMS AI/RAG runtime evidence must query common retrieval with PMS source scope');
assertIncludes(pmsAiRagRuntimeEvidence, "entityTypes: ['project']", 'PMS AI/RAG runtime evidence must verify project retrieval scope');
assertIncludes(pmsAiRagRuntimeEvidence, "entityTypes: ['task']", 'PMS AI/RAG runtime evidence must verify task retrieval scope');
assertIncludes(pmsAiRagRuntimeEvidence, "entityTypes: ['projectMember']", 'PMS AI/RAG runtime evidence must verify project member retrieval scope');
assertIncludes(pmsAiRagRuntimeEvidence, "entityTypes: ['projectStatus']", 'PMS AI/RAG runtime evidence must verify project status retrieval scope');
assertIncludes(pmsAiRagRuntimeEvidence, "entityType: 'projectMember'", 'PMS AI/RAG runtime evidence must queue project member AI jobs');
assertIncludes(pmsAiRagRuntimeEvidence, "entityType: 'projectStatus'", 'PMS AI/RAG runtime evidence must queue project status AI jobs');
assertIncludes(pmsAiRagRuntimeEvidence, 'common.cm_ai_object_m', 'PMS AI/RAG runtime evidence must verify common AI object rows');
assertIncludes(pmsAiRagRuntimeEvidence, 'common.cm_ai_chunk_m', 'PMS AI/RAG runtime evidence must verify common AI chunk rows');
assertIncludes(pmsAiRagRuntimeEvidence, 'common.cm_ai_acl_snapshot_m', 'PMS AI/RAG runtime evidence must verify common AI ACL rows');
assertIncludes(pmsAiRagRuntimeEvidence, 'common.cm_ai_embedding_m', 'PMS AI/RAG runtime evidence must verify provider-ready embeddings');
assertIncludes(pmsAiRagRuntimeEvidence, 'common.cm_ai_retrieval_log_m', 'PMS AI/RAG runtime evidence must verify retrieval audit rows');
assertIncludes(pmsAiRagRuntimeEvidence, "providerMode === 'ready'", 'PMS AI/RAG runtime evidence must distinguish provider-ready assertions');
assertIncludes(pmsAiRagRuntimeEvidence, 'summaryPath', 'PMS AI/RAG runtime evidence must support human-readable summary artifacts');
assertIncludes(pmsAiRagRuntimeEvidence, 'writeMarkdownSummary', 'PMS AI/RAG runtime evidence must write Markdown summaries for launch evidence review');
assertIncludes(pmsAiRagRuntimeEvidence, 'PMS_AI_RAG_PROVIDER_READY_REPORT_PATH', 'PMS AI/RAG runtime evidence must accept canonical provider-ready report path env');
assertIncludes(pmsAiRagRuntimeEvidence, 'PMS_AI_RAG_PROVIDER_READY_SUMMARY_PATH', 'PMS AI/RAG runtime evidence must accept canonical provider-ready summary path env');
assertIncludes(pmsAiRagRuntimeEvidence, 'Provider-unavailable mode passed', 'PMS AI/RAG runtime evidence summary must distinguish fallback evidence from provider-ready proof');

const pmsCompletionRunner = readText('scripts/complete-pms-ai-rag-provider-ready.mjs');
const pmsEvidenceRecorder = readText('scripts/record-pms-ai-rag-provider-ready-evidence.mjs');
assertIncludes(pmsCompletionRunner, 'verify:pms-ai-rag-runtime:ready-precheck', 'PMS AI/RAG completion runner must start with provider-ready precheck');
assertIncludes(pmsCompletionRunner, 'verify:pms-ai-rag-runtime:ready', 'PMS AI/RAG completion runner must run provider-ready PMS runtime evidence by default');
assertIncludes(pmsCompletionRunner, 'verify:pms-ai-rag-runtime-report', 'PMS AI/RAG completion runner must verify the provider-ready report');
assertIncludes(pmsCompletionRunner, 'record:pms-ai-rag-provider-ready-evidence', 'PMS AI/RAG completion runner must record PMS provider-ready evidence');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_REPORT_PATH', 'PMS AI/RAG completion runner must support provider-ready report path env');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_SUMMARY_PATH', 'PMS AI/RAG completion runner must support provider-ready summary path env');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_EVIDENCE_BLOCK_PATH', 'PMS AI/RAG completion runner must support provider-ready evidence block path env');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_BACKLOG_PATH', 'PMS AI/RAG completion runner must support provider-ready backlog evidence doc env');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_CLOSE_BRIEF_PATH', 'PMS AI/RAG completion runner must support provider-ready close brief evidence doc env');
assertIncludes(pmsCompletionRunner, 'PMS_AI_RAG_PROVIDER_READY_ENV_FILE', 'PMS AI/RAG completion runner must support provider-ready env file path env');
assertIncludes(pmsCompletionRunner, '--env-file', 'PMS AI/RAG completion runner must support explicit provider-ready env files');
assertIncludes(pmsCompletionRunner, '--use-existing-artifacts', 'PMS AI/RAG completion runner must support verified artifact-only replay');
assertIncludes(pmsCompletionRunner, '--dry-run', 'PMS AI/RAG completion runner must support evidence dry-run mode');
assertIncludes(pmsCompletionRunner, '--docker-runtime', 'PMS AI/RAG completion runner must support managed Docker runtime mode');
assertIncludes(pmsCompletionRunner, "buildDockerComposeArgs(options, ['up', '-d', '--build', 'server'])", 'PMS AI/RAG completion runner must be able to start the Docker server runtime');
assertIncludes(pmsCompletionRunner, "'--env-file'", 'PMS AI/RAG completion runner must pass provider-ready env files to Docker Compose interpolation');
assertIncludes(pmsCompletionRunner, "step.label === 'PMS provider-ready runtime evidence'", 'PMS AI/RAG completion runner must start Docker before the live PMS evidence step');
assertIncludes(pmsCompletionRunner, 'waitForRuntimeHealth', 'PMS AI/RAG completion runner must wait for server health before live PMS evidence');
assertIncludes(pmsCompletionRunner, "buildDockerComposeArgs(options, ['down', '--remove-orphans'])", 'PMS AI/RAG completion runner must expose non-volume cleanup for managed Docker runtime mode');
assertIncludes(pmsCompletionRunner, '--self-test', 'PMS AI/RAG completion runner must expose a self-test mode');
assertIncludes(pmsEvidenceRecorder, 'verify-pms-ai-rag-runtime-report.mjs', 'PMS AI/RAG evidence recorder must verify the PMS runtime report before recording docs');
assertIncludes(pmsEvidenceRecorder, 'PMS_AI_RAG_PROVIDER_READY_EVIDENCE_BLOCK_PATH', 'PMS AI/RAG evidence recorder must support provider-ready evidence block output path env');
assertIncludes(pmsEvidenceRecorder, 'PMS_AI_RAG_PROVIDER_READY_BACKLOG_PATH', 'PMS AI/RAG evidence recorder must support the PMS backlog evidence doc env');
assertIncludes(pmsEvidenceRecorder, 'PMS_AI_RAG_PROVIDER_READY_CLOSE_BRIEF_PATH', 'PMS AI/RAG evidence recorder must support the PMS close brief evidence doc env');
assertIncludes(pmsEvidenceRecorder, '--dry-run', 'PMS AI/RAG evidence recorder must support a non-mutating evidence dry-run');
assertIncludes(pmsEvidenceRecorder, 'PMS_AI_RAG_PROVIDER_READY_EVIDENCE:START', 'PMS AI/RAG evidence recorder must use stable PMS docs evidence markers');
assertIncludes(pmsEvidenceRecorder, 'Report SHA256', 'PMS AI/RAG evidence recorder must bind docs evidence to the JSON report digest');
assertIncludes(pmsEvidenceRecorder, 'Summary SHA256', 'PMS AI/RAG evidence recorder must bind docs evidence to the Markdown summary digest');
assertIncludes(pmsEvidenceRecorder, 'projectMember:', 'PMS AI/RAG evidence recorder must record project member evidence coverage');
assertIncludes(pmsEvidenceRecorder, 'projectStatus:', 'PMS AI/RAG evidence recorder must record project status evidence coverage');

const bmsAiRagRuntimeEvidence = readText('scripts/verify-bms-ai-rag-runtime-evidence.mjs');
assertIncludes(bmsAiRagRuntimeEvidence, '/bms/customers/ai-index/backfill', 'BMS AI/RAG runtime evidence must queue controlled customer/activity backfill jobs');
assertIncludes(bmsAiRagRuntimeEvidence, "sourceApp: 'bms'", 'BMS AI/RAG runtime evidence must query common retrieval with BMS source scope');
assertIncludes(bmsAiRagRuntimeEvidence, "entityTypes: ['opportunity']", 'BMS AI/RAG runtime evidence must verify opportunity retrieval scope');
assertIncludes(bmsAiRagRuntimeEvidence, "entityTypes: ['customer']", 'BMS AI/RAG runtime evidence must verify customer retrieval scope');
assertIncludes(bmsAiRagRuntimeEvidence, "entityTypes: ['activity']", 'BMS AI/RAG runtime evidence must verify activity retrieval scope');
assertIncludes(bmsAiRagRuntimeEvidence, "entityType: 'opportunity'", 'BMS AI/RAG runtime evidence must queue opportunity AI jobs');
assertIncludes(bmsAiRagRuntimeEvidence, "entityType: 'customer'", 'BMS AI/RAG runtime evidence must verify customer AI jobs');
assertIncludes(bmsAiRagRuntimeEvidence, "entityType: 'activity'", 'BMS AI/RAG runtime evidence must verify activity AI jobs');
assertIncludes(bmsAiRagRuntimeEvidence, 'common.cm_ai_object_m', 'BMS AI/RAG runtime evidence must verify common AI object rows');
assertIncludes(bmsAiRagRuntimeEvidence, 'common.cm_ai_chunk_m', 'BMS AI/RAG runtime evidence must verify common AI chunk rows');
assertIncludes(bmsAiRagRuntimeEvidence, 'common.cm_ai_acl_snapshot_m', 'BMS AI/RAG runtime evidence must verify common AI ACL rows');
assertIncludes(bmsAiRagRuntimeEvidence, 'common.cm_ai_embedding_m', 'BMS AI/RAG runtime evidence must verify provider-ready embeddings');
assertIncludes(bmsAiRagRuntimeEvidence, 'common.cm_ai_retrieval_log_m', 'BMS AI/RAG runtime evidence must verify retrieval audit rows');
assertIncludes(bmsAiRagRuntimeEvidence, "providerMode === 'ready'", 'BMS AI/RAG runtime evidence must distinguish provider-ready assertions');

const schema = readText('packages/database/prisma/schema.prisma');
assertIncludes(schema, 'schemas  = ["common", "pms", "dms", "sns", "bms"]', 'Prisma schema datasource must include BMS schema');
for (const model of [
  'model AiSource',
  'model AiObject',
  'model AiChunk',
  'model AiEmbedding',
  'model AiAclSnapshot',
  'model AiIndexJob',
  'model AiIndexState',
  'model AiRetrievalLog',
  'model AiConversation',
  '@@map("cm_ai_source_m")',
  '@@map("cm_ai_object_m")',
  '@@map("cm_ai_embedding_m")',
  'model BmsOpportunity',
  'model BmsOpportunityLine',
  'model BmsQuoteDmsHandoff',
  '@@map("bms_opportunity_m")',
  '@@map("bms_opportunity_line_d")',
  '@@map("bms_quote_dms_handoff_m")',
  '@@schema("bms")',
]) {
  assertIncludes(schema, model, `Prisma schema missing ${model}`);
}

const migration = readText('packages/database/prisma/migrations/20260623053000_add_common_ai_rag_platform/migration.sql');
for (const table of [
  '"common"."cm_ai_source_m"',
  '"common"."cm_ai_object_m"',
  '"common"."cm_ai_chunk_m"',
  '"common"."cm_ai_embedding_m"',
  '"common"."cm_ai_index_job_m"',
  '"common"."cm_ai_index_state_m"',
  '"common"."cm_ai_conversation_m"',
]) {
  assertIncludes(migration, table, `AI/RAG migration missing ${table}`);
}

const bmsOpportunityMigration = readText('packages/database/prisma/migrations/20260702090000_add_crm_opportunity_ledger/migration.sql');
for (const bmsTable of [
  'CREATE SCHEMA IF NOT EXISTS "crm"',
  '"crm"."crm_opportunity_m"',
  '"crm"."crm_opportunity_line_d"',
  '"crm"."crm_opportunity_h"',
  '"crm"."crm_opportunity_line_h"',
]) {
  assertIncludes(bmsOpportunityMigration, bmsTable, `BMS opportunity migration missing ${bmsTable}`);
}

const compat = readText('packages/database/prisma/compat/20260623_ai_rag_legacy_backfill.sql');
assertIncludes(compat, 'DISABLE TRIGGER trg_cm_ai_object_h', 'AI/RAG compat must disable legacy object history trigger during backfill');
assertIncludes(compat, 'ENABLE TRIGGER trg_cm_ai_object_h', 'AI/RAG compat must re-enable object history trigger after backfill');
assertIncludes(compat, 'cm_ai_retrieval_log_item_m', 'AI/RAG compat must create canonical retrieval log item table when legacy DB lacks it');
assertIncludes(compat, 'cm_ai_conversation_m', 'AI/RAG compat must create canonical conversation table when legacy DB lacks it');
assertIncludes(compat, 'cm_ai_run_source_r', 'AI/RAG compat must create canonical run source table when legacy DB lacks it');
assertIncludes(compat, 'priority_no', 'AI/RAG compat must bridge legacy job priority to canonical priority_no');
assertIncludes(compat, 'profile_code', 'AI/RAG compat must bridge legacy embedding/index profile columns');
assertIncludes(compat, 'index_status_code SET DEFAULT', 'AI/RAG compat must keep legacy object history NOT NULL columns insertable');
assertIncludes(compat, 'ux_cm_ai_embedding_m_chunk_profile_code', 'AI/RAG compat must add a unique index for canonical embedding profile upserts');

const applyTriggers = readText('packages/database/scripts/apply-triggers.ts');
assertIncludes(applyTriggers, '63_cm_ai_source_h_trigger.sql', 'apply-triggers must include AI source history trigger');
assertIncludes(applyTriggers, '64_cm_ai_object_h_trigger.sql', 'apply-triggers must include AI object history trigger');
assertIncludes(applyTriggers, '65_cm_ai_index_state_h_trigger.sql', 'apply-triggers must include AI index state history trigger');
assertIncludes(applyTriggers, '66_bms_opportunity_h_trigger.sql', 'apply-triggers must include BMS opportunity history trigger');
assertIncludes(applyTriggers, '67_bms_opportunity_line_h_trigger.sql', 'apply-triggers must include BMS opportunity line history trigger');

const applyAllTriggers = readText('packages/database/prisma/triggers/apply_all_triggers.sql');
assertIncludes(applyAllTriggers, '66_bms_opportunity_h_trigger.sql', 'apply_all_triggers must include BMS opportunity history trigger');
assertIncludes(applyAllTriggers, '67_bms_opportunity_line_h_trigger.sql', 'apply_all_triggers must include BMS opportunity line history trigger');

const dbSeedScript = readText('.codex/scripts/db-seed.sh');
assertIncludes(dbSeedScript, '18_bms_access_policy_foundation.sql', 'codex DB seed script must include BMS access policy seed');
assertIncludes(dbSeedScript, '52_bms_opportunities.sql', 'codex DB seed script must include BMS opportunity seed');

const allSeeds = readText('packages/database/prisma/seeds/apply_all_seeds.sql');
assertIncludes(allSeeds, '18_bms_access_policy_foundation.sql', 'apply_all_seeds must include BMS access policy seed');
assertIncludes(allSeeds, '21_demo_project_statuses.sql', 'apply_all_seeds must include PMS demo project status detail seed for PMS AI/RAG runtime evidence');
assertIncludes(allSeeds, '52_bms_opportunities.sql', 'apply_all_seeds must include BMS opportunity seed');

const pmsProjectStatusSeed = readText('packages/database/prisma/seeds/21_demo_project_statuses.sql');
assertIncludes(pmsProjectStatusSeed, 'pms.pr_project_status_m', 'PMS project status seed must populate project status detail rows');
assertIncludes(pmsProjectStatusSeed, 'demo_project_status_baseline', 'PMS project status seed must expose a stable seed activity marker');

const bmsOpportunitySeed = readText('packages/database/prisma/seeds/52_bms_opportunities.sql');
assertIncludes(bmsOpportunitySeed, 'bms.bms_opportunity_m', 'BMS opportunity seed must seed BMS opportunity master table');
assertIncludes(bmsOpportunitySeed, 'bms.bms_opportunity_line_d', 'BMS opportunity seed must seed BMS opportunity line table');
assertIncludes(bmsOpportunitySeed, 'bms-opp-001', 'BMS opportunity seed must preserve first surface opportunity code');
assertIncludes(bmsOpportunityMigration, 'opportunity_group_code', 'BMS opportunity migration must include opportunity group codes for version flow');
assertIncludes(bmsOpportunityMigration, 'ux_crm_opportunity_m_group_version', 'BMS opportunity migration must enforce group/version uniqueness');
assertIncludes(bmsOpportunitySeed, 'opportunity_group_code', 'BMS opportunity seed must seed opportunity group codes');
assertIncludes(bmsOpportunityMigration, '"payment_term_code" VARCHAR(80)', 'BMS opportunity migration must preserve payment term header fields');
assertIncludes(bmsOpportunityMigration, '"revenue_subtotal" BIGINT', 'BMS opportunity migration must separate gross revenue from discounted final revenue');
assertIncludes(bmsOpportunityMigration, '"special_discount_amount" BIGINT', 'BMS opportunity migration must persist calculated special discount amounts');
assertIncludes(bmsOpportunitySeed, 'payment_term_code', 'BMS opportunity seed must include payment term values');
assertIncludes(bmsOpportunitySeed, 'special_discount_type_code', 'BMS opportunity seed must include special discount type values');
assertIncludes(bmsOpportunityMigration, '"quantity" DECIMAL(12,2)', 'BMS opportunity line migration must preserve demo quantity/MM metadata');
assertIncludes(bmsOpportunityMigration, '"unit_price" BIGINT', 'BMS opportunity line migration must preserve demo unit price metadata');
assertIncludes(bmsOpportunityMigration, '"revenue_linked" BOOLEAN', 'BMS opportunity line migration must preserve cost-to-revenue linkage metadata');
assertIncludes(bmsOpportunitySeed, 'service_type_code', 'BMS opportunity seed must seed service type line metadata');
assertIncludes(bmsOpportunitySeed, 'revenue_linked', 'BMS opportunity seed must seed cost-to-revenue linkage metadata');

const commonModule = readText('apps/server/src/modules/common/common.module.ts');
assertIncludes(commonModule, 'CommonAiIndexModule', 'CommonModule must include CommonAiIndexModule');

const commonAiIndexModule = readText('apps/server/src/modules/common/ai-index/ai-index.module.ts');
assertIncludes(commonAiIndexModule, 'AiEmbeddingProviderService', 'CommonAiIndexModule must provide AiEmbeddingProviderService');
assertIncludes(commonAiIndexModule, 'AiRetrievalService', 'CommonAiIndexModule must provide AiRetrievalService');
assertIncludes(commonAiIndexModule, 'AiConversationService', 'CommonAiIndexModule must provide AiConversationService');
assertIncludes(commonAiIndexModule, 'AiModelGatewayService', 'CommonAiIndexModule must provide AiModelGatewayService');
assertIncludes(commonAiIndexModule, 'AiIndexWorkerService', 'CommonAiIndexModule must provide the AI index worker boundary');
assertIncludes(commonAiIndexModule, 'AiIndexSchedulerService', 'CommonAiIndexModule must provide the AI index scheduler binding');

const aiAzureProvider = readText('apps/server/src/modules/common/ai-index/ai-azure-provider.ts');
assertIncludes(aiAzureProvider, 'AiChatProviderStatus', 'Common Azure provider must expose chat provider status');
assertIncludes(aiAzureProvider, 'getAzureChatProviderStatus', 'Common Azure provider must expose chat readiness checks');
assertIncludes(aiAzureProvider, 'AZURE_OPENAI_CHAT_DEPLOYMENT', 'Common Azure provider must support explicit chat deployment env');
assertIncludes(aiAzureProvider, 'isPlaceholderConfigValue', 'Azure embedding provider readiness must reject placeholder config values');
assertIncludes(aiAzureProvider, 'placeholder_embedding_deployment', 'Azure embedding provider readiness must report placeholder embedding deployment values as unavailable');

const aiAzureProviderSpec = readText('apps/server/src/modules/common/ai-index/ai-azure-provider.spec.ts');
assertIncludes(aiAzureProviderSpec, '<embedding-deployment>', 'Azure embedding provider spec must cover placeholder deployment values');
assertIncludes(aiAzureProviderSpec, 'placeholder_embedding_deployment', 'Azure embedding provider spec must assert placeholder unavailability reason');

const aiEmbeddingProvider = readText('apps/server/src/modules/common/ai-index/ai-embedding-provider.service.ts');
assertIncludes(aiEmbeddingProvider, 'AiEmbeddingProviderUnavailableError', 'AI embedding provider must expose deterministic unavailable errors');
assertIncludes(aiEmbeddingProvider, 'embedTexts', 'AI embedding provider must expose batch embedding');

const aiModelGateway = readText('apps/server/src/modules/common/ai-index/ai-model-gateway.service.ts');
assertIncludes(aiModelGateway, 'AiModelGatewayService', 'AI model gateway service must exist');
assertIncludes(aiModelGateway, 'getAzureChatProviderStatus', 'AI model gateway must own provider readiness');
assertIncludes(aiModelGateway, 'generateText', 'AI model gateway must own non-stream text generation');
assertIncludes(aiModelGateway, 'streamText', 'AI model gateway must own streaming text generation');

const aiIndexingService = readText('apps/server/src/modules/common/ai-index/ai-indexing.service.ts');
assertIncludes(aiIndexingService, 'assertAiIndexObjectProjection', 'AI indexer must validate adapter projections before DB writes');
assertIncludes(aiIndexingService, 'syncObjectChunks', 'AI indexer must sync chunks without deleting stable chunk identities');
assertIncludes(aiIndexingService, 'upsertChunkEmbeddings', 'AI indexer must upsert common chunk embeddings');
assertIncludes(aiIndexingService, 'common.cm_ai_embedding_m', 'AI indexer must write to common AI embedding table');
assertIncludes(aiIndexingService, 'embedding_hash', 'AI indexer must diff embeddings by chunk hash');
assertIncludes(aiIndexingService, 'DEFAULT_EMBEDDING_BATCH_SIZE', 'AI indexer must define an embedding batch policy');
assertIncludes(aiIndexingService, 'computeRetryDelayMs', 'AI indexer must compute retry backoff from job safety policy');
assertIncludes(aiIndexingService, 'getJobQueueMetrics', 'AI indexer must expose job queue observability metrics');
assertIncludes(aiIndexingService, 'retry_waiting_count', 'AI indexer metrics must expose retry waiting backlog counts');
assertIncludes(aiIndexingService, 'metadata_jsonb', 'AI index jobs/states must persist safety metadata');
assertIncludes(aiIndexingService, 'AiEmbeddingSyncError', 'AI indexer must persist failed embedding sync state before retry');
assertIncludes(aiIndexingService, 'deactivateProfileMismatchEmbeddings', 'AI indexer must deactivate profile-mismatch embeddings');
assertIncludes(aiIndexingService, 'profileMismatchReindex', 'AI indexer must record profile mismatch reindex metadata');
assertIncludes(aiIndexingService, 'AI_INDEX_SOURCE_BASELINES', 'AI indexer must keep planned source coverage visible');
assertIncludes(aiIndexingService, 'createMissingSourceStatus', 'AI indexer must return missing adapter status for unregistered planned sources');
assertIncludes(aiIndexingService, "registrationStatus: 'missing_adapter'", 'AI indexer must label planned sources without adapters');

const aiIndexingServiceSpec = readText('apps/server/src/modules/common/ai-index/ai-indexing.service.spec.ts');
assertIncludes(aiIndexingServiceSpec, 'getSourceStatuses', 'AI indexer spec must cover source status API behavior');
assertIncludes(aiIndexingServiceSpec, 'missing_adapter', 'AI indexer spec must guard planned source adapter gaps');
assertIncludes(aiIndexingServiceSpec, "['admin', 'bms', 'dms', 'pms', 'sns']", 'AI indexer spec must keep planned source coverage complete');
assertIncludes(aiIndexingServiceSpec, 'summarizes runnable, retry-waiting, and exhausted AI index jobs', 'AI indexer spec must cover queue observability metrics');

const aiIndexWorkerService = readText('apps/server/src/modules/common/ai-index/ai-index-worker.service.ts');
assertIncludes(aiIndexWorkerService, 'AiIndexWorkerService', 'AI index worker service must exist');
assertIncludes(aiIndexWorkerService, 'runPendingJobs', 'AI index worker service must own pending job execution entrypoint');

const aiIndexWorkerServiceSpec = readText('apps/server/src/modules/common/ai-index/ai-index-worker.service.spec.ts');
assertIncludes(aiIndexWorkerServiceSpec, 'delegates pending job execution through the worker boundary', 'AI index worker spec must cover worker delegation');

const aiIndexSchedulerService = readText('apps/server/src/modules/common/ai-index/ai-index-scheduler.service.ts');
assertIncludes(aiIndexSchedulerService, 'AI_INDEX_WORKER_ENABLED', 'AI index scheduler must be controlled by an explicit enable env var');
assertIncludes(aiIndexSchedulerService, 'setInterval', 'AI index scheduler must bind the worker to an interval trigger');
assertIncludes(aiIndexSchedulerService, 'runOnce', 'AI index scheduler must expose a one-shot worker run path');
assertIncludes(aiIndexSchedulerService, 'AI_INDEX_WORKER_BATCH_LIMIT', 'AI index scheduler must support bounded batch limits');

const aiIndexSchedulerServiceSpec = readText('apps/server/src/modules/common/ai-index/ai-index-scheduler.service.spec.ts');
assertIncludes(aiIndexSchedulerServiceSpec, 'is disabled by default', 'AI index scheduler spec must prove disabled-by-default behavior');
assertIncludes(aiIndexSchedulerServiceSpec, 'runs the worker once with the configured batch limit', 'AI index scheduler spec must cover configured worker runs');

const aiProjectionValidator = readText('apps/server/src/modules/common/ai-index/ai-index-projection.validator.ts');
assertIncludes(aiProjectionValidator, 'assertAiIndexObjectProjection', 'AI projection validator must expose a projection assertion');
assertIncludes(aiProjectionValidator, 'target.sourceApp must match sourceApp', 'AI projection validator must prevent cross-domain target drift');
assertIncludes(aiProjectionValidator, 'contextEligible requires searchEligible', 'AI projection validator must preserve search/context eligibility ordering');
assertIncludes(aiProjectionValidator, 'chunkSeq must be unique', 'AI projection validator must guard deterministic chunk identity');

const aiProjectionValidatorSpec = readText('apps/server/src/modules/common/ai-index/ai-index-projection.validator.spec.ts');
assertIncludes(aiProjectionValidatorSpec, 'source/target drift', 'AI projection validator spec must cover cross-domain source drift');
assertIncludes(aiProjectionValidatorSpec, 'context eligible ACLs', 'AI projection validator spec must cover ACL eligibility invariants');
assertIncludes(aiProjectionValidatorSpec, 'duplicate or empty chunks', 'AI projection validator spec must cover chunk identity invariants');

const aiRetrievalService = readText('apps/server/src/modules/common/ai-index/ai-retrieval.service.ts');
assertIncludes(aiRetrievalService, 'embedText(query', 'AI retrieval service must embed query text for vector retrieval');
assertIncludes(aiRetrievalService, 'e.embedding <=> $1::vector', 'AI retrieval service must query common pgvector embeddings');
assertIncludes(aiRetrievalService, 'findKeywordRows', 'AI retrieval service must provide keyword fallback');
assertIncludes(aiRetrievalService, 'aclPredicateSql', 'AI retrieval service must apply ACL pre-filter');
assertIncludes(aiRetrievalService, "st.index_status_code = 'indexed'", 'AI retrieval service must exclude stale/partial index states');
assertIncludes(aiRetrievalService, 'e.embedding_hash = c.content_hash', 'AI retrieval service must exclude stale embeddings');
assertIncludes(aiRetrievalService, 'buildContextItems', 'AI retrieval service must assemble response context items');
assertIncludes(aiRetrievalService, 'writeRetrievalLog', 'AI retrieval service must persist retrieval logs');
assertIncludes(aiRetrievalService, '$transaction', 'AI retrieval service must write retrieval logs transactionally');
assertIncludes(aiRetrievalService, 'common.cm_ai_retrieval_log_m', 'AI retrieval service must write retrieval log header');
assertIncludes(aiRetrievalService, 'common.cm_ai_retrieval_log_item_m', 'AI retrieval service must write retrieval log items');
assertIncludes(aiRetrievalService, 'retrievalLogId && contextItems.length > 0', 'AI retrieval service must gate ragReady on logged context assembly');

const aiIndexController = readText('apps/server/src/modules/common/ai-index/ai-index.controller.ts');
assertIncludes(aiIndexController, 'RolesGuard', 'AI index controller must use platform role guard for operational endpoints');
assertIncludes(aiIndexController, "@Roles('admin')", 'AI index operational endpoints must require system override/admin access');
assertIncludes(aiIndexController, "Get('jobs/metrics')", 'AI index controller must expose job queue metrics endpoint');
assertIncludes(aiIndexController, "Get('jobs/scheduler')", 'AI index controller must expose scheduler status endpoint');
assertIncludes(aiIndexController, 'AiIndexWorkerService', 'AI index controller must run jobs through the worker boundary');
assertIncludes(aiIndexController, 'AiIndexSchedulerService', 'AI index controller must expose scheduler status through the scheduler service');
assertIncludes(aiIndexController, "Post('retrieval/query')", 'AI index controller must expose common retrieval query endpoint');
assertIncludes(aiIndexController, "Post('conversations')", 'AI index controller must expose common conversation creation endpoint');
assertIncludes(aiIndexController, "Post('conversations/:conversationId/messages')", 'AI index controller must expose common message append endpoint');
assertIncludes(aiIndexController, "Post('conversations/:conversationId/runs')", 'AI index controller must expose model run start endpoint');
assertIncludes(aiIndexController, "Post('conversations/:conversationId/runs/:runId/complete')", 'AI index controller must expose model run completion endpoint');

const aiConversationService = readText('apps/server/src/modules/common/ai-index/ai-conversation.service.ts');
assertIncludes(aiConversationService, 'common.cm_ai_conversation_m', 'AI conversation service must write common conversation records');
assertIncludes(aiConversationService, 'common.cm_ai_message_m', 'AI conversation service must write common message records');
assertIncludes(aiConversationService, 'common.cm_ai_reference_m', 'AI conversation service must write common reference records');
assertIncludes(aiConversationService, 'common.cm_ai_run_m', 'AI conversation service must write common model run records');
assertIncludes(aiConversationService, 'common.cm_ai_run_source_r', 'AI conversation service must write common model run source records');
assertIncludes(aiConversationService, '$transaction', 'AI conversation service must write message/run audit records transactionally');
assertIncludes(aiConversationService, 'owner_user_id = $2', 'AI conversation service must scope reads and writes to the current owner user');

const dmsSearchProvider = readText('apps/server/src/modules/dms/search/search.provider.ts');
assertIncludes(dmsSearchProvider, '../../common/ai-index/ai-azure-provider.js', 'DMS provider must delegate Azure provider creation to common AI provider');

const dmsSearchModule = readText('apps/server/src/modules/dms/search/search.module.ts');
assertIncludes(dmsSearchModule, 'CommonAiIndexModule', 'DMS search module must import CommonAiIndexModule');
assertIncludes(dmsSearchModule, 'DmsAiIndexAdapter', 'DMS search module must provide DmsAiIndexAdapter');

const dmsAiIndexAdapter = readText('apps/server/src/modules/dms/search/dms-ai-index.adapter.ts');
assertIncludes(dmsAiIndexAdapter, 'AiEmbeddingProviderService', 'DMS AI adapter must inspect common embedding provider readiness');
assertIncludes(dmsAiIndexAdapter, "getStatus('default').ready", 'DMS AI adapter must gate semantic/vector/RAG capabilities on provider readiness');
assertIncludes(dmsAiIndexAdapter, 'semantic: embeddingReady', 'DMS AI adapter semantic capability must follow provider readiness');
assertIncludes(dmsAiIndexAdapter, 'vector: embeddingReady', 'DMS AI adapter vector capability must follow provider readiness');
assertIncludes(dmsAiIndexAdapter, 'ragContext: embeddingReady', 'DMS AI adapter RAG context capability must follow provider readiness');

const bmsAccessTypes = readText('packages/types/src/bms/access.ts');
assertIncludes(bmsAccessTypes, 'BmsOpportunityAccessSnapshot', 'BMS types must expose opportunity access snapshots');
assertIncludes(bmsAccessTypes, 'BmsCustomerAccessSnapshot', 'BMS types must expose customer access snapshots');
assertIncludes(bmsAccessTypes, 'canViewCustomerActivity', 'BMS customer access snapshots must expose customer activity read capability');
assertIncludes(bmsAccessTypes, 'PermissionResolutionTrace', 'BMS access snapshots must carry shared permission policy trace');

assertIncludes(bmsQuoteTypes, 'BmsOpportunityQuotePreview', 'BMS types must expose opportunity quote preview contract');
assertIncludes(bmsQuoteTypes, 'BmsQuotePreviewWorkflow', 'BMS quote preview must separate workflow metadata from line totals');
assertIncludes(bmsQuoteTypes, 'unavailableActions', 'BMS quote preview must mark document/contract actions as unavailable until implemented');

const bmsBusinessPlanMonthlyTypes = readText('packages/types/src/bms/business-plan.ts');
assertIncludes(bmsBusinessPlanMonthlyTypes, 'BmsBusinessPlanMonthlyPlanInputRequest', 'BMS business plan types must expose monthly direct input requests');
assertIncludes(bmsBusinessPlanMonthlyTypes, 'monthlyPlanRevenueAmounts: number[]', 'BMS business plan lines must expose 12-month plan revenue values');
assertIncludes(bmsBusinessPlanMonthlyTypes, 'monthlyPlanInputMode', 'BMS business plan lines must identify manual versus distributed monthly input');

const bmsCostPlanTypes = readText('packages/types/src/bms/cost-plan.ts');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanInternalMonthlyInputRequest', 'BMS cost plan types must expose internal monthly input requests');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanInternalInputStatus', 'BMS cost plan types must expose internal monthly input workflow status');
assertIncludes(bmsCostPlanTypes, 'monthlyPlanAmounts: number[]', 'BMS cost plan internal monthly input must carry 12 monthly plan amounts');
assertIncludes(bmsCostPlanTypes, 'monthlyActualAmounts: number[]', 'BMS cost plan internal monthly input must carry 12 monthly actual amounts');
assertIncludes(bmsCostPlanTypes, 'internalCostConfirmedRowCount: number', 'BMS cost plan summary must expose confirmed internal monthly input counts');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanInternalMonthlyWorkflowResult', 'BMS cost plan types must expose internal monthly confirmation workflow results');
assertIncludes(bmsCostPlanTypes, "'internal-cost-input'", 'BMS cost plan preview source types must include internal monthly input storage');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAmsVendorWbsMappingRequest', 'BMS cost plan types must expose AMS vendor-WBS mapping requests');
assertIncludes(bmsCostPlanTypes, 'amsMappedCount: number', 'BMS cost plan summary must expose stored AMS mapping counts');
assertIncludes(bmsCostPlanTypes, "'ams-vendor-mapping'", 'BMS cost plan preview source types must include AMS vendor-WBS mapping storage');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAmsExternalMonthlyInputRequest', 'BMS cost plan types must expose AMS external monthly input requests');
assertIncludes(bmsCostPlanTypes, 'amsExternalCostInputRowCount: number', 'BMS cost plan summary must expose stored AMS external monthly input counts');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAmsExternalInputStatus', 'BMS cost plan types must expose AMS external monthly input workflow status');
assertIncludes(bmsCostPlanTypes, 'amsExternalCostConfirmedRowCount: number', 'BMS cost plan summary must expose confirmed AMS external monthly input counts');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAmsExternalMonthlyWorkflowResult', 'BMS cost plan types must expose AMS external monthly confirmation workflow results');
assertIncludes(bmsCostPlanTypes, "'ams-external-cost-input'", 'BMS cost plan preview source types must include AMS external monthly input storage');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentPreview', 'BMS cost plan types must expose accounting/payment handoff previews');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentHandoff', 'BMS cost plan types must expose accounting/payment handoff snapshots');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentLine', 'BMS cost plan accounting/payment handoff must expose confirmed cost lines');
assertIncludes(bmsCostPlanTypes, "BmsCostPlanAccountingPaymentHandoffStatus = 'snapshot-created' | 'execution-evidence-updated' | 'replaced'", 'BMS cost plan accounting/payment handoff must expose execution evidence update status');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionEvidenceRequest', 'BMS cost plan types must expose accounting/payment execution evidence requests');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionEvidenceResult', 'BMS cost plan types must expose accounting/payment execution evidence results');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionRequest', 'BMS cost plan types must expose accounting/payment execution requests');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionResult extends BmsCostPlanAccountingPaymentExecutionEvidenceResult', 'BMS cost plan execution results must extend execution evidence recording results');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionArtifact', 'BMS cost plan types must expose accounting/payment execution artifacts');
assertIncludes(bmsCostPlanTypes, 'BmsCostPlanAccountingPaymentExecutionStepKey', 'BMS cost plan types must expose accounting/payment execution evidence step keys');
assertIncludes(bmsCostPlanTypes, "'ams-external-cost'", 'BMS cost plan accounting/payment lines must distinguish AMS external cost rows');
assertIncludes(bmsCostPlanTypes, 'latestHandoff', 'BMS cost plan accounting/payment preview must surface the latest handoff snapshot');
assertIncludes(bmsCostPlanTypes, 'executionEvidence: BmsCostPlanAccountingPaymentExecutionEvidenceStep[]', 'BMS cost plan accounting/payment latest handoff must surface execution evidence paths');
assertIncludes(bmsCostPlanTypes, 'unavailableActions: string[]', 'BMS cost plan accounting/payment preview must keep actual external system actions explicit');

const bmsAccessSeed = readText('packages/database/prisma/seeds/18_bms_access_policy_foundation.sql');
assertIncludes(bmsAccessSeed, 'bms.opportunity.read', 'BMS access seed must define opportunity read permission');
assertIncludes(bmsAccessSeed, 'bms.opportunity.write', 'BMS access seed must define opportunity write permission');
assertIncludes(bmsAccessSeed, 'bms.opportunity.confirm', 'BMS access seed must define opportunity confirm permission');
assertIncludes(bmsAccessSeed, 'bms.opportunity.version.manage', 'BMS access seed must define opportunity version permission');
assertIncludes(bmsAccessSeed, 'bms.customer.read', 'BMS access seed must define customer read permission');
assertIncludes(bmsAccessSeed, 'bms.customer.write', 'BMS access seed must define customer write permission');
assertIncludes(bmsAccessSeed, 'bms.customer.activity.read', 'BMS access seed must define customer activity read permission');
assertIncludes(bmsAccessSeed, 'bms.customer.activity.write', 'BMS access seed must define customer activity write permission');

const bmsAccessService = readText('apps/server/src/modules/bms/access/access.service.ts');
assertIncludes(bmsAccessService, 'resolveObjectPermissionContext', 'BMS access service must use shared object permission resolution');
assertIncludes(bmsAccessService, 'BMS_OPPORTUNITY_PERMISSION_CODES', 'BMS access service must centralize opportunity permission codes');
assertIncludes(bmsAccessService, 'BMS_CUSTOMER_PERMISSION_CODES', 'BMS access service must centralize customer permission codes');
assertIncludes(bmsAccessService, 'BMS_CUSTOMER_OBJECT_TYPE', 'BMS access service must use a stable customer object type');
assertIncludes(bmsAccessService, 'getCustomerAccess', 'BMS access service must expose customer object access snapshots');
assertIncludes(bmsAccessService, 'assertCustomerCapability', 'BMS access service must enforce customer capabilities');
assertIncludes(bmsAccessService, 'mapOpportunityPermissionsToCustomerCompatCodes', 'BMS customer access must keep opportunity-permission compatibility during rollout');
assertIncludes(bmsAccessService, 'bms.opportunity.confirm', 'BMS access service must expose confirm capability');
assertIncludes(bmsAccessService, 'isOwnerNameMatch', 'BMS access service must keep owner-name baseline explicit until owner ids are modeled');

const bmsAccessServiceSpec = readText('apps/server/src/modules/bms/access/access.service.spec.ts');
assertIncludes(bmsAccessServiceSpec, 'adds owner-name baseline permissions before object exception resolution', 'BMS access service spec must cover owner baseline policy');
assertIncludes(bmsAccessServiceSpec, 'lets object-level revokes remove owner-name write access', 'BMS access service spec must cover object revoke precedence');
assertIncludes(bmsAccessServiceSpec, 'returns global BMS customer access from customer permissions', 'BMS access service spec must cover customer global permissions');
assertIncludes(bmsAccessServiceSpec, 'adds customer owner baseline permissions before customer object exception resolution', 'BMS access service spec must cover customer owner baseline policy');
assertIncludes(bmsAccessServiceSpec, 'lets customer object-level revokes remove owner activity write access', 'BMS access service spec must cover customer object revoke precedence');

const bmsOpportunityService = readText('apps/server/src/modules/bms/opportunity/opportunity.service.ts');
assertIncludes(bmsOpportunityService, 'DatabaseService', 'BMS opportunity service must read the RDB ledger');
assertIncludes(bmsOpportunityService, 'bmsOpportunity.findMany', 'BMS opportunity service must list opportunities from BMS RDB');
assertIncludes(bmsOpportunityService, 'bmsOpportunity.findFirst', 'BMS opportunity service must resolve opportunity details from BMS RDB');
assertIncludes(bmsOpportunityService, 'opportunityCode', 'BMS opportunity service must preserve external opportunity codes');
assertIncludes(bmsOpportunityService, 'AiIndexingService', 'BMS opportunity service must use the common AI index job queue');
assertIncludes(bmsOpportunityService, 'queueOpportunityAiIndexJob', 'BMS opportunity service must centralize opportunity AI index job queueing');
assertIncludes(bmsOpportunityService, "sourceApp: 'bms'", 'BMS opportunity service must queue BMS source app jobs');
assertIncludes(bmsOpportunityService, "entityType: 'opportunity'", 'BMS opportunity service must queue opportunity entity jobs');
assertIncludes(bmsOpportunityService, "'opportunity_created'", 'BMS opportunity create must queue AI index upsert');
assertIncludes(bmsOpportunityService, "'opportunity_updated'", 'BMS opportunity update must queue AI index upsert');
assertIncludes(bmsOpportunityService, "'opportunity_confirmed'", 'BMS opportunity confirm must queue AI index upsert');
assertIncludes(bmsOpportunityService, "'opportunity_reopened'", 'BMS opportunity reopen must queue AI index upsert');
assertIncludes(bmsOpportunityService, "'opportunity_version_added'", 'BMS opportunity version add must queue AI index upsert');
assertIncludes(bmsOpportunityService, 'selectLatestOpportunityRows', 'BMS opportunity list must collapse rows to latest versions per group');
assertIncludes(bmsOpportunityService, 'addOpportunityVersion', 'BMS opportunity service must expose explicit version addition');
assertIncludes(bmsOpportunityService, 'calculateSpecialDiscountAmount', 'BMS opportunity service must calculate special discount amounts server-side');
assertIncludes(bmsOpportunityService, 'revenueSubtotal', 'BMS opportunity service must keep gross revenue separate from final revenue');
assertIncludes(bmsOpportunityService, 'costLineCodesByClientId', 'BMS opportunity service must remap draft linked cost ids to persisted line codes');
assertIncludes(bmsOpportunityService, 'listOpportunityHistory', 'BMS opportunity service must expose the BMS history ledger');
assertIncludes(bmsOpportunityService, 'bmsOpportunityHistory.findMany', 'BMS opportunity service must read opportunity history from BMS RDB history rows');
assertIncludes(bmsOpportunityService, 'getQuotePreview', 'BMS opportunity service must expose derived quote preview reads');
assertIncludes(bmsOpportunityService, 'toQuotePreview', 'BMS quote preview must be derived from opportunity ledger data');
assertIncludes(bmsOpportunityService, 'QUOTE_UNAVAILABLE_ACTIONS', 'BMS quote preview must not claim PDF/Word/DMS/contract actions are implemented');
assertIncludes(bmsOpportunityService, 'BMS opportunity AI index job queue failed', 'BMS opportunity writes must degrade gracefully when AI queueing fails');
assertNotIncludes(bmsOpportunityService, 'BMS_OPPORTUNITIES', 'BMS opportunity service must not use fixture data as its canonical source');

assertIncludes(bmsOpportunityController, '@UseGuards(RolesGuard, BmsOpportunityFeatureGuard)', 'BMS opportunity controller must use shared auth plus BMS feature guard');
assertIncludes(bmsOpportunityController, "@Get('access/me')", 'BMS opportunity controller must expose global access snapshot');
assertIncludes(bmsOpportunityController, "@Get(':id/access')", 'BMS opportunity controller must expose object access snapshot');
assertIncludes(bmsOpportunityController, "RequireBmsOpportunityFeature('canCreateOpportunity')", 'BMS opportunity create must require BMS create capability');
assertIncludes(bmsOpportunityController, "RequireBmsOpportunityFeature('canEditOpportunity'", 'BMS opportunity update must require BMS edit capability');
assertIncludes(bmsOpportunityController, "RequireBmsOpportunityFeature('canConfirmOpportunity'", 'BMS opportunity confirm/reopen must require BMS confirm capability');
assertIncludes(bmsOpportunityController, "RequireBmsOpportunityFeature('canAddVersion'", 'BMS opportunity version add must require BMS version capability');
assertIncludes(bmsOpportunityController, "@Get(':id/history')", 'BMS opportunity controller must expose opportunity history reads');
assertIncludes(bmsOpportunityController, "@Get(':id/quote-preview')", 'BMS opportunity controller must expose quote preview reads');

assertIncludes(bmsOpportunityModule, 'CommonAiIndexModule', 'BMS opportunity module must import CommonAiIndexModule for opportunity write-hook queueing');
assertIncludes(bmsOpportunityModule, 'BmsAccessModule', 'BMS opportunity module must import BMS access guard/service module');

const bmsBusinessPlanService = readText('apps/server/src/modules/bms/business-plan/business-plan.service.ts');
const bmsBusinessPlanPerformanceActualMigration = readText('packages/database/prisma/migrations/20260709100000_add_crm_business_plan_performance_actual/migration.sql');
assertIncludes(bmsBusinessPlanPerformanceActualMigration, 'crm_business_plan_performance_actual_d', 'BMS business plan performance actual migration must create the direct actual ledger');
assertIncludes(bmsBusinessPlanPerformanceActualMigration, 'monthly_revenue_amounts', 'BMS business plan performance actual migration must store monthly revenue actuals');
assertIncludes(dbInitEntrypoint, '20260709100000_add_crm_business_plan_performance_actual', 'db-init must protect the BMS business plan performance actual migration');
assertIncludes(bmsBusinessPlanService, 'createCarryForwardSnapshot', 'BMS business plan service must expose previous-year carry-forward draft creation');
assertIncludes(bmsBusinessPlanService, 'buildCarryForwardRows', 'BMS business plan service must merge previous confirmed lines into a new draft basis');
assertIncludes(bmsBusinessPlanService, 'normalizeCarryForwardSourceBaseYear', 'BMS business plan carry-forward must validate the source base year');
assertIncludes(bmsBusinessPlanService, "'carry-forward'", 'BMS business plan carry-forward must record a stable ledger activity');
assertIncludes(bmsBusinessPlanService, 'updateMonthlyPlanLine', 'BMS business plan service must expose monthly direct input writes');
assertIncludes(bmsBusinessPlanService, 'normalizeMonthlyRevenueAmounts', 'BMS business plan monthly direct input must validate 12 monthly amounts');
assertIncludes(bmsBusinessPlanService, 'plan_monthly_revenue_amounts', 'BMS business plan monthly direct input must persist monthly amounts on line rows');
assertIncludes(bmsBusinessPlanService, "'monthly-plan-input'", 'BMS business plan monthly direct input must record a stable ledger activity');
assertIncludes(bmsBusinessPlanService, 'resolveMonthlyPlanRevenueAmounts', 'BMS business plan reads must return manual monthly inputs or distributed fallback values');
assertIncludes(bmsBusinessPlanService, 'line.monthlyPlanRevenueAmounts', 'BMS business plan performance must consume stored monthly direct input values');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_PLAN_BASIS_LABEL', 'BMS business plan performance must expose a confirmed-plan basis label');
assertIncludes(bmsBusinessPlanService, 'loadConfirmedPlan(normalized.year, organizationId, currentUser)', 'BMS business plan performance must load confirmed plan ledger rows for the requested year');
assertIncludes(bmsBusinessPlanService, 'filterConfirmedPlanPerformanceLines', 'BMS business plan performance must filter confirmed plan ledger lines by the active query');
assertIncludes(bmsBusinessPlanService, 'addConfirmedPlanPerformanceGroup', 'BMS business plan performance must add confirmed business plan ledger lines to the preview');
assertIncludes(bmsBusinessPlanService, 'loadConfirmedCostPerformanceRows', 'BMS business plan performance must load confirmed internal/AMS cost rows');
assertIncludes(bmsBusinessPlanService, 'addConfirmedCostPerformanceGroup', 'BMS business plan performance must add confirmed cost rows to the preview');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_COST_BASIS_LABEL', 'BMS business plan performance must expose a confirmed-cost basis label');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_ADJUSTED_COST_BASIS_LABEL', 'BMS business plan performance must label AMS duplicate external cost adjustments');
assertIncludes(bmsBusinessPlanService, 'toConfirmedAmsExternalWbsCodes', 'BMS business plan performance must detect confirmed AMS external WBS rows');
assertIncludes(bmsBusinessPlanService, 'amsExternalCostAdjustedActualAmountTotal', 'BMS business plan performance must track excluded duplicated contract external actual costs');
assertIncludes(bmsBusinessPlanService, 'savePerformanceActualInput', 'BMS business plan performance service must expose direct actual input writes');
assertIncludes(bmsBusinessPlanService, 'addManualActualPerformanceGroup', 'BMS business plan performance must merge direct actual input rows');
assertIncludes(bmsBusinessPlanService, "'manual-actual'", 'BMS business plan performance must label direct actual rows with a manual-actual source');
assertIncludes(bmsBusinessPlanService, 'includePlan: false', 'BMS business plan performance must not double-count contract plan amounts when a confirmed plan exists');
assertIncludes(bmsBusinessPlanService, 'includePlan: !sourceCompatible', 'BMS business plan performance must keep the fallback contract-plan basis only in extended mode without a confirmed plan');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_PLAN_BASIS_LABEL', 'BMS business plan performance must preserve the extended fallback plan basis label');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_MISSING_PLAN_BASIS_LABEL', 'BMS business plan performance must distinguish a missing confirmed plan in source-compatible mode');
assertIncludes(bmsBusinessPlanService, "options.actualBasis === 'source-compatible'", 'BMS source-compatible performance must use contract billing-plan amounts as actuals');
assertIncludes(bmsBusinessPlanService, 'distributeAnnualAmount', 'BMS business plan performance must convert annual confirmed plan amounts into monthly plan values');
assertIncludes(bmsBusinessPlanService, 'confirmedPlanCode: confirmedPlan?.code', 'BMS business plan performance summary must identify the confirmed plan code');
assertIncludes(bmsBusinessPlanService, 'BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_UNAVAILABLE_ACTIONS', 'BMS business plan performance must keep remaining write/accounting actions unavailable for confirmed-plan previews');

const bmsBusinessPlanServiceSpec = readText('apps/server/src/modules/bms/business-plan/business-plan.service.spec.ts');
assertIncludes(bmsBusinessPlanServiceSpec, 'uses confirmed business plan ledger lines as the business plan performance basis', 'BMS business plan performance spec must cover confirmed ledger basis behavior');
assertIncludes(bmsBusinessPlanServiceSpec, 'adjusts duplicated contract external costs when confirmed AMS cost inputs share the same WBS', 'BMS business plan performance spec must cover confirmed AMS duplicate cost adjustments');
assertIncludes(bmsBusinessPlanServiceSpec, 'adds manual actual input rows to the business plan performance preview', 'BMS business plan performance spec must cover direct actual row merging');
assertIncludes(bmsBusinessPlanServiceSpec, 'saves manual monthly actual input with a stable ledger activity', 'BMS business plan performance spec must cover direct actual writes');
assertIncludes(bmsBusinessPlanServiceSpec, 'uses manual monthly business plan inputs before falling back to annual distribution', 'BMS business plan spec must cover monthly direct input performance basis');
assertIncludes(bmsBusinessPlanServiceSpec, 'uses confirmed contract billing plans as actuals in source-compatible mode', 'BMS business plan performance spec must cover source-compatible billing-plan actual semantics');
assertIncludes(bmsBusinessPlanServiceSpec, 'updates a draft business plan line with monthly direct input and recalculates totals', 'BMS business plan spec must cover monthly direct input writes');
assertIncludes(bmsBusinessPlanServiceSpec, 'rejects monthly direct input for confirmed business plan ledgers', 'BMS business plan spec must reject confirmed monthly input writes');
assertIncludes(bmsBusinessPlanServiceSpec, 'creates a carry-forward draft from the previous confirmed business plan', 'BMS business plan service spec must cover previous-year carry-forward draft creation');
assertIncludes(bmsBusinessPlanServiceSpec, "row.source === 'confirmed-plan'", 'BMS business plan performance spec must assert confirmed-plan source rows');
assertIncludes(bmsBusinessPlanServiceSpec, "row.source === 'confirmed-cost'", 'BMS business plan performance spec must assert confirmed-cost source rows');
assertIncludes(bmsBusinessPlanServiceSpec, "planBasisLabel).toBe('확정 사업계획 차수 매출·외부원가 기준')", 'BMS business plan performance spec must assert confirmed-plan basis label');
assertIncludes(bmsBusinessPlanServiceSpec, "not.toContain('확정 사업계획 차수 기준 비교')", 'BMS business plan performance spec must remove confirmed-plan comparison from unavailable actions when implemented');

const bmsReportsService = readText('apps/server/src/modules/bms/reports/reports.service.ts');
assertIncludes(bmsReportsService, 'confirmReport', 'BMS reports service must expose report preview confirmation');
assertIncludes(bmsReportsService, 'reopenReportConfirmation', 'BMS reports service must expose report confirmation reopen');
assertIncludes(bmsReportsService, 'loadLatestConfirmation', 'BMS reports preview must load the latest active report confirmation');
assertIncludes(bmsReportsService, 'bms_report_confirmation_m', 'BMS reports confirmation must persist to a BMS-owned ledger');
assertIncludes(bmsReportsService, "'report-confirm'", 'BMS reports confirmation must record a stable ledger activity');
assertIncludes(bmsReportsService, "'report-reopen'", 'BMS reports confirmation reopen must record a stable ledger activity');
assertIncludes(bmsReportsService, 'BMS 보고 확정은 현재 Preview 결과를 BMS 보고 snapshot 원장으로 저장', 'BMS reports confirmation must keep the report snapshot boundary explicit');

const bmsReportsServiceSpec = readText('apps/server/src/modules/bms/reports/reports.service.spec.ts');
assertIncludes(bmsReportsServiceSpec, 'surfaces the latest confirmed report snapshot for the active filters', 'BMS reports spec must cover latest active confirmation loading');
assertIncludes(bmsReportsServiceSpec, 'confirms the current reporting preview as a BMS-owned snapshot ledger', 'BMS reports spec must cover report confirmation writes');
assertIncludes(bmsReportsServiceSpec, 'reopens a confirmed report snapshot without touching accounting or DMS state', 'BMS reports spec must cover report confirmation reopen boundaries');

const bmsReportsController = readText('apps/server/src/modules/bms/reports/reports.controller.ts');
assertIncludes(bmsReportsController, "@Post('confirm')", 'BMS reports controller must expose report confirmation writes');
assertIncludes(bmsReportsController, "@Post('confirmations/:id/reopen')", 'BMS reports controller must expose report confirmation reopen');
assertIncludes(bmsReportsController, 'confirmReport', 'BMS reports controller must delegate confirmation to the service');
assertIncludes(bmsReportsController, 'reopenReportConfirmation', 'BMS reports controller must delegate reopen to the service');

const bmsReportsDto = readText('apps/server/src/modules/bms/reports/dto/reports.dto.ts');
assertIncludes(bmsReportsDto, 'BmsReportsConfirmDto', 'BMS reports DTOs must expose report confirmation bodies');
assertIncludes(bmsReportsDto, 'memo?: string', 'BMS reports confirmation must allow a bounded memo field');

const bmsReportConfirmationMigration = readText('packages/database/prisma/migrations/20260709110000_add_crm_report_confirmation/migration.sql');
assertIncludes(bmsReportConfirmationMigration, 'crm_report_confirmation_m', 'BMS report confirmation migration must create the snapshot ledger');
assertIncludes(bmsReportConfirmationMigration, 'summary_snapshot', 'BMS report confirmation migration must persist the summary snapshot');
assertIncludes(bmsReportConfirmationMigration, 'monthly_trend_snapshot', 'BMS report confirmation migration must persist monthly trend snapshots');
assertIncludes(bmsReportConfirmationMigration, 'ux_crm_report_confirmation_m_active_basis', 'BMS report confirmation migration must keep one active confirmation per filter basis');
assertIncludes(dbInitEntrypoint, '20260709110000_add_crm_report_confirmation', 'db-init must protect the BMS report confirmation migration');

const bmsBusinessPlanController = readText('apps/server/src/modules/bms/business-plan/business-plan.controller.ts');
assertIncludes(bmsBusinessPlanController, "@Post('plans/carry-forward')", 'BMS business plan controller must expose previous-year carry-forward creation');
assertIncludes(bmsBusinessPlanController, 'createCarryForwardSnapshot', 'BMS business plan controller must delegate carry-forward creation to the service');
assertIncludes(bmsBusinessPlanController, "@Post('plans/:id/lines/:lineId/monthly-plan')", 'BMS business plan controller must expose monthly direct input writes');
assertIncludes(bmsBusinessPlanController, 'updateMonthlyPlanLine', 'BMS business plan controller must delegate monthly direct input writes to the service');
assertIncludes(bmsBusinessPlanController, "@Post('performance-actual/monthly')", 'BMS business plan controller must expose performance actual direct input writes');
assertIncludes(bmsBusinessPlanController, 'savePerformanceActualInput', 'BMS business plan controller must delegate performance actual direct input writes to the service');

const bmsBusinessPlanDto = readText('apps/server/src/modules/bms/business-plan/dto/business-plan.dto.ts');
assertIncludes(bmsBusinessPlanDto, 'BmsBusinessPlanCarryForwardDto', 'BMS business plan DTOs must expose a carry-forward body contract');
assertIncludes(bmsBusinessPlanDto, 'sourceBaseYear', 'BMS business plan carry-forward DTO must accept a source base year');
assertIncludes(bmsBusinessPlanDto, 'BmsBusinessPlanMonthlyPlanInputDto', 'BMS business plan DTOs must expose monthly direct input bodies');
assertIncludes(bmsBusinessPlanDto, 'ArrayMinSize(12)', 'BMS business plan monthly direct input must require 12 months');
assertIncludes(bmsBusinessPlanDto, 'BmsBusinessPlanPerformanceActualInputDto', 'BMS business plan DTOs must expose performance actual direct input bodies');

const bmsBusinessPlanMonthlyMigration = readText('packages/database/prisma/migrations/20260708110000_add_crm_business_plan_monthly_input/migration.sql');
assertIncludes(bmsBusinessPlanMonthlyMigration, 'plan_monthly_revenue_amounts', 'BMS business plan monthly input migration must add the monthly JSON column');
assertIncludes(dbInitEntrypoint, '20260708110000_add_crm_business_plan_monthly_input', 'db-init must protect the BMS business plan monthly input migration');

const bmsCostPlanService = readText('apps/server/src/modules/bms/cost-plan/cost-plan.service.ts');
assertIncludes(bmsCostPlanService, 'saveInternalMonthlyInput', 'BMS cost plan service must expose internal monthly cost input writes');
assertIncludes(bmsCostPlanService, 'loadInternalMonthlyRows', 'BMS cost plan preview must merge stored internal monthly inputs');
assertIncludes(bmsCostPlanService, 'bms_cost_plan_internal_monthly_d', 'BMS cost plan internal monthly inputs must persist in a BMS-owned ledger');
assertIncludes(bmsCostPlanService, "'internal-monthly-input'", 'BMS cost plan internal monthly writes must record a stable ledger activity');
assertIncludes(bmsCostPlanService, 'normalizeMonthlyAmounts', 'BMS cost plan internal monthly input must validate 12 monthly amounts');
assertIncludes(bmsCostPlanService, 'confirmInternalMonthlyInput', 'BMS cost plan service must expose internal monthly input confirmation');
assertIncludes(bmsCostPlanService, 'reopenInternalMonthlyInput', 'BMS cost plan service must expose internal monthly input reopen');
assertIncludes(bmsCostPlanService, "'internal-monthly-confirm'", 'BMS cost plan internal monthly confirmation must record a stable ledger activity');
assertIncludes(bmsCostPlanService, "'internal-monthly-reopen'", 'BMS cost plan internal monthly reopen must record a stable ledger activity');
assertIncludes(bmsCostPlanService, '확정된 내부원가 월별 입력은 확정 해제 후 수정', 'BMS cost plan service must lock confirmed internal monthly inputs against edits');
assertNotIncludes(bmsCostPlanService, "'내부원가 계획/실적 확정'", 'BMS cost plan unavailable actions must not keep internal cost confirmation after implementation');
assertIncludes(bmsCostPlanService, 'saveAmsVendorWbsMapping', 'BMS cost plan service must expose AMS vendor-WBS mapping writes');
assertIncludes(bmsCostPlanService, 'loadAmsVendorMappingRows', 'BMS cost plan preview must merge stored AMS vendor-WBS mappings');
assertIncludes(bmsCostPlanService, 'bms_cost_plan_ams_vendor_wbs_r', 'BMS cost plan AMS mappings must persist in a BMS-owned ledger');
assertIncludes(bmsCostPlanService, "'ams-vendor-wbs-mapping'", 'BMS cost plan AMS mapping writes must record a stable ledger activity');
assertIncludes(bmsCostPlanService, 'AMS 업체 매핑 필요', 'BMS cost plan AMS readiness must require a stored vendor-WBS mapping');
assertNotIncludes(bmsCostPlanService, "'AMS 업체-WBS 매핑 저장'", 'BMS cost plan unavailable actions must not keep AMS vendor-WBS mapping after implementation');
assertIncludes(bmsCostPlanService, 'saveAmsExternalMonthlyInput', 'BMS cost plan service must expose AMS external monthly input writes');
assertIncludes(bmsCostPlanService, 'loadAmsExternalMonthlyRows', 'BMS cost plan preview must merge stored AMS external monthly inputs');
assertIncludes(bmsCostPlanService, 'bms_cost_plan_ams_external_monthly_d', 'BMS cost plan AMS external inputs must persist in a BMS-owned ledger');
assertIncludes(bmsCostPlanService, "'ams-external-monthly-input'", 'BMS cost plan AMS external monthly writes must record a stable ledger activity');
assertIncludes(bmsCostPlanService, 'confirmAmsExternalMonthlyInput', 'BMS cost plan service must expose AMS external monthly settlement confirmation');
assertIncludes(bmsCostPlanService, 'reopenAmsExternalMonthlyInput', 'BMS cost plan service must expose AMS external monthly settlement reopen');
assertIncludes(bmsCostPlanService, "'ams-external-monthly-confirm'", 'BMS cost plan AMS external monthly settlement confirmation must record a stable ledger activity');
assertIncludes(bmsCostPlanService, "'ams-external-monthly-reopen'", 'BMS cost plan AMS external monthly settlement reopen must record a stable ledger activity');
assertIncludes(bmsCostPlanService, '확정된 AMS 외부원가 월별 입력은 확정 해제 후 수정', 'BMS cost plan service must lock confirmed AMS external monthly inputs against edits');
assertNotIncludes(bmsCostPlanService, "'AMS 외부원가 월별 저장'", 'BMS cost plan unavailable actions must not keep AMS external monthly storage after implementation');
assertNotIncludes(bmsCostPlanService, "'AMS 외부원가 정산 확정'", 'BMS cost plan unavailable actions must not keep AMS external settlement confirmation after implementation');
assertIncludes(bmsCostPlanService, 'getAccountingPaymentPreview', 'BMS cost plan service must expose accounting/payment handoff previews');
assertIncludes(bmsCostPlanService, 'createAccountingPaymentHandoff', 'BMS cost plan service must expose accounting/payment handoff snapshot writes');
assertIncludes(bmsCostPlanService, 'executeAccountingPayment', 'BMS cost plan service must expose accounting/payment execution');
assertIncludes(bmsCostPlanService, 'buildAccountingPaymentExecutionArtifacts', 'BMS cost plan service must generate accounting/payment execution artifacts');
assertIncludes(bmsCostPlanService, 'bms-demo-accounting://handoffs/', 'BMS cost plan execution must use a stable demo accounting evidence namespace');
assertIncludes(bmsCostPlanService, 'recordAccountingPaymentExecutionEvidence', 'BMS cost plan service must record external accounting/payment execution evidence');
assertIncludes(bmsCostPlanService, 'mergeAccountingPaymentExecutionEvidence', 'BMS cost plan service must merge accounting/payment execution evidence snapshots');
assertIncludes(bmsCostPlanService, 'resolveAccountingPaymentExecutionEvidence', 'BMS cost plan service must reload accounting/payment execution evidence snapshots');
assertIncludes(bmsCostPlanService, 'loadLatestAccountingPaymentHandoff', 'BMS cost plan handoff preview must load the latest active handoff snapshot');
assertIncludes(bmsCostPlanService, 'bms_cost_plan_accounting_handoff_m', 'BMS cost plan accounting/payment handoffs must persist in a BMS-owned ledger');
assertIncludes(bmsCostPlanService, "'accounting-payment-handoff-create'", 'BMS cost plan accounting/payment handoff writes must record a stable ledger activity');
assertIncludes(bmsCostPlanService, "'accounting-payment-execution-evidence-record'", 'BMS cost plan accounting/payment execution evidence writes must record a stable ledger activity');
assertIncludes(bmsCostPlanService, "'execution-evidence-updated'", 'BMS cost plan accounting/payment handoff must keep a distinct execution evidence status');
assertIncludes(bmsCostPlanService, '실제 ERP/API 반영은 외부 회계·지급 시스템', 'BMS cost plan accounting/payment boundary must keep actual external system posting out of scope');
assertIncludes(bmsCostPlanService, '확정된 내부원가 또는 AMS 정산 확정 row가 필요합니다.', 'BMS cost plan accounting/payment handoff must require confirmed cost rows');

const bmsCostPlanServiceSpec = readText('apps/server/src/modules/bms/cost-plan/cost-plan.service.spec.ts');
assertIncludes(bmsCostPlanServiceSpec, 'merges stored internal monthly cost inputs into the cost plan preview', 'BMS cost plan spec must cover stored internal monthly input preview merging');
assertIncludes(bmsCostPlanServiceSpec, 'saves monthly internal cost inputs with a stable ledger activity', 'BMS cost plan spec must cover internal monthly input writes');
assertIncludes(bmsCostPlanServiceSpec, 'counts confirmed internal monthly cost inputs in the preview', 'BMS cost plan spec must cover confirmed internal monthly input preview counts');
assertIncludes(bmsCostPlanServiceSpec, 'rejects monthly internal cost edits after confirmation', 'BMS cost plan spec must cover confirmed internal monthly edit locking');
assertIncludes(bmsCostPlanServiceSpec, 'confirms monthly internal cost inputs with a stable ledger activity', 'BMS cost plan spec must cover internal monthly confirmation writes');
assertIncludes(bmsCostPlanServiceSpec, 'reopens confirmed monthly internal cost inputs with a stable ledger activity', 'BMS cost plan spec must cover internal monthly reopen writes');
assertIncludes(bmsCostPlanServiceSpec, 'merges stored AMS vendor-WBS mappings into readiness', 'BMS cost plan spec must cover stored AMS mapping readiness');
assertIncludes(bmsCostPlanServiceSpec, 'saves AMS vendor-WBS mappings with a stable ledger activity', 'BMS cost plan spec must cover AMS mapping writes');
assertIncludes(bmsCostPlanServiceSpec, 'merges stored AMS external monthly cost inputs into the cost plan preview', 'BMS cost plan spec must cover stored AMS external monthly input preview merging');
assertIncludes(bmsCostPlanServiceSpec, 'saves AMS external monthly cost inputs with a stable ledger activity', 'BMS cost plan spec must cover AMS external monthly input writes');
assertIncludes(bmsCostPlanServiceSpec, 'counts confirmed AMS external monthly cost inputs in the cost plan preview', 'BMS cost plan spec must cover confirmed AMS external monthly input preview counts');
assertIncludes(bmsCostPlanServiceSpec, 'rejects AMS external monthly cost edits after settlement confirmation', 'BMS cost plan spec must cover confirmed AMS external monthly edit locking');
assertIncludes(bmsCostPlanServiceSpec, 'confirms AMS external monthly cost inputs with a stable ledger activity', 'BMS cost plan spec must cover AMS external monthly confirmation writes');
assertIncludes(bmsCostPlanServiceSpec, 'reopens confirmed AMS external monthly cost inputs with a stable ledger activity', 'BMS cost plan spec must cover AMS external monthly reopen writes');
assertIncludes(bmsCostPlanServiceSpec, 'builds accounting/payment handoff preview from confirmed internal and AMS cost inputs', 'BMS cost plan spec must cover accounting/payment handoff preview lines');
assertIncludes(bmsCostPlanServiceSpec, 'records accounting/payment handoff snapshots with a stable ledger activity', 'BMS cost plan spec must cover accounting/payment handoff writes');
assertIncludes(bmsCostPlanServiceSpec, 'records external accounting/payment execution evidence on the active handoff snapshot', 'BMS cost plan spec must cover accounting/payment execution evidence recording');
assertIncludes(bmsCostPlanServiceSpec, 'external-payment://runs/pay-2026-001', 'BMS cost plan spec must assert external payment execution evidence paths');
assertIncludes(bmsCostPlanServiceSpec, 'executes accounting/payment handoff and records generated evidence steps', 'BMS cost plan spec must cover accounting/payment execution artifact generation');
assertIncludes(bmsCostPlanServiceSpec, 'bms-demo-accounting://handoffs/41/executions/demo/payment-execution', 'BMS cost plan spec must assert generated demo payment execution evidence paths');
assertIncludes(bmsCostPlanServiceSpec, 'rejects accounting/payment handoff snapshots without confirmed costs', 'BMS cost plan spec must reject handoffs without confirmed cost rows');

const bmsCostPlanController = readText('apps/server/src/modules/bms/cost-plan/cost-plan.controller.ts');
assertIncludes(bmsCostPlanController, "@Post('internal-cost/monthly')", 'BMS cost plan controller must expose internal monthly input writes');
assertIncludes(bmsCostPlanController, 'saveInternalMonthlyInput', 'BMS cost plan controller must delegate internal monthly input writes to the service');
assertIncludes(bmsCostPlanController, "@Post('internal-cost/monthly/:id/confirm')", 'BMS cost plan controller must expose internal monthly input confirmation');
assertIncludes(bmsCostPlanController, "@Post('internal-cost/monthly/:id/reopen')", 'BMS cost plan controller must expose internal monthly input reopen');
assertIncludes(bmsCostPlanController, 'confirmInternalMonthlyInput', 'BMS cost plan controller must delegate internal monthly input confirmation to the service');
assertIncludes(bmsCostPlanController, 'reopenInternalMonthlyInput', 'BMS cost plan controller must delegate internal monthly input reopen to the service');
assertIncludes(bmsCostPlanController, "@Post('ams/vendor-wbs')", 'BMS cost plan controller must expose AMS vendor-WBS mapping writes');
assertIncludes(bmsCostPlanController, 'saveAmsVendorWbsMapping', 'BMS cost plan controller must delegate AMS mapping writes to the service');
assertIncludes(bmsCostPlanController, "@Post('ams/external-cost/monthly')", 'BMS cost plan controller must expose AMS external monthly input writes');
assertIncludes(bmsCostPlanController, 'saveAmsExternalMonthlyInput', 'BMS cost plan controller must delegate AMS external monthly input writes to the service');
assertIncludes(bmsCostPlanController, "@Post('ams/external-cost/monthly/:id/confirm')", 'BMS cost plan controller must expose AMS external monthly settlement confirmation');
assertIncludes(bmsCostPlanController, "@Post('ams/external-cost/monthly/:id/reopen')", 'BMS cost plan controller must expose AMS external monthly settlement reopen');
assertIncludes(bmsCostPlanController, 'confirmAmsExternalMonthlyInput', 'BMS cost plan controller must delegate AMS external monthly settlement confirmation to the service');
assertIncludes(bmsCostPlanController, 'reopenAmsExternalMonthlyInput', 'BMS cost plan controller must delegate AMS external monthly settlement reopen to the service');
assertIncludes(bmsCostPlanController, "@Get('accounting-payment-preview')", 'BMS cost plan controller must expose accounting/payment handoff preview reads');
assertIncludes(bmsCostPlanController, "@Post('accounting-payment-handoff')", 'BMS cost plan controller must expose accounting/payment handoff snapshot writes');
assertIncludes(bmsCostPlanController, 'createAccountingPaymentHandoff', 'BMS cost plan controller must delegate accounting/payment handoff snapshot writes to the service');
assertIncludes(bmsCostPlanController, "@Post('accounting-payment-handoffs/:id/execute')", 'BMS cost plan controller must expose accounting/payment execution');
assertIncludes(bmsCostPlanController, 'executeAccountingPayment', 'BMS cost plan controller must delegate accounting/payment execution to the service');
assertIncludes(bmsCostPlanController, "@Post('accounting-payment-handoffs/:id/execution-evidence')", 'BMS cost plan controller must expose accounting/payment execution evidence recording');
assertIncludes(bmsCostPlanController, 'recordAccountingPaymentExecutionEvidence', 'BMS cost plan controller must delegate accounting/payment execution evidence recording to the service');

const bmsCostPlanDto = readText('apps/server/src/modules/bms/cost-plan/dto/cost-plan.dto.ts');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanInternalMonthlyInputDto', 'BMS cost plan DTOs must expose internal monthly input bodies');
assertIncludes(bmsCostPlanDto, 'ArrayMinSize(12)', 'BMS cost plan internal monthly input must require 12 months');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanAmsVendorWbsMappingDto', 'BMS cost plan DTOs must expose AMS vendor-WBS mapping bodies');
assertIncludes(bmsCostPlanDto, 'vendorName', 'BMS cost plan AMS mapping DTO must require a vendor name');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanAmsExternalMonthlyInputDto', 'BMS cost plan DTOs must expose AMS external monthly input bodies');
assertIncludes(bmsCostPlanDto, '12개월 AMS 외부원가 계획 입력 금액', 'BMS cost plan AMS external monthly input must document monthly plan amounts');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanAccountingPaymentHandoffDto', 'BMS cost plan DTOs must expose accounting/payment handoff bodies');
assertIncludes(bmsCostPlanDto, 'maxLength: 1000', 'BMS cost plan accounting/payment handoff memo must be bounded');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanAccountingPaymentExecutionDto', 'BMS cost plan DTOs must expose accounting/payment execution bodies');
assertIncludes(bmsCostPlanDto, 'BmsCostPlanAccountingPaymentExecutionEvidenceDto', 'BMS cost plan DTOs must expose accounting/payment execution evidence bodies');
assertIncludes(bmsCostPlanDto, 'BMS_COST_PLAN_ACCOUNTING_PAYMENT_EXECUTION_STEP_KEYS', 'BMS cost plan DTOs must restrict accounting/payment execution evidence steps');
assertIncludes(bmsCostPlanDto, 'ArrayMinSize(1)', 'BMS cost plan execution evidence DTO must require at least one evidence step');

const bmsCostPlanInternalMonthlyMigration = readText('packages/database/prisma/migrations/20260708123000_add_crm_cost_plan_internal_monthly/migration.sql');
assertIncludes(bmsCostPlanInternalMonthlyMigration, 'crm_cost_plan_internal_monthly_d', 'BMS cost plan internal monthly migration must create the input ledger');
assertIncludes(bmsCostPlanInternalMonthlyMigration, 'monthly_plan_amounts', 'BMS cost plan internal monthly migration must store monthly plan amounts');
assertIncludes(bmsCostPlanInternalMonthlyMigration, 'monthly_actual_amounts', 'BMS cost plan internal monthly migration must store monthly actual amounts');
assertIncludes(dbInitEntrypoint, '20260708123000_add_crm_cost_plan_internal_monthly', 'db-init must protect the BMS cost plan internal monthly migration');

const bmsCostPlanInternalConfirmMigration = readText('packages/database/prisma/migrations/20260708150000_add_crm_cost_plan_internal_confirmation/migration.sql');
assertIncludes(bmsCostPlanInternalConfirmMigration, 'status_code', 'BMS cost plan internal confirmation migration must add a status code');
assertIncludes(bmsCostPlanInternalConfirmMigration, 'confirmed', 'BMS cost plan internal confirmation migration must add a confirmed flag');
assertIncludes(bmsCostPlanInternalConfirmMigration, 'confirmed_at', 'BMS cost plan internal confirmation migration must add confirmation timestamps');
assertIncludes(bmsCostPlanInternalConfirmMigration, 'confirmed_by', 'BMS cost plan internal confirmation migration must add confirmation actor tracking');
assertIncludes(dbInitEntrypoint, '20260708150000_add_crm_cost_plan_internal_confirmation', 'db-init must protect the BMS cost plan internal confirmation migration');

const bmsCostPlanAmsVendorWbsMigration = readText('packages/database/prisma/migrations/20260708133000_add_crm_cost_plan_ams_vendor_wbs_mapping/migration.sql');
assertIncludes(bmsCostPlanAmsVendorWbsMigration, 'crm_cost_plan_ams_vendor_wbs_r', 'BMS cost plan AMS mapping migration must create the vendor-WBS ledger');
assertIncludes(bmsCostPlanAmsVendorWbsMigration, 'vendor_name', 'BMS cost plan AMS mapping migration must store vendor names');
assertIncludes(bmsCostPlanAmsVendorWbsMigration, 'vendor_contract_no', 'BMS cost plan AMS mapping migration must store vendor contract numbers');
assertIncludes(dbInitEntrypoint, '20260708133000_add_crm_cost_plan_ams_vendor_wbs_mapping', 'db-init must protect the BMS cost plan AMS mapping migration');

const bmsCostPlanAmsExternalMonthlyMigration = readText('packages/database/prisma/migrations/20260708143000_add_crm_cost_plan_ams_external_monthly/migration.sql');
assertIncludes(bmsCostPlanAmsExternalMonthlyMigration, 'crm_cost_plan_ams_external_monthly_d', 'BMS cost plan AMS external monthly migration must create the input ledger');
assertIncludes(bmsCostPlanAmsExternalMonthlyMigration, 'monthly_plan_amounts', 'BMS cost plan AMS external monthly migration must store monthly plan amounts');
assertIncludes(bmsCostPlanAmsExternalMonthlyMigration, 'monthly_actual_amounts', 'BMS cost plan AMS external monthly migration must store monthly actual amounts');
assertIncludes(dbInitEntrypoint, '20260708143000_add_crm_cost_plan_ams_external_monthly', 'db-init must protect the BMS cost plan AMS external monthly migration');

const bmsCostPlanAmsExternalConfirmMigration = readText('packages/database/prisma/migrations/20260708160000_add_crm_cost_plan_ams_external_confirmation/migration.sql');
assertIncludes(bmsCostPlanAmsExternalConfirmMigration, 'status_code', 'BMS cost plan AMS external confirmation migration must add a status code');
assertIncludes(bmsCostPlanAmsExternalConfirmMigration, 'confirmed', 'BMS cost plan AMS external confirmation migration must add a confirmed flag');
assertIncludes(bmsCostPlanAmsExternalConfirmMigration, 'confirmed_at', 'BMS cost plan AMS external confirmation migration must add confirmation timestamps');
assertIncludes(bmsCostPlanAmsExternalConfirmMigration, 'confirmed_by', 'BMS cost plan AMS external confirmation migration must add confirmation actor tracking');
assertIncludes(dbInitEntrypoint, '20260708160000_add_crm_cost_plan_ams_external_confirmation', 'db-init must protect the BMS cost plan AMS external confirmation migration');

const bmsCostPlanAccountingHandoffMigration = readText('packages/database/prisma/migrations/20260709133000_add_crm_cost_plan_accounting_handoff/migration.sql');
assertIncludes(bmsCostPlanAccountingHandoffMigration, 'crm_cost_plan_accounting_handoff_m', 'BMS cost plan accounting/payment handoff migration must create the snapshot ledger');
assertIncludes(bmsCostPlanAccountingHandoffMigration, 'preview_snapshot', 'BMS cost plan accounting/payment handoff migration must store preview snapshots');
assertIncludes(bmsCostPlanAccountingHandoffMigration, 'lines_snapshot', 'BMS cost plan accounting/payment handoff migration must store line snapshots');
assertIncludes(bmsCostPlanAccountingHandoffMigration, 'Accounting voucher issuance and payment execution remain external', 'BMS cost plan accounting/payment handoff migration must keep external execution out of scope');
assertIncludes(dbInitEntrypoint, '20260709133000_add_crm_cost_plan_accounting_handoff', 'db-init must protect the BMS cost plan accounting/payment handoff migration');

const bmsCostPlanAccountingExecutionEvidenceMigration = readText('packages/database/prisma/migrations/20260709143000_add_crm_cost_plan_accounting_execution_evidence/migration.sql');
assertIncludes(bmsCostPlanAccountingExecutionEvidenceMigration, 'execution_evidence_snapshot', 'BMS cost plan accounting/payment execution evidence migration must store external evidence snapshots');
assertIncludes(bmsCostPlanAccountingExecutionEvidenceMigration, 'execution_evidence_updated_at', 'BMS cost plan accounting/payment execution evidence migration must store evidence update timestamps');
assertIncludes(bmsCostPlanAccountingExecutionEvidenceMigration, 'voucher issuance and payment execution remain external', 'BMS cost plan accounting/payment execution evidence migration must keep external execution out of scope');
assertIncludes(dbInitEntrypoint, '20260709143000_add_crm_cost_plan_accounting_execution_evidence', 'db-init must protect the BMS cost plan accounting/payment execution evidence migration');

const bmsCustomerService = readText('apps/server/src/modules/bms/customer/customer.service.ts');
assertIncludes(bmsCustomerService, 'queueBmsAiIndexJob', 'BMS customer service must centralize customer/activity AI index job queueing');
assertIncludes(bmsCustomerService, 'queueAiIndexBackfill', 'BMS customer service must expose controlled customer/activity AI index backfill queueing');
assertIncludes(bmsCustomerService, 'DEFAULT_CUSTOMER_AI_INDEX_BACKFILL_LIMIT', 'BMS customer/activity backfill must define a default limit');
assertIncludes(bmsCustomerService, 'MAX_CUSTOMER_AI_INDEX_BACKFILL_LIMIT', 'BMS customer/activity backfill must define a maximum limit');
assertIncludes(bmsCustomerService, 'bms_customer_activity_backfill_requested', 'BMS customer/activity backfill must use a stable default reason code');
assertIncludes(bmsCustomerService, "sourceApp: 'bms'", 'BMS customer service must queue BMS source app jobs');
assertIncludes(bmsCustomerService, "entityType,\n        entityId", 'BMS customer service must queue customer/activity entity jobs');
assertIncludes(bmsCustomerService, "jobType === 'backfill'", 'BMS customer service must distinguish backfill job priority');
assertIncludes(bmsCustomerService, 'priority: 30', 'BMS customer/activity backfill jobs must use controlled low-priority queueing');
assertIncludes(bmsCustomerService, "'customer_created'", 'BMS customer create must queue AI index upsert');
assertIncludes(bmsCustomerService, "'customer_updated'", 'BMS customer update must queue AI index upsert');
assertIncludes(bmsCustomerService, "'customer_activity_created'", 'BMS customer activity create must queue AI index upsert');
assertIncludes(bmsCustomerService, 'bmsCustomer.findMany', 'BMS customer service must read customer rows from BMS RDB');
assertIncludes(bmsCustomerService, 'bmsCustomerActivity.findMany', 'BMS customer service must read activity rows for controlled backfill');
assertIncludes(bmsCustomerService, 'bmsCustomerActivity.create', 'BMS customer service must persist customer activities in BMS RDB');

const bmsCustomerController = readText('apps/server/src/modules/bms/customer/customer.controller.ts');
assertIncludes(bmsCustomerController, '@UseGuards(RolesGuard, BmsOpportunityFeatureGuard, BmsCustomerFeatureGuard)', 'BMS customer controller must use shared auth plus BMS customer feature guard');
assertIncludes(bmsCustomerController, 'RequireBmsCustomerFeature', 'BMS customer controller must use customer feature requirements');
assertIncludes(bmsCustomerController, "@Get('access/me')", 'BMS customer controller must expose global customer access snapshot');
assertIncludes(bmsCustomerController, "@Get(':id/access')", 'BMS customer controller must expose customer object access snapshot');
assertIncludes(bmsCustomerController, "RequireBmsCustomerFeature('canViewCustomer')", 'BMS customer list/detail must require customer read capability');
assertIncludes(bmsCustomerController, "RequireBmsCustomerFeature('canCreateCustomer')", 'BMS customer create must require customer create capability');
assertIncludes(bmsCustomerController, "RequireBmsCustomerFeature('canEditCustomer'", 'BMS customer update must require customer edit capability');
assertIncludes(bmsCustomerController, "RequireBmsCustomerFeature('canViewCustomerActivity'", 'BMS customer activity list must require activity read capability');
assertIncludes(bmsCustomerController, "RequireBmsCustomerFeature('canCreateCustomerActivity'", 'BMS customer activity create must require activity create capability');
assertIncludes(bmsCustomerController, 'BmsCustomerAiIndexBackfillDto', 'BMS customer controller must use the shared AI index backfill DTO');
assertIncludes(bmsCustomerController, "@Post('ai-index/backfill')", 'BMS customer controller must expose a controlled AI index backfill endpoint');
assertIncludes(bmsCustomerController, "@Roles('admin')", 'BMS customer/activity AI index backfill endpoint must require system override/admin access');
assertIncludes(bmsCustomerController, 'queueAiIndexBackfill', 'BMS customer controller must delegate controlled backfill to CustomerService');

const bmsCustomerModule = readText('apps/server/src/modules/bms/customer/customer.module.ts');
assertIncludes(bmsCustomerModule, 'CommonAiIndexModule', 'BMS customer module must import CommonAiIndexModule for customer/activity write-hook queueing');
assertIncludes(bmsCustomerModule, 'BmsAccessModule', 'BMS customer module must import BMS access guard/service module');

const bmsSearchModule = readText('apps/server/src/modules/bms/search/search.module.ts');
assertIncludes(bmsSearchModule, 'CommonAiIndexModule', 'BMS search module must import CommonAiIndexModule');
assertIncludes(bmsSearchModule, 'BmsAiIndexAdapter', 'BMS search module must provide BmsAiIndexAdapter');
assertIncludes(bmsSearchModule, 'CustomerModule', 'BMS search module must import CustomerModule for customer common search results');

const bmsAiIndexAdapter = readText('apps/server/src/modules/bms/search/bms-ai-index.adapter.ts');
assertIncludes(bmsAiIndexAdapter, "readonly sourceApp = 'bms'", 'BMS AI adapter must register BMS source app');
assertIncludes(bmsAiIndexAdapter, "readonly adapterCode = 'bms.opportunity.ai-index'", 'BMS AI adapter must expose stable adapter code');
assertIncludes(bmsAiIndexAdapter, "value === 'opportunity' || value === 'customer' || value === 'activity'", 'BMS AI adapter must explicitly scope supported BMS entity types');
assertIncludes(bmsAiIndexAdapter, 'findOpportunityProjection', 'BMS AI adapter must project opportunity RDB rows');
assertIncludes(bmsAiIndexAdapter, 'bmsOpportunity.findUnique', 'BMS AI adapter must read BMS opportunity rows from RDB');
assertIncludes(bmsAiIndexAdapter, "entityType: 'opportunity'", 'BMS AI adapter projection must use opportunity entity type');
assertIncludes(bmsAiIndexAdapter, 'findCustomerProjection', 'BMS AI adapter must project customer RDB rows');
assertIncludes(bmsAiIndexAdapter, 'bmsCustomer.findUnique', 'BMS AI adapter must read BMS customer rows from RDB');
assertIncludes(bmsAiIndexAdapter, "entityType: 'customer'", 'BMS AI adapter projection must use customer entity type');
assertIncludes(bmsAiIndexAdapter, 'findActivityProjection', 'BMS AI adapter must project customer activity RDB rows');
assertIncludes(bmsAiIndexAdapter, 'bmsCustomerActivity.findUnique', 'BMS AI adapter must read BMS customer activity rows from RDB');
assertIncludes(bmsAiIndexAdapter, "entityType: 'activity'", 'BMS AI adapter projection must use activity entity type');
assertIncludes(bmsAiIndexAdapter, "target: {\n          sourceApp: 'bms'", 'BMS AI adapter projection target must stay in BMS');
assertIncludes(bmsAiIndexAdapter, "accessScope: 'policy'", 'BMS AI adapter must use policy-scoped projection');
assertIncludes(bmsAiIndexAdapter, 'ownerUserIds', 'BMS AI adapter ACL snapshots must preserve object owner user candidates');
assertIncludes(bmsAiIndexAdapter, 'bms-policy-or-owner', 'BMS AI adapter ACL snapshots must identify owner-aware BMS policy');
assertIncludes(bmsAiIndexAdapter, "contextEligible: true", 'BMS AI adapter must make policy-filtered BMS context retrievable');
assertIncludes(bmsAiIndexAdapter, "getStatus('default').ready", 'BMS AI adapter must gate semantic/vector/RAG capabilities on provider readiness');
assertIncludes(bmsAiIndexAdapter, 'semantic: embeddingReady', 'BMS AI adapter semantic capability must follow provider readiness');
assertIncludes(bmsAiIndexAdapter, 'vector: embeddingReady', 'BMS AI adapter vector capability must follow provider readiness');
assertIncludes(bmsAiIndexAdapter, 'ragContext: embeddingReady', 'BMS AI adapter RAG context capability must follow provider readiness');

const bmsAiIndexAdapterSpec = readText('apps/server/src/modules/bms/search/bms-ai-index.adapter.spec.ts');
assertIncludes(bmsAiIndexAdapterSpec, 'provider-gated BMS opportunity domain adapter', 'BMS AI adapter spec must cover provider-gated capabilities');
assertIncludes(bmsAiIndexAdapterSpec, 'projects BMS opportunity RDB rows', 'BMS AI adapter spec must cover RDB projection');
assertIncludes(bmsAiIndexAdapterSpec, 'bms-opportunity-financials', 'BMS AI adapter spec must cover deterministic opportunity chunk keys');
assertIncludes(bmsAiIndexAdapterSpec, 'projects BMS customer rows', 'BMS AI adapter spec must cover customer projection');
assertIncludes(bmsAiIndexAdapterSpec, 'projects BMS customer activity rows', 'BMS AI adapter spec must cover customer activity projection');
assertIncludes(bmsAiIndexAdapterSpec, 'bms-customer-activities', 'BMS AI adapter spec must cover deterministic customer chunk keys');
assertIncludes(bmsAiIndexAdapterSpec, "ownerUserIds: ['77']", 'BMS AI adapter spec must cover customer owner ACL candidates');
assertIncludes(bmsAiIndexAdapterSpec, "ownerUserIds: ['88', '77']", 'BMS AI adapter spec must cover activity and parent customer owner ACL candidates');

const bmsOpportunityServiceSpec = readText('apps/server/src/modules/bms/opportunity/opportunity.service.spec.ts');
assertIncludes(bmsOpportunityServiceSpec, 'BMS RDB ledger', 'BMS opportunity service spec must cover RDB ledger reads');
assertIncludes(bmsOpportunityServiceSpec, 'read-only integration boundaries', 'BMS opportunity service spec must preserve BMS/PMS/DMS boundaries');
assertIncludes(bmsOpportunityServiceSpec, 'calculated revenue and cost totals', 'BMS opportunity service spec must cover create totals');
assertIncludes(bmsOpportunityServiceSpec, "sourceApp: 'bms'", 'BMS opportunity service spec must cover AI index write-hook queueing');
assertIncludes(bmsOpportunityServiceSpec, 'rejects direct updates for confirmed opportunities', 'BMS opportunity service spec must cover confirmed row locking');
assertIncludes(bmsOpportunityServiceSpec, 'confirms an active opportunity without creating a new version or contract handoff', 'BMS opportunity service spec must cover confirm locking');
assertIncludes(bmsOpportunityServiceSpec, 'reopens a confirmed opportunity back to proposal editing', 'BMS opportunity service spec must cover reopen unlocking');
assertIncludes(bmsOpportunityServiceSpec, 'lists all versions in an opportunity group in version order', 'BMS opportunity service spec must cover version listing');
assertIncludes(bmsOpportunityServiceSpec, 'adds a draft version from the confirmed latest opportunity without contract handoff', 'BMS opportunity service spec must cover version addition');
assertIncludes(bmsOpportunityServiceSpec, 'rejects direct updates for previous opportunity versions', 'BMS opportunity service spec must cover previous version read-only behavior');
assertIncludes(bmsOpportunityServiceSpec, 'applies payment terms and rate-based special discounts', 'BMS opportunity service spec must cover payment terms and special discount calculations');
assertIncludes(bmsOpportunityServiceSpec, 'remaps linked revenue rows from draft cost ids to persisted cost line codes', 'BMS opportunity service spec must cover linked cost id remapping');
assertIncludes(bmsOpportunityServiceSpec, 'lists opportunity history from the BMS history ledger', 'BMS opportunity service spec must cover history ledger reads');
assertIncludes(bmsOpportunityServiceSpec, 'derives a read-only quote preview from opportunity revenue lines without generating documents', 'BMS opportunity service spec must cover quote preview derivation');
assertIncludes(bmsOpportunityServiceSpec, 'executes quote DMS lifecycle artifacts and records returned evidence on the active handoff', 'BMS opportunity service spec must cover quote DMS lifecycle execution');

const bmsCustomerServiceSpec = readText('apps/server/src/modules/bms/customer/customer.service.spec.ts');
assertIncludes(bmsCustomerServiceSpec, 'queues controlled BMS customer/activity AI index backfill jobs', 'BMS customer service spec must cover controlled customer/activity backfill queueing');
assertIncludes(bmsCustomerServiceSpec, 'reports BMS customer/activity AI index backfill queue failures without aborting the batch', 'BMS customer service spec must cover backfill failure summaries');
assertIncludes(bmsCustomerServiceSpec, 'rejects invalid BMS customer/activity AI index backfill ids before querying', 'BMS customer service spec must reject invalid backfill IDs');

const bmsCustomerWorkspace = readText('apps/web/bms/src/components/pages/customers/CustomerWorkspaceClient.tsx');
assertIncludes(bmsCustomerWorkspace, 'BmsCustomerGlobalAccessSnapshot', 'BMS customer workspace must type global customer access responses through shared contracts');
assertIncludes(bmsCustomerWorkspace, 'BmsCustomerAccessSnapshot', 'BMS customer workspace must type object customer access responses through shared contracts');
// 화면은 공용 클라이언트의 고객 엔드포인트 모듈로 호출한다(CORE-API-02). 경로는 엔드포인트 모듈에서 확인한다.
const bmsCustomerEndpoints = readText('apps/web/bms/src/lib/api/endpoints/customers.ts');
assertIncludes(bmsCustomerEndpoints, "const BASE = '/bms/customers';", 'BMS customer endpoints must target the BMS customer proxy');
assertIncludes(bmsCustomerEndpoints, 'url: `${BASE}/access`', 'BMS customer endpoints must fetch global customer access snapshots');
assertIncludes(bmsCustomerEndpoints, 'url: `${customerPath(id)}/access`', 'BMS customer endpoints must fetch customer object access snapshots');
assertIncludes(bmsCustomerWorkspace, 'customersApi.globalAccess(', 'BMS customer workspace must fetch global customer access snapshots');
assertIncludes(bmsCustomerWorkspace, 'customersApi.access(', 'BMS customer workspace must fetch customer object access snapshots');
assertIncludes(bmsCustomerWorkspace, 'canCreateCustomer', 'BMS customer workspace must gate customer create using BMS access snapshot');
assertIncludes(bmsCustomerWorkspace, 'canEditCustomer', 'BMS customer workspace must gate customer update using BMS access snapshot');
assertIncludes(bmsCustomerWorkspace, 'canViewCustomerActivity', 'BMS customer workspace must gate customer activity reads using BMS access snapshot');
assertIncludes(bmsCustomerWorkspace, 'canCreateCustomerActivity', 'BMS customer workspace must gate customer activity create using BMS access snapshot');
assertIncludes(bmsCustomerWorkspace, '고객 활동 조회 권한이 없습니다.', 'BMS customer workspace must show activity read denial state');
assertIncludes(bmsCustomerWorkspace, '고객 저장 권한을 확인하는 중입니다.', 'BMS customer workspace must expose customer access loading state');

// The workspace reaches the server through its endpoint module (CORE-API-02), so contracts are checked across both.
const bmsOpportunityWorkspaceScreen = readText('apps/web/bms/src/components/pages/opportunities/OpportunityWorkspaceClient.tsx');
const bmsOpportunityWorkspace = `${bmsOpportunityWorkspaceScreen}\n${readText('apps/web/bms/src/lib/api/endpoints/opportunities.ts')}`;
assertIncludes(bmsOpportunityWorkspaceScreen, 'opportunitiesApi.createQuoteDmsDraft(', 'BMS opportunity workspace must save quote DMS drafts through its endpoint module');
assertIncludes(bmsOpportunityWorkspaceScreen, 'opportunitiesApi.executeQuoteDmsLifecycle(', 'BMS opportunity workspace must run quote DMS execution through its endpoint module');
assertIncludes(bmsOpportunityWorkspace, 'paymentTermLabels', 'BMS opportunity workspace must expose payment term choices');
assertIncludes(bmsOpportunityWorkspace, 'Special DC', 'BMS opportunity workspace must show special discount controls and summary');
assertIncludes(bmsOpportunityWorkspace, '최종 매출', 'BMS opportunity workspace must distinguish discounted final revenue');
assertIncludes(bmsOpportunityWorkspace, 'syncLinkedRevenueLines', 'BMS opportunity workspace must sync linked cost rows into revenue rows');
assertIncludes(bmsOpportunityWorkspace, '매출단가', 'BMS opportunity workspace must expose linked cost revenue unit price input');
assertIncludes(bmsOpportunityWorkspace, 'BmsOpportunityHistoryListResponse', 'BMS opportunity workspace must type history responses through shared contracts');
assertIncludes(bmsOpportunityWorkspace, '변경 이력', 'BMS opportunity workspace must show opportunity change history');
assertIncludes(bmsOpportunityWorkspace, 'BmsOpportunityAccessSnapshot', 'BMS opportunity workspace must type object access responses through shared contracts');
assertIncludes(bmsOpportunityWorkspace, 'canCreateOpportunity', 'BMS opportunity workspace must disable create using BMS access snapshot');
assertIncludes(bmsOpportunityWorkspace, 'canEditOpportunity', 'BMS opportunity workspace must disable edit using BMS access snapshot');
assertIncludes(bmsOpportunityWorkspace, '권한', 'BMS opportunity workspace must show opportunity capability state');
assertIncludes(bmsOpportunityWorkspace, 'BmsOpportunityQuotePreview', 'BMS opportunity workspace must type quote preview responses through shared contracts');
assertIncludes(bmsOpportunityWorkspace, '견적 후보', 'BMS opportunity workspace must show read-only quote candidate surface');
assertIncludes(bmsOpportunityWorkspace, 'QuotePreviewSection', 'BMS opportunity workspace must render quote preview through a dedicated section');
assertIncludes(bmsOpportunityWorkspace, 'BmsQuoteDmsDocumentDraft', 'BMS opportunity workspace must type quote DMS draft responses through shared contracts');
assertIncludes(bmsOpportunityWorkspace, '/quote-dms-document-draft', 'BMS opportunity workspace must call the quote DMS draft proxy');
assertIncludes(bmsOpportunityWorkspace, 'BmsQuoteDmsDocumentLifecycleExecutionResult', 'BMS opportunity workspace must type quote DMS lifecycle execution responses through shared contracts');
assertIncludes(bmsOpportunityWorkspace, '/quote-dms-document-lifecycle-execution', 'BMS opportunity workspace must call the quote DMS lifecycle execution proxy');
assertIncludes(bmsOpportunityWorkspace, 'DMS 견적 초안', 'BMS opportunity workspace must render quote DMS draft handoff readiness');
assertIncludes(bmsOpportunityWorkspace, 'formatQuoteTemplateEvidence', 'BMS opportunity workspace must render quote DMS template evidence');
assertIncludes(bmsOpportunityWorkspace, 'templateEvidence.sourcePath', 'BMS opportunity workspace must render quote template source path evidence');
assertIncludes(bmsOpportunityWorkspace, 'DMS 견적 lifecycle', 'BMS opportunity workspace must render quote DMS lifecycle evidence');
assertIncludes(bmsOpportunityWorkspace, 'formatQuoteLifecycleStatus', 'BMS opportunity workspace must format quote DMS lifecycle status');
assertIncludes(bmsOpportunityWorkspace, 'latestHandoff', 'BMS opportunity workspace must show latest quote DMS handoff evidence');
assertIncludes(bmsOpportunityWorkspace, 'DMS 초안 저장', 'BMS opportunity workspace must expose quote DMS markdown draft creation');
assertIncludes(bmsOpportunityWorkspace, 'DMS 산출 실행', 'BMS opportunity workspace must expose quote DMS artifact execution');
assertIncludes(bmsOpportunityWorkspace, 'dmsDocument.unavailableActions.map', 'BMS quote preview UI must render any server-declared unavailable boundary actions');

const bmsOpportunityDetailRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/route.ts');
assertIncludes(bmsOpportunityDetailRoute, 'export async function GET', 'BMS opportunity detail proxy must support selected row detail reads');

const bmsOpportunityGlobalAccessRoute = readText('apps/web/bms/src/app/api/bms/opportunities/access/route.ts');
assertIncludes(bmsOpportunityGlobalAccessRoute, '/access/me', 'BMS opportunity global access proxy must forward access snapshot reads');

const bmsOpportunityAccessRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/access/route.ts');
assertIncludes(bmsOpportunityAccessRoute, '/access', 'BMS opportunity object access proxy must forward access snapshot reads');

const bmsCustomerGlobalAccessRoute = readText('apps/web/bms/src/app/api/bms/customers/access/route.ts');
assertIncludes(bmsCustomerGlobalAccessRoute, '/access/me', 'BMS customer global access proxy must forward access snapshot reads');

const bmsCustomerAccessRoute = readText('apps/web/bms/src/app/api/bms/customers/[id]/access/route.ts');
assertIncludes(bmsCustomerAccessRoute, '/access', 'BMS customer object access proxy must forward access snapshot reads');

const bmsBusinessPlanCarryForwardRoute = readText('apps/web/bms/src/app/api/bms/business-plan/plans/carry-forward/route.ts');
assertIncludes(bmsBusinessPlanCarryForwardRoute, '/bms/business-plan/plans/carry-forward', 'BMS business plan carry-forward proxy must forward writes to the server API');

const bmsBusinessPlanMonthlyInputRoute = readText('apps/web/bms/src/app/api/bms/business-plan/plans/[id]/lines/[lineId]/monthly-plan/route.ts');
assertIncludes(bmsBusinessPlanMonthlyInputRoute, '/monthly-plan', 'BMS business plan monthly direct input proxy must forward writes to the server API');

const bmsBusinessPlanWorkspace = readText('apps/web/bms/src/components/pages/business-plan/BusinessPlanPreviewWorkspaceClient.tsx');
assertIncludes(bmsBusinessPlanWorkspace, 'businessPlanApi.carryForward(', 'BMS business plan UI must call the carry-forward proxy');
assertIncludes(readText('apps/web/bms/src/lib/api/endpoints/businessPlan.ts'), "url: `${BASE}/plans/carry-forward`", 'BMS business plan carry-forward must use its proxy route');
for (const call of ['businessPlanApi.saveRows(', 'businessPlanApi.removeRow(', 'businessPlanApi.saveRowWbs(']) {
  assertIncludes(bmsBusinessPlanWorkspace, call, 'BMS business plan UI must call the full source-row CRUD proxies');
}
assertIncludes(readText('apps/web/bms/src/lib/api/endpoints/businessPlan.ts'), '`${planPath(planId)}/rows`', 'BMS business plan rows must use the row proxy route');
assertIncludes(bmsBusinessPlanWorkspace, 'toBusinessPlanRowRequest', 'BMS business plan UI must serialize three-year source-grid rows');
assertIncludes(bmsBusinessPlanWorkspace, '12개월 매출·외부원가', 'BMS business plan UI must expose monthly revenue and external-cost inputs');
assertIncludes(bmsBusinessPlanWorkspace, '탭/줄바꿈 표를 붙여넣을 수 있습니다', 'BMS business plan UI must expose spreadsheet paste behavior');
assertIncludes(bmsBusinessPlanWorkspace, '최신 차수 삭제', 'BMS business plan UI must expose draft version deletion');
assertIncludes(bmsBusinessPlanWorkspace, 'sourceBaseYear: query.baseYear - 1', 'BMS business plan UI must default carry-forward source to the previous base year');
assertIncludes(bmsBusinessPlanWorkspace, '전년 이월', 'BMS business plan UI must expose the previous-year carry-forward action');

const bmsBusinessPlanFallback = readText('apps/web/bms/src/components/pages/business-plan/businessPlanPreviewFallback.ts');
assertNotIncludes(bmsBusinessPlanFallback, '월별 직접 입력', 'BMS business plan fallback must not mark monthly direct input unavailable after implementation');
assertNotIncludes(bmsBusinessPlanFallback, '전년 사업계획 이월', 'BMS business plan fallback must not mark previous-year carry-forward unavailable after implementation');

const bmsBusinessPlanPerformanceRoute = readText('apps/web/bms/src/app/api/bms/business-plan/performance-preview/route.ts');
assertIncludes(bmsBusinessPlanPerformanceRoute, '/bms/business-plan/performance-preview', 'BMS business plan performance proxy must forward preview reads to the server API');
const bmsBusinessPlanPerformanceActualRoute = readText('apps/web/bms/src/app/api/bms/business-plan/performance-actual/monthly/route.ts');
assertIncludes(bmsBusinessPlanPerformanceActualRoute, '/bms/business-plan/performance-actual/monthly', 'BMS business plan performance actual proxy must forward direct actual writes to the server API');
assertIncludes(bmsBusinessPlanPerformanceActualRoute, "method: 'POST'", 'BMS business plan performance actual proxy must use POST for direct actual writes');

const bmsBusinessPlanPerformanceWorkspace = readText('apps/web/bms/src/components/pages/business-plan-performance/BusinessPlanPerformancePreviewWorkspaceClient.tsx');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, "'confirmed-plan': '확정계획'", 'BMS business plan performance UI must label confirmed-plan source rows');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, "'confirmed-cost': '확정원가'", 'BMS business plan performance UI must label confirmed-cost source rows');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, "'manual-actual': '직접실적'", 'BMS business plan performance UI must label manual actual source rows');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'currentData.summary.confirmedPlanCode', 'BMS business plan performance UI must surface the confirmed plan code');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'currentData.summary.costBasisLabel', 'BMS business plan performance UI must surface the cost basis label');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'currentData.summary.confirmedCostInputCount', 'BMS business plan performance UI must surface confirmed cost input counts');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'saveDirectActual', 'BMS business plan performance UI must expose direct actual save behavior');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, '직접 실적 저장', 'BMS business plan performance UI must render the direct actual save action');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'currentData.summary.directActualInputCount', 'BMS business plan performance UI must surface direct actual input counts');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'currentData.summary.amsExternalCostAdjustedWbsCount', 'BMS business plan performance UI must surface AMS duplicate adjustment counts');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, 'AMS 중복조정', 'BMS business plan performance UI must label AMS duplicate external cost adjustments');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, '월 균등 배분', 'BMS business plan performance UI must disclose annual confirmed-plan monthly allocation');
assertIncludes(bmsBusinessPlanPerformanceWorkspace, '확정 사업계획 차수 기준 읽기 전용 비교', 'BMS business plan performance UI must label confirmed-plan previews as read-only comparisons');

const bmsBusinessPlanPerformanceFallback = readText('apps/web/bms/src/components/pages/business-plan-performance/businessPlanPerformancePreviewFallback.ts');
assertIncludes(bmsBusinessPlanPerformanceFallback, '확정 사업계획 차수 기준 비교', 'BMS business plan performance fallback must keep confirmed-plan comparison unavailable without a confirmed plan');
assertIncludes(bmsBusinessPlanPerformanceFallback, '계획·실적 계약 청구 외부원가', 'BMS business plan performance fallback must expose the default cost basis');
assertIncludes(bmsBusinessPlanPerformanceFallback, 'directActualInputCount: 0', 'BMS business plan performance fallback must initialize direct actual input counts');
assertIncludes(bmsBusinessPlanPerformanceFallback, 'amsExternalCostAdjustedWbsCount: 0', 'BMS business plan performance fallback must initialize AMS duplicate adjustment counts');

const bmsReportsConfirmRoute = readText('apps/web/bms/src/app/api/bms/reports/confirm/route.ts');
assertIncludes(bmsReportsConfirmRoute, '/bms/reports/confirm', 'BMS reports confirmation proxy must forward writes to the server API');
assertIncludes(bmsReportsConfirmRoute, "method: 'POST'", 'BMS reports confirmation proxy must use POST');

const bmsReportsReopenRoute = readText('apps/web/bms/src/app/api/bms/reports/confirmations/[id]/reopen/route.ts');
assertIncludes(bmsReportsReopenRoute, '/bms/reports/confirmations/', 'BMS reports confirmation reopen proxy must forward writes to the server API');
assertIncludes(bmsReportsReopenRoute, '/reopen', 'BMS reports confirmation reopen proxy must call the reopen server route');

const bmsReportsWorkspace = readText('apps/web/bms/src/components/pages/reports/ReportsPreviewWorkspaceClient.tsx');
assertIncludes(bmsReportsWorkspace, 'confirmReport', 'BMS reports UI must expose report confirmation behavior');
assertIncludes(bmsReportsWorkspace, 'reopenReport', 'BMS reports UI must expose report confirmation reopen behavior');
const bmsReportsEndpoint = readText('apps/web/bms/src/lib/api/endpoints/reports.ts');
assertIncludes(bmsReportsWorkspace, 'reportsApi.confirm(', 'BMS reports UI must call the report confirmation proxy');
assertIncludes(bmsReportsEndpoint, 'url: `${BASE}/confirm`', 'BMS reports confirmation must use its proxy route');
assertIncludes(bmsReportsWorkspace, 'reportsApi.reopen(', 'BMS reports UI must call the report confirmation reopen proxy');
assertIncludes(bmsReportsEndpoint, '`${BASE}/confirmations/${encodeURIComponent(confirmationId)}/reopen`', 'BMS reports reopen must use its proxy route');
assertIncludes(bmsReportsWorkspace, 'latestConfirmation', 'BMS reports UI must surface the latest confirmation status');
assertIncludes(bmsReportsWorkspace, '보고 확정', 'BMS reports UI must render the report confirmation action');
assertIncludes(bmsReportsWorkspace, '확정 해제', 'BMS reports UI must render the report confirmation reopen action');

const bmsReportsFallback = readText('apps/web/bms/src/components/pages/reports/reportsPreviewFallback.ts');
assertIncludes(bmsReportsFallback, 'latestConfirmation: null', 'BMS reports fallback must initialize confirmation state');

const bmsCostPlanInternalMonthlyRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/route.ts');
assertIncludes(bmsCostPlanInternalMonthlyRoute, '/bms/cost-plan/internal-cost/monthly', 'BMS cost plan internal monthly proxy must forward writes to the server API');

const bmsCostPlanInternalConfirmRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/[id]/confirm/route.ts');
assertIncludes(bmsCostPlanInternalConfirmRoute, '/bms/cost-plan/internal-cost/monthly/', 'BMS cost plan internal monthly confirm proxy must forward writes to the server API');
assertIncludes(bmsCostPlanInternalConfirmRoute, '/confirm', 'BMS cost plan internal monthly confirm proxy must call the confirm server route');

const bmsCostPlanInternalReopenRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/internal-cost/monthly/[id]/reopen/route.ts');
assertIncludes(bmsCostPlanInternalReopenRoute, '/bms/cost-plan/internal-cost/monthly/', 'BMS cost plan internal monthly reopen proxy must forward writes to the server API');
assertIncludes(bmsCostPlanInternalReopenRoute, '/reopen', 'BMS cost plan internal monthly reopen proxy must call the reopen server route');

const bmsCostPlanAmsVendorWbsRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/ams/vendor-wbs/route.ts');
assertIncludes(bmsCostPlanAmsVendorWbsRoute, '/bms/cost-plan/ams/vendor-wbs', 'BMS cost plan AMS mapping proxy must forward writes to the server API');

const bmsCostPlanAmsExternalMonthlyRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/route.ts');
assertIncludes(bmsCostPlanAmsExternalMonthlyRoute, '/bms/cost-plan/ams/external-cost/monthly', 'BMS cost plan AMS external monthly proxy must forward writes to the server API');

const bmsCostPlanAmsExternalConfirmRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/[id]/confirm/route.ts');
assertIncludes(bmsCostPlanAmsExternalConfirmRoute, '/bms/cost-plan/ams/external-cost/monthly/', 'BMS cost plan AMS external confirm proxy must forward writes to the server API');
assertIncludes(bmsCostPlanAmsExternalConfirmRoute, '/confirm', 'BMS cost plan AMS external confirm proxy must call the confirm server route');

const bmsCostPlanAmsExternalReopenRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/ams/external-cost/monthly/[id]/reopen/route.ts');
assertIncludes(bmsCostPlanAmsExternalReopenRoute, '/bms/cost-plan/ams/external-cost/monthly/', 'BMS cost plan AMS external reopen proxy must forward writes to the server API');
assertIncludes(bmsCostPlanAmsExternalReopenRoute, '/reopen', 'BMS cost plan AMS external reopen proxy must call the reopen server route');

const bmsCostPlanAccountingPaymentPreviewRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-preview/route.ts');
assertIncludes(bmsCostPlanAccountingPaymentPreviewRoute, '/bms/cost-plan/accounting-payment-preview', 'BMS cost plan accounting/payment preview proxy must forward reads to the server API');

const bmsCostPlanAccountingPaymentHandoffRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoff/route.ts');
assertIncludes(bmsCostPlanAccountingPaymentHandoffRoute, '/bms/cost-plan/accounting-payment-handoff', 'BMS cost plan accounting/payment handoff proxy must forward writes to the server API');

const bmsCostPlanAccountingPaymentExecuteRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execute/route.ts');
assertIncludes(bmsCostPlanAccountingPaymentExecuteRoute, '/bms/cost-plan/accounting-payment-handoffs/', 'BMS cost plan accounting/payment execute proxy must forward writes to the server API');
assertIncludes(bmsCostPlanAccountingPaymentExecuteRoute, '/execute', 'BMS cost plan accounting/payment execute proxy must call the execute server route');

const bmsCostPlanAccountingPaymentExecutionEvidenceRoute = readText('apps/web/bms/src/app/api/bms/cost-plan/accounting-payment-handoffs/[id]/execution-evidence/route.ts');
assertIncludes(bmsCostPlanAccountingPaymentExecutionEvidenceRoute, '/bms/cost-plan/accounting-payment-handoffs/', 'BMS cost plan accounting/payment execution evidence proxy must forward writes to the server API');
assertIncludes(bmsCostPlanAccountingPaymentExecutionEvidenceRoute, '/execution-evidence', 'BMS cost plan accounting/payment execution evidence proxy must call the evidence server route');

const bmsCostPlanWorkspace = readText('apps/web/bms/src/components/pages/cost-plan/CostPlanPreviewWorkspaceClient.tsx');
// The screen reaches the server through its endpoint module (CORE-API-02): check the call there and the route here.
const bmsCostPlanEndpoints = readText('apps/web/bms/src/lib/api/endpoints/costPlan.ts');
assertIncludes(bmsCostPlanEndpoints, "const BASE = '/bms/cost-plan';", 'BMS cost plan endpoints must target the cost-plan proxy');
for (const [call, route, label] of [
  ['costPlanApi.saveInternalMonthly(', '`${BASE}/internal-cost/monthly`', 'internal monthly input'],
  ['costPlanApi.runInternalMonthlyWorkflow(', '`${BASE}/internal-cost/monthly/${encodeURIComponent(inputId)}/${action}`', 'internal monthly confirmation'],
  ['costPlanApi.saveAmsVendorWbs(', '`${BASE}/ams/vendor-wbs`', 'AMS vendor-WBS mapping'],
  ['costPlanApi.saveAmsExternalMonthly(', '`${BASE}/ams/external-cost/monthly`', 'AMS external monthly input'],
  ['costPlanAccountingPaymentPreviewPath(', '`${BASE}/accounting-payment-preview?${params.toString()}`', 'accounting/payment preview'],
  ['costPlanApi.createAccountingPaymentHandoff(', '`${BASE}/accounting-payment-handoff`', 'accounting/payment handoff'],
  ['costPlanApi.executeAccountingPaymentHandoff(', '`${BASE}/accounting-payment-handoffs/${encodeURIComponent(handoffId)}/execute`', 'accounting/payment execution'],
]) {
  assertIncludes(bmsCostPlanWorkspace, call, `BMS cost plan UI must call the ${label} proxy`);
  assertIncludes(bmsCostPlanEndpoints, route, `BMS cost plan ${label} must use its proxy route`);
}
assertIncludes(bmsCostPlanWorkspace, 'monthlyPlanAmounts', 'BMS cost plan UI must render monthly internal cost plan inputs');
assertIncludes(bmsCostPlanWorkspace, 'monthlyActualAmounts', 'BMS cost plan UI must render monthly internal cost actual inputs');
assertIncludes(bmsCostPlanWorkspace, '내부원가 월별 저장', 'BMS cost plan UI must expose internal monthly input saving');
assertIncludes(bmsCostPlanWorkspace, 'runInternalCostWorkflow', 'BMS cost plan UI must expose internal monthly confirmation workflow calls');
assertIncludes(bmsCostPlanWorkspace, 'internalCostConfirmedRowCount', 'BMS cost plan UI must surface confirmed internal monthly input counts');
assertIncludes(bmsCostPlanWorkspace, 'internalCostInputStatus', 'BMS cost plan UI must render internal monthly input status');
assertIncludes(bmsCostPlanWorkspace, '내부원가 확정', 'BMS cost plan UI must expose internal monthly input confirmation');
assertIncludes(bmsCostPlanWorkspace, '확정 해제', 'BMS cost plan UI must expose internal monthly input reopen');
assertIncludes(bmsCostPlanWorkspace, 'AMS 업체 매핑 저장', 'BMS cost plan UI must expose AMS vendor-WBS mapping saving');
assertIncludes(bmsCostPlanWorkspace, 'amsExternalMonthlyPlanAmounts', 'BMS cost plan UI must render monthly AMS external cost plan inputs');
assertIncludes(bmsCostPlanWorkspace, 'AMS 외부원가 월별 저장', 'BMS cost plan UI must expose AMS external monthly input saving');
assertIncludes(bmsCostPlanWorkspace, 'runAmsExternalWorkflow', 'BMS cost plan UI must expose AMS external monthly confirmation workflow calls');
assertIncludes(bmsCostPlanWorkspace, 'amsExternalCostConfirmedRowCount', 'BMS cost plan UI must surface confirmed AMS external monthly input counts');
assertIncludes(bmsCostPlanWorkspace, 'amsExternalCostInputStatus', 'BMS cost plan UI must render AMS external monthly input status');
assertIncludes(bmsCostPlanWorkspace, 'AMS 정산 확정', 'BMS cost plan UI must expose AMS external monthly settlement confirmation');
assertIncludes(bmsCostPlanWorkspace, '정산 확정 해제', 'BMS cost plan UI must expose AMS external monthly settlement reopen');
assertIncludes(bmsCostPlanWorkspace, 'AccountingPaymentHandoffPanel', 'BMS cost plan UI must render accounting/payment handoff status');
const bmsAccountingPaymentPanel = bmsCostPlanWorkspace.split('function AccountingPaymentHandoffPanel(')[1]?.split('function InputMetric(')[0] ?? '';
assertIncludes(bmsAccountingPaymentPanel, '인계 자료 기록', 'BMS cost plan UI must expose accounting/payment handoff snapshot recording');
assertIncludes(bmsAccountingPaymentPanel, '회계·지급 시험 실행', 'BMS cost plan UI must identify the existing demo execution action');
assertIncludes(bmsAccountingPaymentPanel, 'onClick={onSave} disabled={!canRecord}', 'BMS accounting recording action must preserve its handler and current admission');
assertIncludes(bmsAccountingPaymentPanel, 'onClick={onExecute} disabled={!canExecute}', 'BMS accounting trial action must preserve its handler and current admission');
assertIncludes(bmsCostPlanWorkspace, 'onSave={() => void createAccountingPaymentHandoff()}', 'BMS accounting recording must remain connected to its owner');
assertIncludes(bmsCostPlanWorkspace, 'onExecute={() => void executeAccountingPayment()}', 'BMS accounting trial execution must remain connected to its owner');
assertIncludes(bmsAccountingPaymentPanel, '실제 전표 발행·지급·ERP 반영은 하지 않습니다.', 'BMS trial execution must preserve the visible external-system boundary');
assertIncludes(bmsCostPlanWorkspace, 'latestHandoff?.executionEvidence', 'BMS cost plan UI must render accounting/payment execution evidence paths');
assertIncludes(bmsCostPlanWorkspace, 'unavailableActions', 'BMS cost plan UI must show actual external system actions as unavailable');

const bmsCostPlanFallback = readText('apps/web/bms/src/components/pages/cost-plan/costPlanPreviewFallback.ts');
assertNotIncludes(bmsCostPlanFallback, '내부원가 월별 저장', 'BMS cost plan fallback must not mark internal monthly input unavailable after implementation');
assertNotIncludes(bmsCostPlanFallback, '내부원가 계획/실적 확정', 'BMS cost plan fallback must not keep internal cost confirmation unavailable after implementation');
assertNotIncludes(bmsCostPlanFallback, 'AMS 업체-WBS 매핑 저장', 'BMS cost plan fallback must not mark AMS vendor-WBS mapping unavailable after implementation');
assertNotIncludes(bmsCostPlanFallback, 'AMS 외부원가 월별 저장', 'BMS cost plan fallback must not mark AMS external monthly input unavailable after implementation');
assertIncludes(bmsCostPlanFallback, 'internalCostConfirmedRowCount', 'BMS cost plan fallback must expose confirmed internal monthly input counts');
assertNotIncludes(bmsCostPlanFallback, 'AMS 외부원가 정산 확정', 'BMS cost plan fallback must not keep AMS external settlement confirmation unavailable after implementation');
assertIncludes(bmsCostPlanFallback, 'amsExternalCostConfirmedRowCount', 'BMS cost plan fallback must expose confirmed AMS external monthly input counts');

const bmsOpportunityHistoryRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/history/route.ts');
assertIncludes(bmsOpportunityHistoryRoute, '/history', 'BMS opportunity history proxy must forward history reads to the server API');

const bmsOpportunityQuotePreviewRoute = readText('apps/web/bms/src/app/api/bms/opportunities/[id]/quote-preview/route.ts');
assertIncludes(bmsOpportunityQuotePreviewRoute, '/quote-preview', 'BMS opportunity quote preview proxy must forward quote preview reads to the server API');

const pmsSearchModule = readText('apps/server/src/modules/pms/search/search.module.ts');
assertIncludes(pmsSearchModule, 'CommonAiIndexModule', 'PMS search module must import CommonAiIndexModule');
assertIncludes(pmsSearchModule, 'PmsAiIndexAdapter', 'PMS search module must provide PmsAiIndexAdapter');

const pmsAiIndexAdapter = readText('apps/server/src/modules/pms/search/pms-ai-index.adapter.ts');
assertIncludes(pmsAiIndexAdapter, "readonly sourceApp = 'pms'", 'PMS AI adapter must register PMS source app');
assertIncludes(pmsAiIndexAdapter, "readonly adapterCode = 'pms.project.ai-index'", 'PMS AI adapter must expose stable adapter code');
assertIncludes(pmsAiIndexAdapter, "request.entityType !== 'project'", 'PMS AI adapter must support project entities');
assertIncludes(pmsAiIndexAdapter, "request.entityType !== 'task'", 'PMS AI adapter must support task entities');
assertIncludes(pmsAiIndexAdapter, "request.entityType !== 'projectMember'", 'PMS AI adapter must support project member entities');
assertIncludes(pmsAiIndexAdapter, "request.entityType !== 'projectStatus'", 'PMS AI adapter must support project status entities');
assertIncludes(pmsAiIndexAdapter, 'projectMembers', 'PMS AI adapter must project project member ACL data from RDB');
assertIncludes(pmsAiIndexAdapter, 'projectOrgs', 'PMS AI adapter must project project organization ACL data from RDB');
assertIncludes(pmsAiIndexAdapter, 'findTaskProjection', 'PMS AI adapter must project task RDB rows');
assertIncludes(pmsAiIndexAdapter, 'findProjectMemberProjection', 'PMS AI adapter must project project member RDB rows');
assertIncludes(pmsAiIndexAdapter, 'findProjectStatusProjection', 'PMS AI adapter must project project status RDB rows');
assertIncludes(pmsAiIndexAdapter, 'buildTaskAclSnapshot', 'PMS AI adapter must project task ACL data from project/member/org rows');
assertIncludes(pmsAiIndexAdapter, 'buildTaskChunks', 'PMS AI adapter must chunk task context');
assertIncludes(pmsAiIndexAdapter, "entityType: 'task'", 'PMS AI adapter task projection must use task entity type');
assertIncludes(pmsAiIndexAdapter, "entityType: 'projectMember'", 'PMS AI adapter member projection must use projectMember entity type');
assertIncludes(pmsAiIndexAdapter, "entityType: 'projectStatus'", 'PMS AI adapter status projection must use projectStatus entity type');
assertIncludes(pmsAiIndexAdapter, "chunkKey: `pms-task-${section.key}`", 'PMS AI adapter task chunks must use stable task chunk keys');
assertIncludes(pmsAiIndexAdapter, "chunkKey: `pms-project-member-${section.key}`", 'PMS AI adapter member chunks must use stable member chunk keys');
assertIncludes(pmsAiIndexAdapter, "chunkKey: `pms-project-status-${section.key}`", 'PMS AI adapter status chunks must use stable status chunk keys');
assertIncludes(pmsAiIndexAdapter, "target: {\n          sourceApp: 'pms'", 'PMS AI adapter projection target must stay in PMS');
assertIncludes(pmsAiIndexAdapter, "accessScope: 'acl'", 'PMS AI adapter must use ACL-scoped projection');
assertIncludes(pmsAiIndexAdapter, "contextEligible: true", 'PMS AI adapter must make ACL-filtered PMS project context retrievable');
assertIncludes(pmsAiIndexAdapter, "getStatus('default').ready", 'PMS AI adapter must gate semantic/vector/RAG capabilities on provider readiness');
assertIncludes(pmsAiIndexAdapter, 'semantic: embeddingReady', 'PMS AI adapter semantic capability must follow provider readiness');
assertIncludes(pmsAiIndexAdapter, 'vector: embeddingReady', 'PMS AI adapter vector capability must follow provider readiness');
assertIncludes(pmsAiIndexAdapter, 'ragContext: embeddingReady', 'PMS AI adapter RAG context capability must follow provider readiness');

const pmsAiIndexAdapterSpec = readText('apps/server/src/modules/pms/search/pms-ai-index.adapter.spec.ts');
assertIncludes(pmsAiIndexAdapterSpec, 'projects PMS project RDB rows', 'PMS AI adapter spec must cover RDB projection');
assertIncludes(pmsAiIndexAdapterSpec, 'projects PMS task RDB rows', 'PMS AI adapter spec must cover task RDB projection');
assertIncludes(pmsAiIndexAdapterSpec, 'projects PMS project member RDB rows', 'PMS AI adapter spec must cover project member RDB projection');
assertIncludes(pmsAiIndexAdapterSpec, 'projects PMS project status RDB rows', 'PMS AI adapter spec must cover project status RDB projection');
assertIncludes(pmsAiIndexAdapterSpec, 'readableUserIds', 'PMS AI adapter spec must cover ACL user snapshot');
assertIncludes(pmsAiIndexAdapterSpec, 'organizationIds', 'PMS AI adapter spec must cover ACL organization snapshot');
assertIncludes(pmsAiIndexAdapterSpec, 'provider-gated PMS project domain adapter', 'PMS AI adapter spec must cover provider-gated capabilities');

const pmsProjectModule = readText('apps/server/src/modules/pms/project/project.module.ts');
assertIncludes(pmsProjectModule, 'CommonAiIndexModule', 'PMS project module must import CommonAiIndexModule for write-hook queueing');

const pmsProjectController = readText('apps/server/src/modules/pms/project/project.controller.ts');
assertIncludes(pmsProjectController, 'ProjectAiIndexBackfillRequest', 'PMS project controller must use the shared AI index backfill contract');
assertIncludes(pmsProjectController, '@Post("ai-index/backfill")', 'PMS project controller must expose a controlled AI index backfill endpoint');
assertIncludes(pmsProjectController, "@Roles('admin')", 'PMS project AI index backfill endpoint must require system override/admin access');
assertIncludes(pmsProjectController, 'queueAiIndexBackfill', 'PMS project controller must delegate controlled backfill to ProjectService');
assertIncludes(pmsProjectController, 'ApplyBmsContractHandoffSnapshotDto', 'PMS project controller must type BMS handoff snapshot apply requests');
assertIncludes(pmsProjectController, '@Post(":id/contracts/bms-handoff-snapshot")', 'PMS project controller must expose BMS handoff snapshot apply endpoint');
assertIncludes(pmsProjectController, 'applyBmsContractHandoffSnapshot', 'PMS project controller must delegate BMS handoff snapshot application');

const pmsProjectHandoffContractService = readText('apps/server/src/modules/pms/project/project-handoff-contract.service.ts');
assertIncludes(pmsProjectHandoffContractService, 'BMS_HANDOFF_SNAPSHOT_BOUNDARY_NOTICE', 'PMS BMS handoff snapshot application must keep a boundary notice');
assertIncludes(pmsProjectHandoffContractService, 'assertReadyBmsContractHandoffPreview', 'PMS BMS handoff snapshot application must validate ready BMS previews');
assertIncludes(pmsProjectHandoffContractService, 'contractPayment.updateMany', 'PMS BMS handoff snapshot application must replace stale payment snapshots idempotently');
assertIncludes(pmsProjectHandoffContractService, 'projectHandoff.create', 'PMS BMS handoff snapshot application must record an accepted handoff snapshot');
assertIncludes(pmsProjectHandoffContractService, 'syncExecutionDetailFromPrimaryContract', 'PMS BMS handoff snapshot application must keep execution detail in sync with the primary contract snapshot');
assertIncludes(pmsProjectHandoffContractService, "lastSource: 'bms'", 'PMS BMS handoff snapshot rows must identify BMS as the source');

const pmsProjectHandoffContractServiceSpec = readText('apps/server/src/modules/pms/project/project-handoff-contract.service.spec.ts');
assertIncludes(pmsProjectHandoffContractServiceSpec, 'applies a ready BMS contract handoff preview', 'PMS BMS handoff snapshot spec must cover ready preview application');
assertIncludes(pmsProjectHandoffContractServiceSpec, 'rejects a blocked BMS handoff preview', 'PMS BMS handoff snapshot spec must cover blocked preview rejection');

const pmsProjectService = readText('apps/server/src/modules/pms/project/project.service.ts');
assertIncludes(pmsProjectService, 'AiIndexingService', 'PMS project service must use the common AI index job queue');
assertIncludes(pmsProjectService, 'queueProjectAiIndexJob', 'PMS project service must centralize PMS AI index job queueing');
assertIncludes(pmsProjectService, 'queueAiIndexBackfill', 'PMS project service must expose controlled PMS AI index backfill queueing');
assertIncludes(pmsProjectService, 'DEFAULT_PROJECT_AI_INDEX_BACKFILL_LIMIT', 'PMS project backfill must define a default limit');
assertIncludes(pmsProjectService, 'MAX_PROJECT_AI_INDEX_BACKFILL_LIMIT', 'PMS project backfill must define a maximum limit');
assertIncludes(pmsProjectService, 'project_backfill_requested', 'PMS project backfill must use a stable default reason code');
assertIncludes(pmsProjectService, "sourceApp: 'pms'", 'PMS project service must queue PMS source app jobs');
assertIncludes(pmsProjectService, "entityType: 'project'", 'PMS project service must queue project entity jobs');
assertIncludes(pmsProjectService, "jobType === 'backfill'", 'PMS project service must distinguish backfill job priority');
assertIncludes(pmsProjectService, 'priority: 30', 'PMS project backfill jobs must use controlled low-priority queueing');

const pmsProjectsApi = readText('apps/web/pms/src/lib/api/endpoints/projects.ts');
assertIncludes(pmsProjectsApi, 'ApplyBmsContractHandoffSnapshotRequest', 'PMS web API must expose BMS handoff snapshot apply request type');
assertIncludes(pmsProjectsApi, 'applyBmsContractHandoffSnapshot', 'PMS web API must call the BMS handoff snapshot apply endpoint');
assertIncludes(pmsProjectsApi, '/contracts/bms-handoff-snapshot', 'PMS web API must target the BMS handoff snapshot apply endpoint');

const pmsUseProjects = readText('apps/web/pms/src/hooks/queries/useProjects.ts');
assertIncludes(pmsUseProjects, 'useApplyBmsContractHandoffSnapshot', 'PMS project hooks must expose BMS handoff snapshot apply mutation');
assertIncludes(pmsUseProjects, 'projectContractKeys.all', 'PMS BMS handoff snapshot mutation must refresh contract snapshots');
assertIncludes(pmsUseProjects, 'projectHandoffKeys.all', 'PMS BMS handoff snapshot mutation must refresh handoff snapshots');

const pmsHandoffsTab = readText('apps/web/pms/src/components/pages/project/tabs/HandoffsTab.tsx');
assertIncludes(pmsHandoffsTab, 'useApplyBmsContractHandoffSnapshot', 'PMS handoff tab must use the BMS handoff snapshot apply mutation');
assertIncludes(pmsHandoffsTab, '명시 반영', 'PMS handoff tab must label BMS handoff snapshot application as explicit');
assertIncludes(pmsHandoffsTab, '스냅샷 반영', 'PMS handoff tab must expose a BMS handoff snapshot apply action');
assertIncludes(pmsHandoffsTab, "preview.readiness === 'ready'", 'PMS handoff tab must only enable BMS snapshot application for ready previews');
assertIncludes(pmsProjectService, "'project_created'", 'PMS project create must queue AI index upsert');
assertIncludes(pmsProjectService, "'project_updated'", 'PMS project update must queue AI index upsert');
assertIncludes(pmsProjectService, "'project_deleted'", 'PMS project delete must queue AI index delete');
assertIncludes(pmsProjectService, "'stage_advanced'", 'PMS project stage transitions must queue AI index upsert');
assertIncludes(pmsProjectService, 'PMS project AI index job queue failed', 'PMS project writes must degrade gracefully when AI queueing fails');

const pmsProjectServiceSpec = readText('apps/server/src/modules/pms/project/project.service.spec.ts');
assertIncludes(pmsProjectServiceSpec, 'queues PMS AI index upsert job after project create', 'PMS project service spec must cover create queue hook');
assertIncludes(pmsProjectServiceSpec, 'queues PMS AI index delete job after project removal', 'PMS project service spec must cover delete queue hook');
assertIncludes(pmsProjectServiceSpec, 'does not fail project update when AI index queue fails', 'PMS project service spec must cover queue failure isolation');
assertIncludes(pmsProjectServiceSpec, 'queues controlled PMS AI index backfill jobs for active projects', 'PMS project service spec must cover controlled backfill queueing');
assertIncludes(pmsProjectServiceSpec, 'reports PMS AI index backfill queue failures without aborting the batch', 'PMS project service spec must cover backfill failure summaries');
assertIncludes(pmsProjectServiceSpec, 'rejects invalid PMS AI index backfill project ids before querying', 'PMS project service spec must reject invalid backfill IDs');
assertIncludes(pmsProjectServiceSpec, 'queues PMS AI index upsert job after request detail upsert', 'PMS project service spec must cover detail upsert queue hook');
assertIncludes(pmsProjectServiceSpec, 'queues PMS AI index upsert job after stage advance', 'PMS project service spec must cover stage transition queue hook');

const pmsTaskModule = readText('apps/server/src/modules/pms/task/task.module.ts');
assertIncludes(pmsTaskModule, 'CommonAiIndexModule', 'PMS task module must import CommonAiIndexModule for task write-hook queueing');

const pmsTaskController = readText('apps/server/src/modules/pms/task/task.controller.ts');
assertIncludes(pmsTaskController, 'TaskAiIndexBackfillRequest', 'PMS task controller must use the shared AI index backfill contract');
assertIncludes(pmsTaskController, "@Post('ai-index/backfill')", 'PMS task controller must expose a project-scoped AI index backfill endpoint');
assertIncludes(pmsTaskController, "@RequireProjectFeature('canManageTasks')", 'PMS task AI index backfill endpoint must require task management access');
assertIncludes(pmsTaskController, 'queueAiIndexBackfill', 'PMS task controller must delegate controlled backfill to TaskService');

const pmsTaskService = readText('apps/server/src/modules/pms/task/task.service.ts');
assertIncludes(pmsTaskService, 'AiIndexingService', 'PMS task service must use the common AI index job queue');
assertIncludes(pmsTaskService, 'queueTaskAiIndexJob', 'PMS task service must centralize task AI index job queueing');
assertIncludes(pmsTaskService, 'queueAiIndexBackfill', 'PMS task service must expose controlled task AI index backfill queueing');
assertIncludes(pmsTaskService, 'DEFAULT_TASK_AI_INDEX_BACKFILL_LIMIT', 'PMS task backfill must define a default limit');
assertIncludes(pmsTaskService, 'MAX_TASK_AI_INDEX_BACKFILL_LIMIT', 'PMS task backfill must define a maximum limit');
assertIncludes(pmsTaskService, 'task_backfill_requested', 'PMS task backfill must use a stable default reason code');
assertIncludes(pmsTaskService, "sourceApp: 'pms'", 'PMS task service must queue PMS source app jobs');
assertIncludes(pmsTaskService, "entityType: 'task'", 'PMS task service must queue task entity jobs');
assertIncludes(pmsTaskService, "jobType === 'backfill'", 'PMS task service must distinguish backfill job priority');
assertIncludes(pmsTaskService, 'priority: 30', 'PMS task backfill jobs must use controlled low-priority queueing');
assertIncludes(pmsTaskService, "'task_created'", 'PMS task create must queue AI index upsert');
assertIncludes(pmsTaskService, "'task_updated'", 'PMS task update must queue AI index upsert');
assertIncludes(pmsTaskService, "'task_deleted'", 'PMS task delete must queue AI index delete');
assertIncludes(pmsTaskService, 'PMS task AI index job queue failed', 'PMS task writes must degrade gracefully when AI queueing fails');

const pmsTaskServiceSpec = readText('apps/server/src/modules/pms/task/task.service.spec.ts');
assertIncludes(pmsTaskServiceSpec, 'queues PMS AI index upsert job after task create', 'PMS task service spec must cover create queue hook');
assertIncludes(pmsTaskServiceSpec, 'queues PMS AI index upsert job after task update', 'PMS task service spec must cover update queue hook');
assertIncludes(pmsTaskServiceSpec, 'does not fail task update when AI index queue fails', 'PMS task service spec must cover queue failure isolation');
assertIncludes(pmsTaskServiceSpec, 'queues PMS AI index delete job after task removal', 'PMS task service spec must cover delete queue hook');
assertIncludes(pmsTaskServiceSpec, 'queues controlled PMS AI index backfill jobs for project tasks', 'PMS task service spec must cover controlled backfill queueing');
assertIncludes(pmsTaskServiceSpec, 'reports PMS task AI index backfill queue failures without aborting the batch', 'PMS task service spec must cover backfill failure summaries');
assertIncludes(pmsTaskServiceSpec, 'rejects invalid PMS task AI index backfill task ids before querying', 'PMS task service spec must reject invalid backfill IDs');

const snsSearchModule = readText('apps/server/src/modules/sns/search/search.module.ts');
assertIncludes(snsSearchModule, 'CommonAiIndexModule', 'SNS search module must import CommonAiIndexModule');
assertIncludes(snsSearchModule, 'SnsAiIndexAdapter', 'SNS search module must provide SnsAiIndexAdapter');

const snsAiIndexAdapter = readText('apps/server/src/modules/sns/search/sns-ai-index.adapter.ts');
assertIncludes(snsAiIndexAdapter, "readonly sourceApp = 'sns'", 'SNS AI adapter must register SNS source app');
assertIncludes(snsAiIndexAdapter, "readonly adapterCode = 'sns.post.ai-index'", 'SNS AI adapter must expose stable adapter code');
assertIncludes(snsAiIndexAdapter, "request.entityType !== 'post'", 'SNS AI adapter must keep post-only first-slice scope explicit');
assertIncludes(snsAiIndexAdapter, 'findPostProjection', 'SNS AI adapter must project post RDB rows');
assertIncludes(snsAiIndexAdapter, 'snsPost.findFirst', 'SNS AI adapter must read SNS post rows from RDB');
assertIncludes(snsAiIndexAdapter, "entityType: 'post'", 'SNS AI adapter projection must use post entity type');
assertIncludes(snsAiIndexAdapter, "target: {\n          sourceApp: 'sns'", 'SNS AI adapter projection target must stay in SNS');
assertIncludes(snsAiIndexAdapter, "accessScope: 'public'", 'SNS AI adapter must preserve public post ACL');
assertIncludes(snsAiIndexAdapter, "access: 'organization-acl'", 'SNS AI adapter must use organization ACL snapshot for organization visibility');
assertIncludes(snsAiIndexAdapter, "accessScope: 'acl'", 'SNS organization AI adapter ACL must avoid broad authenticated organization scope');
assertIncludes(snsAiIndexAdapter, 'organizationIds', 'SNS organization AI adapter ACL must include organization IDs');
assertIncludes(snsAiIndexAdapter, "accessScope: readableUserIds.length > 1 ? 'acl' : 'owner'", 'SNS private AI ACL must be limited to owner and approved individual readers');
assertIncludes(snsAiIndexAdapter, "statusCode: 'approved'", 'SNS individual AI readers must be approved');
assertIncludes(snsAiIndexAdapter, "{ expiresAt: { gt: new Date() } }", 'SNS individual AI readers must not be expired');
assertIncludes(snsAiIndexAdapter, 'readableUserIds', 'SNS AI adapter ACL must include explicit readable user IDs');
assertIncludes(snsAiIndexAdapter, "getStatus('default').ready", 'SNS AI adapter must gate semantic/vector/RAG capabilities on provider readiness');
assertIncludes(snsAiIndexAdapter, 'semantic: embeddingReady', 'SNS AI adapter semantic capability must follow provider readiness');
assertIncludes(snsAiIndexAdapter, 'vector: embeddingReady', 'SNS AI adapter vector capability must follow provider readiness');
assertIncludes(snsAiIndexAdapter, 'ragContext: embeddingReady', 'SNS AI adapter RAG context capability must follow provider readiness');

const snsAiIndexAdapterSpec = readText('apps/server/src/modules/sns/search/sns-ai-index.adapter.spec.ts');
assertIncludes(snsAiIndexAdapterSpec, 'adds individually approved users to private AI ACL without making it public', 'SNS AI ACL must test additive individual sharing');
assertIncludes(snsAiIndexAdapterSpec, 'provider-gated SNS post domain adapter', 'SNS AI adapter spec must cover provider-gated capabilities');
assertIncludes(snsAiIndexAdapterSpec, 'projects public SNS post rows', 'SNS AI adapter spec must cover public post projection');
assertIncludes(snsAiIndexAdapterSpec, 'organization ACL snapshots', 'SNS AI adapter spec must cover organization ACL projection');
assertIncludes(snsAiIndexAdapterSpec, 'owner-only ACL', 'SNS AI adapter spec must cover followers/self owner-only projection');

const snsPostModule = readText('apps/server/src/modules/sns/post/post.module.ts');
assertIncludes(snsPostModule, 'CommonAiIndexModule', 'SNS post module must import CommonAiIndexModule for post write-hook queueing');

const snsPostService = readText('apps/server/src/modules/sns/post/post.service.ts');
assertIncludes(snsPostService, 'AiIndexingService', 'SNS post service must use the common AI index job queue');
assertIncludes(snsPostService, 'queuePostAiIndexJob', 'SNS post service must centralize post AI index job queueing');
assertIncludes(snsPostService, "sourceApp: 'sns'", 'SNS post service must queue SNS source app jobs');
assertIncludes(snsPostService, "entityType: 'post'", 'SNS post service must queue post entity jobs');
assertIncludes(snsPostService, "'post_created'", 'SNS post create must queue AI index upsert');
assertIncludes(snsPostService, "'post_updated'", 'SNS post update must queue AI index upsert');
assertIncludes(snsPostService, "'post_deleted'", 'SNS post delete must queue AI index delete');
assertIncludes(snsPostService, 'SNS post AI index job queue failed', 'SNS post writes must degrade gracefully when AI queueing fails');

const snsPostServiceSpec = readText('apps/server/src/modules/sns/post/post.service.spec.ts');
assertIncludes(snsPostServiceSpec, 'queues SNS AI index upsert job after post create', 'SNS post service spec must cover create queue hook');
assertIncludes(snsPostServiceSpec, 'queues SNS AI index upsert job after post update', 'SNS post service spec must cover update queue hook');
assertIncludes(snsPostServiceSpec, 'does not fail post update when SNS AI index queue fails', 'SNS post service spec must cover queue failure isolation');
assertIncludes(snsPostServiceSpec, 'queues SNS AI index delete job after post soft delete', 'SNS post service spec must cover delete queue hook');

const dmsSearchService = readText('apps/server/src/modules/dms/search/search.service.ts');
assertIncludes(dmsSearchService, 'syncCommonAiIndex', 'DMS search sync must also update the common AI index');
assertIncludes(dmsSearchService, 'AiEmbeddingProviderService', 'DMS search service must use the common AI embedding provider');
// 결함 대장 #10: legacy 벡터 저장소는 launch migration이 만들고, 서버는 존재만 확인한다(기동 중 DDL 금지).
const dmsEmbeddingsMigration = readText('packages/database/prisma/launch-migrations/20261230110000_dms_document_embeddings/migration.sql');
assertIncludes(dmsEmbeddingsMigration, 'CREATE TABLE IF NOT EXISTS public.dms_document_embeddings', 'DMS legacy vector store must remain available until provider-ready transition is documented');
assertIncludes(dmsSearchService, "to_regclass('public.dms_document_embeddings')", 'DMS search service must detect the migration-managed legacy vector store');
if (/CREATE (TABLE|INDEX|EXTENSION)/u.test(dmsSearchService)) {
  throw new Error('DMS search service must not run DDL at runtime; the legacy vector store is migration-managed');
}
assertIncludes(dmsSearchService, 'INSERT INTO dms_document_embeddings', 'DMS legacy vector write path must remain available during common AI/RAG migration');
assertIncludes(dmsSearchService, 'FROM dms_document_embeddings', 'DMS legacy vector read path must remain available during common AI/RAG migration');

const dmsAskModule = readText('apps/server/src/modules/dms/ask/ask.module.ts');
assertIncludes(dmsAskModule, 'CommonAiIndexModule', 'DMS Ask module must import CommonAiIndexModule');

const dmsAskService = readText('apps/server/src/modules/dms/ask/ask.service.ts');
assertIncludes(dmsAskService, 'AiRetrievalService', 'DMS Ask service must use common AI retrieval');
assertIncludes(dmsAskService, 'AiConversationService', 'DMS Ask service must use common conversation/run audit');
assertIncludes(dmsAskService, 'AiModelGatewayService', 'DMS Ask service must use common model gateway');
assertIncludes(dmsAskService, "sourceApp: 'dms'", 'DMS Ask common retrieval must be scoped to DMS source app');
assertIncludes(dmsAskService, "entityTypes: ['document']", 'DMS Ask common retrieval must request document projections');
assertIncludes(dmsAskService, 'retrievalLogId', 'DMS Ask must connect retrieval logs to run audit');
assertIncludes(dmsAskService, 'contextItems', 'DMS Ask must consume common retrieval context items');
assertIncludes(dmsAskService, 'modelStatus.providerCode', 'DMS Ask run audit must record gateway provider metadata');
assertIncludes(dmsAskService, 'deploymentName: modelStatus.deploymentName', 'DMS Ask run audit must record gateway deployment metadata');
assertIncludes(dmsAskService, 'safeStartAskAudit', 'DMS Ask must start common conversation/run audit');
assertIncludes(dmsAskService, 'safeCompleteAskAuditSuccess', 'DMS Ask must complete successful runs');
assertIncludes(dmsAskService, 'safeCompleteAskAuditFailure', 'DMS Ask must complete failed runs');
assertIncludes(dmsAskService, 'loadLegacySearchContext', 'DMS Ask must preserve legacy DMS search fallback during migration');
assertNotIncludes(dmsAskService, 'getChatModel', 'DMS Ask must not call the DMS chat model provider directly');
assertNotIncludes(dmsAskService, 'generateText, streamText', 'DMS Ask must not import AI SDK generation primitives directly');

const roadmap = readText('docs/common/explanation/architecture/ai-rag-platform-roadmap.md');
assertIncludes(roadmap, 'Central Common Foundation View', 'AI/RAG roadmap must separate central foundation progress from service rollout progress');
assertIncludes(roadmap, 'central common foundation 89.26%', 'AI/RAG roadmap must record central foundation progress separately');
assertIncludes(roadmap, 'service rollout backlog', 'AI/RAG roadmap must not conflate central foundation with service rollout backlog');
assertIncludes(roadmap, 'AI-RAG-06. Retrieval Service', 'AI/RAG roadmap must keep retrieval phase');
assertIncludes(roadmap, 'AI-RAG-07. Conversation and Run Service', 'AI/RAG roadmap must keep conversation/run phase');
assertIncludes(roadmap, 'AI-RAG-07B', 'AI/RAG roadmap must track DMS Ask migration status');
assertIncludes(roadmap, 'AI-RAG-07C', 'AI/RAG roadmap must track model gateway integration status');
assertIncludes(roadmap, 'do not adopt LangChain or LangGraph', 'AI/RAG roadmap must keep the LangChain/LangGraph non-adoption decision');
assertIncludes(roadmap, 'docs/common/guides/ai-rag-runtime-runbook.md', 'AI/RAG roadmap must point to the runtime smoke runbook');
assertIncludes(roadmap, 'DB_INIT_PRISMA_PUSH_MODE=auto', 'AI/RAG roadmap must document the non-destructive legacy DB init mode');
assertIncludes(roadmap, 'AI_RAG_PROVIDER_READY_EVIDENCE:START', 'AI/RAG roadmap must contain a provider-ready evidence recording block');
assertIncludes(roadmap, 'Provider-ready evidence status:', 'AI/RAG roadmap must expose provider-ready evidence status');

const handoff = readText('docs/common/explanation/architecture/ai-rag-platform-handoff.md');
assertIncludes(handoff, 'AI_RAG_PROVIDER_READY_EVIDENCE:START', 'AI/RAG handoff must contain a provider-ready evidence recording block');
assertIncludes(handoff, 'Provider-ready evidence status:', 'AI/RAG handoff must expose provider-ready evidence status');

const pmsRoadmap = readText('docs/pms/planning/roadmap.md');
const pmsBacklog = readText('docs/pms/planning/backlog.md');
const pmsCloseBrief = readText('docs/pms/planning/current-baseline-close-brief.md');
for (const [content, label] of [
  [pmsRoadmap, 'PMS roadmap'],
  [pmsBacklog, 'PMS backlog'],
  [pmsCloseBrief, 'PMS current baseline close brief'],
]) {
  assertIncludes(content, 'PMS_AI_RAG_PROVIDER_READY_EVIDENCE:START', `${label} must contain a PMS provider-ready evidence recording block`);
  assertIncludes(content, 'Provider-ready evidence status:', `${label} must expose PMS provider-ready evidence status`);
}

const runtimeRunbook = readText('docs/common/guides/ai-rag-runtime-runbook.md');
assertIncludes(runtimeRunbook, 'DB_INIT_PRISMA_PUSH_MODE', 'AI/RAG runtime runbook must document DB init modes');
assertIncludes(runtimeRunbook, 'DB_INIT_PRISMA_PUSH_MODE=auto', 'AI/RAG runtime runbook must document auto mode');
assertIncludes(runtimeRunbook, 'AI_RAG_SMOKE_PROVIDER_MODE=unavailable', 'AI/RAG runtime runbook must document provider-unavailable smoke');
assertIncludes(runtimeRunbook, 'AI_INDEX_WORKER_ENABLED', 'AI/RAG runtime runbook must document AI index scheduler enablement');
assertIncludes(runtimeRunbook, '/ai-index/jobs/metrics', 'AI/RAG runtime runbook must document AI index queue metrics');
assertIncludes(runtimeRunbook, '/ai-index/jobs/scheduler', 'AI/RAG runtime runbook must document AI index scheduler status');
assertIncludes(runtimeRunbook, 'verify:ai-rag-runtime:ready', 'AI/RAG runtime runbook must document provider-ready smoke');
assertIncludes(runtimeRunbook, 'verify:ai-rag-runtime:ready-precheck', 'AI/RAG runtime runbook must document provider-ready precheck script');
assertIncludes(runtimeRunbook, 'verify:ai-rag-runtime-report', 'AI/RAG runtime runbook must document structured report verification');
assertIncludes(runtimeRunbook, '--summary-path', 'AI/RAG runtime runbook must document smoke report summary generation');
assertIncludes(runtimeRunbook, 'AI_RAG_SMOKE_SUMMARY_PATH', 'AI/RAG runtime runbook must document workflow summary path');
assertIncludes(runtimeRunbook, '--check-provider-env', 'AI/RAG runtime runbook must document provider-ready env precheck');
assertIncludes(runtimeRunbook, 'AZURE_USE_MANAGED_IDENTITY=true', 'AI/RAG runtime runbook must require explicit managed identity enablement');
assertIncludes(runtimeRunbook, '.github/workflows/ai-rag-runtime.yml', 'AI/RAG runtime runbook must document the provider-ready CI/operational gate');
assertIncludes(runtimeRunbook, 'prisma db push --accept-data-loss', 'AI/RAG runtime runbook must explicitly forbid destructive Prisma db push');
assertIncludes(runtimeRunbook, 'Legacy DMS Vector Store Transition', 'AI/RAG runtime runbook must document legacy DMS vector store transition criteria');
assertIncludes(runtimeRunbook, 'dms_document_embeddings', 'AI/RAG runtime runbook must name the legacy DMS vector store');
assertIncludes(runtimeRunbook, 'loadLegacySearchContext', 'AI/RAG runtime runbook must preserve the legacy DMS Ask fallback during migration');
assertIncludes(runtimeRunbook, 'provider-ready workflow green', 'AI/RAG runtime runbook must require provider-ready workflow evidence before legacy vector transition');
assertIncludes(runtimeRunbook, 'verifyLegacyCommonRetrievalComparison', 'AI/RAG runtime runbook must document provider-ready legacy/common retrieval comparison');
assertIncludes(runtimeRunbook, 'parallel read/write -> common default -> legacy read disable -> archival/drop', 'AI/RAG runtime runbook must document staged legacy vector transition order');
assertIncludes(runtimeRunbook, 'provider_mode=unavailable', 'AI/RAG runtime runbook must document deterministic provider-unavailable workflow behavior');
assertIncludes(runtimeRunbook, 'verify:ai-rag-central-foundation:complete', 'AI/RAG runtime runbook must document central foundation completion gate');
assertIncludes(runtimeRunbook, 'record:ai-rag-provider-ready-evidence', 'AI/RAG runtime runbook must document provider-ready evidence recording');
assertIncludes(runtimeRunbook, 'complete:ai-rag-central-foundation', 'AI/RAG runtime runbook must document the central completion flow runner');
assertIncludes(runtimeRunbook, '--provider-ready-summary', 'AI/RAG runtime runbook must pass provider-ready summary into the central completion gate');

const centralFoundationVerifier = readText('scripts/verify-ai-rag-central-foundation.mjs');
assertIncludes(centralFoundationVerifier, 'validateProviderReadyReport', 'central foundation verifier must validate provider-ready report evidence');
assertIncludes(centralFoundationVerifier, 'validateProviderReadySummary', 'central foundation verifier must validate provider-ready summary evidence');
assertIncludes(centralFoundationVerifier, 'validateProviderReadyEvidenceRecord', 'central foundation verifier must validate provider-ready docs evidence record');
assertIncludes(centralFoundationVerifier, '--require-provider-ready-report', 'central foundation verifier must expose a completion mode');
assertIncludes(centralFoundationVerifier, '--provider-ready-roadmap', 'central foundation verifier must allow alternate roadmap evidence docs for self-test and automation');
assertIncludes(centralFoundationVerifier, '--provider-ready-handoff', 'central foundation verifier must allow alternate handoff evidence docs for self-test and automation');
assertIncludes(centralFoundationVerifier, 'Provider-ready report is required', 'central foundation completion verifier must fail without provider-ready evidence');
assertIncludes(centralFoundationVerifier, 'Provider-ready summary is required', 'central foundation completion verifier must fail without provider-ready summary evidence');
assertIncludes(centralFoundationVerifier, 'Report SHA256', 'central foundation completion verifier must bind docs record to report digest');
assertIncludes(centralFoundationVerifier, 'service rollout', 'central foundation verifier must preserve rollout separation wording');

const evidenceRecorder = readText('scripts/record-ai-rag-provider-ready-evidence.mjs');
assertIncludes(evidenceRecorder, 'verify-ai-rag-runtime-report.mjs', 'AI/RAG evidence recorder must verify runtime report before recording docs');
assertIncludes(evidenceRecorder, 'verify-ai-rag-central-foundation.mjs', 'AI/RAG evidence recorder must validate central report evidence before recording docs');
assertIncludes(evidenceRecorder, 'AI_RAG_PROVIDER_READY_EVIDENCE_BLOCK_PATH', 'AI/RAG evidence recorder must support evidence block output path env');
assertIncludes(evidenceRecorder, '--evidence-block-path', 'AI/RAG evidence recorder must expose evidence block output path option');
assertIncludes(evidenceRecorder, '--roadmap', 'AI/RAG evidence recorder must expose alternate roadmap evidence doc option');
assertIncludes(evidenceRecorder, '--handoff', 'AI/RAG evidence recorder must expose alternate handoff evidence doc option');
assertIncludes(evidenceRecorder, 'assertProviderReadyFlow', 'AI/RAG evidence recorder self-test must cover the provider-ready report/summary/evidence flow');
assertIncludes(evidenceRecorder, 'verifyRecordedEvidence', 'AI/RAG evidence recorder must verify recorded docs against the central completion gate');
assertIncludes(evidenceRecorder, 'Report SHA256', 'AI/RAG evidence recorder must record report digest');
assertIncludes(evidenceRecorder, 'Summary SHA256', 'AI/RAG evidence recorder must record summary digest');
assertIncludes(evidenceRecorder, 'AI_RAG_PROVIDER_READY_EVIDENCE:START', 'AI/RAG evidence recorder must use stable docs markers');

const completionRunner = readText('scripts/complete-ai-rag-central-foundation.mjs');
assertIncludes(completionRunner, 'verify:ai-rag-runtime:ready-precheck', 'AI/RAG completion runner must start with provider-ready precheck');
assertIncludes(completionRunner, 'verify:ai-rag-runtime:ready', 'AI/RAG completion runner must run provider-ready runtime smoke by default');
assertIncludes(completionRunner, 'verify:ai-rag-runtime-report', 'AI/RAG completion runner must verify provider-ready runtime report');
assertIncludes(completionRunner, 'record:ai-rag-provider-ready-evidence', 'AI/RAG completion runner must record provider-ready evidence');
assertIncludes(completionRunner, 'verify:ai-rag-central-foundation:complete', 'AI/RAG completion runner must finish with the central completion gate');
assertIncludes(completionRunner, 'AI_RAG_PROVIDER_READY_REPORT_PATH', 'AI/RAG completion runner must support provider-ready report path env');
assertIncludes(completionRunner, 'AI_RAG_PROVIDER_READY_SUMMARY_PATH', 'AI/RAG completion runner must support provider-ready summary path env');
assertIncludes(completionRunner, 'AI_RAG_PROVIDER_READY_EVIDENCE_BLOCK_PATH', 'AI/RAG completion runner must support evidence block path env');
assertIncludes(completionRunner, 'AI_RAG_PROVIDER_READY_ENV_FILE', 'AI/RAG completion runner must support provider-ready env file path env');
assertIncludes(completionRunner, '--env-file', 'AI/RAG completion runner must support explicit provider-ready env files');
assertIncludes(completionRunner, 'loadProviderReadyEnv', 'AI/RAG completion runner must load provider-ready env files');
assertIncludes(completionRunner, 'parseEnvFileText', 'AI/RAG completion runner must parse provider-ready env files without adding a dependency');
assertIncludes(completionRunner, '--use-existing-artifacts', 'AI/RAG completion runner must support verified artifact-only completion');
assertIncludes(completionRunner, '--dry-run', 'AI/RAG completion runner must support workflow evidence dry-run mode');
assertIncludes(completionRunner, 'central foundation report evidence check', 'AI/RAG completion runner must avoid claiming completion in dry-run mode');
assertIncludes(completionRunner, '--docker-runtime', 'AI/RAG completion runner must support managed Docker runtime mode');
assertIncludes(completionRunner, "buildDockerComposeArgs(options, ['up', '-d', '--build', 'server'])", 'AI/RAG completion runner must be able to start the Docker server runtime');
assertIncludes(completionRunner, "'--env-file'", 'AI/RAG completion runner must pass provider-ready env files to Docker Compose interpolation');
assertIncludes(completionRunner, "step.label === 'provider-ready runtime smoke'", 'AI/RAG completion runner must start Docker after provider precheck and before live smoke');
assertIncludes(completionRunner, 'waitForRuntimeHealth', 'AI/RAG completion runner must wait for the runtime health endpoint before live smoke');
assertIncludes(completionRunner, "buildDockerComposeArgs(options, ['down', '--remove-orphans'])", 'AI/RAG completion runner must expose non-volume cleanup for managed Docker runtime mode');
assertIncludes(completionRunner, '--self-test', 'AI/RAG completion runner must expose a self-test mode');

const runtimeWorkflow = readText('.github/workflows/ai-rag-runtime.yml');
assertIncludes(runtimeWorkflow, 'workflow_dispatch', 'AI/RAG runtime workflow must be manually dispatchable');
assertIncludes(runtimeWorkflow, 'provider_mode', 'AI/RAG runtime workflow must expose provider mode input');
assertIncludes(runtimeWorkflow, 'AI_RAG_WORKFLOW_PROVIDER_MODE', 'AI/RAG runtime workflow must bind provider mode into the runtime env writer');
assertIncludes(runtimeWorkflow, 'if [[ "${AI_RAG_WORKFLOW_PROVIDER_MODE}" == "ready" ]]; then', 'AI/RAG runtime workflow must write Azure env only in provider-ready mode');
assertIncludes(runtimeWorkflow, 'AZURE_OPENAI_EMBEDDING_DEPLOYMENT=<embedding-deployment>', 'AI/RAG runtime workflow must force placeholder deployment for provider-unavailable mode');
assertIncludes(runtimeWorkflow, 'Run provider-ready completion flow', 'AI/RAG runtime workflow must route provider-ready proof through the central completion runner');
assertIncludes(runtimeWorkflow, 'pnpm run complete:ai-rag-central-foundation -- --docker-runtime --docker-runtime-cleanup --dry-run', 'AI/RAG runtime workflow must run provider-ready precheck, Docker runtime, live smoke, report verification, and evidence dry-run through the completion runner');
assertIncludes(runtimeWorkflow, 'pnpm run verify:ai-rag-runtime:unavailable', 'AI/RAG runtime workflow must still support provider-unavailable smoke');
assertIncludes(runtimeWorkflow, 'AZURE_OPENAI_ENDPOINT: ${{ secrets.AZURE_OPENAI_ENDPOINT }}', 'AI/RAG runtime workflow must source Azure endpoint from secrets');
assertIncludes(runtimeWorkflow, 'AZURE_OPENAI_EMBEDDING_DEPLOYMENT: ${{ secrets.AZURE_OPENAI_EMBEDDING_DEPLOYMENT }}', 'AI/RAG runtime workflow must source Azure embedding deployment from secrets');
assertIncludes(runtimeWorkflow, 'AZURE_OPENAI_API_KEY: ${{ secrets.AZURE_OPENAI_API_KEY }}', 'AI/RAG runtime workflow must source Azure API key from secrets');
assertIncludes(runtimeWorkflow, 'AZURE_USE_MANAGED_IDENTITY: ${{ vars.AZURE_USE_MANAGED_IDENTITY }}', 'AI/RAG runtime workflow must require explicit managed identity configuration');
assertIncludes(runtimeWorkflow, 'AZURE_USE_MANAGED_IDENTITY=false', 'AI/RAG runtime workflow must disable managed identity in provider-unavailable mode');
assertIncludes(runtimeWorkflow, 'docker compose -f compose.yaml -f compose.local.yaml up -d --build server', 'AI/RAG runtime workflow must start the Docker server stack through the explicit local overlay');
assertIncludes(runtimeWorkflow, 'AI_RAG_SMOKE_BASE_URL: http://127.0.0.1:4000/api', 'AI/RAG runtime workflow must smoke the live local server');
assertIncludes(runtimeWorkflow, 'AI_RAG_SMOKE_REPORT_PATH: output/ai-rag-runtime-smoke-${{ inputs.provider_mode }}.json', 'AI/RAG runtime workflow must write a provider-mode smoke report');
assertIncludes(runtimeWorkflow, 'AI_RAG_SMOKE_SUMMARY_PATH: output/ai-rag-runtime-smoke-${{ inputs.provider_mode }}.md', 'AI/RAG runtime workflow must write a provider-mode Markdown smoke summary');
assertIncludes(runtimeWorkflow, 'AI_RAG_PROVIDER_READY_EVIDENCE_BLOCK_PATH: output/ai-rag-provider-ready-evidence-${{ inputs.provider_mode }}.md', 'AI/RAG runtime workflow must define provider-ready evidence block output path');
assertIncludes(runtimeWorkflow, 'pnpm run verify:ai-rag-runtime-report -- --provider-mode=${{ inputs.provider_mode }} --path="${AI_RAG_SMOKE_REPORT_PATH}" --summary-path="${AI_RAG_SMOKE_SUMMARY_PATH}"', 'AI/RAG runtime workflow must verify the smoke report and write a summary before artifact upload');
assertNotIncludes(runtimeWorkflow, 'pnpm run complete:ai-rag-central-foundation -- --use-existing-artifacts --dry-run', 'AI/RAG runtime workflow must not use artifact-only completion for the live provider-ready run');
assertIncludes(runtimeWorkflow, 'actions/upload-artifact@v4', 'AI/RAG runtime workflow must upload the runtime smoke report artifact');
assertIncludes(runtimeWorkflow, 'output/ai-rag-runtime-smoke-*.json', 'AI/RAG runtime workflow must upload AI/RAG smoke JSON reports');
assertIncludes(runtimeWorkflow, 'output/ai-rag-runtime-smoke-*.md', 'AI/RAG runtime workflow must upload AI/RAG smoke Markdown summaries');
assertIncludes(runtimeWorkflow, 'output/ai-rag-provider-ready-evidence-*.md', 'AI/RAG runtime workflow must upload provider-ready evidence block artifacts');

const compose = readText('compose.yaml');
assertIncludes(compose, 'AZURE_OPENAI_ENDPOINT: ${AZURE_OPENAI_ENDPOINT:-}', 'compose server runtime must accept Azure OpenAI endpoint interpolation');
assertIncludes(compose, 'AZURE_OPENAI_EMBEDDING_DEPLOYMENT: ${AZURE_OPENAI_EMBEDDING_DEPLOYMENT:-}', 'compose server runtime must accept Azure embedding deployment interpolation');
assertIncludes(compose, 'AZURE_OPENAI_API_KEY: ${AZURE_OPENAI_API_KEY:-}', 'compose server runtime must accept Azure API key interpolation');
assertIncludes(compose, 'AZURE_USE_MANAGED_IDENTITY: ${AZURE_USE_MANAGED_IDENTITY:-false}', 'compose server runtime must accept explicit managed identity mode interpolation');
assertIncludes(compose, 'AZURE_MANAGED_IDENTITY_CLIENT_ID: ${AZURE_MANAGED_IDENTITY_CLIENT_ID:-}', 'compose server runtime must accept managed identity client id interpolation');

const runtimeSmoke = readText('scripts/verify-ai-rag-runtime-smoke.mjs');
assertIncludes(runtimeSmoke, 'runtime-smoke-${new Date().toISOString()', 'runtime smoke must use unique DMS fixture paths by default');
assertIncludes(runtimeSmoke, '/ai-index/status?sourceApp=dms', 'runtime smoke must verify DMS source status');
assertIncludes(runtimeSmoke, '/dms/content', 'runtime smoke must prepare a DMS document fixture');
assertIncludes(runtimeSmoke, '/ai-index/jobs/run?limit=10', 'runtime smoke must execute pending common AI index jobs');
assertIncludes(runtimeSmoke, '/ai-index/retrieval/query', 'runtime smoke must exercise common retrieval');
assertIncludes(runtimeSmoke, '/dms/ask', 'runtime smoke must exercise DMS Ask audit path');
assertIncludes(runtimeSmoke, 'common.cm_ai_embedding_m', 'runtime smoke must inspect common embedding rows');
assertIncludes(runtimeSmoke, 'conversation.source_app_code = \'dms\'', 'runtime smoke must validate DMS run audit through conversation source');
assertIncludes(runtimeSmoke, 'verifyRetrievalAuditRows', 'runtime smoke must verify retrieval log header/item audit rows in all provider modes');
assertIncludes(runtimeSmoke, 'common.cm_ai_retrieval_log_item_m', 'runtime smoke must inspect retrieval log item audit rows');
assertIncludes(runtimeSmoke, 'verifyAskAuditRows', 'runtime smoke must verify DMS Ask run audit rows after provider-mode checks');
assertIncludes(runtimeSmoke, 'common.cm_ai_run_source_r', 'runtime smoke must inspect DMS Ask run-source audit rows');
assertIncludes(runtimeSmoke, 'included_in_prompt', 'runtime smoke must require prompt-included run-source rows in provider-ready mode');
assertIncludes(runtimeSmoke, 'verifyLegacyCommonRetrievalComparison', 'runtime smoke must compare legacy DMS vector rows with common retrieval in provider-ready mode');
assertIncludes(runtimeSmoke, 'dms_document_embeddings', 'runtime smoke must inspect the legacy DMS vector store during provider-ready comparison');
assertIncludes(runtimeSmoke, 'legacy/common retrieval comparison', 'runtime smoke must report legacy/common retrieval comparison evidence');
assertIncludes(runtimeSmoke, 'getCommonRetrievalDocumentMatches', 'runtime smoke must match common retrieval results back to the DMS smoke document');
assertIncludes(runtimeSmoke, 'AI_RAG_SMOKE_REPORT_PATH', 'runtime smoke must support writing a structured report file');
assertIncludes(runtimeSmoke, 'writeSmokeReport', 'runtime smoke must write a structured report after successful verification');
assertIncludes(runtimeSmoke, 'assertPlannedSourceCoverage', 'runtime smoke must validate planned source coverage');
assertIncludes(runtimeSmoke, 'sourceCoverage', 'runtime smoke report must include planned source coverage evidence');
assertIncludes(runtimeSmoke, "REGISTERED_SOURCE_APPS = ['bms', 'dms', 'pms', 'sns']", 'runtime smoke must preserve registered source list');
assertIncludes(runtimeSmoke, "MISSING_ADAPTER_SOURCE_APPS = ['admin']", 'runtime smoke must preserve planned missing adapter source list');
assertIncludes(runtimeSmoke, 'legacyCommonComparison', 'runtime smoke report must include legacy/common comparison evidence');
assertIncludes(runtimeSmoke, 'AI_RAG_SMOKE_PROVIDER_MODE', 'runtime smoke must support provider mode expectations');
assertIncludes(runtimeSmoke, 'AI_RAG_SMOKE_CHECK_PROVIDER_ENV', 'runtime smoke must support provider-ready environment prechecks');
assertIncludes(runtimeSmoke, 'providerEnvReady', 'runtime smoke dry-run must report provider environment readiness');
assertIncludes(runtimeSmoke, 'getProviderEnvStatus', 'runtime smoke must inspect provider-ready environment inputs before live calls');
assertIncludes(runtimeSmoke, 'readOptionalBooleanEnv(\'AZURE_USE_MANAGED_IDENTITY\')', 'runtime smoke must parse managed identity enablement explicitly');
assertIncludes(runtimeSmoke, 'explicit AZURE_USE_MANAGED_IDENTITY=true', 'runtime smoke must not accept implicit managed identity credentials');

const runtimeReportVerifier = readText('scripts/verify-ai-rag-runtime-report.mjs');
assertIncludes(runtimeReportVerifier, 'validateReport', 'runtime report verifier must validate structured smoke reports');
assertIncludes(runtimeReportVerifier, 'AI_RAG_SMOKE_REPORT_PATH', 'runtime report verifier must support the smoke report path env');
assertIncludes(runtimeReportVerifier, 'AI_RAG_SMOKE_SUMMARY_PATH', 'runtime report verifier must support the smoke summary path env');
assertIncludes(runtimeReportVerifier, '--self-test', 'runtime report verifier must expose a self-test mode');
assertIncludes(runtimeReportVerifier, '--summary-path', 'runtime report verifier must expose a summary artifact option');
assertIncludes(runtimeReportVerifier, 'formatReportSummary', 'runtime report verifier must format a Markdown evidence summary');
assertIncludes(runtimeReportVerifier, 'validateSourceCoverage', 'runtime report verifier must validate planned source coverage evidence');
assertIncludes(runtimeReportVerifier, 'sourceCoverage.missingAdapters', 'runtime report summary must expose planned source adapter gaps');
assertIncludes(runtimeReportVerifier, 'EXPECTED_REGISTERED_SOURCE_APPS', 'runtime report verifier must pin registered source apps');
assertIncludes(runtimeReportVerifier, 'EXPECTED_MISSING_ADAPTER_SOURCE_APPS', 'runtime report verifier must pin planned missing adapter source apps');
assertIncludes(runtimeReportVerifier, "EXPECTED_REGISTERED_SOURCE_APPS = ['bms', 'dms', 'pms', 'sns']", 'runtime report verifier must preserve registered source list');
assertIncludes(runtimeReportVerifier, "EXPECTED_MISSING_ADAPTER_SOURCE_APPS = ['admin']", 'runtime report verifier must preserve planned missing adapter source list');
assertIncludes(runtimeReportVerifier, 'schemaVersion', 'runtime report verifier must validate report schema version');
assertIncludes(runtimeReportVerifier, 'providerMode', 'runtime report verifier must validate provider mode');
assertIncludes(runtimeReportVerifier, 'promptSourceCount', 'runtime report verifier must validate Ask prompt-source audit evidence');
assertIncludes(runtimeReportVerifier, 'legacyCommonComparison', 'runtime report verifier must validate legacy/common comparison evidence');
assertIncludes(runtimeReportVerifier, 'commonQueryNeedleMatched', 'runtime report verifier must require the common retrieval query match in provider-ready mode');

console.log('✓ AI/RAG platform verification passed');
