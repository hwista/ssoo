import { describe, expect, it, jest } from '@jest/globals';
import { OperationHistoryService } from './operation-history.service.js';

describe('history owner navigation', () => {
  it.each(['admin', 'pms', 'bms', null])('resolves roles and role permissions by stored ownership: %s', async application => {
    for (const category of ['role', 'role-permission']) {
      const row = { category, subject_id: '671', history_sequence: '2', event_type: 'U', event_at: new Date('2026-11-25T00:00:00Z'), operator_user_id: '1', source: null, activity: null, transaction_id: null, result: 'inactive', details: { application_code: application, role_code: 'arbitrary.business.role', role_id: category === 'role-permission' ? '671' : null } };
      const query = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([row]);
      const service = new OperationHistoryService({ client: { $queryRawUnsafe: query } } as never);
      const detail = await service.detail(category, '671', '2');
      expect(detail.current.programPath).toBe(application ? `/roles?tab=application-access&accessApp=${application}&accessView=roles` : '/roles?tab=grants');
      expect(detail.current.details.application_code).toBe(application);
      if (category === 'role-permission') expect(query.mock.calls[0][0]).toContain('FROM common.cm_role_h r WHERE r.role_id = h.role_id');
    }
  });
});
