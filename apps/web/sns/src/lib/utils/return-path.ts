/** Accept only SNS destinations; nested return context remains owned by its destination. */
export function getSnsReturnPath(value: string | undefined | null, fallback: string): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\x00-\x1f]/.test(value)) return fallback;
  const path = value.split(/[?#]/)[0];
  return /^\/(?:board(?:\/\d+)?|search|ssoo\/search|bookmarks|__user\/profile\/(?:me|\d+))?$/.test(path) ? value : fallback;
}
