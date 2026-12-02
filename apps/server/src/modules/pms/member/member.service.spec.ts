import { jest } from '@jest/globals';
import { MemberService } from './member.service.js';
import type { DatabaseService } from '../../../database/database.service.js';

describe('Project member participation period', () => {
  const assignedAt = new Date('2026-11-20T00:00:00.000Z');
  const setup = () => {
    const update = jest.fn(async (args: unknown) => args);
    const findUnique = jest.fn(async () => ({ assignedAt }));
    const service = new MemberService({ client: { projectMember: { findUnique, update } } } as unknown as DatabaseService);
    return { service, update };
  };
  it('rejects an end date before assignment without writing other edited fields', async () => {
    const { service, update } = setup();
    await expect(service.update(1n, 2n, 'pm', { releasedAt: '2026-11-19', allocationRate: 60 })).rejects.toThrow('참여 종료일');
    expect(update).not.toHaveBeenCalled();
  });
  it('allows ending on the assignment date and clearing a past end date for reassignment', async () => {
    const { service } = setup();
    await expect(service.update(1n, 2n, 'pm', { releasedAt: '2026-11-20' })).resolves.toMatchObject({ data: { releasedAt: assignedAt } });
    await expect(service.update(1n, 2n, 'pm', { releasedAt: null, isActive: true })).resolves.toMatchObject({ data: { releasedAt: null, isActive: true } });
  });
});
