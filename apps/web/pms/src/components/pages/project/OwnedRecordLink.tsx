'use client';
import { Button } from '@/components/ui/button';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';

export function OwnedRecordLink({ title, status, section, item }: {
  title: string; status: string; section: 'feedback' | 'reports' | 'events'; item: string;
}) {
  const open = useProjectWorkNavigation();
  const label = { feedback: '피드백 처리', reports: '보고 발행·승인', events: '리뷰 일정·결과' }[section];
  return <div data-pms-item={item} tabIndex={-1} className="flex flex-wrap items-center justify-between gap-2 p-3">
    <div><p className="font-medium">{title}</p><p className="text-xs text-muted-foreground">{status}</p></div>
    <Button variant="outline" size="sm" onClick={() => open('review', section, item)}>{label}에서 열기</Button>
  </div>;
}
