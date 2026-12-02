import * as React from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-workspace-page';
import {SsooGridActions} from '../../../packages/web-shell/src/data-grid/presentation';
import {Button} from '../../../packages/web-ui/src/button';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '../../../packages/web-ui/src/dialog';
const initial=Array.from({length:35},(_,i)=>({id:`R${i+1}`,name:i===0?"fx1106-boundary@example.invalid-with-a-long-unbroken-token":`대상 ${i+1}`,amount:35-i,revision:1}));
function Fixture(){
 const [plain,setPlain]=React.useState(false);
 const [modal,setModal]=React.useState(false);
 const [controlled,setControlled]=React.useState(false);
 const [sorting,setSorting]=React.useState([{id:'amount',desc:false}]);
 const [sortCalls,setSortCalls]=React.useState(0);
 const [typed,setTyped]=React.useState(false);
 const [rows,setRows]=React.useState(initial);
 const [selected,setSelected]=React.useState<typeof rows>([]);
 const [server,setServer]=React.useState(false);
 const [page,setPage]=React.useState(1);
 const [user,setUser]=React.useState('qa-a');
 const [error,setError]=React.useState(false);
 const [constrained,setConstrained]=React.useState(false);
 const [action,setAction]=React.useState({count:0,label:''});
 return <main className="space-y-4 p-6"><h1>공용 그리드 검증</h1><div className="flex flex-wrap gap-2">
 <Button onClick={()=>setRows([...rows].reverse())}>순서 뒤집기</Button>
 <Button onClick={()=>setRows(rows.map(row=>({...row,revision:row.revision+1})))}>데이터 갱신</Button>
 <Button onClick={()=>{setServer(!server);setPage(1);}}>서버 모드 전환</Button>
 <Button onClick={()=>setUser(user==='qa-a'?'qa-b':'qa-a')}>사용자 전환</Button>
 <Button onClick={()=>setError(true)}>오류 재현</Button>
 <Button aria-pressed={constrained} onClick={()=>setConstrained(!constrained)}>제한된 공간</Button>
 <Button onClick={()=>setRows(initial.slice(0,1))}>한 건 조회</Button>
 <Button onClick={()=>setRows(initial.slice(0,4))}>네 건 조회</Button>
 <Button onClick={()=>setRows([])}>빈 목록 조회</Button>
 <Button onClick={()=>setRows(initial)}>전체 조회</Button>
 <Button onClick={()=>setTyped(!typed)}>자료형 검증 전환</Button>
 <Button onClick={()=>{setControlled(true);setServer(true);}}>서버 정렬 계약</Button>
 <Button onClick={()=>setModal(true)}>모달 목록 검증</Button><Button onClick={()=>setPlain(true)}>기본 텍스트 검증</Button>
 </div><p data-action>{action.count}:{action.label}</p><p data-sort-calls>{sortCalls}</p><p data-selected>{selected.map(row=>`${row.id}:${row.revision}`).join(',') || '선택 없음'}</p>
 <div data-grid-parent data-constrained={constrained} style={constrained ? {height:350,maxWidth:700,width:"100%"} : undefined}>
 <SsooDataGrid sorting={controlled?sorting:undefined} onSortingChange={controlled?value=>{setSortCalls(n=>n+1);setSorting(value);}:undefined} secondGrid={typed?{enabled:true,content:<Button>보조 작업</Button>}:undefined} gridId="qa-fixture" preferenceScope={user} getRowId={row=>row.id} enableRowSelection enableClientPagination={!server} pagination={server?{page,pageSize:10,total:35,onPageChange:setPage}:undefined} data={server?rows.slice((page-1)*10,page*10):rows} columns={[{accessorKey:'name',header:'대상',size:200,cell:plain?undefined:({row})=><span>{row.original.name}</span>},{accessorKey:'amount',header:'금액',size:200,dataType:'number'},{accessorKey:'revision',header:'변경 차수',size:200},...(typed ? [{id:'status',header:'상태',accessorFn:(row:typeof initial[number])=>Number(row.id.slice(1))%2?'active':'inactive',filterValues:[{label:'활성',value:'active'},{label:'비활성',value:'inactive'}],size:120},{id:'date',header:'일시',accessorFn:(row:typeof initial[number])=>row.id==='R1'?'2026-11-12T09:30:00+09:00':row.id==='R4'?'invalid':'2026-11-12T00:00:00Z',dataType:'dateString' as const,size:220},{id:'locked',header:'잠금 열',accessorFn:()=>2026,cell:()=> <div style={{textAlign:'left'}}>2026</div>,size:120,minSize:120,maxSize:140,enableResizing:false}] : []),{id:'actions',header:'작업',cell:({row})=><SsooGridActions><Button size="gridAction" onClick={()=>setAction(old=>({count:old.count+1,label:row.original.id}))}>상세 보기</Button><Button size="gridAction" onClick={()=>setAction(old=>({count:old.count+1,label:`edit:${row.original.id}`}))}>편집</Button></SsooGridActions>}]} enableColumnFilters onSelectionChange={setSelected} mobileSummaryColumns={['name','actions']} exportOptions={{fileName:'qa-grid',columns:[{id:'name',label:'대상'},{id:'amount',label:'금액'}],scopes:['page','filtered','selected']}} error={error?'검증용 조회 실패':undefined} onRetry={()=>setError(false)} fitViewport />
 </div>
 <Dialog open={modal} onOpenChange={setModal}><DialogContent className="max-h-[85vh] overflow-auto"><DialogTitle>모달 목록</DialogTitle><DialogDescription>상태 필터 검증</DialogDescription><SsooDataGrid gridId="qa-modal" data={[{id:'A',state:'active'},{id:'B',state:'inactive'}]} getRowId={row=>row.id} columns={[{accessorKey:'id',header:'대상',flex:1},{accessorKey:'state',header:'상태',filterValues:[{label:'활성',value:'active'},{label:'비활성',value:'inactive'}]}]} enableColumnFilters heightMode="content" mobileSummaryColumns={['id','state']}/></DialogContent></Dialog>
 </main>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
