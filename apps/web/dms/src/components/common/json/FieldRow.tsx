import { SsooField, SsooReadonlyField } from '@ssoo/web-shell';
import type { JsonFieldDescriptor } from './types';
import { resolveJsonInputValue } from './inputValue';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@ssoo/web-ui';

export function JsonFieldRow({
  item,
  id,
  value,
  originalValue,
  errorMessage,
  onChange,
  readOnly = false,
  showDescription = false,
}: {
  item: JsonFieldDescriptor;
  id?: string;
  value: unknown;
  originalValue: unknown;
  errorMessage?: string;
  onChange?: (key: string, value: unknown) => void;
  readOnly?: boolean;
  showDescription?: boolean;
}) {
  const isModified = value !== originalValue;
  const strVal = String(value ?? '');
  const boolVal = Boolean(value);

  const label = <span className="inline-flex items-center gap-2">
    <span className={isModified ? 'h-2 w-2 rounded-full bg-ssoo-primary' : 'h-2 w-2 rounded-full bg-ssoo-content-border'} aria-hidden />
    {item.label}
  </span>;
  const hint = showDescription ? item.description : undefined;
  if (readOnly) {
    const displayValue = item.type === 'checkbox'
      ? (boolVal ? '활성화' : '비활성화')
      : item.type === 'select' ? (item.options?.find(option => option.value === strVal)?.label ?? strVal) : strVal;
    return <SsooReadonlyField id={id} htmlFor={`json-field-${item.key}`} label={label} value={displayValue} hint={hint} error={errorMessage} />;
  }
  return <SsooField id={id} htmlFor={`json-field-${item.key}`} label={label} hint={hint} error={errorMessage}>
    {control => item.type === 'checkbox' ? (
      <span className="flex h-control-h items-center gap-2 rounded-md border border-input px-3">
        <Input {...control} type="checkbox" className="h-4 w-4" checked={boolVal}
          aria-label={item.label} onChange={event => onChange?.(item.key, event.target.checked)} />
        <span>{boolVal ? '활성화' : '비활성화'}</span>
      </span>
    ) : item.type === 'select' ? (
      <NativeSelect {...control} value={strVal} onChange={event => onChange?.(item.key, resolveJsonInputValue(event.target.value, originalValue))}>
        {(item.options ?? []).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </NativeSelect>
    ) : (
      <Input {...control} type={item.type} value={strVal}
        onChange={event => onChange?.(item.key, resolveJsonInputValue(event.target.value, originalValue))} placeholder={item.placeholder} />
    )}
  </SsooField>;
}
