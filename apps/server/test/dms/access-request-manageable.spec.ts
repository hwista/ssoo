import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { DatabaseService } from '../../src/database/database.service.js';
import { CommonNotificationService } from '../../src/modules/common/notification/notification.service.js';
import { AccessRequestService } from '../../src/modules/dms/access/access-request.service.js';
import { ControlPlaneSyncService } from '../../src/modules/dms/access/control-plane-sync.service.js';
import { DocumentAclService } from '../../src/modules/dms/access/document-acl.service.js';
import { DocumentControlPlaneService } from '../../src/modules/dms/access/document-control-plane.service.js';
import { DocumentProjectionService } from '../../src/modules/dms/access/document-projection.service.js';
import { DocumentRecordService } from '../../src/modules/dms/access/document-record.service.js';
import { DocumentVisibilityService } from '../../src/modules/dms/access/document-visibility.service.js';
import { configService } from '../../src/modules/dms/runtime/dms-config.service.js';

type DocumentRecord = Awaited<ReturnType<DocumentRecordService['ensureDocumentRecord']>>;
type StoredDocument = DocumentRecord & { isActive: boolean; documentStatusCode: string };

function document(relativePath: string, documentId = 1n, ownerUserId = 7n): StoredDocument {
  return {
    documentId, relativePath, ownerUserId, visibilityScope: 'organization', targetOrgId: 13n,
    syncStatusCode: 'synced', documentStatusCode: 'active', isActive: true,
    metadataJson: {
      title: `Canonical ${relativePath}`, ownerId: ownerUserId.toString(), ownerLoginId: 'owner',
      visibility: { scope: 'organization', targetOrgId: '13' },
    },
  };
}

