import * as React from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-workspace-page';
import {Button,Input,Table,TableHeader,TableHead,TableRow,TableBody,TableCell} from '../../../packages/web-ui/src';
const rows=[{id:'target-1',name:'동일 업무 대상',detail:'펼침 상태 보존'}];
function Fixture(){
 const [permission,setPermission]=React.useState(false),[revision,setRevision]=React.useState(0),[action,setAction]=React.useState('');
 const columns=React.useMemo(()=>[
  {accessorKey:'name',header:'대상',size:240},
  {accessorKey:'detail',header:'보조 정보',size:240},
  {id:'action',header:'업무 종류',size:140,defaultPinned:null,accessorFn:()=> '업무 데이터'},
  {id:'actions',header:'작업',size:200,cell:()=> <Button size="gridAction" disabled={!permission} onClick={()=>setAction(`처리:${revision}`)}>대상 수정</Button>},
 ],[permission,revision]);
 return <main className="space-y-4 p-4"><h1>동적 권한과 빈 표 검증</h1>
 <Button onClick={()=>setPermission(p=>!p)}>권한 전환</Button><Button onClick={()=>setRevision(r=>r+1)}>처리 갱신</Button><output data-action>{action}</output>
 <Input aria-label="외부 입력 유지" defaultValue="초안"/>
 <SsooDataGrid gridId="qa-live-context" preferenceScope="qa-live" columns={columns} data={rows} getRowId={r=>r.id} heightMode="content" mobileSummaryColumns={['name','actions']} />
 <Table style={{minWidth:1600}} data-empty-table><TableHeader><TableRow><TableHead>대상</TableHead><TableHead>금액</TableHead><TableHead>기간</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell layout="empty" colSpan={3} className="text-center"><span>청구계획이 없습니다. 청구계획을 추가하거나 자동 분할을 적용하세요.</span><Button size="gridAction" onClick={()=>setAction('빈 표 작업')}>청구계획 추가</Button></TableCell></TableRow></TableBody></Table>
 </main>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
