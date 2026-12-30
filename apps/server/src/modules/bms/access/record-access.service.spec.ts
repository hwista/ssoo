import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsRecordAccessService } from './record-access.service.js';

// R4-S3: 공유·실행 팀 관리는 소유 사업부 작성 범위에 더해 그 자료의 편집 기능 권한이 있어야 한다.
const DIVISION = 10n;
const user = { userId: '5', loginId: 'u', roleCode: 'user' } as unknown as TokenPayload;

function create({ canEditOpportunity, canWriteContract }: { canEditOpportunity: boolean; canWriteContract: boolean }) {
  const created: unknown[] = [];
  const db = { client: {
    bmsOpportunity: { findFirst: async () => ({ ownerOrganizationId: DIVISION, opportunityCode: 'OPP-1', opportunityGroupCode: 'GRP-1' }) },
    bmsContract: { findFirst: async () => ({ ownerOrganizationId: DIVISION, sourceOpportunityCode: null }) },
    bmsRecordAccess: { findMany: async () => [], count: async () => 0, create: async (args: unknown) => { created.push(args); return {}; } },
    organization: { count: async () => 1, findMany: async () => [] },
    user: { count: async () => 1, findMany: async () => [] },
  } };
  const access = {
    accessScope: async () => ({ unrestricted: false, scope: { divisions: new Map([[DIVISION, { write: true, via: DIVISION }]]), teams: new Set(), amOrgIds: new Set() }, grantedOrgIds: [] }),
    recordDecision: async () => ({ read: true, write: true, via: DIVISION }),
    getOpportunityAccess: jest.fn(async () => ({ features: { canEditOpportunity } })),
    getGlobalOpportunityAccess: async () => ({ features: { canEditOpportunity } }),
    getDomainAccess: async () => ({ features: { canWriteContract } }),
    assertContractCapability: async () => { if (!canWriteContract) throw new ForbiddenException('no'); },
  };
  const service = new BmsRecordAccessService(db as never, access as never, { findCandidates: async () => [] } as never);
  return { service, created };
}

describe('BmsRecordAccessService management (R4-S3)', () => {
  const share = { kind: 'assigned_user', userId: '9', accessLevel: 'read' } as const;

  it('lets a division writer with record edit permission manage shares', async () => {
    const { service, created } = create({ canEditOpportunity: true, canWriteContract: true });
    const opportunity = await service.addShare(user, 'opportunity', 'GRP-1', share);
    const contract = await service.addShare(user, 'contract', 'CT-1', share);
    expect(opportunity.canManage).toBe(true);
    expect(contract.canManage).toBe(true);
    expect(created).toHaveLength(2);
  });

  it('rejects a division writer without record edit permission and reports canManage false', async () => {
    const { service, created } = create({ canEditOpportunity: false, canWriteContract: false });
    await expect(service.addShare(user, 'opportunity', 'GRP-1', share)).rejects.toThrow(ForbiddenException);
    await expect(service.addShare(user, 'contract', 'CT-1', share)).rejects.toThrow(ForbiddenException);
    await expect(service.setExecutionTeam(user, 'opportunity', 'GRP-1', null)).rejects.toThrow(ForbiddenException);
    expect((await service.list(user, 'opportunity', 'GRP-1')).canManage).toBe(false);
    expect(created).toHaveLength(0);
  });

  it('closes the share pickers to people without opportunity edit or contract write permission', async () => {
    await expect(create({ canEditOpportunity: false, canWriteContract: false }).service.participantOrganizations(user)).rejects.toThrow(ForbiddenException);
    await expect(create({ canEditOpportunity: false, canWriteContract: true }).service.participantOrganizations(user)).resolves.toEqual([]);
  });
});
