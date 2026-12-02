/** Preserve timestamp precision when a minute-resolution input was not changed. */
export function editDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const savedDate = (value: string, original?: string | null) =>
  original && editDate(original) === value ? original : value ? new Date(value).toISOString() : null;

/** Date-only controls require YYYY-MM-DD, while unchanged values retain precision. */
export const editCalendarDate = (value?: string | null) => editDate(value).slice(0, 10);
export const savedCalendarDate = (value: string | undefined, original?: string | null) =>
  original && editCalendarDate(original) === value ? original : value || '';
