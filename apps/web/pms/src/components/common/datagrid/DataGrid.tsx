'use client';

import { SsooDataGrid, type SsooDataGridProps } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

export type DataGridProps<TData, TValue = unknown> = SsooDataGridProps<TData, TValue>;

/** PMS supplies identity and business columns; the platform owns grid behavior. */
export function DataGrid<TData, TValue = unknown>(props: DataGridProps<TData, TValue>) {
  const userId = useAuthStore((state) => state.user?.userId);
  return <SsooDataGrid {...props} preferenceScope={props.preferenceScope ?? (userId ? String(userId) : undefined)} />;
}

export type { SsooDataGridColumnDef as ColumnDef } from '@ssoo/web-shell';