describe('DMS manageable document read boundary', () => {
  const user = { userId: '7', loginId: 'owner' };
  let rootDir: string;

  beforeEach(() => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssoo-manageable-'));
    jest.spyOn(configService, 'getDocDir').mockReturnValue(rootDir);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(rootDir, { recursive: true, force: true });
  });

  async function setup(records: StoredDocument[], files = records.map((record) => record.relativePath)) {
    for (const file of files) {
      const absolutePath = path.join(rootDir, file);
      fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
      fs.writeFileSync(absolutePath, `# File ${file}\n`);
    }
    const findDocuments = jest.fn(async () => records);
    const findRequests = jest.fn(async () => [] as Array<{
      documentId: bigint; statusCode: string;
      generatedGrant: { expiresAt: Date | null; revokedAt: Date | null } | null;
    }>);
    const findGrants = jest.fn(async () => [] as Array<{
      documentId: bigint; documentGrantId: bigint; principalType: string; principalRef: string;
      roleCode: string; expiresAt: Date | null; grantedAt: Date; grantSourceCode: string;
    }>);
    const ensureRecord = jest.fn(async (_relativePath: string): Promise<DocumentRecord> => {
      throw new Error('Unexpected document repair');
    });
    const isOwner = jest.fn((_user: typeof user, _absolutePath: string) => false);
    const sync = jest.fn(async (): Promise<void> => undefined);
    const writeDocument = jest.fn();
    const project = jest.fn();
    const db = { client: {
      dmsDocument: { findMany: findDocuments, update: writeDocument, create: writeDocument },
      dmsDocumentAccessRequest: { findMany: findRequests },
      dmsDocumentGrant: { findMany: findGrants },
      user: { findMany: async () => [{ id: 7n, userName: 'Owner', displayName: 'Owner', authAccount: { loginId: 'owner' } }] },
    } };
    const module = await Test.createTestingModule({ providers: [
      AccessRequestService,
      { provide: DatabaseService, useValue: db },
      { provide: DocumentAclService, useValue: { isOwnerAbsolutePath: isOwner } },
      { provide: DocumentControlPlaneService, useValue: {} },
      { provide: DocumentProjectionService, useValue: { syncDocumentProjectionRelations: project } },
      { provide: DocumentRecordService, useValue: { ensureDocumentRecord: ensureRecord } },
      { provide: ControlPlaneSyncService, useValue: { ensureRepoControlPlaneSynced: sync } },
      { provide: CommonNotificationService, useValue: {} },
      { provide: DocumentVisibilityService, useValue: {} },
    ] }).compile();
    return { service: module.get(AccessRequestService), findDocuments, findRequests, findGrants,
      ensureRecord, isOwner, sync, writeDocument, project };
  }

  it('reads all healthy documents once per concurrent request without metadata or projection writes', async () => {
    const records = Array.from({ length: 86 }, (_, index) => document(`doc-${index}.md`, BigInt(index + 1)));
    const test = await setup(records);
    const results = await Promise.all([
      test.service.listManageableDocuments(user), test.service.listManageableDocuments(user),
    ]);
    expect(results.map((rows) => rows.length)).toEqual([86, 86]);
    expect(test.sync).toHaveBeenCalledTimes(2);
    expect(test.findDocuments).toHaveBeenCalledTimes(2);
    expect(test.ensureRecord).not.toHaveBeenCalled();
    expect(test.writeDocument).not.toHaveBeenCalled();
    expect(test.project).not.toHaveBeenCalled();
    expect(results[0][0]).toMatchObject({ documentTitle: 'Canonical doc-0.md', targetOrgId: '13', owner: { userId: '7' } });
  });

  it('keeps owner filtering before permission/request aggregation and ignores records absent from the repository', async () => {
    const test = await setup([document('mine.md'), document('other.md', 2n, 9n), document('gone.md', 3n)], ['mine.md', 'other.md']);
    const result = await test.service.listManageableDocuments(user);
    expect(result.map((row) => row.path)).toEqual(['mine.md']);
    for (const query of [test.findRequests, test.findGrants]) {
      expect(query).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ documentId: { in: [1n] } }) }));
    }
    expect(test.ensureRecord).not.toHaveBeenCalled();
  });

  it('reads current grants and request lifecycle on each refresh, without caching the list', async () => {
    const test = await setup([document('mine.md')]);
    test.findGrants.mockResolvedValueOnce([{
      documentId: 1n, documentGrantId: 4n, principalType: 'user', principalRef: '8', roleCode: 'read',
      expiresAt: null, grantedAt: new Date('2026-01-01'), grantSourceCode: 'direct',
    }]);
    test.findRequests.mockResolvedValueOnce([{ documentId: 1n, statusCode: 'approved', generatedGrant: { revokedAt: null, expiresAt: null } }]);
    const [before] = await test.service.listManageableDocuments(user);
    test.findRequests.mockResolvedValueOnce([{ documentId: 1n, statusCode: 'approved', generatedGrant: { revokedAt: new Date(), expiresAt: null } }]);
    const [after] = await test.service.listManageableDocuments(user);
    expect(before.grantSummary.total).toBe(1);
    expect(before.grants[0]).toMatchObject({ grantId: '4', source: 'direct', role: 'read' });
    expect(before.requestSummary.approved).toBe(1);
    expect(after.grants).toEqual([]);
    expect(after.requestSummary).toMatchObject({ revoked: 1, approved: 0 });
    expect(test.findGrants).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ isActive: true, revokedAt: null }) }));
    expect(test.ensureRecord).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', undefined],
    ['inactive', { isActive: false }],
    ['deleted', { documentStatusCode: 'deleted' }],
    ['repair needed', { syncStatusCode: 'repair_needed' }],
    ['invalid metadata', { metadataJson: null }],
    ['inconsistent canonical owner', { metadataJson: { ownerId: '9', visibility: { scope: 'organization', targetOrgId: '13' } } }],
    ['inconsistent canonical visibility', { metadataJson: { ownerId: '7', visibility: { scope: 'self', targetOrgId: '13' } } }],
    ['inconsistent canonical organization', { metadataJson: { ownerId: '7', visibility: { scope: 'organization', targetOrgId: '99' } } }],
  ] as const)('repairs only the %s record through the existing owner service', async (_label, override) => {
    const invalid = override ? [{ ...document('repair.md', 2n), ...override }] : [];
    const test = await setup([document('healthy.md'), ...invalid], ['healthy.md', 'repair.md']);
    test.ensureRecord.mockResolvedValueOnce(document('repair.md', 2n));
    const result = await test.service.listManageableDocuments(user);
    expect(result.map((row) => row.path)).toEqual(['healthy.md', 'repair.md']);
    expect(test.ensureRecord).toHaveBeenCalledTimes(1);
    expect(test.ensureRecord).toHaveBeenCalledWith('repair.md');
  });

  it('uses the repaired owner and preserves a repair-needed result instead of granting the old owner access', async () => {
    const test = await setup([{ ...document('moved.md'), syncStatusCode: 'repair_needed' }]);
    test.ensureRecord.mockResolvedValueOnce(document('moved.md', 1n, 9n));
    expect(await test.service.listManageableDocuments(user)).toEqual([]);
    test.ensureRecord.mockResolvedValueOnce({ ...document('moved.md'), syncStatusCode: 'repair_needed', metadataJson: { controlPlaneRepair: { reason: 'owner unresolved' } } });
    expect(await test.service.listManageableDocuments(user)).toEqual([expect.objectContaining({ syncStatusCode: 'repair_needed', repairReason: 'owner unresolved' })]);
  });

  it('retains repository-owner fallback when the batch query and individual repair fail', async () => {
    const test = await setup([], ['owned.md', 'other.md']);
    test.findDocuments.mockRejectedValueOnce(new Error('database read failed'));
    test.isOwner.mockImplementation((_user, absolutePath) => absolutePath.endsWith('/owned.md'));
    const result = await test.service.listManageableDocuments(user);
    expect(result).toEqual([expect.objectContaining({ documentId: 'fallback:owned.md', syncStatusCode: 'repair_needed', visibilityScope: 'legacy' })]);
    expect(test.ensureRecord).toHaveBeenCalledTimes(2);
    expect(test.findGrants).not.toHaveBeenCalled();
  });

  it('waits for repository sync before reading records and propagates its fatal failure', async () => {
    const test = await setup([document('mine.md')]);
    let release: () => void = () => undefined;
    test.sync.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
    const pending = test.service.listManageableDocuments(user);
    expect(test.findDocuments).not.toHaveBeenCalled();
    release();
    await pending;
    test.sync.mockRejectedValueOnce(new Error('repository unavailable'));
    await expect(test.service.listManageableDocuments(user)).rejects.toThrow('repository unavailable');
    expect(test.findDocuments).toHaveBeenCalledTimes(1);
  });
});
