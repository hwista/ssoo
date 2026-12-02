import type { ApplicationMenuItem, NavigationAccess } from '@ssoo/types/common';

export function normalizeNavigationAccess(value?: string | null): NavigationAccess {
  return value === 'full' || value === 'read' ? value : 'none';
}

export function resolveNavigationAccess(options: {
  defaultAccess: string; requiredPermission: string | null; permissions: ReadonlySet<string>;
  systemOverride: boolean; role?: { accessType: string; baselineAccessType: string; isActive: boolean };
  additionalRoles?: { accessType: string; isActive: boolean }[];
  exception?: { accessType: string; overrideType: string };
}): NavigationAccess {
  if (options.requiredPermission) {
    return options.systemOverride || options.permissions.has(options.requiredPermission) ? 'full' : 'none';
  }
  let baseline = options.role ? options.role.isActive ? options.role.accessType : options.role.baselineAccessType : options.defaultAccess;
  const additional = options.additionalRoles?.filter(role => role.isActive) ?? [];
  if (additional.some(role => role.accessType === 'none')) baseline = 'none';
  else if (additional.some(role => role.accessType === 'full')) baseline = 'full';
  else if (baseline === 'none' && additional.some(role => role.accessType === 'read')) baseline = 'read';
  if (options.exception) return options.exception.overrideType === 'revoke' ? 'none' : normalizeNavigationAccess(options.exception.accessType);
  return normalizeNavigationAccess(baseline);
}

/** Missing/cyclic parents fail closed. An allowed descendant may expose its group, never its denied link. */
export function accessibleNavigationTree(items: ApplicationMenuItem[]): ApplicationMenuItem[] {
  const byId = new Map(items.map(item => [item.menuId, item]));
  const included = new Set<string>();
  for (const item of items) {
    if (item.accessType === 'none' || !item.isVisible || (item.isEnabled === false && Boolean(item.menuPath))) continue;
    const path: ApplicationMenuItem[] = [];
    const visited = new Set<string>();
    let current: ApplicationMenuItem | undefined = item;
    let valid = true;
    while (current) {
      if (visited.has(current.menuId) || current.application !== item.application || !current.isVisible || (current.isEnabled === false && (current !== item || Boolean(current.menuPath)))) { valid = false; break; }
      visited.add(current.menuId); path.push(current);
      const parentId: string | null = current.parentMenuId ?? null;
      current = parentId ? byId.get(parentId) : undefined;
      if (parentId && !current) { valid = false; break; }
    }
    if (valid) for (const ancestor of path) included.add(ancestor.menuId);
  }
  const nodes = new Map(items.filter(item => included.has(item.menuId)).map(item => [item.menuId, {
    ...item, menuPath: item.accessType === 'none' ? null : item.menuPath, children: [] as ApplicationMenuItem[],
  }]));
  const roots: ApplicationMenuItem[] = [];
  for (const node of nodes.values()) {
    if (node.parentMenuId) nodes.get(node.parentMenuId)?.children.push(node);
    else roots.push(node);
  }
  const sort = (list: ApplicationMenuItem[]) => { list.sort((a, b) => a.sortOrder - b.sortOrder || a.menuId.localeCompare(b.menuId)); list.forEach(item => sort(item.children)); };
  sort(roots);
  return roots;
}

export function flattenNavigation(items: ApplicationMenuItem[]): ApplicationMenuItem[] {
  return items.flatMap(item => [item, ...flattenNavigation(item.children)]);
}
