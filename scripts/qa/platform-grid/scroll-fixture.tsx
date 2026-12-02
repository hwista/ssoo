import * as React from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {SsooDataGrid} from '../../../packages/web-shell/src/data-workspace-page';

const columns = [{accessorKey:'name',header:'대상',flex:1}];
const rows = Array.from({length:60},(_,i)=>({id:String(i),name:`스크롤 대상 ${i+1} ${"서로 다른 길이의 문서 제목 ".repeat(i % 7)}`}));
function Fixture(){return <main style={{height:'100vh',overflow:'auto',padding:24}} data-scroll-parent>
  <h1>공용 그리드 검증</h1>
  {(['content','bounded','fill'] as const).map(mode=><section key={mode} data-mode={mode} style={{marginTop:40,...(mode==='fill'?{height:400}:{})}}>
    <SsooDataGrid gridId={`qa-scroll-${mode}`} data={rows} columns={columns} getRowId={r=>r.id} heightMode={mode} mobileSummaryColumns={['name']}/>
  </section>)}
  <section data-mode="short" style={{marginTop:40}}><SsooDataGrid gridId="qa-scroll-short" data={rows.slice(0,1)} columns={columns} getRowId={r=>r.id} heightMode="content" mobileSummaryColumns={['name']}/></section>
  <div style={{height:900}}>문서 끝</div>
</main>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
