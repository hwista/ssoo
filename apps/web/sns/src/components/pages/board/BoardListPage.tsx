'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceCollection } from '@ssoo/web-shell';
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
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdBoard, setCreatedBoard] = useState<BoardItem | null>(null);
  if (!access?.canReadFeed) return <SsooErrorPanel kind="forbidden" title="게시판 접근 권한이 없습니다" actions={[{ label: '다른 서비스·계정으로 이동', href: '/recovery' }]} />;
  return <SsooWorkspacePage title="게시판" breadcrumb={['SNS', '게시판']} scrollBody headerActions={{ extraActions: [{ label: '새 게시판', disabled: !access.canManageBoards, onClick: () => setIsCreateOpen(true) }] }}>
    {isCreateOpen && access.canManageBoards ? <CreateBoardDialog onClose={() => setIsCreateOpen(false)} onCreated={board => { setCreatedBoard(board); setIsCreateOpen(false); }} /> : null}
    {createdBoard ? <div role="status" className="flex flex-wrap items-center gap-2"><span>게시판을 만들었습니다.</span><Button asChild variant="outline" size="sm"><Link href={boardPath(createdBoard.id)}>{createdBoard.boardName} 열기</Link></Button></div> : null}
    {!access.canManageBoards ? <p className="text-sm text-muted-foreground">게시판 생성은 게시판 관리 권한이 필요합니다.</p> : null}
    <SsooWorkspaceCollection label="게시판 목록" viewport="workspace" items={query.data?.data.data} itemKey={board => board.id} loading={query.isLoading}
      error={query.error} errorActions={[{ label: '목록 다시 불러오기', onClick: () => void query.refetch(), disabled: query.isFetching }]}
      empty={{ message: '게시판이 없습니다.', description: access.canManageBoards ? '새 게시판을 만들 수 있습니다.' : '게시판 관리자에게 문의하세요.' }}
      pagination={{ page, pageSize: 20, total: query.data?.data.meta.total ?? 0, onPageChange: next => update({ page: next }), disabled: query.isFetching }}
      renderItem={board => <div className="space-y-2"><div className="flex flex-wrap items-center gap-3"><Link className="font-semibold text-ssoo-primary underline" href={boardPath(board.id)}>{board.boardName}</Link><Badge variant="outline">{boardTypeLabels[board.boardType] ?? board.boardType}</Badge></div>
        {board.description ? <p className="text-sm text-muted-foreground">{board.description}</p> : null}
        <details><summary className="cursor-pointer text-xs text-muted-foreground">게시판 정보</summary><p>코드: {board.boardCode}</p></details>
      </div>} />
  </SsooWorkspacePage>;
}
