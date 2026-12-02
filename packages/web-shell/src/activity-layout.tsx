import type { ReactNode } from 'react';

/** Activity content keeps its usable width before optional context rails appear. */
export function SsooActivityLayout({ children, identity, context }: {
  children: ReactNode;
  identity?: ReactNode;
  context?: ReactNode;
}) {
  return <div data-ssoo-activity-layout>
    <div data-ssoo-activity-columns>
      {identity ? <aside data-ssoo-activity-identity>{identity}</aside> : null}
      <div data-ssoo-activity-main>{children}</div>
      {context ? <aside data-ssoo-activity-context>{context}</aside> : null}
    </div>
  </div>;
}
