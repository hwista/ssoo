import { jest } from '@jest/globals';
import { ForbiddenException, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import { BmsAccessService } from '../access/access.service.js';
import { BmsCustomerFeatureGuard } from '../access/bms-customer-feature.guard.js';
import { BmsDomainFeatureGuard } from '../access/bms-domain-feature.guard.js';
import { BmsOpportunityFeatureGuard } from '../access/bms-opportunity-feature.guard.js';
import { CustomerController } from '../customer/customer.controller.js';
import { CustomerService } from '../customer/customer.service.js';
import { ContractController } from '../contract/contract.controller.js';
import { ContractService } from '../contract/contract.service.js';
import { OpportunityController } from '../opportunity/opportunity.controller.js';
import { OpportunityService } from '../opportunity/opportunity.service.js';
import { VendorQuoteExtractService } from '../vendor-quote/vendor-quote-extract.service.js';
import { BmsOwnerLookupService } from './owner-lookup.service.js';

// Real route/feature guards; only the existing capability service is stubbed here.
// Actual organization/role policy acceptance remains a separate clone-DB test.
describe('owner lookup business capability routing', () => {
  let app: INestApplication;
  const actor = { userId: '8', userName: 'viewer', roleCode: 'viewer' };
  const lookup = { findCandidates: jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([{ userId: '77', userName: '담당' }]) };
  const access = {
    assertCustomerCapability: jest.fn<(...args: unknown[]) => Promise<void>>(),
    assertDomainCapability: jest.fn<(...args: unknown[]) => Promise<void>>(),
    assertContractCapability: jest.fn<(...args: unknown[]) => Promise<void>>(),
    assertOpportunityCapability: jest.fn<(...args: unknown[]) => Promise<void>>(),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CustomerController, ContractController, OpportunityController],
      providers: [
        { provide: CustomerService, useValue: {} }, { provide: ContractService, useValue: {} },
        { provide: OpportunityService, useValue: { findOwnerLookup: (query: unknown) => lookup.findCandidates(query) } },
        { provide: BmsOwnerLookupService, useValue: lookup }, { provide: BmsAccessService, useValue: access },
        { provide: VendorQuoteExtractService, useValue: {} },
        BmsCustomerFeatureGuard, BmsDomainFeatureGuard, BmsOpportunityFeatureGuard,
      ],
    }).overrideGuard(RolesGuard).useValue({ canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: typeof actor }>().user = actor; return true;
    } }).compile();
    app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
  });
  afterAll(async () => { await app?.close(); });
  beforeEach(() => {
    lookup.findCandidates.mockClear();
    for (const guard of Object.values(access)) guard.mockReset().mockResolvedValue(undefined);
  });

  const cases = [
    ['customers/owners/lookup', 'assertCustomerCapability', 'canCreateCustomer', undefined],
    ['customers/732/owners/lookup', 'assertCustomerCapability', 'canEditCustomer', '732'],
    ['customers/732/activities/owners/lookup', 'assertCustomerCapability', 'canCreateCustomerActivity', '732'],
    ['contracts/owners/lookup', 'assertDomainCapability', 'canWriteContract', undefined],
    ['contracts/bms-ct-own/owners/lookup', 'assertContractCapability', 'canWriteContract', 'bms-ct-own'],
    ['opportunities/owners/lookup', 'assertOpportunityCapability', 'canCreateOpportunity', undefined],
  ] as const;
  it.each(cases)('%s requires its own business capability before candidate lookup', async (path, method, capability, target) => {
    const response = await fetch(`${await app.getUrl()}/bms/${path}?search=owner&limit=10`);
    expect(response.status).toBe(200);
    const body = await response.json() as { data: unknown };
    expect(body.data).toEqual([{ userId: '77', userName: '담당' }]);
    expect(access[method]).toHaveBeenCalledWith(...(method === 'assertDomainCapability' ? [actor, capability] : [actor, capability, target]));
    expect(lookup.findCandidates).toHaveBeenCalledTimes(1);
    for (const [name, guard] of Object.entries(access)) if (name !== method) expect(guard).not.toHaveBeenCalled();
  });
  it.each(cases)('%s does not read or fall back when its capability is denied', async (path, method) => {
    access[method].mockRejectedValueOnce(new ForbiddenException('denied'));
    const response = await fetch(`${await app.getUrl()}/bms/${path}`);
    expect(response.status).toBe(403);
    expect(lookup.findCandidates).not.toHaveBeenCalled();
  });
});
