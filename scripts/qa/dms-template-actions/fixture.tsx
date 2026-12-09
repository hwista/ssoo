import * as React from 'react';
import {createRoot} from 'react-dom/client';
import {Button} from '@ssoo/web-ui';
import {TemplatePickerDialog} from '../../../apps/web/dms/src/components/pages/markdown/_components/document-panel/TemplatePickerDialog';
import type {TemplateItem} from '../../../apps/web/dms/src/types/template';
import {ViewerReturnFixture} from './return-fixture';
const item:TemplateItem={id:'isolated-template',scope:'global',kind:'document',name:'검수 템플릿',content:'# 원본 템플릿',ownerId:'UI fixture',updatedAt:'2026-12-07T00:00:00Z'};
function Fixture(){const[mode,setMode]=React.useState<'editor'|'viewer'>('viewer'),[open,setOpen]=React.useState(false),[last,setLast]=React.useState<object|null>(null),[confirm,setConfirm]=React.useState(0);return <><h1>템플릿 작업명 격리 검증</h1><Button onClick={()=>{setMode('editor');setOpen(true);}}>편집기 후보 열기</Button><Button onClick={()=>{setMode('viewer');setOpen(true);}}>뷰어 후보 열기</Button><output data-result>{JSON.stringify({last,confirm,open,mode})}</output><TemplatePickerDialog open={open} onOpenChange={setOpen} templates={[item]} actionLabel={mode==='editor'?'템플릿 적용':undefined} onSelectTemplate={selected=>{setLast({mode,id:selected.id,sameIdentity:selected===item,content:selected.content});setOpen(false);}} onConfirm={()=>setConfirm(n=>n+1)} onCancel={()=>setOpen(false)}/></>}
createRoot(document.getElementById('root')!).render(<><Fixture/><ViewerReturnFixture/></>);
