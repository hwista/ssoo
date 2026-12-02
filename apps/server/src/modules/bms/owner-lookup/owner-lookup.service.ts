import { Injectable } from '@nestjs/common';
import type { BmsOwnerLookupItem, BmsOwnerLookupQuery } from '@ssoo/types/bms';
import { DatabaseService } from '../../../database/database.service.js';

/** Candidate reads only. Each caller retains its existing business capability gate. */
@Injectable()
export class BmsOwnerLookupService {
  constructor(private readonly db: DatabaseService) {}

  async findCandidates(query: BmsOwnerLookupQuery = {}): Promise<BmsOwnerLookupItem[]> {
    const search = query.search?.trim();
    const limit = this.normalizeLookupLimit(query.limit);
    const users = await this.db.client.user.findMany({
      where: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { userName: { contains: search, mode: 'insensitive' } },
                { displayName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { departmentCode: { contains: search, mode: 'insensitive' } },
                { organizationRelations: { some: {
                  isActive: true,
                  organization: {
                    isActive: true,
                    orgClass: 'permanent',
                    OR: [
                      { orgName: { contains: search, mode: 'insensitive' } },
                      { orgCode: { contains: search, mode: 'insensitive' } },
                    ],
                  },
                } } },
                { authAccount: { is: { loginId: { contains: search, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        userName: true,
        displayName: true,
        email: true,
        departmentCode: true,
        positionCode: true,
        authAccount: {
          select: {
            loginId: true,
          },
        },
        organizationRelations: {
          where: {
            isActive: true,
            organization: {
              isActive: true,
              orgClass: 'permanent',
            },
          },
          select: {
            isPrimary: true,
            organization: {
              select: {
                orgId: true,
                orgCode: true,
                orgName: true,
                scope: true,
              },
            },
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
      },
      orderBy: [{ userName: 'asc' }, { id: 'asc' }],
      take: limit,
    });

    return users.map((user) => {
      const primaryOrganization = user.organizationRelations[0]?.organization;
      return {
        userId: user.id.toString(),
        userName: user.userName,
        displayName: user.displayName,
        loginId: user.authAccount?.loginId ?? null,
        email: user.email,
        departmentCode: user.departmentCode,
        positionCode: user.positionCode,
        primaryOrganizationId: primaryOrganization?.orgId.toString() ?? null,
        primaryOrganizationCode: primaryOrganization?.orgCode ?? null,
        primaryOrganizationName: primaryOrganization?.orgName ?? null,
        primaryOrganizationScope: primaryOrganization?.scope ?? null,
      };
    });
  }

  private normalizeLookupLimit(limit: unknown): number {
    const numericLimit = Number(limit);
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      return 20;
    }

    return Math.min(Math.trunc(numericLimit), 50);
  }

}
