import { jest } from '@jest/globals';
import { MilestoneService } from './milestone.service.js';
import type { DatabaseService } from '../../../database/database.service.js';

describe('Milestone registration state', () => {
  it('saves the selected status and rejects an invalid status before writing', async () => {
    const create = jest.fn(async (args: unknown) => args);
    const service = new MilestoneService({ client: { milestone: { create } } } as unknown as DatabaseService);
    await expect(service.create(1n, { milestoneCode: 'M1', milestoneName: '검수 완료', statusCode: 'achieved' })).resolves.toMatchObject({ data: { statusCode: 'achieved' } });
    await expect(service.create(1n, { milestoneCode: 'M2', milestoneName: '잘못된 상태', statusCode: 'unknown' })).rejects.toThrow('마일스톤 상태');
    expect(create).toHaveBeenCalledTimes(1);
  });
});
