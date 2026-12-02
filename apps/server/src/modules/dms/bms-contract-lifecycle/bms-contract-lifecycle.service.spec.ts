import type { BmsAccessService } from '../../bms/access/access.service.js';
import type { AccessRequestService } from '../access/access-request.service.js';
import type { AccessService } from '../access/access.service.js';
import {
  DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY,
  DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY,
} from '@ssoo/types';
import type { DmsBmsContractLifecycleExecutionRequest } from '@ssoo/types/dms';
import type { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { FileCrudService } from '../file/file-crud.service.js';
import { configService } from '../runtime/dms-config.service.js';
import type { StorageReference } from '../storage/storage-adapter.service.js';
import { createDocxTemplateFromText } from '../templates/docx-template-renderer.js';
import type { TemplateService } from '../templates/template.service.js';
import {
  DmsBmsContractLifecycleService,
  type DmsBmsContractLifecycleStorage,
} from './bms-contract-lifecycle.service.js';

type FileCrudMock = Pick<FileCrudService, 'read' | 'write'> & {
  readCalls: Parameters<FileCrudService['read']>[];
  writeCalls: Parameters<FileCrudService['write']>[];
};

type TemplateServiceMock = Pick<TemplateService, 'get' | 'readDocxBinary'> & {
  getCalls: Parameters<TemplateService['get']>[];
  readDocxBinaryCalls: Parameters<TemplateService['readDocxBinary']>[];
};

type StorageMock = DmsBmsContractLifecycleStorage & {
  uploadCalls: Parameters<DmsBmsContractLifecycleStorage['upload']>[];
};

type DatabaseMock = Pick<DatabaseService, 'client'> & {
  userFindFirstCalls: unknown[];
};

function createFileCrudMock(): FileCrudMock {
  const readCalls: Parameters<FileCrudService['read']>[] = [];
  const writeCalls: Parameters<FileCrudService['write']>[] = [];
  return {
    readCalls,
    writeCalls,
    read: async (...args) => {
      readCalls.push(args);
      return {
        success: true,
        data: {
          content: '# BMS 계약서\n\n- 계약번호: BMS-CT-001\n- 고객사: LS MnM',
          metadata: {
            size: 32,
            createdAt: '2026-07-09T00:00:00.000Z',
            modifiedAt: '2026-07-09T00:00:00.000Z',
            accessedAt: '2026-07-09T00:00:00.000Z',
          },
        },
      };
    },
    write: async (...args) => {
      writeCalls.push(args);
      return { success: true, data: { message: 'File saved' } };
    },
  };
}

async function createTemplateServiceMock(status: 'active' | 'archived' = 'active'): Promise<TemplateServiceMock> {
  const templateBinary = await createDocxTemplateFromText('# {계약번호} / {{customerName}}');
  const getCalls: Parameters<TemplateService['get']>[] = [];
  const readDocxBinaryCalls: Parameters<TemplateService['readDocxBinary']>[] = [];
  return {
    getCalls,
    readDocxBinaryCalls,
    get: async (...args) => {
      getCalls.push(args);
      return {
        id: 'bms-contract-v1',
        name: 'BMS 계약서 기본 템플릿',
        summary: '',
        tags: [],
        createdAt: '2026-07-09T00:00:00.000Z',
        updatedAt: '2026-07-09T00:00:00.000Z',
        scope: 'global',
        kind: 'document',
        content: '# {{contractName}} 계약서',
        ownerId: 'system',
        visibility: 'shared',
        status,
        sourceType: 'markdown-file',
        originType: 'referenced',
        referenceDocuments: [],
        generation: { source: 'manual' },
        sourcePath: 'system/bms-contract-v1.md',
        docxTemplate: {
          fileName: 'bms-contract-v1.docx',
          sourcePath: 'system/bms-contract-v1.docx',
          size: 1,
          checksum: 'template-checksum',
          uploadedAt: '2026-07-09T00:00:00.000Z',
          uploadedBy: 'system',
          origin: 'generated',
        },
      };
    },
    readDocxBinary: (...args) => {
      readDocxBinaryCalls.push(args);
      return templateBinary;
    },
  };
}

function createStorageMock(): StorageMock {
  const uploadCalls: Parameters<DmsBmsContractLifecycleStorage['upload']>[] = [];
  return {
    uploadCalls,
    upload: (request) => {
      uploadCalls.push([request]);
      const size = typeof request.content === 'string'
        ? Buffer.byteLength(request.content)
        : request.content.length;
      const path = `${request.relativePath ?? ''}/${request.fileName}`.replace(/^\/+/, '');
      return {
        storageUri: `local://${encodeURIComponent(path)}`,
        provider: 'local',
        path,
        name: request.fileName,
        size,
        versionId: '1',
        etag: 'etag',
        checksum: `checksum-${request.fileName}`,
        origin: request.origin ?? 'manual',
        status: request.status ?? 'published',
      } satisfies StorageReference;
    },
  };
}

function createDatabaseMock(): DatabaseMock {
  const userFindFirstCalls: unknown[] = [];
  return {
    userFindFirstCalls,
    client: {
      bmsContract: { findFirst: async () => ({ id: 10n, contractCode: 'BMS-CT-001', ownerOrganizationId: 13n }) },
      bmsContractDmsHandoff: { findFirst: async () => ({ id: 1n }) },
      user: {
        findFirst: async (args: unknown) => {
          userFindFirstCalls.push(args);
          return {
            id: 77n,
            userName: 'sales',
            displayName: 'sales',
            email: 'sales@ssoo.example.com',
            departmentCode: 'SALES',
            positionCode: 'LEAD',
            authAccount: {
              loginId: 'sales',
            },
            organizationRelations: [
              {
                organization: {
                  orgId: 700n,
                  orgCode: 'SALES-OPS',
                  orgName: 'Sales Operations',
                  scope: 'internal',
                },
              },
            ],
          };
        },
      },
    } as unknown as DatabaseService['client'],
  };
}

function createRequest(): DmsBmsContractLifecycleExecutionRequest {
  return {
    contractId: '10',
    contractCode: 'BMS-CT-001',
    documentTitle: 'LS MnM 설비 계약서',
    templateKey: 'bms-contract-v1',
    draftPath: 'bms/contracts/BMS-CT-001.md',
    variables: [
      { key: 'contractCode', label: '계약번호', value: 'BMS-CT-001', required: true, source: 'contract' },
      { key: 'customerName', label: '고객사', value: 'LS MnM', required: true, source: 'contract' },
    ],
    attachments: [
      {
        key: 'billing-plan',
        label: '청구계획 별첨',
        status: 'ready',
        evidenceLabel: 'BMS billing rows',
        evidencePath: 'BMS-CT-001#billing-plan:2',
        note: '청구계획 2건',
      },
    ],
    lifecycle: [
      {
        key: 'markdown-draft',
        label: 'BMS markdown 초안',
        owner: 'bms',
        status: 'completed',
        evidenceLabel: 'DMS markdown path',
        evidencePath: 'bms/contracts/BMS-CT-001.md',
        note: 'BMS 초안 저장 완료',
      },
      {
        key: 'template-review',
        label: 'DMS 템플릿 검토',
        owner: 'dms',
        status: 'ready',
        evidenceLabel: 'DMS template version',
        evidencePath: 'system/bms-contract-v1.md',
        note: '템플릿 확인',
      },
      {
        key: 'attachment-confirmation',
        label: 'DMS 첨부 확인',
        owner: 'dms',
        status: 'ready',
        evidenceLabel: 'DMS attachment refs',
        evidencePath: 'BMS-CT-001#billing-plan:2',
        note: '첨부 확인',
      },
      {
        key: 'word-export',
        label: 'Word 산출',
        owner: 'dms',
        status: 'pending',
        evidenceLabel: 'DMS Word export artifact',
        note: 'Word 산출 대기',
      },
      {
        key: 'pdf-export',
        label: 'PDF 저장',
        owner: 'dms',
        status: 'pending',
        evidenceLabel: 'DMS PDF export artifact',
        note: 'PDF 저장 대기',
      },
      {
        key: 'approval',
        label: 'DMS 승인',
        owner: 'dms',
        status: 'pending',
        evidenceLabel: 'DMS approval record',
        note: '승인 대기',
      },
    ],
    memo: 'DMS 실행 테스트',
  };
}

async function resetContractLifecyclePolicies() {
  await configService.updateConfig({
    bmsContractApprovalRoute: {
      ...DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY,
      requiredRoles: [...DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY.requiredRoles],
    },
    bmsContractExportPolicy: {
      ...DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY,
    },
  });
}

describe('DmsBmsContractLifecycleService', () => {
  beforeEach(async () => {
    await resetContractLifecyclePolicies();
  });

  afterEach(async () => {
    await resetContractLifecyclePolicies();
  });

  it('creates BMS contract lifecycle artifacts and returns BMS evidence steps', async () => {
    const fileCrud = createFileCrudMock();
    const db = createDatabaseMock();
    const templateService = await createTemplateServiceMock();
    const storage = createStorageMock();
    const service = new DmsBmsContractLifecycleService(
      fileCrud as unknown as FileCrudService,
      templateService as unknown as TemplateService,
      db as unknown as DatabaseService,
      storage,
      { assertContractCapability: async () => undefined } as unknown as BmsAccessService,
      { syncDocumentProjection: async () => undefined } as unknown as AccessRequestService,
      { assertFeatures: async () => undefined } as unknown as AccessService,
    );
    const currentUser: TokenPayload = { userId: '77', loginId: 'sales' };

    const result = await service.execute(createRequest(), currentUser);

    expect(templateService.getCalls).toEqual([['bms-contract-v1', 'global', 'system']]);
    expect(templateService.readDocxBinaryCalls).toHaveLength(1);
    expect(db.userFindFirstCalls).toHaveLength(1);
    expect(fileCrud.writeCalls.every(call => call[3]?.businessOrganizationId === '13')).toBe(true);
    expect(fileCrud.readCalls[0]?.[0]).toBe('bms/contracts/BMS-CT-001.md');
    expect(fileCrud.writeCalls.map((call) => call[0])).toEqual([
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/export-policy.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-version.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-change-review.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-change-request-ledger.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-review.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/attachment-confirmation.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/attachment-finalization-ledger.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-route.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-workflow.md',
      '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-route-ledger.md',
    ]);
    expect(storage.uploadCalls.map((call) => call[0].fileName)).toEqual([
      'LS_MnM_설비_계약서.docx',
      'LS_MnM_설비_계약서.pdf',
    ]);
    expect(storage.uploadCalls.map((call) => call[0].relativePath)).toEqual([
      '_assets/bms-contract-lifecycle/global/BMS-CT-001',
      '_assets/bms-contract-lifecycle/global/BMS-CT-001',
    ]);
    expect(result.evidenceSteps.map((step) => step.key)).toEqual([
      'template-review',
      'attachment-confirmation',
      'word-export',
      'pdf-export',
      'approval',
    ]);
    expect(result.evidenceSteps).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'attachment-confirmation', evidencePath: '_generated/bms-contract-lifecycle/global/BMS-CT-001/attachment-finalization-ledger.md' }),
      expect.objectContaining({ key: 'word-export', evidencePath: expect.stringContaining('.docx') }),
      expect.objectContaining({ key: 'pdf-export', evidencePath: expect.stringContaining('.pdf') }),
      expect.objectContaining({ key: 'approval', evidencePath: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-workflow.md' }),
    ]));
    expect(result.artifacts).toHaveLength(13);
    expect(result.artifacts).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'export-policy-record', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/export-policy.md' }),
      expect.objectContaining({ kind: 'template-version-snapshot', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-version.md' }),
      expect.objectContaining({ kind: 'template-change-review-record', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-change-review.md' }),
      expect.objectContaining({ kind: 'template-change-request-ledger', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/template-change-request-ledger.md' }),
      expect.objectContaining({ kind: 'attachment-finalization-ledger', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/attachment-finalization-ledger.md' }),
      expect.objectContaining({ kind: 'approval-route-record', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-route.md' }),
      expect.objectContaining({ kind: 'approval-workflow-record', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-workflow.md' }),
      expect.objectContaining({ kind: 'approval-route-ledger', path: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-route-ledger.md' }),
    ]));
    expect(result.governance.templateVersion).toMatchObject({
      templateKey: 'bms-contract-v1',
      sourcePath: 'system/bms-contract-v1.docx',
    });
    expect(result.governance.exportPolicy).toMatchObject({
      policyKey: 'dms-bms-contract-export-standard',
      policyVersion: 'dms-bms-contract-export-standard@2026-07-10',
      organizationScope: 'global',
      resolvedRecordPath: '_generated/bms-contract-lifecycle/global/BMS-CT-001',
      resolvedArtifactPath: '_assets/bms-contract-lifecycle/global/BMS-CT-001',
    });
    expect(result.governance.approvalActors.map((actor) => actor.role)).toEqual([
      'template-owner',
      'contract-approver',
    ]);
    expect(result.governance.approvalRoute).toMatchObject({
      routeKey: 'dms-bms-contract-standard',
      policyVersion: 'dms-bms-contract-standard@2026-07-09',
      requiredRoles: ['template-owner', 'contract-approver'],
      directorySyncStatus: 'synced',
      directorySource: 'common.cm_user_m + common.cm_user_org_r + common.cm_organization_m',
      externalDirectorySynced: true,
      resolvedActors: expect.arrayContaining([
        expect.objectContaining({
          role: 'contract-approver',
          userId: '77',
          organizationCode: 'SALES-OPS',
          organizationName: 'Sales Operations',
        }),
      ]),
    });
    expect(result.governance.approvalRouteLedger).toMatchObject({
      ledgerId: 'bms-contract-approval-route:BMS-CT-001:dms-bms-contract-standard:dms-bms-contract-standard@2026-07-09',
      syncStatus: 'synced',
      routeKey: 'dms-bms-contract-standard',
      policyVersion: 'dms-bms-contract-standard@2026-07-09',
      syncedActorCount: 2,
      directorySyncStatus: 'synced',
      routeRecordPath: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-route.md',
      workflowRecordPath: '_generated/bms-contract-lifecycle/global/BMS-CT-001/approval-workflow.md',
    });
    expect(result.governance.attachmentFinalizationLedger).toMatchObject({
      ledgerId: expect.stringContaining('bms-contract-attachment-finalization:BMS-CT-001:'),
      status: 'finalized',
      attachmentCount: 1,
      finalizedAttachmentCount: 1,
      deferredAttachmentCount: 0,
      attachmentRecordPath: '_generated/bms-contract-lifecycle/global/BMS-CT-001/attachment-confirmation.md',
      items: [
        expect.objectContaining({
          key: 'billing-plan',
          finalizationStatus: 'finalized',
          evidencePath: 'BMS-CT-001#billing-plan:2',
        }),
      ],
    });
    expect(result.governance.templateChangeReview).toMatchObject({
      status: 'not-required',
      reviewerLoginId: 'sales',
      evidenceLabel: 'DMS active template reuse review',
    });
    expect(result.governance.templateChangeRequestLedger).toMatchObject({
      status: 'closed-without-change',
      changeRequestRequired: false,
      templateKey: 'bms-contract-v1',
      requestedByLoginId: 'sales',
      reviewStatus: 'not-required',
    });
    expect(result.boundaryNotice).toContain('DMS는 BMS 계약 handoff');
  });

  it('uses DMS settings approval route policy when building governance evidence', async () => {
    await configService.updateConfig({
      bmsContractApprovalRoute: {
        routeKey: 'enterprise-contract-route',
        routeName: 'Enterprise contract approval route',
        policyVersion: 'enterprise-contract-route@2026-07-10',
        organizationScope: 'sales-ops',
        requiredRoles: ['template-owner', 'legal-reviewer', 'contract-approver'],
      },
    });
    const fileCrud = createFileCrudMock();
    const db = createDatabaseMock();
    const templateService = await createTemplateServiceMock();
    const storage = createStorageMock();
    const service = new DmsBmsContractLifecycleService(
      fileCrud as unknown as FileCrudService,
      templateService as unknown as TemplateService,
      db as unknown as DatabaseService,
      storage,
      { assertContractCapability: async () => undefined } as unknown as BmsAccessService,
      { syncDocumentProjection: async () => undefined } as unknown as AccessRequestService,
      { assertFeatures: async () => undefined } as unknown as AccessService,
    );

    const result = await service.execute(createRequest(), { userId: '77', loginId: 'sales' });

    expect(result.governance.approvalActors.map((actor) => actor.role)).toEqual([
      'template-owner',
      'legal-reviewer',
      'contract-approver',
    ]);
    expect(result.governance.approvalRoute).toMatchObject({
      routeKey: 'enterprise-contract-route',
      routeName: 'Enterprise contract approval route',
      policyVersion: 'enterprise-contract-route@2026-07-10',
      organizationScope: 'sales-ops',
      requiredRoles: ['template-owner', 'legal-reviewer', 'contract-approver'],
      directorySyncStatus: 'synced',
      resolvedActors: expect.arrayContaining([
        expect.objectContaining({ role: 'legal-reviewer', userId: '77' }),
        expect.objectContaining({ role: 'contract-approver', userId: '77' }),
      ]),
    });
    expect(result.governance.approvalRouteLedger).toMatchObject({
      ledgerId: 'bms-contract-approval-route:BMS-CT-001:enterprise-contract-route:enterprise-contract-route@2026-07-10',
      routeKey: 'enterprise-contract-route',
      policyVersion: 'enterprise-contract-route@2026-07-10',
      organizationScope: 'sales-ops',
      requiredRoles: ['template-owner', 'legal-reviewer', 'contract-approver'],
      syncedActorCount: 3,
    });
    expect(db.userFindFirstCalls).toHaveLength(1);
  });

  it('uses DMS settings export policy when resolving organization-scoped artifact paths', async () => {
    await configService.updateConfig({
      bmsContractExportPolicy: {
        policyKey: 'sales-ops-contract-export',
        policyVersion: 'sales-ops-contract-export@2026-07-10',
        organizationScope: 'sales-ops',
        markdownRecordRootPath: '_generated/bms-contract-lifecycle/organizations',
        storageArtifactRootPath: '_assets/bms-contract-lifecycle/organizations',
      },
    });
    const fileCrud = createFileCrudMock();
    const db = createDatabaseMock();
    const templateService = await createTemplateServiceMock();
    const storage = createStorageMock();
    const service = new DmsBmsContractLifecycleService(
      fileCrud as unknown as FileCrudService,
      templateService as unknown as TemplateService,
      db as unknown as DatabaseService,
      storage,
      { assertContractCapability: async () => undefined } as unknown as BmsAccessService,
      { syncDocumentProjection: async () => undefined } as unknown as AccessRequestService,
      { assertFeatures: async () => undefined } as unknown as AccessService,
    );

    const result = await service.execute(createRequest(), { userId: '77', loginId: 'sales' });

    expect(fileCrud.writeCalls[0]?.[0]).toBe(
      '_generated/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/export-policy.md',
    );
    expect(fileCrud.writeCalls.map((call) => call[0])).toEqual(expect.arrayContaining([
      '_generated/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/template-version.md',
      '_generated/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/approval-route-ledger.md',
    ]));
    expect(storage.uploadCalls.map((call) => call[0].relativePath)).toEqual([
      '_assets/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001',
      '_assets/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001',
    ]);
    expect(result.governance.exportPolicy).toMatchObject({
      policyKey: 'sales-ops-contract-export',
      policyVersion: 'sales-ops-contract-export@2026-07-10',
      organizationScope: 'sales-ops',
      markdownRecordRootPath: '_generated/bms-contract-lifecycle/organizations',
      storageArtifactRootPath: '_assets/bms-contract-lifecycle/organizations',
      resolvedRecordPath: '_generated/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001',
      resolvedArtifactPath: '_assets/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001',
    });
    expect(result.artifacts).toEqual(expect.arrayContaining([
      expect.objectContaining({
        kind: 'export-policy-record',
        path: '_generated/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/export-policy.md',
      }),
      expect.objectContaining({
        kind: 'word-export',
        path: '_assets/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/LS_MnM_설비_계약서.docx',
      }),
      expect.objectContaining({
        kind: 'pdf-export',
        path: '_assets/bms-contract-lifecycle/organizations/sales-ops/BMS-CT-001/LS_MnM_설비_계약서.pdf',
      }),
    ]));
  });

  it('rejects blocked attachments before artifact creation', async () => {
    const fileCrud = createFileCrudMock();
    const db = createDatabaseMock();
    const templateService = await createTemplateServiceMock();
    const storage = createStorageMock();
    const service = new DmsBmsContractLifecycleService(
      fileCrud as unknown as FileCrudService,
      templateService as unknown as TemplateService,
      db as unknown as DatabaseService,
      storage,
      { assertContractCapability: async () => undefined } as unknown as BmsAccessService,
      { syncDocumentProjection: async () => undefined } as unknown as AccessRequestService,
      { assertFeatures: async () => undefined } as unknown as AccessService,
    );
    const request = createRequest();
    request.attachments = [{
      ...request.attachments[0]!,
      status: 'blocked',
      note: '첨부 evidence 없음',
    }];

    await expect(service.execute(request, { userId: '77', loginId: 'sales' }))
      .rejects.toThrow('DMS 첨부 확인을 진행할 수 없습니다');
    expect(fileCrud.readCalls).toEqual([]);
    expect(fileCrud.writeCalls).toEqual([]);
    expect(storage.uploadCalls).toEqual([]);
  });

  it('rejects inactive BMS contract templates', async () => {
    const fileCrud = createFileCrudMock();
    const db = createDatabaseMock();
    const templateService = await createTemplateServiceMock('archived');
    const storage = createStorageMock();
    const service = new DmsBmsContractLifecycleService(
      fileCrud as unknown as FileCrudService,
      templateService as unknown as TemplateService,
      db as unknown as DatabaseService,
      storage,
      { assertContractCapability: async () => undefined } as unknown as BmsAccessService,
      { syncDocumentProjection: async () => undefined } as unknown as AccessRequestService,
      { assertFeatures: async () => undefined } as unknown as AccessService,
    );

    await expect(service.execute(createRequest(), { userId: '77', loginId: 'sales' }))
      .rejects.toThrow('DMS 시스템 템플릿 bms-contract-v1 상태가 archived입니다');
    expect(templateService.getCalls).toEqual([['bms-contract-v1', 'global', 'system']]);
    expect(fileCrud.readCalls).toEqual([]);
    expect(storage.uploadCalls).toEqual([]);
  });
});
