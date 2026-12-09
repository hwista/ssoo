'use client';

import type { ComponentProps } from 'react';
import { SsooDataWorkspaceFilterBar, type SsooDataWorkspaceFilterField, type SsooDataWorkspaceFilterValues } from '@ssoo/web-shell';

export type FilterField = SsooDataWorkspaceFilterField;
export type TextFilterField = Extract<FilterField, { type: 'text' }>;
export type SelectFilterField = Extract<FilterField, { type: 'select' }>;
export type DateFilterField = Extract<FilterField, { type: 'date' | 'dateRange' }>;
export type FilterValues = SsooDataWorkspaceFilterValues;
export type FilterBarProps = ComponentProps<typeof SsooDataWorkspaceFilterBar>;

/** PMS owns filter values and query timing; shared UI owns field geometry. */
export function FilterBar(props: FilterBarProps) {
  return <SsooDataWorkspaceFilterBar {...props} />;
}
