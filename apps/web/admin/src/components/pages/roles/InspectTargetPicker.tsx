'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ApplicationPermissionCatalog } from '@ssoo/types/common';
import { SharedAccessChoice } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooField, SsooSettingsFields } from '@ssoo/web-shell';
import { NativeSelect } from '@ssoo/web-ui';
import { apiClient } from '@/lib/api/client';

/** Read-only lookup reuses each owner's existing access-object/search API. */
export function InspectTargetPicker({ type, id, onChange }: { type: string; id: string; onChange: (type: string, id: string) => void }) {
  const [app, setApp] = useState<'pms' | 'bms'>('pms');
  const catalog = useQuery({ queryKey: ['inspect-target-catalog', app],
    queryFn: async () => (await apiClient.get<{ data: ApplicationPermissionCatalog }>(`/access/applications/${app}/catalog`)).data.data });
  const [selectedType, setSelectedType] = useState('');
  const objectTypes = catalog.data?.objectTypes ?? [];
  const firstType = objectTypes[0]?.type ?? '';
  useEffect(() => { setSelectedType(firstType); }, [app, firstType]);
  return <div className="space-y-3">
    <SsooSettingsFields>
      <SsooField label="자료 소유 앱"><NativeSelect value={app} onChange={event => { setApp(event.target.value as typeof app); setSelectedType(''); onChange('', ''); }}><option value="pms">PMS · 프로젝트</option><option value="bms">BMS · 고객·영업</option></NativeSelect></SsooField>
      <SsooField label="찾을 자료 유형"><NativeSelect value={selectedType} disabled={catalog.isFetching} onChange={event => { setSelectedType(event.target.value); onChange('', ''); }}>{objectTypes.map(item => <option key={item.type} value={item.type}>{item.label}</option>)}</NativeSelect></SsooField>
    </SsooSettingsFields>
    {catalog.error && <SsooErrorNotice error={catalog.error} actions={[{ label: '자료 유형 다시 조회', onClick: () => catalog.refetch() }]} />}
    {selectedType && <SharedAccessChoice key={`${app}:${selectedType}`} label="진단할 자료" selected={type === selectedType ? id : ''}
      endpoint={`/access/applications/${app}/objects?type=${encodeURIComponent(selectedType)}`} onSelect={id => onChange(selectedType, id)} />}
    <p className="text-xs text-muted-foreground">현재 관리자가 조회할 수 있는 자료를 이름으로 찾습니다. 선택 사용자의 공통 권한을 조회하며, 앱의 담당자·업무 상태에 따른 추가 판정은 포함하지 않습니다. DMS 파일 접근은 DMS 문서 권한에서 확인하세요.</p>
  </div>;
}
