'use client';

import * as React from 'react';
import { Button } from '@ssoo/web-ui';
import { SsooDataWorkspacePage } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import {
  BreadcrumbItem,
  HeaderProps,
  ContentProps,
  DataGridProps,
} from '../common';

/**
 * ListPageTemplate Props (새 표준)
 */
export interface ListPageTemplateProps<TData, TValue> {
  /** 브레드크럼 경로 */
  breadcrumb?: (string | BreadcrumbItem)[];
  /** Header 설정 */
  header: Omit<HeaderProps, 'className'>;
  /** Content 설정 */
  content?: Omit<ContentProps, 'children' | 'className'>;
  /** DataGrid Props */
  table: Omit<DataGridProps<TData, TValue>, 'className'>;
  /** 페이지 wrapper className */
  className?: string;
  /** 자식 요소 (DataGrid 직접 전달 시) */
  children?: React.ReactNode;
}

/**
 * ListPageTemplate 컴포넌트 (새 표준)
 * 
 * 목록 페이지의 표준 레이아웃을 제공합니다.
 * 
 * 구조:
 * - Breadcrumb: 경로 표시
 * - Header: 액션 버튼 + 검색 필터 (접기/펼치기)
 * - Content: 고정 크기 컨텐츠 영역
 *   - DataGrid: 테이블 슬롯 (내장 페이지네이션)
 * 
 * @example
 * ```tsx
 * <ListPageTemplate
 *   breadcrumb={['요청', '고객요청 관리']}
 *   header={{
 *     collapsible: true,
 *     actions: [
 *       { label: '등록', icon: <Plus />, onClick: handleCreate },
 *       { label: '삭제', variant: 'destructive', onClick: handleDelete },
 *     ],
 *     filters: [
 *       { key: 'name', type: 'text', id: 'project-name-search-input', name: 'project-name-search-query', ariaLabel: '프로젝트명 검색', placeholder: '프로젝트명' },
 *       { key: 'status', type: 'select', options: statusOptions },
 *     ],
 *     onSearch: handleSearch,
 *     onReset: handleReset,
 *   }}
 *   table={{
 *     columns,
 *     data,
 *     loading: isLoading,
 *     onRowClick: handleRowClick,
 *     pagination: {
 *       page,
 *       pageSize,
 *       total,
 *       onPageChange: setPage,
 *       onPageSizeChange: setPageSize,
 *     },
 *   }}
 * />
 * ```
 */
export function ListPageTemplate<TData, TValue>({
  breadcrumb,
  header,
  content,
  table,
  className,
  children,
}: ListPageTemplateProps<TData, TValue>) {
  const userId = useAuthStore(state => state.user?.userId);
  const { filterNotice, ...toolbar } = header;
  return <SsooDataWorkspacePage
    breadcrumb={breadcrumb?.map(item => typeof item === 'string' ? item : { label: item.onClick ? <Button variant="link" size="sm" onClick={item.onClick}>{item.label}</Button> : item.href ? <a href={item.href}>{item.label}</a> : item.label })}
    toolbar={toolbar}
    statusSlot={filterNotice}
    content={content}
    table={{ ...table, preferenceScope: table.preferenceScope ?? (userId ? String(userId) : undefined) }}
    className={className}
  >{children}</SsooDataWorkspacePage>;
}

// displayName for DataGrid child detection
ListPageTemplate.displayName = 'ListPageTemplate';
