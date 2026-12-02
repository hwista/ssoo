'use client';

import type { ReactNode } from 'react';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import { Button, type ButtonProps } from '@ssoo/web-ui';

/** Owner supplies a real destination and optional MDI navigation. Modified clicks stay native. */
export function SsooProgramLink({ href, children, onNavigate, external = false, size = 'pageAction', variant = 'link' }: {
  href: string; children: ReactNode; onNavigate?: () => void; external?: boolean;
  size?: ButtonProps['size']; variant?: ButtonProps['variant'];
}) {
  return <Button asChild variant={variant} size={size}><a href={href} onClick={event => {
    if (onNavigate && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault(); onNavigate();
    }
  }}>{children}{external ? <ArrowUpRight aria-hidden className="h-4 w-4" /> : <ArrowRight aria-hidden className="h-4 w-4" />}</a></Button>;
}
