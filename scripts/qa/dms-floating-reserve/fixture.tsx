import * as React from 'react';
import {createRoot} from 'react-dom/client';
import {SsooAppFrame,SSOO_SHELL_METRICS} from '@ssoo/web-shell';
import {Button} from '@ssoo/web-ui';
import {UserSettingsSurface} from '../../../packages/web-auth/src/user-surface';
import {CommentInput} from '../../../apps/web/dms/src/components/pages/markdown/_components/document-panel/CommentInput';
import {FloatingAssistantButton} from '../../../apps/web/dms/src/components/common/assistant/FloatingAssistantButton';
import {useFloatingButtonDrag} from '../../../apps/web/dms/src/hooks/useFloatingButtonDrag';
import {resolveFloatingAssistantVisibility} from '../../../apps/web/dms/src/lib/floatingAssistantVisibility';
function Fixture(){
 const [activePath,setPath]=React.useState('/__user/settings'),[access,setAccess]=React.useState(true),[defaultOff,setDefaultOff]=React.useState(false),[open,setOpen]=React.useState(false),[clicks,setClicks]=React.useState(0);
 const [password,setPassword]=React.useState({currentPassword:'',newPassword:'',confirmPassword:''});
 const [account,setAccount]=React.useState({userName:'격리 사용자',departmentCode:'검수',positionCode:'담당',phone:'',email:''});
 const visibility=resolveFloatingAssistantVisibility({pathname:'/',hasHydrated:true,isAuthenticated:true,canUseAssistant:access,activePath});
 const m=SSOO_SHELL_METRICS.floatingAction;
 const drag=useFloatingButtonDrag({homeRight:m.edgeInset,homeBottom:m.edgeInset,buttonSize:m.buttonSize});
 return <><SsooAppFrame mode="document" theme="dms" reserveFloatingActionSpace={defaultOff?undefined:visibility.showButton}
 headerSlot={<header className="shrink-0 border-b p-2"><h1>본문 공간 예약 격리 검증</h1><div className="flex flex-wrap gap-1"><Button onClick={()=>setPath('/__user/settings')}>계정 화면</Button><Button onClick={()=>setPath('/doc/new')}>댓글 화면</Button><Button onClick={()=>setPath('/ai/chat')}>전용 AI 화면</Button><Button onClick={()=>setPath('/settings/general')}>앱 설정 화면</Button><Button onClick={()=>setAccess(v=>!v)}>AI 권한 전환</Button><Button onClick={()=>setDefaultOff(v=>!v)}>예약 기본값 전환</Button></div><output data-state>{JSON.stringify({activePath,access,defaultOff,open,clicks,showButton:visibility.showButton,isAtHome:drag.isAtHome})}</output></header>}
 contentSlot={activePath==='/doc/new'?<div className="flex min-h-0 flex-1 flex-col"><div data-comment-body className="min-h-0 flex-1 overflow-auto p-3">{Array.from({length:60},(_,i)=><p key={i}>댓글 본문 {i+1}</p>)}</div><div data-comment-footer className="shrink-0 border-t p-3"><CommentInput onAdd={async()=>false}/></div></div>:<UserSettingsSurface form={null} profileUnavailable={null} accountProfile={{loginId:'isolated',roleCode:'REVIEW'}} accountForm={account} passwordForm={password} passwordNotice={null} passwordError={null} isSaving={false} isChangingPassword={false} error={null} onChange={()=>{}} onAccountChange={setAccount} onPasswordChange={setPassword} onChangePassword={()=>{}}/>}/>
 {visibility.showButton?<FloatingAssistantButton isOpen={open} onClick={()=>{setOpen(v=>!v);setClicks(v=>v+1);}} isDocumentActive={visibility.isDocumentActive} dragStyle={drag.style} isDragging={drag.isDragging} onPointerDown={drag.onPointerDown} consumeDrag={drag.consumeDrag}/>:null}</>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
