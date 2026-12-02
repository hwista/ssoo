import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DatabaseService } from '../../../database/database.service.js';
import { MasterService } from './master.service.js';

function profile(id: bigint, overrides = {}) {
  return { profileId: id, entityType: 'sites', profileName: `profile-${id}`, columnMapping: { siteCode: 'code' },
    isActive: true, isDefault: false, memo: null, createdAt: new Date('2026-11-01'), updatedAt: new Date('2026-11-01'), ...overrides };
}
type Row = ReturnType<typeof profile>;
type Where = Partial<Row> & { NOT?: { profileId: bigint } };
function matches(row: Row, where: Where) {
  return Object.entries(where).every(([key, value]) => key === 'NOT'
    ? row.profileId !== where.NOT?.profileId : row[key as keyof Row] === value);
}

// A deterministic transaction double checks rollback and writer contracts.
// PostgreSQL locking/commit races are verified separately against the QA API.
function fixture() {
  let rows = [profile(1n, { isDefault: true }), profile(2n)];
  const history = { ...profile(2n, { isDefault: true }), historySeq: 1n };
  const events: string[] = [];
  let beforeLock: (() => void) | undefined;
  let beforeWrite: (() => void) | undefined;
  let failTarget = false;
  let transactionActive = false;
  const model = {
    findUnique: async ({ where }: { where: Where }) => ({ ...rows.find(row => matches(row, where))! }),
    findUniqueOrThrow: async ({ where }: { where: Where }) => {
      const row = rows.find(row => matches(row, where)); if (!row) throw new Error('Missing row'); return { ...row };
    },
    findFirst: async ({ where }: { where: Where }) => {
      const row = rows.find(row => matches(row, where)); return row ? { ...row } : null;
    },
    updateMany: async ({ where, data }: { where: Where; data: Partial<Row> }) => {
      expect(transactionActive).toBe(true);
      if (where.profileId !== undefined) {
        beforeWrite?.(); beforeWrite = undefined;
        if (failTarget) throw new Error('Injected target write failure');
      }
      const targets = rows.filter(row => matches(row, where));
      for (const row of targets) Object.assign(row, data);
      events.push(where.profileId === undefined ? 'defaults' : 'target');
      return { count: targets.length };
    },
    create: async ({ data }: { data: Partial<Row> }) => {
      expect(transactionActive).toBe(true);
      if (failTarget) throw new Error('Injected target write failure');
      const row = profile(3n, data); rows.push(row); events.push('create'); return row;
    },
  };
  const tx = { pmsMasterImportProfile: model,
    pmsMasterImportProfileHistory: { findFirst: async ({ where }: { where: { profileId: bigint; historySeq: bigint } }) =>
      history.profileId === where.profileId && history.historySeq === where.historySeq ? { ...history } : null },
    $executeRaw: async (_strings: TemplateStringsArray, key: string) => {
      events.push(key); beforeLock?.(); beforeLock = undefined; return 1;
    },
  };
  const db = { client: { ...tx, $transaction: async (work: (client: typeof tx) => Promise<unknown>) => {
    const saved = structuredClone(rows); transactionActive = true;
    try { return await work(tx); } catch (error) { rows = saved; throw error; }
    finally { transactionActive = false; }
  } } } as unknown as DatabaseService;
  return { service: new MasterService(db), rows: () => rows, history, events,
    onLock: (callback: () => void) => { beforeLock = callback; },
    onWrite: (callback: () => void) => { beforeWrite = callback; },
    fail: () => { failTarget = true; } };
}

describe('Shared import mapping write ownership', () => {
  it.each(['update', 'restore', 'deactivate'] as const)('rejects %s after deletion while waiting for the entity lock', async operation => {
    const f = fixture(); f.onLock(() => { f.rows()[1].isActive = false; });
    const call = operation === 'update' ? f.service.updateImportProfile(2n, { memo: 'changed' })
      : operation === 'restore' ? f.service.restoreImportProfileHistory(2n, 1n) : f.service.deactivateImportProfile(2n);
    await expect(call).rejects.toBeInstanceOf(NotFoundException);
    expect(f.events).toEqual(['pms:master-import-profile:sites']);
  });
  it.each(['update', 'restore', 'deactivate'] as const)('uses an active condition at the final %s write', async operation => {
    const f = fixture(); f.onWrite(() => { f.rows()[1].isActive = false; });
    const call = operation === 'update' ? f.service.updateImportProfile(2n, { profileName: 'changed' })
      : operation === 'restore' ? f.service.restoreImportProfileHistory(2n, 1n) : f.service.deactivateImportProfile(2n);
    await expect(call).rejects.toBeInstanceOf(NotFoundException);
    expect(f.rows()[1].profileName).toBe('profile-2');
  });
  it.each(['create', 'reactivate', 'update', 'restore'] as const)('rolls back default clearing when %s target fails', async operation => {
    const f = fixture(); if (operation === 'reactivate') f.rows()[1].isActive = false;
    const before = structuredClone(f.rows()); f.fail();
    const call = operation === 'create' || operation === 'reactivate'
      ? f.service.createImportProfile({ entityType: 'sites', profileName: operation === 'create' ? 'new' : 'profile-2', columnMapping: { siteCode: 'code' }, isDefault: true })
      : operation === 'update' ? f.service.updateImportProfile(2n, { isDefault: true }) : f.service.restoreImportProfileHistory(2n, 1n);
    await expect(call).rejects.toThrow('Injected target write failure'); expect(f.rows()).toEqual(before);
    expect(f.events.slice(0, 2)).toEqual(['pms:master-import-profile:sites', 'defaults']);
  });
  it('preserves explicit create reactivation and rejects an active duplicate', async () => {
    const f = fixture(); f.rows()[1].isActive = false;
    const dto = { entityType: 'sites' as const, profileName: 'profile-2', columnMapping: { siteCode: 'new' }, isDefault: true };
    await expect(f.service.createImportProfile(dto)).resolves.toMatchObject({ profileId: '2', isActive: true, isDefault: true });
    expect(f.rows().filter(row => row.isActive && row.isDefault)).toHaveLength(1);
    await expect(f.service.createImportProfile(dto)).rejects.toBeInstanceOf(ConflictException);
  });
  it('rejects a target moved to a different entity after the lock key lookup', async () => {
    const f = fixture(); f.onLock(() => { f.rows()[1].entityType = 'systemCatalogs'; });
    await expect(f.service.updateImportProfile(2n, { memo: 'changed' })).rejects.toBeInstanceOf(NotFoundException);
    expect(f.events).toHaveLength(1);
  });
  it('does not restore history owned by a different entity or profile', async () => {
    const f = fixture(); f.history.entityType = 'systemCatalogs';
    await expect(f.service.restoreImportProfileHistory(2n, 1n)).rejects.toBeInstanceOf(NotFoundException);
    await expect(f.service.restoreImportProfileHistory(1n, 1n)).rejects.toBeInstanceOf(NotFoundException);
    expect(f.events.filter(event => event === 'defaults' || event === 'target')).toHaveLength(0);
  });
  it('restores an active mapping and switches the sole default in the same transaction', async () => {
    const f = fixture(); f.rows()[1].profileName = 'edited';
    await expect(f.service.restoreImportProfileHistory(2n, 1n)).resolves.toMatchObject({ profileName: 'profile-2', isActive: true, isDefault: true });
    expect(f.rows()[0].isDefault).toBe(false); expect(f.events).toEqual(['pms:master-import-profile:sites', 'defaults', 'target']);
  });
});
