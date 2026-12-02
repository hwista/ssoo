import { ForbiddenException, NotFoundException, type MessageEvent } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { CommonNotificationItem } from '@ssoo/types/common';
import { NotificationObjectPolicyService } from '../../common/notification/notification-object-policy.service.js';
import { PostNotificationPolicyService } from './post-notification-policy.service.js';
import { CommonNotificationService } from '../../common/notification/notification.service.js';
import { AccessService } from './access.service.js';

const item: CommonNotificationItem = { id: '1', recipientUserId: '2', sourceApp: 'sns', notificationType: 'comment', severity: 'info', title: 'private',
  isRead: false, createdAt: '2026-10-02T00:00:00Z', reference: { type: 'post', id: '7' } };
function fixture() {
  const policies = new NotificationObjectPolicyService();
  const readable = jest.fn(async () => ({}));
  const features = jest.fn(async () => undefined);
  const comment = jest.fn(async () => ({ postId: 7n }));
  const deletedReference = jest.fn(async () => true);
  const policy = new PostNotificationPolicyService({ client: { snsComment: { findFirst: comment } } } as never, policies,
    { assertReadablePost: readable, assertFeatures: features, canReadDeletedPostReference: deletedReference } as never);
  policy.onModuleInit();
  return { policy, policies, readable, features, comment, deletedReference };
}
describe('SNS notification source authorization', () => {
  it('rechecks the normal post policy for grant, organization, expiry and deletion decisions', async () => {
    const { policy, readable, features } = fixture();
    await expect(policy.canReadNotification(item)).resolves.toBe(true);
    expect(readable).toHaveBeenCalledWith({ userId: '2', loginId: '' }, 7n);
    readable.mockRejectedValue(new NotFoundException());
    await expect(policy.canReadNotification(item)).resolves.toBe(false);
    features.mockRejectedValue(new ForbiddenException());
    await expect(policy.canReadNotification(item)).resolves.toBe(false);
  });
  it('resolves comment references to their current parent post before showing comment text', async () => {
    const { policy, readable, comment } = fixture();
    await expect(policy.canReadNotification({ ...item, reference: { type: 'comment', id: '12' } })).resolves.toBe(true);
    expect(comment).toHaveBeenCalledWith({ where: { id: 12n, isActive: true }, select: { postId: true } });
    expect(readable).toHaveBeenCalledWith(expect.anything(), 7n);
    comment.mockResolvedValueOnce(null as never);
    await expect(policy.canReadNotification({ ...item, reference: { type: 'comment', id: '12' } })).resolves.toBe(false);
  });
  it('preserves profile/follow notices and rejects malformed post identifiers', async () => {
    const { policy, readable } = fixture();
    await expect(policy.canReadNotification({ ...item, reference: { type: 'profile', id: '8' } })).resolves.toBe(true);
    for (const id of ['-1', '0', '9223372036854775808', 'wrong']) await expect(policy.canReadNotification({ ...item, reference: { type: 'post', id } })).resolves.toBe(false);
    expect(readable).not.toHaveBeenCalled();
    await expect(policy.canReadNotification({ ...item, reference: { type: 'profile', id: '8' }, action: { type: 'open-sns-reference', payload: { postId: 'wrong' } } })).resolves.toBe(false);
    await expect(policy.canReadDomainEvent(2n, { type: 'sns.follow.changed', payload: { postId: 'wrong' } })).resolves.toBe(false);
    await expect(policy.canReadDomainEvent(2n, { type: 'sns.follow.changed', payload: { userId: '8' } })).resolves.toBe(true);
  });
  it('redacts revoked sharing events while retaining the refresh signal', async () => {
    const { policies, readable } = fixture();
    readable.mockRejectedValue(new NotFoundException());
    const result = await policies.protectEvent(2n, { type: 'domain-event', sourceApp: 'sns', emittedAt: '', domainEvent: { type: 'sns.post-access.changed', payload: { postId: '7', title: 'private' } } });
    expect(result.domainEvent).toEqual({ type: 'sns.post-access.changed', payload: {} });
  });

  it('preserves only a minimal deletion signal after the separate reference policy passes', async () => {
    const { policies, readable, features, deletedReference } = fixture();
    readable.mockRejectedValue(new NotFoundException());
    const event = { type: 'domain-event' as const, sourceApp: 'sns' as const, emittedAt: '',
      domainEvent: { type: 'sns.feed.changed', payload: { postId: '7', deleted: true } } };
    expect(await policies.protectEvent(2n, event)).toEqual(event);
    expect(features).toHaveBeenCalledWith({ userId: '2', loginId: '' }, ['canReadFeed']);
    expect(deletedReference).toHaveBeenCalledWith({ userId: '2', loginId: '' }, 7n);
    expect(readable).not.toHaveBeenCalled();
    // Notification text still uses the ordinary active-only post policy.
    expect(await policies.protectItem(item)).toMatchObject({ title: '게시물 알림' });
    deletedReference.mockResolvedValue(false);
    expect((await policies.protectEvent(2n, event)).domainEvent?.payload).toEqual({});
    deletedReference.mockRejectedValue(new ForbiddenException());
    expect((await policies.protectEvent(2n, event)).domainEvent?.payload).toEqual({});
  });

  it('rejects extra fields, invalid IDs, other event types and lost feature access', async () => {
    const { policies, deletedReference, features } = fixture();
    const event = { type: 'domain-event' as const, sourceApp: 'sns' as const, emittedAt: '',
      domainEvent: { type: 'sns.feed.changed', payload: { postId: '7', deleted: true } } };
    for (const key of ['title', 'content', 'actorUserId', 'userId']) {
      expect((await policies.protectEvent(2n, { ...event, domainEvent: { ...event.domainEvent,
        payload: { ...event.domainEvent.payload, [key]: 'private' } } })).domainEvent?.payload).toEqual({});
    }
    for (const postId of ['0', '-1', 'wrong', '9223372036854775808']) {
      expect((await policies.protectEvent(2n, { ...event, domainEvent: { ...event.domainEvent,
        payload: { postId, deleted: true } } })).domainEvent?.payload).toEqual({});
    }
    expect((await policies.protectEvent(2n, { ...event, domainEvent: { ...event.domainEvent,
      type: 'sns.post-access.changed' } })).domainEvent?.payload).toEqual({});
    expect(deletedReference).not.toHaveBeenCalled();
    features.mockRejectedValue(new ForbiddenException());
    expect((await policies.protectEvent(2n, event)).domainEvent?.payload).toEqual({});
    expect(deletedReference).not.toHaveBeenCalled();
  });

  it('keeps the normal visibility predicate and active-only reads separate from ID-only deletion checks', async () => {
    const queries: unknown[] = [];
    let exists = true;
    const access = new AccessService({ client: { snsPost: { findFirst: async (query: unknown) => {
      queries.push(query); return exists ? { id: 7n } : null;
    } } } } as never, {} as never, {} as never);
    const visibility = { isActive: true, OR: [
      { authorUserId: 2n }, { visibilityScopeCode: 'public' },
      { visibilityScopeCode: 'organization', targetOrgId: { in: [9n] } },
      { visibilityScopeCode: 'followers', authorUserId: { in: [3n] } },
      { accessRequests: { some: { requesterUserId: 2n, isActive: true, statusCode: 'approved',
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } } },
    ] };
    const visible = jest.spyOn(access, 'buildVisiblePostWhere').mockResolvedValue(visibility);
    const user = { userId: '2', loginId: '' };
    expect(await access.canReadDeletedPostReference(user, 7n)).toBe(true);
    await access.assertReadablePost(user, 7n);
    expect(queries).toEqual([
      { where: { AND: [{ id: 7n }, { ...visibility, isActive: false }] }, select: { id: true } },
      { where: { AND: [{ id: 7n }, visibility] } },
    ]);
    expect(visibility.isActive).toBe(true);
    exists = false;
    expect(await access.canReadDeletedPostReference(user, 7n)).toBe(false);
    await expect(access.assertReadablePost(user, 7n)).rejects.toBeInstanceOf(NotFoundException);
    visible.mockRejectedValue(new ForbiddenException());
    const count = queries.length;
    await expect(access.canReadDeletedPostReference(user, 7n)).rejects.toBeInstanceOf(ForbiddenException);
    expect(queries).toHaveLength(count);
  });

  it('delivers recipient-specific payloads through the full in-process SSE protection pipeline', async () => {
    const { policies, deletedReference } = fixture();
    deletedReference.mockImplementation(async (...args: unknown[]) =>
      (args[0] as { userId: string }).userId === '2');
    let admitted = true;
    const service = new CommonNotificationService({} as never, {
      state: async () => ({ status: 'active' }), isPlatformAdmin: async () => false,
      grants: async () => admitted ? [{ serviceCode: 'sns' }] : [],
    } as never, policies);
    const permitted: MessageEvent[] = [], denied: MessageEvent[] = [];
    const subscriptions = [service.streamForUser(2n).subscribe(event => permitted.push(event)),
      service.streamForUser(3n).subscribe(event => denied.push(event))];
    const flush = () => new Promise<void>(resolve => setImmediate(resolve));
    try {
      service.publishDomainEvent('sns', 'sns.feed.changed', { postId: '7', deleted: true });
      await flush();
      expect(permitted.find(event => event.type === 'domain-event')?.data).toMatchObject({
        domainEvent: { type: 'sns.feed.changed', payload: { postId: '7', deleted: true } },
      });
      expect(denied.find(event => event.type === 'domain-event')?.data).toMatchObject({
        domainEvent: { type: 'sns.feed.changed', payload: {} },
      });
      admitted = false;
      service.publishDomainEvent('sns', 'sns.feed.changed', { postId: '8', deleted: true });
      await flush();
      expect(permitted.filter(event => event.type === 'domain-event')).toHaveLength(1);
      expect(denied.filter(event => event.type === 'domain-event')).toHaveLength(1);
    } finally { for (const subscription of subscriptions) subscription.unsubscribe(); }
  });
});
