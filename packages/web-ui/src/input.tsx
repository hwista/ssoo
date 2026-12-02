import * as React from 'react';

import { cn } from './cn';

export interface InputProps extends React.ComponentProps<'input'> {
  variant?: 'default' | 'filePicker' | 'gridCell';
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = 'default', ...props }, ref) => (
    <input
      type={type}
      className={cn(
        type === 'radio' || type === 'checkbox'
          ? 'block h-4 w-4 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50'
          : variant === 'filePicker'
          ? 'block w-full text-caption text-ssoo-primary file:mr-2 file:rounded-md file:border file:border-ssoo-content-border file:bg-card file:px-2 file:py-1 file:text-label-sm file:text-ssoo-primary focus-visible:outline-none focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50'
          : 'flex w-full rounded-md border border-input bg-transparent px-3 py-1 text-body-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-label-sm file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'default' && type !== 'radio' && type !== 'checkbox' && 'h-control-h',
        variant === 'gridCell' && type !== 'radio' && type !== 'checkbox' && 'h-10 md:h-8 min-w-16 px-1 text-body-xs',
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export { Input };
