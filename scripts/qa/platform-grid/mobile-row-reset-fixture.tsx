import React,{useState,useEffect,useRef} from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {getGridApi} from '../../../packages/web-shell/node_modules/ag-grid-community';
import {Button,Input} from '../../../packages/web-ui/src/index';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-grid/grid';
import {SsooGridText,SsooGridActions} from '../../../packages/web-shell/src/data-grid/presentation';
function Fixture(){
 const heightEvents=new URLSearchParams(location.search).has('height-events');
 const [mounted,setMounted]=useState(true),[hidden,setHidden]=useState(false);
 const [density,setDensity]=useState<'compact'|'comfortable'>('compact'),[draft,setDraft]=useState(''),[actions,setActions]=useState(0);const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{const t=setInterval(()=>{const el=host.current?.querySelector<HTMLElement>('[data-ssoo-data-grid] .ag-root-wrapper');if(el){const api=getGridApi(el);if(api)(window as any).__rowOrder={api};}},30);return()=>clearInterval(t)},[]);
 const rows=Array.from({length:80},(_,i)=>({id:'row-'+(i+1),title:(new URLSearchParams(location.search).has('long')?'긴 조직의 실제 대상과 판단 상태를 확인하기 위한 표시 내용입니다. '.repeat(8):'대상 ')+(i+1),status:'확인 대기'}));
 return <main className="space-y-4 p-4"><h1>모바일 행 재측정 검수</h1><label>검수 초안<Input aria-label="검수 초안" value={draft} onChange={e=>setDraft(e.target.value)}/></label><Button type="button" onClick={()=>setDensity(d=>d==='compact'?'comfortable':'compact')}>밀도 전환</Button>{heightEvents&&<><Button type="button" onClick={()=>setHidden(v=>!v)}>격리 숨김 전환</Button><Button type="button" onClick={()=>setMounted(v=>!v)}>격리 마운트 전환</Button></>}<output data-owner>{JSON.stringify({density,draft,actions,mounted,hidden})}</output><div ref={host} data-qa-host style={{height:460,display:hidden?'none':undefined}}>{mounted&&<SsooDataGrid gridId="qa-mobile-row-order" getRowId={r=>r.id} data={rows} density={density} heightMode="fill" columns={[
 {id:'title',header:'대상',size:350,cell:({row:{original:r}})=><SsooGridText primary={r.title}/>},
 {id:'status',header:'상태',size:250,accessorKey:'status'},
 {id:'actions',header:'작업',size:200,cell:({row:{original:r}})=><SsooGridActions><Button type="button" size="gridAction" aria-label={r.id+' 확인'} onClick={()=>setActions(n=>n+1)}>확인</Button></SsooGridActions>}
 ]} mobileSummaryColumns={['title','status','actions']}/>}</div><Button type="button">목록 뒤 작업</Button></main>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
