import * as React from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-grid/grid';
import {Button} from '../../../packages/web-ui/src/button';
import {Input} from '../../../packages/web-ui/src/input';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '../../../packages/web-ui/src/dialog';
import {excludeGridDecorativeScrollersFromTabOrder} from '../../../packages/web-shell/src/data-grid/keyboard';
const decorativeRegression = new URLSearchParams(location.search).get('regression') === 'decorative-scroll';
if (decorativeRegression) Object.assign(window, {__gridDecorativeHelper: excludeGridDecorativeScrollersFromTabOrder});
function Fixture(){
 const [modal,setModal]=React.useState(false),[long,setLong]=React.useState(false),[selected,setSelected]=React.useState(''),[rowOpen,setRowOpen]=React.useState(0),[multi,setMulti]=React.useState(false);
 const [generation,setGeneration]=React.useState(0),[wide,setWide]=React.useState(false);
 const rows=React.useMemo(()=>Array.from({length:long?40:3},(_,i)=>({id:'R'+(i+1),name:'대상 '+(i+1),memo:'세부 메모 '+(i+1)})),[long]);
 const body=<><Button data-before type="button">목록 앞</Button><div style={{height:440,width:'100%'}}><SsooDataGrid key={`${generation}:${wide}`} gridId={modal?'qa-focus-dialog':'qa-focus-page'} getRowId={r=>r.id} data={rows} heightMode="fill" enableColumnTools={false} enableSorting={false} enableClientPagination={false} enableRowSelection={multi} onRowClick={()=>setRowOpen(n=>n+1)} mobileRowAction={false} mobileSummaryColumns={['name','actions']} columns={[
 {accessorKey:'name',header:'대상',flex:wide?0:1,size:wide?900:undefined,minSize:wide?900:undefined,maxSize:wide?1200:undefined},
 {id:'actions',header:'작업',cell:({row})=><div className="flex flex-wrap gap-2"><Button size="gridAction" aria-label={`${row.original.id} 선택`} onClick={()=>setSelected(row.original.id)}>선택</Button><Button size="gridAction" aria-label={`${row.original.id} 보조`} onClick={()=>setSelected(row.original.id+' 보조')}>보조</Button><Button size="gridAction" disabled aria-label={`${row.original.id} 잠금`}>잠금</Button></div>},
 {accessorKey:'memo',header:'메모',size:wide?900:undefined,minSize:wide?900:undefined,maxSize:wide?1200:undefined,cell:({row})=><Input aria-label={`${row.original.id} 메모`} defaultValue={row.original.memo}/>}
 ]}/></div><Button data-after type="button">목록 뒤</Button></>;
 return <Dialog open={modal} onOpenChange={setModal}><main className="space-y-4 p-4"><h1>공용 그리드 검증</h1><div className="flex gap-2"><DialogTrigger asChild><Button>팝업 열기</Button></DialogTrigger><Button onClick={()=>setLong(v=>!v)}>긴 목록 전환</Button><Button onClick={()=>setMulti(v=>!v)}>행 선택 전환</Button></div><>{decorativeRegression?<><Button onClick={()=>setGeneration(v=>v+1)}>그리드 재마운트</Button><Button onClick={()=>setWide(v=>!v)}>가로 스크롤 전환</Button><output data-generation>{generation}</output></>:null}</><output data-selected>{selected}</output><output data-open-count>{rowOpen}</output>{!modal?body:null}<DialogContent className="max-h-[95vh] overflow-auto"><DialogTitle>카드 초점 팝업</DialogTitle><DialogDescription>격리된 소스 검증</DialogDescription>{body}</DialogContent></main></Dialog>;
}
createRoot(document.getElementById('root')!).render(decorativeRegression?<React.StrictMode><Fixture/></React.StrictMode>:<Fixture/>);
