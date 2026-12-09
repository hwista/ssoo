import { BadRequestException } from '@nestjs/common';
import type { ExtendedPrismaClient } from '@ssoo/database';
import type { OrganizationScope } from '@ssoo/types/common';

type Transaction = Parameters<Parameters<ExtendedPrismaClient['$transaction']>[0]>[0];

/** Called inside the owner's serializable transaction, including onboarding. */
export async function resolveOrganizationScope(
  tx: Transaction, parentOrgId: bigint | null, rootScope: string = 'internal',
): Promise<OrganizationScope> {
  let scope = rootScope;
  if (parentOrgId !== null) {
    const parent = await tx.organization.findUnique({
      where: { orgId: parentOrgId }, select: { isActive: true, orgClass: true, scope: true },
    });
    if (!parent || !parent.isActive || parent.orgClass !== 'permanent') {
      throw new BadRequestException('활성 상위 조직을 선택해 주세요.');
    }
    scope = parent.scope;
  }
  if (scope !== 'internal' && scope !== 'external') {
    throw new BadRequestException('조직의 내부·외부 범위를 확인해 주세요.');
  }
  return scope;
}

/** Inactive descendants also inherit so reactivation cannot revive an old scope. */
export async function inheritOrganizationScope(
  tx: Transaction, orgId: bigint, scope: OrganizationScope, operatorUserId: bigint,
): Promise<void> {
  const visited = new Set<bigint>([orgId]);
  let parents = [orgId];
  while (parents.length > 0) {
    const children = await tx.organization.findMany({
      where: { parentOrgId: { in: parents } }, select: { orgId: true },
    });
    parents = children.map(({ orgId: childId }) => {
      if (visited.has(childId)) throw new BadRequestException('조직 계층에 순환 관계가 있습니다.');
      visited.add(childId);
      return childId;
    });
    if (parents.length > 0) await tx.organization.updateMany({
      where: { orgId: { in: parents }, scope: { not: scope } },
      data: {
        scope, updatedBy: operatorUserId, lastSource: 'admin-organization-operations',
        lastActivity: 'organization.admin.inherit-scope',
      },
    });
  }
}
