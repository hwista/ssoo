/** Compatibility for callers/bookmarks created before the BMS product rename.
 * Business names, user text, record IDs and document paths are never rewritten.
 */
const identityFields = new Set([
  'app', 'application', 'applicationCode', 'service', 'serviceCode', 'sourceApp', 'sourceAppCode',
  'domainCode', 'objectType', 'targetObjectType', 'scopeKey', 'permissionCode', 'roleCode',
  'menuCode', 'ownerApp', 'taskKey', 'templateKey', 'quoteTemplateKey', 'contractTemplateKey',
  'permissionCodes', 'roleCodes', 'applicationCodes', 'serviceCodes', 'menuCodes',
]);
const settingsKeys: Record<string, string> = {
  crmContractApprovalRoute: 'bmsContractApprovalRoute',
  crmContractExportPolicy: 'bmsContractExportPolicy',
};
export function normalizeLegacyBmsIdentity(value: string): string {
  const objectScope = /^(object:)([^:]+):([^:]+):([\s\S]*)$/.exec(value);
  if (objectScope) {
    // The final component is a business ID, including existing crm-ct-* IDs.
    return `${objectScope[1]}${normalizeLegacyBmsIdentity(objectScope[2])}:${normalizeLegacyBmsIdentity(objectScope[3])}:${objectScope[4]}`;
  }
  return value.replace(/(^|[:./_-])crm(?=[:./_-]|$)/g, '$1bms')
    .replace(/(^|[:./_-])CRM(?=[:./_-]|$)/g, '$1BMS');
}
export function normalizeLegacyBmsInput(value: unknown, fieldName = ''): unknown {
  if (typeof value === 'string') return identityFields.has(fieldName) ? normalizeLegacyBmsIdentity(value) : value;
  if (Array.isArray(value)) return value.map(item => normalizeLegacyBmsInput(item, fieldName));
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    settingsKeys[key] ?? key, normalizeLegacyBmsInput(item, key),
  ]));
}
export function normalizeLegacyBmsRequestUrl(rawUrl: string): string {
  const url = new URL(rawUrl, 'http://compatibility.invalid');
  // Only route segments representing an application/settings owner are aliases.
  url.pathname = url.pathname.replace(/^\/api\/crm(?=\/|$)/, '/api/bms')
    .replace(/^(\/api\/(?:access\/applications|navigation)\/)crm(?=\/|$)/, '$1bms')
    .replace(/^\/api\/dms\/crm-(contract|quote)-lifecycle(?=\/|$)/, '/api/dms/bms-$1-lifecycle')
    .replace(/^(\/api\/projects\/[^/]+\/contracts\/)crm-handoff-snapshot(?=\/|$)/, '$1bms-handoff-snapshot');
  const entries = [...url.searchParams];
  const normalized = entries.map(([key, value]): [string, string] => [key, identityFields.has(key) ? normalizeLegacyBmsIdentity(value) : value]);
  if (normalized.some(([, value], index) => value !== entries[index][1])) {
    url.search = new URLSearchParams(normalized).toString();
  }
  return url.pathname + url.search;
}
