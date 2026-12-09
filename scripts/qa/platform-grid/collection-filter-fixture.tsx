import * as React from '../../../apps/web/admin/node_modules/react';
import {createRoot} from '../../../apps/web/admin/node_modules/react-dom/client';
import {SsooWorkspaceCollection} from '../../../packages/web-shell/src/workspace-collection';
import {SsooWorkspaceFilters,SsooWorkspaceFilterField} from '../../../packages/web-shell/src/workspace-filters';
import {Button} from '../../../packages/web-ui/src/button';
import {NativeSelect} from '../../../packages/web-ui/src/native-select';
import {Input} from '../../../packages/web-ui/src/input';
function Case({many,actions,narrow}:{many:boolean;actions:boolean;narrow:boolean}){
 const [value,setValue]=React.useState('all');const id=`${many?'multi':'single'}-${actions?'actions':'none'}-${narrow?'narrow':'fluid'}`;
 return <div data-case={id} style={{width:narrow?280:'100%',maxWidth:'100%'}}><SsooWorkspaceCollection label={id} items={[{id:'1'}]} itemKey={x=>x.id} renderItem={()=><span>원본 유지</span>} empty={{message:'비어 있음'}} filters={<SsooWorkspaceFilters label={`${id} 필터`}><SsooWorkspaceFilterField label="신청 상태"><NativeSelect aria-label={`${id} 상태`} value={value} onChange={e=>setValue(e.target.value)}><option value="all">전체</option><option value="pending">신청 대기</option></NativeSelect></SsooWorkspaceFilterField>{many?<><SsooWorkspaceFilterField label="긴 대상 검색 조건" size="wide"><Input aria-label={`${id} 검색`} /></SsooWorkspaceFilterField><SsooWorkspaceFilterField label="업무 범위"><NativeSelect><option>전체 범위</option></NativeSelect></SsooWorkspaceFilterField></>:null}</SsooWorkspaceFilters>} actions={actions?<Button type="button" onClick={()=>setValue('all')}>초기화</Button>:undefined}/></div>;
}
createRoot(document.getElementById('root')!).render(<main className="space-y-4 p-4"><h1>공용 필터 격리 검증</h1>{[false,true].flatMap(narrow=>[false,true].flatMap(many=>[false,true].map(actions=><Case key={`${narrow}${many}${actions}`} {...{narrow,many,actions}}/>)))}</main>);
