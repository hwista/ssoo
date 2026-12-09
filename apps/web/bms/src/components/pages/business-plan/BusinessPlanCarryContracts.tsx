'use client';
import { SsooDataGrid, SsooField, SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter, SsooErrorNotice } from '@ssoo/web-shell';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { BmsBusinessPlanRowUpsertRequest } from '@ssoo/types/bms';
import { createSharedHttpError } from '@ssoo/web-auth';

import { Button, Dialog, DialogDescription, DialogTitle, NativeSelect } from '@ssoo/web-ui';

export interface BusinessPlanCarryCandidate {
  contractId: string;
  startDate: string;
  endDate: string;
  row: BmsBusinessPlanRowUpsertRequest;
}

export function BusinessPlanCarryContracts({ baseYear, ownerOrganizationId, ownerScope, accessToken, disabled, onApply }: {
  baseYear: number;
  ownerOrganizationId?: string;
  ownerScope?: object;
  accessToken: string | null;
  disabled: boolean;
  onApply: (rows: BusinessPlanCarryCandidate[]) => boolean | Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('billing');
  const [rows, setRows] = useState<BusinessPlanCarryCandidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [applying, setApplying] = useState(false);
  const authenticated = Boolean(accessToken);
  const owner = useMemo(() => ({ ownerScope, baseYear, ownerOrganizationId, authenticated }), [ownerScope, baseYear, ownerOrganizationId, authenticated]);
  const requestKey = useMemo(() => ({ owner, accessToken, open, method, retry }), [owner, accessToken, open, method, retry]);
  const [acceptedKey, setAcceptedKey] = useState<typeof requestKey | null>(null);
  const currentRows = acceptedKey === requestKey ? rows : null;
  const [errorKey, setErrorKey] = useState<typeof requestKey | null>(null);
  const currentError = errorKey === requestKey ? error : null;
  const mounted = useRef(false);
  const pending = useRef<object | null>(null);
  const latest = useRef({ owner, requestKey, open, disabled, currentRows, onApply });
  latest.current = { owner, requestKey, open, disabled, currentRows, onApply };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pending.current = null; }; }, []);
  useEffect(() => { pending.current = null; setApplying(false); }, [owner]);
  useEffect(() => {
    if (!open || !accessToken) return;
    const controller = new AbortController();
    setRows(null);
    setAcceptedKey(null);
    setError(null);
    const params = new URLSearchParams({ baseYear: String(baseYear), method });
    if (ownerOrganizationId) params.set('ownerOrganizationId', ownerOrganizationId);
    void fetch(`/api/bms/business-plan/carry-contracts?${params}`, { signal: controller.signal, headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, '계약을 불러오지 못했습니다.');
        if (!controller.signal.aborted && latest.current.requestKey === requestKey) { setRows(payload.data); setAcceptedKey(requestKey); }
      }).catch((nextError: unknown) => {
        if (!controller.signal.aborted && latest.current.requestKey === requestKey) { setError(nextError instanceof Error ? nextError.message : '계약 조회에 실패했습니다.'); setErrorKey(requestKey); }
      });
    return () => controller.abort();
  }, [open, accessToken, baseYear, ownerOrganizationId, method, retry, requestKey]);
  const apply = async () => {
    const before = latest.current;
    if (!mounted.current || !before.open || before.disabled || !before.owner.authenticated || !before.currentRows?.length || pending.current) return;
    const operation = {};
    pending.current = operation;
    setApplying(true);
    const owns = () => mounted.current && pending.current === operation && latest.current.owner === before.owner && latest.current.requestKey === before.requestKey;
    try {
      const accepted = await before.onApply(before.currentRows);
      if (owns() && latest.current.open && accepted) setOpen(false);
    } catch (cause) {
      if (owns()) { setError(cause instanceof Error ? cause.message : '이월 행을 적용하지 못했습니다. 다시 확인해 주세요.'); setErrorKey(before.requestKey); }
    } finally {
      if (mounted.current && pending.current === operation) { pending.current = null; setApplying(false); }
    }
  };
  return <>
    <Button type="button" variant="outline" disabled={disabled || applying} onClick={() => { setMethod('billing'); setOpen(true); }}>전년이월실적 불러오기</Button>
    <Dialog open={open} onOpenChange={next => { if (!pending.current) setOpen(next); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader><DialogTitle>진행 계약 불러오기</DialogTitle><DialogDescription>{baseYear}년 이전에 시작해 해당 연도까지 진행 중인 확정 계약을 입력 행에 추가합니다. 적용 후 저장해 주세요.</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <SsooFormGrid><SsooField label="불러오기 기준"><NativeSelect aria-label="불러오기 기준" value={method} disabled={applying} onChange={(event) => { setRows(null); setMethod(event.target.value); }}><option value="billing">청구계획 기준</option><option value="progress">진행률 기준</option></NativeSelect></SsooField>
          <SsooFormRegion><p className="text-xs text-muted-foreground">DC 후 매출·외부원가(상품+외부용역). 진행률은 계약 기간을 평균 월일수로 나누어 월별 배분합니다.</p></SsooFormRegion>
          <SsooFormRegion><SsooDataGrid<BusinessPlanCarryCandidate, unknown>
            gridId="bms-business-plan-carry-contracts" getRowId={item => item.contractId}
            data={currentRows ?? []} heightMode="bounded" fitViewport
            loading={!currentRows && !currentError} error={currentError}
            enableColumnTools={false} enableColumnFilters={false} enableSorting={false}
            mobileSummaryColumns={['business', 'start', 'end']}
            columns={[
              { id: 'business', header: '계약 사업명', accessorFn: item => item.row.businessName, flex: 1, minSize: 180 },
              { id: 'start', header: '시작일', accessorFn: item => item.startDate, size: 130 },
              { id: 'end', header: '종료일', accessorFn: item => item.endDate, size: 130 },
            ]} emptyState="이월 대상 계약이 없습니다." />
          </SsooFormRegion></SsooFormGrid>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={currentError ? <SsooErrorNotice error={currentError} actions={[{ label: '계약 다시 조회', onClick: () => setRetry((value) => value + 1), disabled: applying }]} /> : null}>
          <Button type="button" variant="outline" disabled={applying} onClick={() => setOpen(false)}>취소</Button>
          <Button type="button" disabled={disabled || applying || !currentRows?.length || Boolean(currentError)} onClick={() => void apply()}>{applying ? '적용 확인 중' : '입력 행에 적용'}</Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog>
  </>;
}
