// Isolated browser integration fixture; never mounted as an application route.
import React, { useEffect, useReducer, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SsooField } from '../../packages/web-shell/src/settings-fields';
import { SsooWorkspaceDialogContent } from '../../packages/web-shell/src/workspace-dialog';
import { SsooPageHeader } from '../../packages/web-shell/src/page-header';
import { SsooDataGrid } from '../../packages/web-shell/src/data-grid/grid';
import { SsooDraftScope, useSsooUnsavedChanges } from '../../packages/web-shell/src/unsaved-changes';
import { createSsooMdiActions, type SsooMdiState, type SsooMdiTab } from '../../packages/web-shell/src/mdi-lifecycle';
import { Input, Select, SelectTrigger, SelectValue, SelectContent, SelectItem, Dialog, DialogTitle, DialogDescription } from '@ssoo/web-ui';

const initialTab: SsooMdiTab = { id: 'record', title: 'Record', closable: true, openedAt: new Date(), lastActiveAt: new Date() };
let state: SsooMdiState<SsooMdiTab> = { tabs: [initialTab], activeTabId: 'record', maxTabs: 16, tabPrompt: null, recentlyClosedTabs: [], recentTabsOwnerId: null, refreshingTabId: null, tabError: null };
let writes = 0, mounts = 0, unmounts = 0;
const listeners = new Set<() => void>();
const actions = createSsooMdiActions({ read: () => state, write: patch => {
  state = { ...state, ...patch }; writes++;
  if (writes > 100) throw Error('Repeated clean registration');
  listeners.forEach(listener => listener());
}, createHome: () => initialTab, prepare: () => ({ tab: initialTab }) });

function CellEditor({ label }: { label: string }) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  useSsooUnsavedChanges(Boolean(draft), busy);
  useEffect(() => { mounts++; return () => { unmounts++; }; }, []);
  return <div>
    <input aria-label="행 초안" value={draft} onChange={event => setDraft(event.target.value)} />
    <button onClick={() => setBusy(value => !value)}>처리 상태 전환</button>
    <span>{label}</span>
  </div>;
}

function Fixture() {
  const [, redraw] = useReducer(value => value + 1, 0);
  const [revision, setRevision] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => { listeners.add(redraw); return () => { listeners.delete(redraw); }; }, []);
  return <SsooDraftScope tabId="record" registerModifiedTabs={actions.registerModifiedTabs} registerBusyTabs={actions.registerBusyTabs}>
    <h1>공용 제어 계약 검수</h1>
    <SsooPageHeader mode="viewer" title="여러 조직이 함께 참여하는 업무 전환 준비 프로젝트" compact wrapContent
      description="프로젝트 일반 사용 안내"
      extraActionsPosition="right" extraActions={[{ label: '프로젝트 편집', variant: 'default', onClick: () => {} }]}
      status={<><span>실행 단계</span><span>진행 중</span></>} />
    <SsooField label="직접 입력" hint="직접 입력 안내" required><Input /></SsooField>
    <SsooField label="담당 선택" required hint="선택 안내" error={invalid ? '선택 오류' : undefined}>
      {control => <Select><SelectTrigger {...control}><SelectValue placeholder="담당 선택" /></SelectTrigger><SelectContent><SelectItem value="one">담당 하나</SelectItem></SelectContent></Select>}
    </SsooField>
    <button onClick={() => setInvalid(value => !value)}>필드 오류 전환</button>
    <button onClick={() => setRevision(value => value + 1)}>같은 행 재조회</button>
    <button onClick={() => setVisible(value => !value)}>그리드 표시 전환</button>
    <div style={{ height: 430, width: '100%' }}>
      {visible ? <SsooDataGrid gridId="shared-controls-fixture" heightMode="fill" enableColumnTools={false}
        getRowId={row => row.id} data={[{ id: 'one', label: `조회 ${revision}` }]}
        mobileSummaryColumns={['label', 'actions']} columns={[
          { accessorKey: 'label', header: '대상' },
          { id: 'actions', header: '편집', size: 450, cell: ({ row }) => <CellEditor label={row.original.label} /> },
        ]} /> : null}
    </div>
    <button onClick={() => {
      document.querySelector('output')!.textContent = JSON.stringify({ writes, mounts, unmounts, dirty: actions.isTabModified('record'), busy: actions.isTabBusy('record') });
    }}>상태 확인</button>
    <output />
    <DialogFixture />
  </SsooDraftScope>;
}
function DialogFixture() {
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState(false);
  const [version, setVersion] = useState(0);
  return <>
    <button key={version} data-current-trigger onClick={() => setOpen(true)}>편집창 열기</button>
    <Dialog open={open} onOpenChange={setOpen}>
      <SsooWorkspaceDialogContent returnFocus={() => document.querySelector<HTMLButtonElement>('[data-current-trigger]')}>
        <DialogTitle>원래 편집창</DialogTitle><DialogDescription>검수 대상</DialogDescription>
        <button onClick={() => setVersion(value => value + 1)}>호출 버튼 재생성</button>
        <button onClick={() => setOpen(false)}>편집창 닫기</button>
        <button onClick={() => { setOpen(false); setNext(true); }}>다음 창 열기</button>
      </SsooWorkspaceDialogContent>
    </Dialog>
    <Dialog open={next} onOpenChange={setNext}>
      <SsooWorkspaceDialogContent><DialogTitle>새 편집창</DialogTitle><DialogDescription>새 초점 소유자</DialogDescription>
        <Input aria-label="새 창 입력" /><button onClick={() => setNext(false)}>새 창 닫기</button>
      </SsooWorkspaceDialogContent>
    </Dialog>
  </>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);
