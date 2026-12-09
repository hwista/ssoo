'use client';

import { useId, useRef, useState } from 'react';
import { AlertDialog, AlertDialogTitle, AlertDialogDescription,
  AlertDialogCancel, Button, Checkbox, NativeSelect } from '@ssoo/web-ui';
import { SsooWorkspaceAlertDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from './workspace-dialog';
import { Pin } from 'lucide-react';
import { getSsooMdiTabLabel } from './mdi-tools';
import type { SsooMdiLifecycle, SsooMdiTab } from './mdi-lifecycle';
import { SsooErrorNotice } from './error-recovery';
import { restoreWorkspaceFocus } from './workspace-focus';

export function SsooMdiPromptDialog<T extends SsooMdiTab>({ tabs, activeTabId, lifecycle }: {
  tabs: readonly T[];
  activeTabId: string | null;
  lifecycle: SsooMdiLifecycle<T>;
}) {
  const prompt = lifecycle.tabPrompt;
  const fieldId = useId();
  const [selectedId, setSelectedId] = useState('');
  const [checkedIds, setCheckedIds] = useState(() => prompt?.targetIds ?? []);
  const previousFocus = useRef<HTMLElement | null>(typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null);
  if (!prompt) return null;
  const closeOnly = prompt.kind === 'close';
  const multiple = closeOnly && prompt.closeKind !== 'single';
  const refresh = prompt.kind === 'refresh';
  const targets = tabs.filter(tab => prompt.targetIds.includes(tab.id)
    && (!closeOnly || (tab.closable && (prompt.closeKind === 'single' || prompt.closeKind === 'all' || !tab.pinned))));
  const selected = prompt.kind === 'capacity' ? tabs.find(tab => tab.id === selectedId && tab.closable && !tab.pinned) : targets[0];
  const selectedTargets = targets.filter(tab => !multiple || checkedIds.includes(tab.id));
  const affected = closeOnly ? selectedTargets : selected ? [selected] : [];
  const busyCount = affected.filter(tab => lifecycle.isTabBusy(tab.id)).length;
  const dirtyCount = affected.filter(tab => lifecycle.isTabModified(tab.id) && !lifecycle.isTabBusy(tab.id)).length;
  const choices = tabs.filter(tab => tab.closable && !tab.pinned);
  const allSelected = targets.length > 0 && selectedTargets.length === targets.length;
  const anchor = tabs.find(tab => tab.id === prompt.anchorId);
  const closeTitles = { single: '탭 닫기', selection: '선택한 탭 닫기', others: '다른 탭 닫기', right: '오른쪽 탭 닫기', unpinned: '고정 제외 모두 닫기', all: '모든 탭 닫기' };

  return <AlertDialog open onOpenChange={open => { if (!open) lifecycle.cancelTabPrompt(); }}>
    <SsooWorkspaceAlertDialogContent onCloseAutoFocus={event => {
      event.preventDefault();
      const origin = prompt.anchorId
        ? Array.from(document.querySelectorAll<HTMLElement>('[data-mdi-tab-id]')).find(el => el.dataset.mdiTabId === prompt.anchorId)
        : multiple ? document.querySelector<HTMLElement>('[data-mdi-list-trigger]') : null;
      const fallback = document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], button[aria-label="홈으로"][aria-current="page"]');
      const target = [origin, previousFocus.current, fallback].find(element => element instanceof HTMLElement
        && element !== document.body && element.isConnected && element.getClientRects().length
        && !element.closest('[inert]') && !element.matches(':disabled'));
      restoreWorkspaceFocus(target instanceof HTMLElement ? target : null, event.target);
    }}>
      <SsooWorkspaceDialogHeader>
        <AlertDialogTitle>{closeOnly ? closeTitles[prompt.closeKind ?? 'selection'] : refresh ? '탭 새로고침' : prompt.kind === 'navigate' ? '탭 화면 변경' : '열린 화면 관리'}</AlertDialogTitle>
        <AlertDialogDescription className={closeOnly && multiple && !anchor ? 'sr-only' : undefined}>
          {closeOnly ? multiple ? anchor ? `기준: ${getSsooMdiTabLabel(anchor)}` : `${targets.length}개 탭에서 닫을 대상을 선택합니다.` : selected ? getSsooMdiTabLabel(selected) : '닫을 탭이 없습니다.'
            : refresh ? selected ? getSsooMdiTabLabel(selected) : '새로고침할 탭이 없습니다.'
            : prompt.kind === 'navigate' ? `‘${prompt.requestedTitle}’ 대상으로 이동합니다.`
            : prompt.kind === 'capacity' ? `홈을 포함해 최대 ${lifecycle.maxTabs}개 화면을 열 수 있습니다. ‘${prompt.requestedTitle}’ 화면을 열려면 닫을 화면을 선택해 주세요.`
            : `‘${selected ? getSsooMdiTabLabel(selected) : '기존 화면'}’을 닫고 ‘${prompt.requestedTitle}’을 엽니다.`}
        </AlertDialogDescription>
      </SsooWorkspaceDialogHeader>
      <SsooWorkspaceDialogBody>
      {multiple && <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label className="flex min-h-control-h items-center gap-2" htmlFor={`${fieldId}-all`}>
            <Checkbox id={`${fieldId}-all`} disabled={!targets.length} checked={allSelected ? true : selectedTargets.length ? 'indeterminate' : false}
              onCheckedChange={checked => setCheckedIds(checked === true ? targets.map(tab => tab.id) : [])} />전체 선택
          </label>
          <span className="text-sm text-muted-foreground" role="status">{selectedTargets.length}/{targets.length}</span>
        </div>
        <ul className="max-h-60 overflow-y-auto text-sm" aria-label="닫을 탭 선택">
          {targets.map(tab => <li key={tab.id}><label className="flex min-h-control-h items-center gap-2 py-1" htmlFor={`${fieldId}-${encodeURIComponent(tab.id)}`}>
            <Checkbox id={`${fieldId}-${encodeURIComponent(tab.id)}`} checked={checkedIds.includes(tab.id)}
              onCheckedChange={checked => setCheckedIds(ids => checked === true ? [...ids.filter(id => id !== tab.id), tab.id] : ids.filter(id => id !== tab.id))} />
            <span className="min-w-0 flex-1 break-words">{getSsooMdiTabLabel(tab)}</span>
            {tab.pinned && <Pin className="size-4 shrink-0" aria-label="고정" />}
            {lifecycle.isTabBusy(tab.id) ? <span className="shrink-0 text-caption text-muted-foreground">처리 중</span>
              : lifecycle.isTabModified(tab.id) && <span className="shrink-0 text-caption text-destructive">미저장</span>}
          </label></li>)}
        </ul>
        {!targets.length && <p role="status" className="text-sm text-muted-foreground">닫을 수 있는 탭이 없습니다.</p>}
      </div>}
      {prompt.kind === 'capacity' && <label className="grid gap-2 text-sm">닫을 화면
        <NativeSelect aria-label="닫을 화면" value={selected?.id ?? ''} onChange={event => setSelectedId(event.target.value)}>
          <option value="">화면 선택</option>
          {choices.map((tab, index) => <option key={tab.id} value={tab.id}>{index + 1}. {getSsooMdiTabLabel(tab)}{tab.id === activeTabId ? ' · 현재 화면' : ''}{lifecycle.isTabModified(tab.id) ? ' · 미저장' : ''}</option>)}
        </NativeSelect>
        {!choices.length && <span role="status">닫을 수 있는 탭이 없습니다.</span>}
      </label>}
      </SsooWorkspaceDialogBody>
      <SsooWorkspaceDialogFooter feedback={<>
        {dirtyCount > 0 && <SsooErrorNotice compact message={refresh ? '미저장 변경이 초기화됩니다.' : `미저장 변경 ${dirtyCount}개가 삭제됩니다.`} />}
        {busyCount > 0 && <p role="status" className="text-sm text-muted-foreground">처리 중인 탭 {busyCount}개가 있습니다. 완료 후 다시 시도해 주세요.</p>}
      </>}>
        <AlertDialogCancel onClick={lifecycle.cancelTabPrompt}>취소</AlertDialogCancel>
        <Button type="button" disabled={busyCount > 0 || (closeOnly ? !selectedTargets.length : !selected)} onClick={() => lifecycle.confirmTabPrompt(selected?.id, closeOnly ? selectedTargets.map(tab => tab.id) : undefined)}>
          {closeOnly ? multiple ? `${allSelected ? '전체' : '선택'} 닫기 (${selectedTargets.length})` : '닫기'
            : refresh ? '새로고침' : prompt.kind === 'navigate' ? '이동' : '선택한 화면 닫고 열기'}
        </Button>
      </SsooWorkspaceDialogFooter>
    </SsooWorkspaceAlertDialogContent>
  </AlertDialog>;
}
