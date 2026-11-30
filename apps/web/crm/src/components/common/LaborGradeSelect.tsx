'use client';

import { NativeSelect } from '@ssoo/web-ui';
import { type CrmCommonCodeOption, withCurrentCodeOption } from '@/lib/crmCommonCodeOptions';

/** 인력등급(labor_grade) 업무 코드 선택. 저장값은 코드값이며, 목록에 없는 기존 값도 그대로 보여 준다. */
export function LaborGradeSelect({
  value,
  options,
  disabled = false,
  onChange,
}: {
  value: string;
  options: CrmCommonCodeOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <NativeSelect aria-label="등급" value={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.value)}>
      <option value="">선택</option>
      {withCurrentCodeOption(options, value).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </NativeSelect>
  );
}
