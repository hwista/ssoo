import { normalizeLegacyBmsInput, normalizeLegacyBmsRequestUrl } from './bms-identity.js';

describe('BMS legacy identity compatibility', () => {
  it('routes existing API callers to the single BMS owner without dropping object context', () => {
    expect(normalizeLegacyBmsRequestUrl('/api/crm/contracts/32?sourceApp=crm&customerName=CRM%20Sales')).toBe('/api/bms/contracts/32?sourceApp=bms&customerName=CRM+Sales');
    expect(normalizeLegacyBmsRequestUrl('/api/access/applications/crm')).toBe('/api/access/applications/bms');
    expect(normalizeLegacyBmsRequestUrl('/api/dms/crm-contract-lifecycle/preview')).toBe('/api/dms/bms-contract-lifecycle/preview');
    expect(normalizeLegacyBmsRequestUrl('/api/dms/crm-quote-lifecycle')).toBe('/api/dms/bms-quote-lifecycle');
    expect(normalizeLegacyBmsRequestUrl('/api/projects/17/contracts/crm-handoff-snapshot')).toBe('/api/projects/17/contracts/bms-handoff-snapshot');
  });
  it('translates scoped product identifiers while preserving business text, IDs, paths and department', () => {
    expect(normalizeLegacyBmsInput({ applicationCode: 'crm', scopeKey: 'object:crm:crm.contract:32', permissionCode: 'crm.contract.write', department: 'SALES', salesAmount: 450, opportunityCode: 'CRM-OPP-001', documentPath: 'system/crm-quote-v1.md', customerName: 'CRM Sales', templateKey: 'crm-quote-v1' })).toEqual({ applicationCode: 'bms', scopeKey: 'object:bms:bms.contract:32', permissionCode: 'bms.contract.write', department: 'SALES', salesAmount: 450, opportunityCode: 'CRM-OPP-001', documentPath: 'system/crm-quote-v1.md', customerName: 'CRM Sales', templateKey: 'bms-quote-v1' });
  });
  it('does not rewrite document or customer path segments', () => {
    expect(normalizeLegacyBmsRequestUrl('/api/dms/files/crm/contract.md')).toBe('/api/dms/files/crm/contract.md');
  });
  it('preserves the business ID inside a composite object scope', () => {
    expect(normalizeLegacyBmsInput({ scopeKey: 'object:crm:crm.contract:crm-ct-20f420c0' }))
      .toEqual({ scopeKey: 'object:bms:bms.contract:crm-ct-20f420c0' });
    expect(normalizeLegacyBmsInput({ scopeKey: 'object:pms:pms.contract:CRM-123' }))
      .toEqual({ scopeKey: 'object:pms:pms.contract:CRM-123' });
  });
  it('preserves repeated filters and translates old role permission selections', () => {
    expect(normalizeLegacyBmsRequestUrl('/api/search?app=crm&app=pms&q=Sales')).toBe('/api/search?app=bms&app=pms&q=Sales');
    expect(normalizeLegacyBmsRequestUrl('/api/search?q=CRM%20Sales')).toBe('/api/search?q=CRM%20Sales');
    expect(normalizeLegacyBmsInput({ permissionCodes: ['crm.contract.write', 'pms.work.read'], roleCodes: ['CRM_ADMIN'], customerCodes: ['CRM-123'] }))
      .toEqual({ permissionCodes: ['bms.contract.write', 'pms.work.read'], roleCodes: ['BMS_ADMIN'], customerCodes: ['CRM-123'] });
  });
  it('maps only the two legacy DMS settings keys and remains idempotent', () => {
    const input = { crmContractApprovalRoute: { routeName: 'Custom CRM policy' }, crmCustomer: 'customer-owned field' };
    const expected = { bmsContractApprovalRoute: { routeName: 'Custom CRM policy' }, crmCustomer: 'customer-owned field' };
    expect(normalizeLegacyBmsInput(input)).toEqual(expected);
    expect(normalizeLegacyBmsInput(expected)).toEqual(expected);
  });
});
