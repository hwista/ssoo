/** Product rename adapter. Retains old entries for rollback and keeps each user scope intact. */
function renameTabId(value: unknown): unknown {
  return typeof value === 'string' ? value.replace(/^crm-/, 'bms-') : value;
}
function renameTab(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const tab = value as Record<string, unknown>;
  const titles: Record<string, string> = { 'CRM 시스템 설정': 'BMS 시스템 설정', 'CRM 역할·권한': 'BMS 역할·권한', 'CRM 업무 코드': 'BMS 업무 코드' };
  return { ...tab, id: renameTabId(tab.id), title: typeof tab.title === 'string' ? titles[tab.title] ?? tab.title : tab.title };
}
export function migrateBmsBrowserIdentity(session: Storage, preferences?: Storage): void {
  if (!session.getItem('bms-mdi-tabs')) {
    const legacy = session.getItem('crm-mdi-tabs');
    if (legacy) {
      const persisted: unknown = JSON.parse(legacy);
      if (persisted && typeof persisted === 'object' && !Array.isArray(persisted)) {
        const envelope = persisted as { state?: Record<string, unknown> };
        if (envelope.state && Array.isArray(envelope.state.tabs)) {
          const state = envelope.state;
          const tabs = envelope.state.tabs;
          session.setItem('bms-mdi-tabs', JSON.stringify({ ...envelope, state: {
            ...state, tabs: (tabs as unknown[]).map(renameTab), activeTabId: renameTabId(state.activeTabId),
            recentlyClosedTabs: Array.isArray(state.recentlyClosedTabs) ? state.recentlyClosedTabs.map(renameTab) : state.recentlyClosedTabs,
          } }));
        }
      }
    }
  }
  if (!preferences) return;
  const keys = Array.from({ length: preferences.length }, (_, index) => preferences.key(index));
  for (const key of keys) {
    if (!key?.startsWith('ssoo:grid:v1:')) continue;
    const parts = key.split(':');
    if (parts.length !== 5) continue;
    const gridId = decodeURIComponent(parts[4]);
    if (!/^crm[.-]/.test(gridId)) continue;
    parts[4] = encodeURIComponent(gridId.replace(/^crm/, 'bms'));
    const destination = parts.join(':');
    const value = preferences.getItem(key);
    if (value !== null && preferences.getItem(destination) === null) preferences.setItem(destination, value);
  }
}
export function getBmsSessionStorage(): Storage {
  // Storage restrictions must not prevent the existing store from handling hydration.
  try { migrateBmsBrowserIdentity(sessionStorage, localStorage); } catch { /* keep legacy data untouched */ }
  return sessionStorage;
}
