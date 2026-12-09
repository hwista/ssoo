"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ssoo/web-ui";
import { cn } from "../cn";
import { GRID_RHYTHM } from "./rhythm";

export interface SsooDataGridPagination {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  disabled?: boolean;
}

export interface SsooDataGridSecondPanel {
  enabled?: boolean;
  content: React.ReactNode;
  defaultOpen?: boolean;
  height?: number | string;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

export interface SsooDataGridPaginationProps extends SsooDataGridPagination {
  pageSizeOptions?: number[];
  showPageSizeSelect?: boolean;
  showTotal?: boolean;
  className?: string;
}

export function SsooDataGridPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  disabled = false,
  pageSizeOptions = [10, 20, 30, 50, 100],
  showPageSizeSelect = true,
  showTotal = true,
  className,
}: SsooDataGridPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);
  const canGoPrevious = !disabled && page > 1;
  const canGoNext = !disabled && page < totalPages;

  return (
    <div
      className={cn(
        "relative flex flex-wrap items-center justify-between gap-2",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm ssoo-text-primary-70">
        {showPageSizeSelect && onPageSizeChange ? (
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <span>페이지당</span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => onPageSizeChange(Number(value))}
            >
              <SelectTrigger size="gridTool" className="w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span>개</span>
          </div>
        ) : null}

        {showTotal ? (
          <span className="whitespace-nowrap">
            {startItem}-{endItem} / 총 {total.toLocaleString()}개
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onPageChange(1)}
          disabled={!canGoPrevious}
        >
          <ChevronsLeft className="h-4 w-4" />
          <span className="sr-only">첫 페이지</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onPageChange(page - 1)}
          disabled={!canGoPrevious}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">이전 페이지</span>
        </Button>
        <div className="flex items-center gap-1 px-2">
          <span className="text-sm font-medium">{page}</span>
          <span className="text-sm ssoo-text-primary-70">/</span>
          <span className="text-sm ssoo-text-primary-70">{totalPages}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onPageChange(page + 1)}
          disabled={!canGoNext}
        >
          <ChevronRight className="h-4 w-4" />
          <span className="sr-only">다음 페이지</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => onPageChange(totalPages)}
          disabled={!canGoNext}
        >
          <ChevronsRight className="h-4 w-4" />
          <span className="sr-only">마지막 페이지</span>
        </Button>
      </div>
    </div>
  );
}

interface SsooDataGridSecondToggleButtonProps {
  isOpen: boolean;
  onToggle: () => void;
  className?: string;
}

export function SsooDataGridSecondToggleButton({
  isOpen,
  onToggle,
  className,
}: SsooDataGridSecondToggleButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="xsIcon"
      onClick={onToggle}
      className={cn("w-12 transition-all duration-300 ease-in-out", className)}
      aria-label={isOpen ? "보조 그리드 접기" : "보조 그리드 펼치기"}
    >
      {isOpen ? (
        <ChevronDown className="h-4 w-4" />
      ) : (
        <ChevronUp className="h-4 w-4" />
      )}
    </Button>
  );
}

interface SsooDataGridSecondPanelProps {
  isOpen: boolean;
  height: number | string;
  children: React.ReactNode;
}

export function SsooDataGridSecondPanel({
  isOpen,
  height,
  children,
}: SsooDataGridSecondPanelProps) {
  const panelHeight = typeof height === "number" ? `${height}px` : height;

  return (
    <div
      className={cn("overflow-visible", isOpen ? "relative mx-[5px] shrink-0" : "absolute bottom-0 left-[5px] right-[5px] z-10")}
      data-ssoo-data-grid-second-panel
      inert={!isOpen}
      aria-hidden={!isOpen}
      style={{ height: isOpen ? panelHeight : 0, minHeight: isOpen ? GRID_RHYTHM.detailBodyMin : 0 }}
    >
      <div
        className={cn(
          "relative h-full overflow-hidden rounded-lg border border-ssoo-content-border bg-ssoo-content-bg shadow-[0_-4px_16px_rgba(0,0,0,0.15)] transition-all duration-300 ease-in-out",
          isOpen
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <div className="h-full bg-ssoo-content-bg">
          <div className="h-full overflow-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}
