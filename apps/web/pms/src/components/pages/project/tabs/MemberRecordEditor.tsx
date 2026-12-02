'use client';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { memberKeys } from '@/hooks/queries/useProjects';
import { ProjectRecordEditDialog } from '../RecordEditDialog';
import { useUpdateMember } from '@/hooks/queries/useProjects';
import type { ProjectMember } from '@/lib/api/endpoints/projects';

export function MemberRecordEditor({ projectId, member }: { projectId: number; member: ProjectMember }) {
  const update = useUpdateMember();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`member:${member.userId}:${member.roleCode}`} resource={projectRecordResource([...memberKeys.all(projectId), 'records'], (row: ProjectMember) => String(row.userId) === String(member.userId) && row.roleCode === member.roleCode)} capability="canManageMembers" title="참여 정보 편집" target={`${member.user?.userName ?? member.userId} · ${member.roleCode}`} fields={[
    { key: 'access', label: '프로젝트 권한', value: member.accessLevel, options: { owner: '소유', participant: '참여', contributor: '기여' } },
    { key: 'phaseOwner', label: '단계 담당', value: String(member.isPhaseOwner), options: { true: '담당', false: '일반 참여' } },
    { key: 'allocation', label: '투입률 (%)', value: member.allocationRate, type: 'number', min: 0, max: 100, required: true },
    { key: 'released', label: '참여 종료일', value: member.releasedAt?.slice(0, 10) ?? '', type: 'date' },
  ]} onSave={values => update.mutateAsync({ projectId, userId: String(member.userId), roleCode: member.roleCode, data: {
    accessLevel: values.access as 'owner' | 'participant' | 'contributor', isPhaseOwner: values.phaseOwner === 'true', allocationRate: Number(values.allocation), releasedAt: values.released || null,
  } })} />;
}
