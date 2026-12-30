'use client';

import { NativeSelect } from '@ssoo/web-ui';
import { type BmsCommonCodeOption, withCurrentCodeOption } from '@/hooks/queries/useCommonCodes';

/**
 * 인력등급(labor_grade) 업무 코드 선택. 영업기회·계약 라인 표의 셀 컨트롤(`gridCell`)로 쓴다.
 * 저장값은 코드값이며, 목록에 없는 기존 값(이전 자유 입력 등급)도 그대로 보여 준다.
 */
export function LaborGradeSelect({
  value,
  options,
  disabled = false,
  onChange,
}: {
  value: string;
  options: BmsCommonCodeOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <NativeSelect variant="gridCell" aria-label="등급" value={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.value)}>
      <option value="">선택</option>
      {withCurrentCodeOption(options, value).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </NativeSelect>
  );
}
