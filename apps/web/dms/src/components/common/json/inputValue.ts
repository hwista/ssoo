export function resolveJsonInputValue(inputValue: string, originalValue: unknown): string | number {
  if (
    typeof originalValue === 'number'
    && Number.isFinite(originalValue)
    && inputValue === String(originalValue)
  ) {
    return originalValue;
  }
  return inputValue;
}
