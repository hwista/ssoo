import { describe, expect, it, jest } from '@jest/globals';
import { OnboardingService } from './onboarding.service.js';
import { ApprovalReviewsQueryDto } from './onboarding.dto.js';

describe('approval history target context', () => {
  it.each([true, false])('does not widen review scope for an exact historical request (admin=%s)', async isAdmin => {
    const findMany = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([]);
    const count = jest.fn<(...args: unknown[]) => Promise<number>>().mockResolvedValue(0);
    const service = new OnboardingService({ client: { onboardingRequest: { findMany, count } } } as never,
      { isPlatformAdmin: async () => isAdmin, reviewAuthorities: async () => [] } as never, {} as never);
    await service.reviewQueue(1n, Object.assign(new ApprovalReviewsQueryDto(), { requestId: '34' }));
    const scope = isAdmin ? { userId: { not: 1n } } : { id: { in: [] } };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { AND: [scope, { id: 34n }] } }));
    expect(count).toHaveBeenCalledWith({ where: { AND: [scope, { id: 34n }] } });
  });
  it('keeps pending as the default operational queue', async () => {
    const findMany = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([]);
    const service = new OnboardingService({ client: { onboardingRequest: { findMany, count: async () => 0 } } } as never,
      { isPlatformAdmin: async () => true } as never, {} as never);
    await service.reviewQueue(1n);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { AND: [{ userId: { not: 1n } }, { statusCode: 'pending' }] } }));
  });
});
