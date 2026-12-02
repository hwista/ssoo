import * as React from 'react';

import { cn } from './cn';

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement> & { density?: 'compact' | 'comfortable' }>(
  ({ className, density = 'comfortable', style, ...props }, ref) => (
    <div className="relative w-full overflow-auto" style={{ containerType: 'inline-size' }}>
      <table ref={ref} data-ssoo-table-density={density} style={{ '--ssoo-table-py': density === 'compact' ? '4px' : '8px', ...style } as React.CSSProperties} className={cn('w-full caption-bottom text-body-xs', className)} {...props} />
    </div>
  ),
);
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn('[&_tr]:border-b', className)} {...props} />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
));
TableBody.displayName = 'TableBody';

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn('border-t bg-muted/50 text-label-md [&>tr]:last:border-b-0', className)}
    {...props}
  />
));
TableFooter.displayName = 'TableFooter';

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn(
        'border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted',
        className,
      )}
      {...props}
    />
  ),
);
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, align, style, ...props }, ref) => (
  <th
    ref={ref}
    style={{ textAlign: align === 'char' ? undefined : align, ...style }}
    className={cn(
      'h-10 px-3 text-left align-middle break-keep text-label-sm text-muted-foreground',
      className,
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement> & { layout?: 'default' | 'control' | 'empty' }
>(({ className, layout = 'default', children, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      'px-3 align-middle',
      layout === 'default' && 'py-[var(--ssoo-table-py,8px)]',
      layout === 'control' && 'py-1',
      layout === 'empty' && 'py-6',
      className,
    )}
    {...props}
  >
    {layout === 'empty' ? <div data-ssoo-table-empty className="sticky left-3 max-w-full whitespace-normal break-words" style={{ width: 'calc(100cqw - 24px)' }}>{children}</div> : children}
  </td>
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption ref={ref} className={cn('mt-4 text-caption text-muted-foreground', className)} {...props} />
));
TableCaption.displayName = 'TableCaption';

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};
