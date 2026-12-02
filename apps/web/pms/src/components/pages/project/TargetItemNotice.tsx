'use client';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabStore } from '@/stores';
import { Button } from '@/components/ui/button';

export function TargetItemNotice({ keys }: { keys: string[] }) {
  const tab = useCurrentTab();
  const target = tab?.params?.targetItemCode;
  if (!target || keys.includes(target)) return null;
  return <div role="status" className="flex flex-wrap items-center gap-2 rounded border p-3 text-sm">
    <span>선택한 항목이 조회 가능한 기록에 없습니다. 삭제 여부와 접근 권한을 확인해 주세요.</span>
    <Button size="sm" variant="outline" onClick={() => tab && useTabStore.getState().updateTabParams(tab.id, { targetItemCode: '' })}>항목 선택 해제</Button>
  </div>;
}
