'use client';

import * as React from 'react';
import { useState, useCallback } from 'react';
import { useSsooMobileViewport } from '@ssoo/web-shell';
import { ChevronUp, ChevronDown, Search, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/common/StateDisplay';
import { FilterBar } from './FilterBar';
import type { FilterField, FilterValues } from './FilterBar';

/**
 * 액션 버튼 정의
 */
export interface ActionItem {
  /** 버튼 라벨 */
  label: string;
  /** 아이콘 */
  icon?: React.ReactNode;
  /** 버튼 스타일 */
  variant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'ghost';
  /** 클릭 핸들러 */
  onClick: () => void;
  /** 비활성화 여부 */
  disabled?: boolean;
  /** 로딩 상태 */
  loading?: boolean;
}

/**
 * Header Props
 */
export interface HeaderProps {
  /** 액션 버튼 목록 (좌측 정렬) */
  actions?: ActionItem[];
  /** 검색 필터 필드 (옵션) */
  filters?: FilterField[];
  defaultFilterValues?: FilterValues;
  filterNotice?: React.ReactNode;
  /** 검색 실행 */
  onSearch?: (values: FilterValues) => void;
  /** 검색 초기화 */
  onReset?: () => void;
  /** 접기/펼치기 가능 여부 */
  collapsible?: boolean;
  /** 기본 접힘 상태 */
  defaultCollapsed?: boolean;
  /** 추가 className */
  className?: string;
}

export type { FilterField, FilterValues };

/**
 * Header 컴포넌트 (page/Header)
 *
 * 액션 버튼(좌측 정렬) + 검색 필터로 구성되며, 접기/펼치기 가능
 *
 * @example
 * ```tsx
 * <Header
 *   actions={[
 *     { label: '등록', icon: <Plus />, onClick: handleCreate },
 *     { label: '삭제', variant: 'destructive', onClick: handleDelete },
 *   ]}
 *   filters={[
 *     { key: 'name', type: 'text', id: 'example-search-input', name: 'example-search-query', ariaLabel: '예시 검색', placeholder: '검색어' },
 *     { key: 'status', type: 'select', options: statusOptions },
 *   ]}
 *   onSearch={handleSearch}
 *   onReset={handleReset}
 *   collapsible
 * />
 * ```
 */
export function Header({
  actions,
  filters,
  defaultFilterValues = {},
  filterNotice,
  onSearch,
  onReset,
  collapsible = true,
  defaultCollapsed,
  className,
}: HeaderProps) {
  const mobile = useSsooMobileViewport();
  const [collapsed, setCollapsed] = useState<boolean | undefined>(defaultCollapsed);
  const isCollapsed = collapsed ?? (collapsible && mobile);
  const [filterValues, setFilterValues] = useState<FilterValues>(defaultFilterValues);

  const handleFilterChange = useCallback((key: string, value: string) => {
    setFilterValues(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleSearch = useCallback(() => {
    onSearch?.(filterValues);
  }, [onSearch, filterValues]);

  const handleReset = useCallback(() => {
    setFilterValues({});
    onReset?.();
  }, [onReset]);

  const toggleCollapse = useCallback(() => {
    setCollapsed(!isCollapsed);
  }, [isCollapsed]);

  const hasFilters = filters && filters.length > 0;
  const hasActions = actions && actions.length > 0;

  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden rounded-lg border border-ssoo-content-border bg-card',
        className
      )}
    >
      {filterNotice}
      {/* 액션 바 */}
      <div className="ssoo-settings-subtle-surface flex min-h-[52px] items-center justify-between border-b ssoo-border-content-70 px-4 py-2">
        {/* 좌측: 액션 버튼들 */}
        <div className="flex items-center gap-2">
          {hasActions && actions.map((action, index) => (
            <Button
              key={index}
              variant={action.variant || 'default'}
              size="default"
              onClick={action.onClick}
              disabled={action.disabled || action.loading}
              className="h-control-h"
            >
              {action.loading ? (
                <LoadingSpinner className="mr-1.5" />
              ) : action.icon ? (
                <span className="mr-1.5">{action.icon}</span>
              ) : null}
              {action.label}
            </Button>
          ))}
        </div>

        {/* 우측: 접기/펼치기 버튼 */}
        {collapsible && (
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="h-8 px-2 text-muted-foreground"
          >
            {isCollapsed ? (
              <>
                <span className="mr-1 text-xs">검색 조건 펼치기</span>
                <ChevronDown className="h-4 w-4" />
              </>
            ) : (
              <>
                <span className="mr-1 text-xs">검색 조건 접기</span>
                <ChevronUp className="h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </div>

      {isCollapsed && hasFilters ? <p className="px-4 py-2 text-caption text-muted-foreground">
        {filters.flatMap(field => {
          const value = defaultFilterValues[field.key];
          if (value == null || value === '') return [];
          return [field.type === 'select' ? field.options?.find(option => option.value === String(value))?.label ?? String(value) : String(value)];
        }).join(' · ') || '전체 조건'}
      </p> : null}
      {/* 필터 바 (접힘 상태가 아닐 때만 표시) */}
      {!isCollapsed && hasFilters && (
        <div className="ssoo-settings-subtle-surface min-h-[52px] px-4 py-2">
          <div className="flex flex-wrap items-center gap-3">
            <FilterBar
              fields={filters}
              values={filterValues}
              onChange={handleFilterChange}
              className="min-w-0 basis-full sm:basis-0 sm:flex-1"
            />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Button
                variant="default"
                size="default"
                onClick={handleSearch}
                className="h-control-h"
              >
                <Search className="h-4 w-4 mr-1.5" />
                검색
              </Button>
              <Button
                variant="outline"
                size="default"
                onClick={handleReset}
                className="h-control-h"
              >
                <RotateCcw className="h-4 w-4 mr-1.5" />
                초기화
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 필터가 없어도 기본 영역 확보 */}
      {!isCollapsed && !hasFilters && (
        <div className="ssoo-settings-subtle-surface flex min-h-[52px] items-center px-4 py-2">
          <span className="text-sm text-muted-foreground">검색 조건이 없습니다</span>
        </div>
      )}
    </div>
  );
}
