import { describe, expect, it, jest } from '@jest/globals';
import { AuthRegistrationService } from './auth-registration.service.js';

describe('registration history target', () => {
  it('looks up the exact request regardless of the historical/default status', async () => {
    const findMany = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([]);
    const count = jest.fn<(...args: unknown[]) => Promise<number>>().mockResolvedValue(0);
    const service = new AuthRegistrationService({ client: { userRegistrationRequest: { findMany, count } } } as never, {} as never);
    await service.listRequests({ page: 1, limit: 20, statusCode: 'pending', requestId: 'a3f3bc69-5218-4ac1-a59e-f62caf1c9747' });
    const where = { registrationRequestId: 'a3f3bc69-5218-4ac1-a59e-f62caf1c9747' };
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(count).toHaveBeenCalledWith({ where });
  });
});
