import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from './cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-label-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-ssoo-primary text-primary-foreground shadow hover:bg-ssoo-primary-hover',
        secondary: 'bg-ssoo-secondary text-primary-foreground shadow-sm hover:bg-ssoo-primary',
        outline:
          'border border-ssoo-content-border bg-card text-ssoo-primary shadow-sm hover:bg-ssoo-sitemap-bg',
        destructive: 'bg-ls-red text-primary-foreground shadow-sm hover:bg-ls-red-hover',
        ghost: 'text-ssoo-primary hover:bg-ssoo-content-bg',
        dangerGhost: 'text-destructive hover:bg-destructive/10',
        link: 'text-ssoo-sitemap-title underline-offset-4 hover:underline',
        plain: '',
      },
      size: {
        default: 'h-control-h px-4 py-2',
        xs: 'h-7 min-w-7 px-2 text-xs font-normal leading-4 [&_svg]:size-3.5',
        xsIcon: 'h-7 min-w-7 px-1 text-xs font-normal leading-4 [&_svg]:size-3.5',
        sm: 'h-control-h-sm px-3 text-caption',
        pageAction: 'h-control-h gap-1.5 px-3 text-action-md [&_svg]:size-4',
        gridIcon: 'h-10 w-10 md:h-8 md:w-8 shrink-0 p-0',
        gridTool: 'h-control-h gap-2 px-3 py-0 text-action-md',
        gridAction: 'min-h-10 md:min-h-8 max-w-full gap-2 px-3 py-1 whitespace-normal break-keep [overflow-wrap:anywhere] text-action-md leading-5',
        gridLink: 'min-w-0 [overflow-wrap:anywhere] min-h-10 md:min-h-8 max-w-full justify-start px-0 py-1 whitespace-normal break-words text-left text-action-md leading-5',
        authIcon: 'h-11 w-11',
        lg: 'h-control-h-lg px-6 text-control-lg',
        icon: 'h-control-h w-control-h',
        plain: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
