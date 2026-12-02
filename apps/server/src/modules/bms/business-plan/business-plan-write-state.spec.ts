import type { BmsBusinessPlanRowUpsertRequest } from '@ssoo/types/bms';
import type { DatabaseService } from '../../../database/database.service.js';
import type { BmsAccessService } from '../access/access.service.js';
import type { ContractService } from '../contract/contract.service.js';
import type { OpportunityService } from '../opportunity/opportunity.service.js';
import { BusinessPlanService } from './business-plan.service.js';

const row: BmsBusinessPlanRowUpsertRequest = {
  businessType: 'SI', industryLine: '검수', ownerName: '담당', region: 'domestic', businessName: '사업',
  monthlyRevenueAmounts: Array<number>(12).fill(100), monthlyExternalCostAmounts: Array<number>(12).fill(0),
  nextYearRevenueAmount: 0, nextYearExternalCostAmount: 0, followingYearRevenueAmount: 0, followingYearExternalCostAmount: 0,
};

function fixture(options: { confirmed?: boolean; latest?: boolean; deleted?: boolean; lineCount?: number; organization?: bigint; year?: number } = {}) {
  const original = { id: 11n, code: 'BP-QA', baseYear: options.year ?? 2026, ownerOrganizationId: options.organization ?? 4n, isLatest: true, confirmed: false };
  const current = { ...original, confirmed: options.confirmed ?? false, isLatest: options.latest ?? true };
  const writes: string[] = [];
  const locks: unknown[][] = [];
  const capabilities: string[] = [];
  const writer = {
    $executeRaw: async (parts: TemplateStringsArray, ...values: unknown[]) => {
      const sql = parts.join('?');
      if (/pg_advisory_xact_lock/.test(sql)) locks.push(values); else writes.push(sql);
      return 1;
    },
    $queryRaw: async (parts: TemplateStringsArray) => {
      const sql = parts.join('?');
      if (/FOR UPDATE/.test(sql)) return options.deleted ? [] : [{ id: original.id }];
      if (/count\(\*\)/i.test(sql)) return [{ lineCount: BigInt(options.lineCount ?? 3) }];
      return [current];
    },
  };
  const db = {
    $queryRaw: async (parts: TemplateStringsArray) => /count\(\*\)/i.test(parts.join('?')) ? [{ lineCount: 3n }] : [original],
    $executeRaw: writer.$executeRaw,
    client: { $transaction: async <T>(fn: (tx: typeof writer) => Promise<T>) => fn(writer) },
  };
  const service = new BusinessPlanService({} as OpportunityService, {} as ContractService, db as unknown as DatabaseService, {
    actorForUser: async () => ({ userId: '7', loginId: 'qa' }),
    assertOrganizationCapability: async (_actor: unknown, capability: string) => { capabilities.push(capability); },
  } as unknown as BmsAccessService);
  return { service, writes, locks, capabilities };
}

describe('Business plan write state after waiting', () => {
  it('rejects a bulk write confirmed by another request before any child changes', async () => {
    const f = fixture({ confirmed: true });
    await expect(f.service.savePlanRows('11', [{ ...row, rowCode: 'ROW-ONE' }], 7n)).rejects.toThrow('확정된');
    expect(f.writes).toEqual([]);
  });

  it('rejects a previously latest revision after a newer revision commits', async () => {
    const f = fixture({ latest: false });
    await expect(f.service.savePlanRows('11', [row], 7n)).rejects.toThrow('이전 사업계획');
    expect(f.writes).toEqual([]);
  });

  it('does not recreate a plan deleted while the write was waiting', async () => {
    const f = fixture({ deleted: true });
    await expect(f.service.createPlanRow('11', row, 7n)).rejects.toThrow('삭제');
    expect(f.writes).toEqual([]);
  });

  it('does not upsert a row removed after the initial existence check', async () => {
    const f = fixture({ lineCount: 0 });
    await expect(f.service.updatePlanRow('11', 'REMOVED', row, 7n)).rejects.toThrow('row not found');
    expect(f.writes).toEqual([]);
  });

  it('does not confirm a plan whose last row was deleted while waiting', async () => {
    const f = fixture({ lineCount: 0 });
    await expect(f.service.confirmPlan('11', 7n)).rejects.toThrow('상세가 없는');
    expect(f.writes).toEqual([]);
    expect(f.capabilities).toEqual(['canConfirmBusinessPlan', 'canConfirmBusinessPlan']);
  });

  it('does not fork a stale source after another revision is created', async () => {
    const f = fixture({ latest: false });
    await expect(f.service.createPlanVersion('11', 7n)).rejects.toThrow('이전 사업계획');
    expect(f.writes).toEqual([]);
  });

  it('does not delete a newly confirmed plan and retains delete authorization', async () => {
    const f = fixture({ confirmed: true });
    await expect(f.service.deletePlan('11', 7n)).rejects.toThrow('확정된');
    expect(f.writes).toEqual([]);
    expect(f.capabilities).toEqual(['canDeleteBusinessPlan', 'canDeleteBusinessPlan']);
  });

  it('keeps organization and year serialization scopes distinct', async () => {
    const a = fixture({ confirmed: true, organization: 4n, year: 2026 });
    const b = fixture({ confirmed: true, organization: 5n, year: 2026 });
    const c = fixture({ confirmed: true, organization: 4n, year: 2027 });
    for (const f of [a, b, c]) await expect(f.service.savePlanRows('11', [row], 7n)).rejects.toThrow('확정된');
    expect(new Set([a, b, c].map(f => String(f.locks[0][0]))).size).toBe(3);
  });
});
