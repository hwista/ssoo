// Real Grid/Text/Actions under the DMS-style overflow-x-auto owner. No fixed row height.
import React,{useState} from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {Button,Badge} from '../../../packages/web-ui/src/index';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-grid/grid';
import {SsooGridText,SsooGridActions} from '../../../packages/web-shell/src/data-grid/presentation';
type Row={id:string;title:string;result:string;long:boolean};
function Fixture(){
 const params=new URLSearchParams(location.search),mode=params.get('mode')==='content'?'content':params.get('mode')==='fill'?'fill':'bounded';
 const [count,setCount]=useState(params.has('page')?12:params.has('single')||params.has('extreme')?1:2),[long,setLong]=useState(true),[cancelled,setCancelled]=useState(0);
 const rows:Row[]=Array.from({length:count},(_,i)=>{const rowLong=long&&(!params.has('page')||i>=10);return {id:`job-${i+1}`,title:rowLong?'긴 수집 작업의 처리 결과와 요청 대상을 함께 확인합니다.':'짧은 작업',result:params.has('extreme')?'문서 경로와 처리 결과를 확인합니다. '.repeat(120):rowLong?'문서 경로와 처리 결과의 긴 상태 설명을 확인하고 작업 취소 여부를 판단합니다.':'완료',long:rowLong}});
 return <main className="space-y-4 p-4"><h1>그리드 첫 행 최소 높이 검수</h1><div className="flex flex-wrap gap-2"><Button type="button" onClick={()=>setCount(0)}>빈 목록</Button><Button type="button" onClick={()=>{setCount(1);setLong(false)}}>짧은 첫 행</Button><Button type="button" onClick={()=>{setCount(2);setLong(true)}}>긴 두 행</Button><Button type="button" onClick={()=>setLong(v=>!v)}>첫 행 내용 교체</Button></div><output data-owner-state>{JSON.stringify({count,long,cancelled,mode})}</output><div data-wrapper className="overflow-x-auto" style={mode==='fill'?{height:440,maxWidth:1066}:{maxWidth:1066}}><SsooDataGrid<Row> gridId={`qa-row-minimum-${mode}`} fitViewport heightMode={mode} density="compact" getRowId={row=>row.id} data={rows} columns={[
 {id:'title',header:'작업',size:230,minSize:180,flex:1,accessorFn:row=>row.title,cell:({row:{original:r}})=><SsooGridText primary={r.title} secondary={`${r.id} · 요청 담당자`}/>},
 {id:'status',header:'상태',size:110,minSize:100,accessorFn:()=> '확인 대기',cell:()=> <Badge variant="muted">확인 대기</Badge>},
 {id:'attemptCount',header:'시도',size:80,minSize:75,accessorFn:()=>1},
 {id:'dates',header:'요청/갱신',size:175,minSize:160,accessorFn:()=> '2026-12-08',cell:()=> <SsooGridText primary="2026-12-08 10:00" secondary="2026-12-08 10:01"/>},
 {id:'result',header:'결과',size:230,minSize:180,flex:1,accessorFn:row=>row.result,cell:({row:{original:r}})=><SsooGridText primary={r.result} secondary={r.long?'검토 결과와 원래 요청 상태를 유지합니다.':'확인'}/>},
 {id:'actions',header:'제어',size:192,minSize:192,enableSorting:false,enableColumnFilter:false,enableHiding:false,cell:({row:{original:r}})=><SsooGridActions><Button type="button" size="gridAction" aria-label={`${r.id} 취소`} onClick={()=>setCancelled(n=>n+1)}>취소</Button></SsooGridActions>},
 ]} enableClientPagination mobileSummaryColumns={['title','status','result','actions']} enableColumnFilters/></div><Button type="button">목록 뒤 작업</Button></main>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
