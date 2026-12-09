'use client';
import {
  SsooWorkspaceDialogHeader as DialogHeader,
  SsooWorkspaceDialogBody,
  SsooDataGrid,
  SsooWorkspaceDisclosure,
  SsooWorkspaceDialogContent,
} from '@ssoo/web-shell';
import { useEffect, useState } from 'react';
import { Button, Dialog, DialogDescription, DialogTitle } from '@ssoo/web-ui';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';

interface HistoryRow { id:string;eventAt:string;eventType:string;actorName:string;reason:string|null;summary:string; }
interface HistoryPage { items:HistoryRow[];total:number;page:number;limit:number; }
export function ApplicationAccessHistory({ application,kind,id,label='변경 이력',embedded=false }: { application:string;kind:'role'|'assignment'|'menu';id:string;label?:string;embedded?:boolean }) {
  const [open,setOpen]=useState(false),[page,setPage]=useState(1),[retry,setRetry]=useState(0);
  const [data,setData]=useState<HistoryPage|null>(null),[error,setError]=useState<Error|null>(null),[loading,setLoading]=useState(false);
  useEffect(()=>{if(!open)return;let current=true;setLoading(true);setError(null);
    void createSharedAxiosApiClient({baseURL:getCommonSearchApiBaseUrl()}).get<{data:HistoryPage}>(`/access/applications/${application}/history/${kind}/${id}?page=${page}`)
      .then(response=>{if(current)setData(response.data.data);}).catch(cause=>{if(current)setError(cause instanceof Error?cause:new Error(String(cause)));}).finally(()=>{if(current)setLoading(false);});
    return()=>{current=false;};
  },[open,application,kind,id,page,retry]);
  const table = <SsooDataGrid<HistoryRow> gridId={`platform.access.history.${kind}`} data={data?.items??[]} getRowId={row=>row.id} heightMode="bounded" loading={loading} error={error} onRetry={()=>setRetry(value=>value+1)} enableSorting={false} enableColumnFilters={false}
        pagination={{page,pageSize:50,total:data?.total??0,onPageChange:setPage}} emptyState="기록된 변경 이력이 없습니다." mobileSummaryColumns={['at','summary','actor','reason']} columns={[
          {id:'at',header:'변경 시각',size:180,cell:({row:{original}})=>new Date(original.eventAt).toLocaleString('ko-KR')},
          {id:'summary',header:'변경 시점 상태',accessorKey:'summary',flex:1,minSize:240},
          {id:'actor',header:'처리자',accessorKey:'actorName',size:130},
          {id:'reason',header:'사유',accessorKey:'reason',flex:1,minSize:180},
        ]}/>;
  if (embedded) return <SsooWorkspaceDisclosure summary={label} open={open} onToggle={event => setOpen(event.currentTarget.open)}>{open ? table : null}</SsooWorkspaceDisclosure>;
  return <><Button variant="outline" onClick={()=>{setPage(1);setData(null);setOpen(true);}}>{label}</Button>
    <Dialog open={open} onOpenChange={setOpen}><SsooWorkspaceDialogContent size="workspace"><DialogHeader><DialogTitle>{label}</DialogTitle><DialogDescription>변경 시점의 기록과 처리자·사유를 확인합니다.</DialogDescription></DialogHeader>
      <SsooWorkspaceDialogBody>
      {table}

      </SsooWorkspaceDialogBody>
    </SsooWorkspaceDialogContent></Dialog></>;
}
