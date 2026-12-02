"use client";

import * as React from "react";
import { Button, type ButtonProps, cn } from "@ssoo/web-ui";

/** Layout only: the owning program supplies actions, permissions and handlers. */
export function SsooGridActions({ children, primary, ...props }: Omit<React.HTMLAttributes<HTMLDivElement>, 'className' | 'style'> & { primary?: React.ReactNode }) {
  if (primary) return <div {...props} data-ssoo-grid-actions className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
    <div className="min-w-0 shrink-0">{primary}</div>
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">{children}</div>
  </div>;
  return <div {...props} data-ssoo-grid-actions className="grid min-w-0 items-center gap-2 [&>*]:min-w-0 [&>*]:w-full"
    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr))' }}>{children}</div>;
}

export function SsooGridText({ primary, secondary, children, className }: {
  primary?: React.ReactNode; secondary?: React.ReactNode; children?: React.ReactNode; className?: string;
}) {
  return <div data-ssoo-grid-text className={cn("min-w-0 space-y-1", className)}>
    <div className="min-w-0 break-words">{primary ?? children}</div>
    {secondary != null && <div className="min-w-0 break-words text-caption text-muted-foreground">{secondary}</div>}
  </div>;
}

/** Button's asChild keeps native anchors and Next links, including new-tab semantics. */
export const SsooGridLink = React.forwardRef<HTMLButtonElement, Omit<ButtonProps, "size" | "variant"> & { align?: "left" | "center" | "right" }>(
  ({ align = "left", className, ...props }, ref) => (
    <Button {...props} ref={ref} variant="link" size="gridLink" className={cn(
      align === "center" && "justify-center text-center",
      align === "right" && "justify-end text-right",
      className,
    )} />
  ),
);
SsooGridLink.displayName = "SsooGridLink";
