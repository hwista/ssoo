'use client';

import { SsooActivityLayout, SsooErrorPanel, SsooWorkspacePage } from '@ssoo/web-shell';

import { FeedContextRail } from './FeedContextRail';
import { FeedIdentityRail } from './FeedIdentityRail';
import { FeedTimeline } from './FeedTimeline';
import { useAccessStore } from '@/stores';

export function FeedPage() {
  const accessSnapshot = useAccessStore((state) => state.snapshot);
  const canReadFeed = accessSnapshot?.features.canReadFeed ?? false;

  if (!canReadFeed) {
    return (
        <SsooErrorPanel kind="forbidden" title="피드 접근 권한이 없습니다" description="현재 계정에는 SNS 피드를 조회할 권한이 없습니다."
          actions={[{ label: '다른 서비스·계정으로 이동', href: '/recovery' }]} />
    );
  }

  return (
    <SsooWorkspacePage title="피드" breadcrumb={['SNS']} scrollBody>
    <SsooActivityLayout identity={<FeedIdentityRail />} context={<FeedContextRail />}>
      <FeedTimeline />
    </SsooActivityLayout>
    </SsooWorkspacePage>
  );
}
