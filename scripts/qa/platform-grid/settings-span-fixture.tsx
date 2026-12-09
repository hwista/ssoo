import * as React from '../../../apps/web/admin/node_modules/react';
import { createRoot } from '../../../apps/web/admin/node_modules/react-dom/client';
import { SsooSettingsFields, SsooField } from '../../../packages/web-shell/src/settings-fields';
import { SsooFormRegion } from '../../../packages/web-shell/src/form-grid';
import { Input } from '../../../packages/web-ui/src/input';
import { Textarea } from '../../../packages/web-ui/src/textarea';

function ProvenanceItem({ label, value }: { label: string; value: string }) {
  return <div className="flex min-w-0 items-start gap-3 rounded-md border bg-muted/40 px-4 py-3 text-sm"><span className="mt-0.5 text-muted-foreground" /><span className="min-w-0 break-words"><span className="block text-xs text-muted-foreground">{label}</span><span className="mt-1 block font-medium text-foreground">{value}</span></span></div>;
}
// Local BMS ProvenanceItem markup retained; icon omitted because it does not own grid geometry.
// Actual shared components; values are isolated fixture data, not a live BMS record.
function Fixture() {
  const [memo, setMemo] = React.useState('긴 운영 메모입니다. 설정의 입력 폭과 행 정렬을 함께 확인합니다.');
  return <main className="space-y-6 p-4">
    <h1>설정 필드 전체 열 검증</h1>
    <section data-case="regions" className="space-y-3">
      <h2>운영 기준과 출처</h2>
      <SsooSettingsFields>
        <SsooField label="정체 판정 시간(분)"><Input type="number" defaultValue={30} /></SsooField>
        <SsooField label="attempt 보존 기간(일)"><Input type="number" defaultValue={90} /></SsooField>
        <SsooFormRegion><SsooField label="운영 메모"><Textarea rows={3} value={memo} onChange={event => setMemo(event.target.value)} /></SsooField></SsooFormRegion>
        <SsooFormRegion><ProvenanceItem label="저장소" value="database" /></SsooFormRegion>
        <SsooFormRegion><ProvenanceItem label="마지막 변경" value="2026년 12월 7일 · 격리 검증" /></SsooFormRegion>
      </SsooSettingsFields>
    </section>
    <section data-case="short" className="space-y-3">
      <h2>짧은 설정</h2>
      <SsooSettingsFields size="short">
        <SsooField label="재시도 횟수"><Input type="number" defaultValue={3} /></SsooField>
        <SsooField label="대기 시간"><Input type="number" defaultValue={5} /></SsooField>
      </SsooSettingsFields>
    </section>
  </main>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);
