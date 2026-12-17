import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const databaseRoot = path.join(repoRoot, 'packages', 'database');
const requireFromDatabase = createRequire(path.join(databaseRoot, 'package.json'));
const { config: loadEnv } = requireFromDatabase('dotenv');
const { Client } = requireFromDatabase('pg');

loadEnv({ path: path.join(repoRoot, '.env.local'), quiet: true });
loadEnv({ path: path.join(repoRoot, '.env'), quiet: true, override: false });

const apiBaseUrl = (process.env.BMS_RUNTIME_API_URL || 'http://127.0.0.1:4105/api').replace(/\/$/, '');
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) throw new Error('DATABASE_URL is required.');
const targetUrl = new URL(sourceUrl);
const databaseName = process.env.BMS_RALPH_DATABASE_NAME?.trim() || targetUrl.pathname.slice(1);
if (!/^ssoo_bms_ralph_[a-z0-9_]+$/.test(databaseName)) {
  throw new Error(`BMS domain runtime verification is restricted to an isolated ssoo_bms_ralph_* database, got ${databaseName}`);
}
targetUrl.pathname = `/${databaseName}`;
targetUrl.searchParams.delete('schema');

const marker = `S8-RUNTIME-${Date.now()}`;
const targetYear = 2098;
const bmsPermissionCodes = [
  'bms.business-year.read', 'bms.business-year.manage',
  'bms.opportunity.read', 'bms.opportunity.write', 'bms.opportunity.confirm', 'bms.opportunity.version.manage',
  'bms.customer.read', 'bms.customer.write', 'bms.customer.activity.read', 'bms.customer.activity.write',
  'bms.contract.read', 'bms.contract.write', 'bms.contract.confirm',
  'bms.business-plan.read', 'bms.business-plan.write', 'bms.business-plan.confirm', 'bms.business-plan.delete',
  'bms.cost-plan.read', 'bms.cost-plan.write', 'bms.cost-plan.confirm',
  'bms.report.read', 'bms.report.confirm',
  'bms.quote-settings.read', 'bms.quote-settings.manage',
  'bms.operations.read', 'bms.operations.execute', 'bms.settings.manage',
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(pathname, { token, method = 'GET', body, statuses = [200] } = {}) {
  const response = await fetch(`${apiBaseUrl}${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      'x-ssoo-app': 'bms',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null);
  assert(statuses.includes(response.status), `${method} ${pathname} expected ${statuses.join('/')}, got ${response.status}: ${JSON.stringify(payload)}`);
  return { status: response.status, payload };
}

async function login(loginId, password) {
  const { payload } = await request('/auth/login', {
    method: 'POST',
    body: { loginId, password },
  });
  const token = payload?.data?.accessToken;
  assert(typeof token === 'string' && token.length > 20, `login did not return an access token for ${loginId}`);
  return token;
}

function assertFeatures(label, features, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert(features?.[key] === value, `${label}.${key} expected ${value}, got ${features?.[key]}`);
  }
}

function collectPermissionEntries(value, result = []) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectPermissionEntries(item, result));
    return result;
  }
  if (!value || typeof value !== 'object') return result;
  if (typeof value.permissionCode === 'string') result.push(value);
  Object.values(value).forEach((item) => collectPermissionEntries(item, result));
  return result;
}

async function verifySeedIdempotency(client) {
  const countAssignments = async () => Number((await client.query('select count(*)::int as count from common.cm_role_permission_r')).rows[0].count);
  const before = await countAssignments();
  const seedSql = fs.readFileSync(path.join(databaseRoot, 'prisma', 'seeds', '18_bms_access_policy_foundation.sql'), 'utf8');
  await client.query(seedSql);
  const first = await countAssignments();
  await client.query(seedSql);
  const second = await countAssignments();
  assert(before === first && first === second, `BMS permission seed changed total role assignment count: ${before}/${first}/${second}`);

  const expectedCounts = { admin: 27, manager: 22, user: 15, viewer: 9 };
  const rows = (await client.query(`
    select r.role_code as "roleCode", count(*)::int as count
      from common.cm_role_permission_r rp
      join common.cm_role_m r on r.role_id = rp.role_id
      join common.cm_permission_m p on p.permission_id = rp.permission_id
     where p.permission_code = any($1::text[]) and rp.is_active = true
     group by r.role_code
  `, [bmsPermissionCodes])).rows;
  const actual = Object.fromEntries(rows.map((row) => [row.roleCode, Number(row.count)]));
  for (const [roleCode, expected] of Object.entries(expectedCounts)) {
    assert(actual[roleCode] === expected, `BMS ${roleCode} permission count expected ${expected}, got ${actual[roleCode]}`);
  }
  return { totalAssignments: second, bmsRoleCounts: actual };
}

async function cleanup(client) {
  await client.query('delete from bms.bms_cost_plan_ams_external_monthly_d where target_year = $1 and vendor_name = $2', [targetYear, marker]);
  await client.query('delete from bms.bms_cost_plan_ams_vendor_wbs_r where target_year = $1 and vendor_name = $2', [targetYear, marker]);
  await client.query('delete from bms.bms_cost_plan_ams_source_vendor_m where target_year = $1 and vendor_name = $2', [targetYear, marker]);
  const residue = await client.query(`
    select
      (select count(*)::int from bms.bms_cost_plan_ams_external_monthly_d where target_year = $1 and vendor_name = $2) as extended,
      (select count(*)::int from bms.bms_cost_plan_ams_vendor_wbs_r where target_year = $1 and vendor_name = $2) as mapping,
      (select count(*)::int from bms.bms_cost_plan_ams_source_vendor_m where target_year = $1 and vendor_name = $2) as source_vendor,
      (select count(*)::int from bms.bms_contract_m where customer_name = $2 and is_active = true) as contracts
  `, [targetYear, marker]);
  assert(Number(residue.rows[0].extended) === 0 && Number(residue.rows[0].mapping) === 0 && Number(residue.rows[0].source_vendor) === 0 && Number(residue.rows[0].contracts) === 0, 'disposable AMS runtime rows were not cleaned');
}

const client = new Client({ connectionString: targetUrl.toString() });
await client.connect();
let sourceVendorId;
let fixtureAdminToken;
const fixtureContractIds = [];

// AMS source WBS come from confirmed AMS contracts the owner organization can see. Demo contracts have no owner
// organization, so the check creates its own two contracts in the chosen organization and removes them afterwards.
function amsContractPayload(ownerOrganizationId, index) {
  return {
    ownerOrganizationId,
    customerName: marker,
    contractName: `${marker} AMS ${index}`,
    ownerName: 'S8 Runtime',
    businessType: 'A',
    industryLine: marker,
    region: 'domestic',
    status: 'review',
    contractDate: `${targetYear}-01-01`,
    contractStartDate: `${targetYear}-01-01`,
    contractEndDate: `${targetYear}-12-31`,
    wbsCode: `WBS-${targetYear}-AMS-${index}`,
    specialDiscountType: 'amount',
    specialDiscountValue: 0,
    revenueLines: [{ category: 'service', label: `${marker} AMS 매출 ${index}`, quantity: 1, unitPrice: 12_000_000, serviceType: 'external' }],
    costLines: [{ category: 'external-cost', label: `${marker} AMS 외부원가 ${index}`, quantity: 1, unitPrice: 6_000_000, serviceType: 'external' }],
    billingPlan: [{ billingYm: `${targetYear}/01`, revenueAmount: 12_000_000, externalCostAmount: 6_000_000 }],
  };
}

async function removeFixtureContracts() {
  while (fixtureContractIds.length) {
    const id = fixtureContractIds.pop();
    await request(`/bms/contracts/${id}/reopen`, { token: fixtureAdminToken, method: 'POST', statuses: [200, 201, 400, 404] }).catch(() => undefined);
    await request(`/bms/contracts/${id}`, { token: fixtureAdminToken, method: 'DELETE', statuses: [200, 201, 404] }).catch(() => undefined);
  }
}
try {
  await cleanup(client);
  const seedEvidence = await verifySeedIdempotency(client);

  const [adminToken, managerToken, userToken, viewerToken] = await Promise.all([
    login(process.env.BMS_RUNTIME_ADMIN_LOGIN_ID || 'admin', process.env.BMS_RUNTIME_ADMIN_PASSWORD || 'admin123!'),
    login(process.env.BMS_RUNTIME_MANAGER_LOGIN_ID || 'qa.pm', process.env.BMS_RUNTIME_USER_PASSWORD || 'user123!'),
    login(process.env.BMS_RUNTIME_USER_LOGIN_ID || 'qa.am', process.env.BMS_RUNTIME_USER_PASSWORD || 'user123!'),
    login(process.env.BMS_RUNTIME_VIEWER_LOGIN_ID || 'qa.viewer', process.env.BMS_RUNTIME_USER_PASSWORD || 'user123!'),
  ]);

  // The writer may belong to several approved organizations, so owned AMS writes name one explicitly.
  const userOrganizations = (await request('/onboarding/business-organizations?service=bms', { token: userToken })).payload?.data;
  const requestedOwner = process.env.BMS_RUNTIME_USER_OWNER_ORGANIZATION_ID?.trim();
  const userOwner = Array.isArray(userOrganizations)
    ? (requestedOwner ? userOrganizations.find((item) => item.id === requestedOwner) : userOrganizations[0])
    : undefined;
  assert(userOwner?.id, requestedOwner ? `user is not approved for owner organization ${requestedOwner}` : 'user has no approved BMS organization');
  const ownerOrganizationId = userOwner.id;

  fixtureAdminToken = adminToken;
  for (const index of [1, 2]) {
    const fixture = (await request('/bms/contracts', { token: adminToken, method: 'POST', body: amsContractPayload(ownerOrganizationId, index), statuses: [200, 201] })).payload?.data;
    assert(fixture?.id, `AMS fixture contract ${index} was not created`);
    fixtureContractIds.push(fixture.id);
    const confirmedFixture = (await request(`/bms/contracts/${fixture.id}/confirm`, { token: adminToken, method: 'POST', statuses: [200, 201] })).payload?.data;
    assert(confirmedFixture?.confirmed === true, `AMS fixture contract ${index} was not confirmed`);
  }

  const access = {};
  for (const [role, token] of Object.entries({ admin: adminToken, manager: managerToken, user: userToken, viewer: viewerToken })) {
    access[role] = (await request('/bms/access/me', { token })).payload?.data;
  }
  // Same key set as buildDomainFeatures in apps/server/src/modules/bms/access/access.service.ts.
  const expectedFeatureKeys = [
    'canReadBusinessYear', 'canManageBusinessYear', 'canReadLaborUnitPrice', 'canManageLaborUnitPrice',
    'canReadContract', 'canWriteContract', 'canConfirmContract',
    'canReadBusinessPlan', 'canWriteBusinessPlan', 'canConfirmBusinessPlan', 'canDeleteBusinessPlan',
    'canReadCostPlan', 'canWriteCostPlan', 'canConfirmCostPlan',
    'canReadReport', 'canConfirmReport', 'canReadQuoteSettings', 'canManageQuoteSettings',
  ];
  const featureKeys = Object.keys(access.viewer?.features || {});
  assert(
    featureKeys.length === expectedFeatureKeys.length && expectedFeatureKeys.every((key) => featureKeys.includes(key)),
    `BMS domain feature keys expected [${expectedFeatureKeys.join(', ')}], got [${featureKeys.join(', ')}]`,
  );
  assertFeatures('admin', access.admin?.features, Object.fromEntries(featureKeys.map((key) => [key, true])));
  assertFeatures('manager', access.manager?.features, {
    canReadBusinessYear: true, canManageBusinessYear: false, canReadLaborUnitPrice: true, canManageLaborUnitPrice: false,
    canWriteContract: true, canConfirmContract: true,
    canWriteBusinessPlan: true, canConfirmBusinessPlan: true, canDeleteBusinessPlan: false,
    canWriteCostPlan: true, canConfirmCostPlan: true,
    canConfirmReport: true, canManageQuoteSettings: false,
  });
  assertFeatures('user', access.user?.features, {
    canReadBusinessYear: true, canManageBusinessYear: false, canReadLaborUnitPrice: true, canManageLaborUnitPrice: false,
    canWriteContract: true, canConfirmContract: false,
    canWriteBusinessPlan: true, canConfirmBusinessPlan: false, canDeleteBusinessPlan: false,
    canWriteCostPlan: true, canConfirmCostPlan: false,
    canConfirmReport: false, canManageQuoteSettings: false,
  });
  assertFeatures('viewer', access.viewer?.features, Object.fromEntries(featureKeys.map((key) => [key, key.startsWith('canRead')])));

  const catalogPayload = (await request('/access/ops/catalog', { token: adminToken })).payload?.data;
  const catalogEntries = collectPermissionEntries(catalogPayload);
  const bmsCatalog = catalogEntries.filter((item) => bmsPermissionCodes.includes(item.permissionCode));
  assert(bmsCatalog.length === bmsPermissionCodes.length, `Admin catalog expected ${bmsPermissionCodes.length} BMS permissions, got ${bmsCatalog.length}`);
  const nonActive = bmsCatalog.filter((item) => item.status !== 'launch-active');
  assert(nonActive.length === 0, `Admin catalog contains non-active BMS permissions: ${nonActive.map((item) => `${item.permissionCode}:${item.status}`).join(', ')}`);

  const viewerPreview = await request(`/bms/cost-plan/preview?year=${targetYear}`, { token: viewerToken });
  assert(viewerPreview.payload?.data?.summary?.year === targetYear, 'viewer could not read BMS cost-plan preview');
  await request('/bms/cost-plan/ams/source/vendors', {
    token: viewerToken,
    method: 'POST',
    body: { targetYear, vendorName: marker },
    statuses: [403],
  });
  await request('/bms/reports/confirm', {
    token: userToken,
    method: 'POST',
    body: { targetYear },
    statuses: [403],
  });

  const created = await request('/bms/cost-plan/ams/source/vendors', {
    token: userToken,
    method: 'POST',
    body: { ownerOrganizationId, targetYear, vendorName: marker },
    statuses: [200, 201],
  });
  const sourceWorkspace = created.payload?.data?.workspace;
  const sourceVendor = sourceWorkspace?.vendors?.find((item) => item.vendorName === marker);
  assert(sourceVendor?.id, 'user write did not create the disposable AMS source vendor');
  sourceVendorId = sourceVendor.id;
  const eligibleWbs = sourceWorkspace.eligibleWbs?.slice(0, 2).map((item) => item.wbsCode) || [];
  assert(eligibleWbs.length === 2, `AMS source test requires two confirmed AMS WBS rows, got ${eligibleWbs.length}`);

  const mapped = await request(`/bms/cost-plan/ams/source/vendors/${sourceVendorId}/wbs`, {
    token: userToken,
    method: 'PUT',
    body: { ownerOrganizationId, targetYear, wbsCodes: eligibleWbs },
  });
  assert(mapped.payload?.data?.workspace?.externalCostRows?.length === 2, 'two-WBS mapping did not produce two AMS source grid rows');
  const plan = Array.from({ length: 12 }, (_, index) => 101 + index);
  const actual = Array.from({ length: 12 }, (_, index) => 91 + index);
  const savedSource = await request('/bms/cost-plan/ams/source/external-cost', {
    token: userToken,
    method: 'POST',
    body: {
      ownerOrganizationId,
      targetYear,
      rows: eligibleWbs.map((wbsCode, index) => ({
        vendorId: sourceVendorId,
        wbsCode,
        monthlyPlanAmounts: plan.map((amount) => amount + index),
        monthlyActualAmounts: actual.map((amount) => amount + index),
      })),
    },
    statuses: [200, 201],
  });
  const sourceRows = savedSource.payload?.data?.workspace?.externalCostRows || [];
  assert(sourceRows.length === 2, 'AMS source annual grid did not persist two rows');
  assert(sourceRows[0].monthlyPlanAmounts?.[0] === 101 && sourceRows[1].monthlyActualAmounts?.[11] === 103, 'AMS source annual grid values did not round-trip');

  const basis = {
    ownerOrganizationId,
    targetYear,
    businessType: 'A',
    industryLine: marker,
    ownerName: 'S8 Runtime',
    region: 'domestic',
    wbsCode: eligibleWbs[0],
    vendorName: marker,
    vendorContractNo: `${marker}-PO`,
    memo: 'disposable BMS domain access runtime evidence',
  };
  await request('/bms/cost-plan/ams/vendor-wbs', { token: userToken, method: 'POST', body: basis, statuses: [200, 201] });
  const savedMonthly = await request('/bms/cost-plan/ams/external-cost/monthly', {
    token: userToken,
    method: 'POST',
    body: { ...basis, monthlyPlanAmounts: plan, monthlyActualAmounts: actual },
    statuses: [200, 201],
  });
  const monthlyId = savedMonthly.payload?.data?.input?.id;
  assert(monthlyId, 'user write did not persist AMS monthly input');
  await request(`/bms/cost-plan/ams/external-cost/monthly/${monthlyId}/confirm`, { token: userToken, method: 'POST', statuses: [403] });
  const confirmed = await request(`/bms/cost-plan/ams/external-cost/monthly/${monthlyId}/confirm`, { token: managerToken, method: 'POST', statuses: [200, 201] });
  assert(confirmed.payload?.data?.input?.confirmed === true, 'manager confirm did not lock AMS monthly input');
  await request('/bms/cost-plan/ams/external-cost/monthly', {
    token: userToken,
    method: 'POST',
    body: { ...basis, monthlyPlanAmounts: plan, monthlyActualAmounts: actual },
    statuses: [400],
  });
  const reopened = await request(`/bms/cost-plan/ams/external-cost/monthly/${monthlyId}/reopen`, { token: managerToken, method: 'POST', statuses: [200, 201] });
  assert(reopened.payload?.data?.input?.confirmed === false, 'manager reopen did not unlock AMS monthly input');
  const resaved = await request('/bms/cost-plan/ams/external-cost/monthly', {
    token: userToken,
    method: 'POST',
    body: { ...basis, monthlyPlanAmounts: plan.map((amount) => amount + 1), monthlyActualAmounts: actual },
    statuses: [200, 201],
  });
  assert(resaved.payload?.data?.input?.monthlyPlanAmounts?.[0] === 102, 'AMS monthly input was not editable after reopen');

  const deleted = await request(`/bms/cost-plan/ams/source/vendors/${sourceVendorId}?year=${targetYear}`, { token: userToken, method: 'DELETE' });
  assert(!deleted.payload?.data?.workspace?.vendors?.some((item) => item.id === sourceVendorId), 'AMS source vendor delete did not remove the vendor');
  assert(!deleted.payload?.data?.workspace?.externalCostRows?.some((item) => item.vendorId === sourceVendorId), 'AMS source vendor delete did not cascade associated source cost rows');
  sourceVendorId = undefined;

  await removeFixtureContracts();
  await cleanup(client);
  process.stdout.write(`${JSON.stringify({
    status: 'PASS',
    databaseName,
    ownerOrganization: { id: userOwner.id, name: userOwner.name },
    domainFeatureCount: featureKeys.length,
    catalogPermissionCount: bmsCatalog.length,
    seedEvidence,
    roleMatrix: {
      admin: `all ${expectedFeatureKeys.length} domain capabilities`,
      manager: 'read/write/confirm; no business-plan delete, quote-settings, business-year or labor-unit-price manage',
      user: 'read/write; confirm denied',
      viewer: 'read-only; mutation denied',
    },
    amsEvidence: 'source vendor + 2 WBS + 24 monthly arrays + delete cascade; extended save/confirm/edit guard/reopen/resave',
    residue: 0,
  }, null, 2)}\n`);
} finally {
  try {
    await removeFixtureContracts();
    await cleanup(client);
  } finally {
    await client.end();
  }
}
