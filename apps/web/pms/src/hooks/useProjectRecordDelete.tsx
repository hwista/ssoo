'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SsooErrorNotice, useSsooUnsavedChanges, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import type { PmsProjectAccessFeatures } from '@ssoo/types/pms';
import { useProjectAccess } from './queries/useProjects';
import type { ProjectRecordResource } from '@/lib/record-edit-resource';

interface RecordDeletion {
  title: string;
  target: string;
  resource: ProjectRecordResource;
  remove: () => Promise<unknown>;
}

/** One PMS owner checks its record and access again after the shared confirmation. */
export function useProjectRecordDelete(options: {
  projectId: number;
  scopeKey: string;
  capability: keyof PmsProjectAccessFeatures;
  disabled: boolean;
}) {
  const latest = useRef(options);
  latest.current = options;
  const identity = `${options.projectId}:${options.scopeKey}`;
  const generation = useRef({ identity, value: 0 });
  if (generation.current.identity !== identity) generation.current = { identity, value: generation.current.value + 1 };
  const mounted = useRef(true);
  const occupied = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown; request: RecordDeletion } | null>(null);
  const access = useProjectAccess(options.projectId);
  const client = useQueryClient();
  const confirmation = useSsooWorkspaceConfirm();
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setFailure(null); }, [identity]);
  useSsooUnsavedChanges(false, busy);

  const refresh = async (resource: ProjectRecordResource) => {
    await client.refetchQueries({ queryKey: resource.queryKey, exact: true }, { throwOnError: true });
    const state = client.getQueryState(resource.queryKey);
    if (state?.status !== 'success' || state.fetchStatus !== 'idle') throw state?.error ?? new Error('목록을 확인하지 못했습니다. 다시 조회해 주세요.');
    return state.data;
  };
  const requestDelete = async (request: RecordDeletion) => {
    if (occupied.current || latest.current.disabled) return;
    occupied.current = true;
    const origin = latest.current;
    const ownerGeneration = generation.current.value;
    const sameOwner = () => mounted.current && generation.current.value === ownerGeneration;
    try {
      if (!await confirmation.confirm({ title: request.title, description: `“${request.target}”을 삭제할까요?`, confirmLabel: request.title, cancelLabel: '취소', destructive: true })) return;
      if (!sameOwner() || latest.current.disabled) return;
      setBusy(true); setFailure(null);
      const [permission, records] = await Promise.all([access.refetch({ throwOnError: true }), refresh(request.resource)]);
      if (!sameOwner()) return;
      if (latest.current.disabled || !permission.data?.data?.features[origin.capability]) throw new Error('현재 삭제 권한 또는 처리 상태를 확인할 수 없습니다. 목록을 다시 확인해 주세요.');
      if (!request.resource.isEditable(records)) throw new Error('대상이 삭제되었거나 확인 중 내용이 바뀌었습니다. 목록에서 대상을 다시 확인해 주세요.');
      await request.remove();
    } catch (error) { if (sameOwner()) setFailure({ error, request }); }
    finally { occupied.current = false; if (mounted.current) setBusy(false); }
  };
  return {
    requestDelete, busy, dialog: confirmation.dialog,
    notice: failure && <SsooErrorNotice error={failure.error} actions={[{
      label: '목록 다시 조회', intent: 'retry', disabled: busy,
      onClick: async () => {
        const ownerGeneration = generation.current.value;
        await refresh(failure.request.resource);
        if (mounted.current && generation.current.value === ownerGeneration) {
          setFailure(current => current === failure ? null : current);
        }
      },
    }]} />,
  };
}
