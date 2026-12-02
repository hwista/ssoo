import * as React from 'react';

import { cn } from './cn';

const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<'select'> & { variant?: 'default' | 'gridCell' }>(
  ({ className, variant = 'default', ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex w-full rounded-md border border-input bg-transparent px-3 py-1 text-body-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'default' && 'h-control-h',
        variant === 'gridCell' && 'h-10 md:h-8 min-w-16 px-1 text-body-xs',
        className,
      )}
      {...props}
    />
  ),
);
NativeSelect.displayName = 'NativeSelect';

export { NativeSelect };
