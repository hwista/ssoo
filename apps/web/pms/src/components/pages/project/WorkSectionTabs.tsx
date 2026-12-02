'use client';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { findProjectProgram, getProjectProgram } from '@/lib/project-programs';
import { Button } from '@/components/ui/button';
import { SsooProgramLink, SsooViewTabs } from '@ssoo/web-shell';

export function WorkSectionTabs<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: ReadonlyArray<{ value: T; label: string }>; onChange: (value: T) => void;
}) {
  const tab = useCurrentTab();
  const current = getProjectProgram(tab?.path);
  const openWork = useProjectWorkNavigation();
  if (!current) return <SsooViewTabs ariaLabel={label} activeItemId={value}
    items={options.map(option => ({ id: option.value, label: option.label }))}
    onItemSelect={item => onChange(item.id as T)} />;
  const entries = options.map(option => ({ option, destination: findProjectProgram(current.work, option.value) }));
  const local = entries.filter(entry => !entry.destination || entry.destination.key === current.key);
  const linked = entries.filter(entry => entry.destination && entry.destination.key !== current.key);
  return <div className="flex flex-wrap items-center gap-2">
    {local.length > 1 ? <SsooViewTabs ariaLabel={label} activeItemId={value}
      items={local.map(({ option }) => ({ id: option.value, label: option.label }))}
      onItemSelect={item => onChange(item.id as T)} /> : local.map(({ option, destination }) => <Button key={option.value} size="sm"
        variant={value === option.value ? 'secondary' : 'outline'} aria-current={value === option.value ? 'page' : undefined}
        onClick={() => onChange(option.value)}>{destination?.label ?? option.label}</Button>)}
    {linked.length > 0 && <nav aria-label={`${label} 프로그램 이동`} className="flex flex-wrap items-center gap-2">
      {linked.map(({ option, destination }) => {
        if (!destination) return null;
        const query = new URLSearchParams({ program: destination.key, section: option.value, ...(tab?.params?.id ? { projectId: tab.params.id } : {}) });
        return <SsooProgramLink key={option.value} href={`/work?${query}`} size="sm"
          onNavigate={() => openWork(current.work, option.value)}>{destination.label}{option.value !== destination.section ? ` · ${option.label}` : ''}</SsooProgramLink>;
      })}
    </nav>}
  </div>;
}
