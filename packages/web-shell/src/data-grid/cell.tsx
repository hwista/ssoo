import type { SsooGridCellContext, SsooGridColumnDef } from './types';

/** A column cell is a render callback. Its function identity is not a React component key. */
export function SsooGridCellContent<TData, TValue>({ render, context }: {
  render: NonNullable<SsooGridColumnDef<TData, TValue>['cell']>;
  context: SsooGridCellContext<TData, TValue>;
}) {
  return render(context);
}
