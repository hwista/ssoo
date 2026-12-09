'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Button, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SsooErrorPanel, SsooErrorNotice, SsooWorkspacePage, SsooWorkspaceDisclosure, SsooField, SsooFormGrid, SsooDataGrid, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useAccessStore } from '@/stores';
import { useSkills, useCreateSkill } from '@/hooks/queries/useSkills';

const categories = [['language', '프로그래밍'], ['framework', '프레임워크'], ['infra', '인프라'], ['database', '데이터베이스'], ['management', '관리'], ['architecture', '설계'], ['design', '디자인']];
export function SkillsPage() {
  const features = useAccessStore(state => state.snapshot?.features);
  const query = useSkills(features?.canReadFeed ?? false);
  const skills = query.data?.data.data;
  const create = useCreateSkill();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('language');
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState('');
  const [registrationOpen, setRegistrationOpen] = useState(false);
  useSsooUnsavedChanges(Boolean(name || description || category !== 'language'), create.isPending);
  if (!features?.canReadFeed) return <SsooErrorPanel kind="forbidden" title="기술 목록을 볼 권한이 없습니다" />;
  return <SsooWorkspacePage title="기술 관리" breadcrumb={['SNS', '기술 관리']} scrollBody headerActions={{ extraActions: features.canManageSkills ? [{ label: '기술 등록', variant: 'default', onClick: () => setRegistrationOpen(true) }] : undefined, viewerRightSlot: <Button asChild variant="outline" size="pageAction"><Link href="/__user/profile/me?profileView=about">내 프로필에서 보유 기술 관리</Link></Button> }}>
    {features.canManageSkills ? <SsooWorkspaceDisclosure summary="기술 등록" open={registrationOpen} onToggle={event => setRegistrationOpen(event.currentTarget.open)}><form className="space-y-3" onSubmit={event => { event.preventDefault(); create.mutate({ skillName: name.trim(), skillCategory: category, description: description.trim() || undefined }, { onSuccess: () => { setName(''); setCategory('language'); setDescription(''); setRegistrationOpen(false); setNotice('기술을 등록했습니다.'); } }); }}>
      <SsooFormGrid><SsooField label="기술 이름"><Input value={name} onChange={event => setName(event.target.value)} required maxLength={200} disabled={create.isPending} /></SsooField>
        <SsooField label="분류" required><NativeSelect value={category} onChange={event => setCategory(event.target.value)} disabled={create.isPending}>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooField>
        <SsooField label="설명" span="full"><Textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={1000} disabled={create.isPending} /></SsooField></SsooFormGrid>
      {create.error ? <SsooErrorNotice error={create.error} /> : null}<Button type="submit" disabled={create.isPending || !name.trim()}>{create.isPending ? '등록 중…' : '기술 등록'}</Button>
    </form></SsooWorkspaceDisclosure> : <p className="text-sm text-muted-foreground">새 기술 등록은 기술 관리 권한이 필요합니다.</p>}
    {notice ? <p role="status">{notice}</p> : null}
    <section aria-label="기술 목록">
      {query.error ? <SsooErrorNotice error={query.error} actions={[{ label: '목록 다시 불러오기', onClick: () => void query.refetch() }]} /> : null}
      {query.isLoading || (skills && (!query.error || skills.length > 0)) ? <SsooDataGrid gridId="sns.skills" data={skills ?? []} getRowId={skill => skill.id}
      heightMode="content" loading={query.isLoading}
      enableSorting={false} enableColumnFilters={false} mobileSummaryColumns={['name', 'category', 'description']} mobileRowAction={false}
      emptyState="등록된 기술이 없습니다." columns={[
        { id: 'name', header: '기술 이름', accessorFn: skill => skill.skillName, minSize: 180, flex: 1, enableHiding: false },
        { id: 'category', header: '분류', accessorFn: skill => categories.find(([value]) => value === skill.skillCategory)?.[1] ?? skill.skillCategory, minSize: 140 },
        { id: 'description', header: '설명', accessorFn: skill => skill.description ?? '', minSize: 240, flex: 2, wrapText: true, meta: { mobileSpan: 'full' } },
      ]} /> : null}</section>
  </SsooWorkspacePage>;
}
