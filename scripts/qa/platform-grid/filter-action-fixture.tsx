import * as React from '../../../apps/web/admin/node_modules/react';
import { createRoot } from '../../../apps/web/admin/node_modules/react-dom/client';
import { SsooWorkspaceFilters, SsooWorkspaceFilterField } from '../../../packages/web-shell/src/workspace-filters';
import { Button } from '../../../packages/web-ui/src/button';
import { Input } from '../../../packages/web-ui/src/input';
const cases = [
    {
        "id": "direct-plain",
        "placement": "direct",
        "state": "plain"
    },
    {
        "id": "direct-hint",
        "placement": "direct",
        "state": "hint"
    },
    {
        "id": "direct-error",
        "placement": "direct",
        "state": "error"
    },
    {
        "id": "direct-pending",
        "placement": "direct",
        "state": "pending"
    },
    {
        "id": "slot-plain",
        "placement": "slot",
        "state": "plain"
    },
    {
        "id": "slot-hint",
        "placement": "slot",
        "state": "hint"
    },
    {
        "id": "slot-error",
        "placement": "slot",
        "state": "error"
    },
    {
        "id": "slot-pending",
        "placement": "slot",
        "state": "pending"
    },
    {
        "id": "fragment-plain",
        "placement": "fragment",
        "state": "plain"
    },
    {
        "id": "fragment-hint",
        "placement": "fragment",
        "state": "hint"
    },
    {
        "id": "fragment-error",
        "placement": "fragment",
        "state": "error"
    },
    {
        "id": "fragment-pending",
        "placement": "fragment",
        "state": "pending"
    },
    {
        "id": "direct-long-label",
        "placement": "direct",
        "state": "plain",
        "longLabel": true
    },
    {
        "id": "slot-wrap",
        "placement": "slot",
        "state": "hint",
        "wrap": true
    },
    {
        "id": "fragment-narrow",
        "placement": "fragment",
        "state": "hint",
        "narrow": true
    },
    {
        "id": "slot-wide-date",
        "placement": "slot",
        "state": "plain",
        "wideDate": true
    }
];
type ClickObservation = {
    tag: string;
    type: string;
    defaultPrevented: boolean;
};
type SubmitObservation = {
    tag: string;
    type: string;
    prevented: boolean;
    submitter: string | null | undefined;
    formData: [
        string,
        FormDataEntryValue
    ][];
};
function Fixture() {
    const item = cases.find(x => x.id === new URLSearchParams(location.search).get('case')) ?? cases[0];
    const [value, setValue] = React.useState('원값'), [out, setOut] = React.useState<SubmitObservation | null>(null), [clicks, setClicks] = React.useState<ClickObservation[]>([]);
    const pending = item.state === 'pending', hint = item.state === 'hint', error = item.state === 'error', longLabel = 'longLabel' in item && item.longLabel;
    const submit: React.FormEventHandler<HTMLFormElement> = event => { event.preventDefault(); setOut({ tag: event.currentTarget.tagName, type: event.type, prevented: event.defaultPrevented, submitter: (event.nativeEvent as SubmitEvent).submitter?.getAttribute('name'), formData: [...new FormData(event.currentTarget).entries()] }); };
    const button = <Button data-owner-action type="submit" name="queryAction" value="owner" disabled={pending} onClick={event => { const observed = { tag: event.currentTarget.tagName, type: event.type, defaultPrevented: event.defaultPrevented }; setClicks(rows => [...rows, observed]); }}>{'wrap' in item && item.wrap ? '조건을 적용하고 업무 대상 목록 다시 조회' : '조회'}</Button>;
    const actions = <>{button}{'wrap' in item && item.wrap ? <Button type="button" data-reset onClick={() => setValue('')}>검색 조건 초기화 작업</Button> : null}</>;
    const fields = <><input type="hidden" name="ownerOrganizationId" value="91" disabled={pending}/><input type="hidden" name="mode" value="source-compatible"/><SsooWorkspaceFilterField label={longLabel ? '대상 조직과 업무 처리 조건을 함께 확인하는 매우 긴 검색 항목 이름' : '검색 조건'} size={'wideDate' in item && item.wideDate ? 'wide' : 'standard'}><div><Input name="search" data-owner-input value={value} disabled={pending} onChange={e => setValue(e.target.value)}/>{hint ? <p data-hint>선택한 조직에 따라 달라지는 매우 긴 조회 조건의 안내를 확인하고 검색합니다. 입력값은 그대로 보존합니다.</p> : null}{error ? <p data-field-error role="alert">입력한 대상 조건을 확인해 주세요.</p> : null}</div></SsooWorkspaceFilterField>{'wideDate' in item && item.wideDate ? <SsooWorkspaceFilterField label="조회 기간" group size="wide"><div className="flex min-w-0 gap-2"><Input type="date" name="dateStart" aria-label="시작일" defaultValue="2026-12-01"/><Input type="date" name="dateEnd" aria-label="종료일" defaultValue="2026-12-31"/></div></SsooWorkspaceFilterField> : null}</>;
    return <main className="space-y-4 p-4"><h1>필터 작업 정렬 격리 검수</h1><p data-case-id>{item.id}</p><div data-case style={{ width: 'narrow' in item && item.narrow ? 280 : '100%', maxWidth: '100%' }}><SsooWorkspaceFilters label="정렬 조건" action="/business-plan" onSubmit={submit} actions={item.placement === 'slot' ? actions : undefined}>{item.placement === 'fragment' ? <React.Fragment key="nested-owner-actions">{fields}{actions}</React.Fragment> : fields}{item.placement === 'direct' ? button : null}</SsooWorkspaceFilters></div><output data-submit>{JSON.stringify(out)}</output><output data-clicks>{JSON.stringify(clicks)}</output></main>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);
