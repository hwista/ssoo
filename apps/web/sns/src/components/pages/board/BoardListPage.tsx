'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SsooDataGrid, SsooErrorNotice, SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceDisclosure } from '@ssoo/web-shell';
import { Badge, Button } from '@ssoo/web-ui';
import { useAccessStore } from '@/stores';
import { useBoards } from '@/hooks/queries/useBoards';
import { usePageQuery } from '@/hooks/usePageQuery';
import type { BoardItem } from '@/lib/api/endpoints/boards';
import { CreateBoardDialog } from './CreateBoardDialog';

const boardTypeLabels: Record<string, string> = { notice: '공지사항', qna: 'Q&A', general: '일반', recruit: '인력 모집' };
export function BoardListPage() {
  const access = useAccessStore(state => state.snapshot?.features);
  const { params, update } = usePageQuery();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const returnTo = page > 1 ? `/board?page=${page}` : '/board';
  const boardPath = (id: string) => `/board/${id}?from=${encodeURIComponent(returnTo)}`;
  const query = useBoards(access?.canReadFeed ?? false, page);
  const boards = query.data?.data.data;
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdBoard, setCreatedBoard] = useState<BoardItem | null>(null);
  if (!access?.canReadFeed) return <SsooErrorPanel kind="forbidden" title="게시판 접근 권한이 없습니다" actions={[{ label: '다른 서비스·계정으로 이동', href: '/recovery' }]} />;
  return <SsooWorkspacePage title="게시판" breadcrumb={['SNS', '게시판']} scrollBody headerActions={{ extraActions: [{ label: '새 게시판', disabled: !access.canManageBoards, onClick: () => setIsCreateOpen(true) }] }}>
    {isCreateOpen && access.canManageBoards ? <CreateBoardDialog onClose={() => setIsCreateOpen(false)} onCreated={board => { setCreatedBoard(board); setIsCreateOpen(false); }} /> : null}
    {createdBoard ? <div role="status" className="flex flex-wrap items-center gap-2"><span>게시판을 만들었습니다.</span><Button asChild variant="outline" size="sm"><Link href={boardPath(createdBoard.id)}>{createdBoard.boardName} 열기</Link></Button></div> : null}
    {!access.canManageBoards ? <p className="text-sm text-muted-foreground">게시판 생성은 게시판 관리 권한이 필요합니다.</p> : null}
    <section aria-label="게시판 목록">
      {query.error ? <SsooErrorNotice error={query.error} actions={[{ label: '목록 다시 불러오기', onClick: () => void query.refetch(), disabled: query.isFetching }]} /> : null}
      {query.isLoading || (boards && (!query.error || boards.length > 0)) ? <SsooDataGrid gridId="sns.boards" data={boards ?? []} getRowId={board => board.id} loading={query.isLoading}
      heightMode="content" enableSorting={false} enableColumnFilters={false} mobileSummaryColumns={['name', 'type', 'description', 'information']} mobileRowAction={false}
      emptyState={<><p>게시판이 없습니다.</p><p>{access.canManageBoards ? '새 게시판을 만들 수 있습니다.' : '게시판 관리자에게 문의하세요.'}</p></>}
      pagination={{ page, pageSize: 20, total: query.data?.data.meta.total ?? 0, onPageChange: next => update({ page: next }), disabled: query.isFetching }}
      columns={[
        { id: 'name', header: '게시판', minSize: 200, flex: 1, enableHiding: false, cell: ({ row: { original: board } }) => <Link className="font-semibold text-ssoo-primary underline" href={boardPath(board.id)}>{board.boardName}</Link> },
        { id: 'type', header: '유형', minSize: 130, cell: ({ row: { original: board } }) => <Badge variant="outline">{boardTypeLabels[board.boardType] ?? board.boardType}</Badge> },
        { id: 'description', header: '설명', accessorFn: board => board.description ?? '', minSize: 240, flex: 2, wrapText: true, meta: { mobileSpan: 'full' } },
        { id: 'information', header: '상세', minSize: 180, cell: ({ row: { original: board } }) => <SsooWorkspaceDisclosure layout="inline" summary="게시판 정보"><p>코드: {board.boardCode}</p></SsooWorkspaceDisclosure> },
      ]} /> : null}</section>
  </SsooWorkspacePage>;
}
