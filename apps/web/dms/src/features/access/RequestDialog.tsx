'use client';

import { SsooField } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogForm, SsooErrorNotice } from '@ssoo/web-shell';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock3, Loader2, Send } from 'lucide-react';
import type { DmsDocumentAccessRequestState, DmsDocumentAccessRequestSummary } from '@ssoo/types/dms';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/lib/toast';
import { useCreateReadAccessRequestMutation, useMyDocumentAccessRequestsForPathQuery } from './queries';
import {
  normalizeDocumentAccessRequestPath,
  useDocumentAccessRequestStore,
} from './dialog-store';
import { Textarea } from '@ssoo/web-ui';

const STATUS_LABELS: Record<NonNullable<DmsDocumentAccessRequestState['status']>, string> = {
  pending: '요청 대기',
  approved: '승인',
  rejected: '거부',
  cancelled: '취소',
  expired: '만료',
  revoked: '회수',
};

function formatDateLabel(value?: string) {
  if (!value) return '';

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toRequestState(
  request: DmsDocumentAccessRequestSummary,
): DmsDocumentAccessRequestState {
  return {
    requestId: request.requestId,
    status: request.status,
    requestedAt: request.requestedAt,
    requestMessage: request.requestMessage,
    requestedExpiresAt: request.requestedExpiresAt,
    respondedAt: request.respondedAt,
    responseMessage: request.responseMessage,
  };
}

function getActiveRequestState(request: DmsDocumentAccessRequestState | undefined) {
  if (request?.status === 'pending' || request?.status === 'approved') {
    return request;
  }

  return undefined;
}

export function DocumentAccessRequestDialogHost() {
  const isOpen = useDocumentAccessRequestStore((state) => state.isOpen);
  const target = useDocumentAccessRequestStore((state) => state.target);
  const overrides = useDocumentAccessRequestStore((state) => state.overrides);
  const close = useDocumentAccessRequestStore((state) => state.close);
  const setRequestState = useDocumentAccessRequestStore((state) => state.setRequestState);
  const createRequestMutation = useCreateReadAccessRequestMutation();
  const [requestMessage, setRequestMessage] = useState('');

  const pathKey = useMemo(
    () => normalizeDocumentAccessRequestPath(target?.path ?? ''),
    [target?.path],
  );
  const requestsQuery = useMyDocumentAccessRequestsForPathQuery(
    { path: pathKey, status: 'all' },
    { enabled: isOpen && Boolean(pathKey) },
  );
  const userId = useAuthStore(state => state.user?.userId);
  const authenticated = useAuthStore(state => Boolean(state.accessToken));
  const feedbackOwner = useMemo(() => ({ target, pathKey, isOpen, userId, authenticated }), [target, pathKey, isOpen, userId, authenticated]);
  const currentFeedbackOwner = useRef(feedbackOwner);
  currentFeedbackOwner.current = feedbackOwner;
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [submitError, setSubmitError] = useState<{ owner: typeof feedbackOwner; error: unknown; message: string } | null>(null);
  const currentSubmitError = submitError?.owner === feedbackOwner ? submitError : null;

  // A locally submitted pending request may already have been approved or revoked.
  // The path query is invalidated by access events and is authoritative on reopen.
  const latestReadRequest = requestsQuery.data?.find((request) => request.requestedRole === 'read');
  const currentRequest = requestsQuery.data !== undefined
    ? getActiveRequestState(latestReadRequest)
    : pathKey
    ? getActiveRequestState(overrides[pathKey]) ?? getActiveRequestState(target?.readRequest)
    : getActiveRequestState(target?.readRequest);

  useEffect(() => {
    if (!isOpen) {
      setRequestMessage('');
      return;
    }

    setRequestMessage('');
  }, [isOpen]);

  const isPendingRequest = currentRequest?.status === 'pending';
  const isApprovedRequest = currentRequest?.status === 'approved';
  const isSubmitting = createRequestMutation.isPending;

  const handleSubmit = async () => {
    if (!target || !pathKey) {
      return;
    }

    const requestOwner = feedbackOwner;
    setSubmitError(null);
    try {
      const created = await createRequestMutation.mutateAsync({
        path: target.path,
        requestMessage: requestMessage.trim() || undefined,
      });
      setRequestState(target.path, toRequestState(created));
      toast.success('권한 요청을 보냈습니다.');
      close();
    } catch (error) {
      const message = error instanceof Error ? error.message : '권한 요청에 실패했습니다.';
      if (mounted.current && requestOwner.isOpen && currentFeedbackOwner.current === requestOwner && useAuthStore.getState().user?.userId === requestOwner.userId && Boolean(useAuthStore.getState().accessToken) === requestOwner.authenticated) {
        setSubmitError({ owner: requestOwner, error, message });
      } else {
        toast.error(message);
      }
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          close();
        }
      }}
    >
      <SsooWorkspaceDialogContent>
        <SsooWorkspaceDialogHeader>
          <DialogTitle>권한 요청</DialogTitle>
          <DialogDescription>
            검색에서 확인한 문서를 열기 위해 소유자에게 읽기 권한을 요청합니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>

        <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); if (!isSubmitting && target && !requestsQuery.isFetching && !requestsQuery.isError && !isPendingRequest && !isApprovedRequest) void handleSubmit(); }}>
        <SsooWorkspaceDialogBody>
        {target ? (
          <div className="space-y-4">
            {requestsQuery.isError ? (
              <SsooErrorNotice
                error={requestsQuery.error}
                message="권한 요청 상태를 확인하지 못했습니다. 입력한 메모는 유지됩니다."
                actions={[{ label: '다시 시도', onClick: () => void requestsQuery.refetch() }]}
              />
            ) : requestsQuery.isFetching ? (
              <p role="status" className="text-body-sm">권한 요청 상태를 확인하고 있습니다.</p>
            ) : null}
            <section className="rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/40 px-4 py-3">
              <p className="text-badge text-ssoo-primary/70">대상 문서</p>
              <h3 className="mt-1 text-label-strong text-ssoo-primary">{target.title}</h3>
              <p className="mt-2 break-all text-caption text-ssoo-primary/70">{target.path}</p>
              {target.owner && (
                <p className="mt-1 text-caption text-ssoo-primary/70">작성자: {target.owner}</p>
              )}
            </section>

            {currentRequest ? (
              <section className="rounded-lg border border-ssoo-content-border bg-white px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-ssoo-content-border bg-ssoo-content-bg px-2 py-0.5 text-badge text-ssoo-primary">
                    {STATUS_LABELS[currentRequest.status]}
                  </span>
                  <span className="inline-flex items-center gap-1 text-caption text-ssoo-primary/70">
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatDateLabel(currentRequest.respondedAt ?? currentRequest.requestedAt)}
                  </span>
                </div>
                {currentRequest.requestMessage && (
                  <p className="mt-2 text-body-sm text-ssoo-primary/80">
                    요청 메모: {currentRequest.requestMessage}
                  </p>
                )}
                {currentRequest.responseMessage && (
                  <p className="mt-2 text-body-sm text-ssoo-primary/80">
                    응답 메모: {currentRequest.responseMessage}
                  </p>
                )}
              </section>
            ) : null}

            {isPendingRequest || isApprovedRequest ? (
              <section className="rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/40 px-4 py-3 text-body-sm text-ssoo-primary/80">
                {isPendingRequest
                  ? '이미 보낸 요청이 처리 대기 중입니다. 승인되면 검색 결과와 문서 열기 상태에 자동 반영됩니다.'
                  : '권한이 승인되었습니다. 검색을 다시 실행하면 문서를 바로 열 수 있습니다.'}
              </section>
            ) : (
              <SsooField label="요청 메모" htmlFor="document-access-request-message" span="full" hint="최대 500자까지 입력할 수 있습니다.">
                <Textarea
                  id="document-access-request-message"
                  value={requestMessage}
                  onChange={(event) => setRequestMessage(event.target.value)}
                  placeholder="문서를 확인해야 하는 이유를 남겨 주세요."
                  rows={5}
                  maxLength={500}
                  className="w-full rounded-lg border border-ssoo-content-border bg-white px-3 py-2 text-body-sm text-ssoo-primary outline-none transition focus:border-ssoo-primary/40 focus:ring-2 focus:ring-ssoo-primary/10"
                />
              </SsooField>
            )}
          </div>
        ) : null}

        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={currentSubmitError ? <SsooErrorNotice error={currentSubmitError.error} message={currentSubmitError.message} /> : undefined}>
          <Button
            type="button"
            variant="outline"
            onClick={() => close()}
            disabled={isSubmitting}
          >
            닫기
          </Button>
          {!isPendingRequest && !isApprovedRequest && (
            <Button type="submit" disabled={isSubmitting || !target || requestsQuery.isFetching || requestsQuery.isError}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  요청 중...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  요청 보내기
                </>
              )}
            </Button>
          )}
        </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogForm>
      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}
