import type { ExtendedPrismaClient } from '@ssoo/database';

export type OpportunityWriteTransaction = Parameters<Parameters<ExtendedPrismaClient['$transaction']>[0]>[0];

/** BMS opportunity writers share this order: sorted groups, sorted rows, contract rows. */
export interface OpportunityLockWriter {
  $queryRaw<T = unknown>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  $executeRaw(strings: TemplateStringsArray, ...values: unknown[]): Promise<number>;
}

export interface OpportunityLockTarget {
  id: bigint;
  opportunityGroupCode: string;
}

export async function lockOpportunityTargets(
  writer: OpportunityLockWriter,
  targets: readonly OpportunityLockTarget[],
): Promise<void> {
  const groups = [...new Set(targets.map((target) => target.opportunityGroupCode))].sort();
  for (const group of groups) {
    const key = `bms.opportunity:${group}`;
    await writer.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }
  const ids = [...new Set(targets.map((target) => target.id))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  for (const id of ids) {
    await writer.$queryRaw`select opportunity_id from bms.bms_opportunity_m where opportunity_id = ${id} for update`;
  }
}
