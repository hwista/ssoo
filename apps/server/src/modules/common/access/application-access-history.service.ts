import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { ApplicationAccessService } from './application-access.service.js';
import { participationId } from '../onboarding/participation-write.service.js';

interface HistoryEntry { id:string; eventAt:Date; eventType:string; actorId:bigint|null; reason:string|null; summary:string; }
const DEFAULT_ACCESS_LABELS: Record<string, string> = { none: '역할 미설정: 표시 안 함', read: '역할 미설정: 조회 진입', full: '역할 미설정: 전체 진입' };
@Injectable()
export class ApplicationAccessHistoryService {
  constructor(private readonly db:DatabaseService, private readonly access:ApplicationAccessService) {}
  async list(application:string, kind:string, id:string, page:number, actor:TokenPayload) {
    await this.access.authorize(application,actor);
    const key=participationId(id), take=50, skip=(page-1)*take;
    let items:HistoryEntry[], total:number;
    if(kind==='assignment') {
      const where={id:key,applicationCode:application};
      const [rows,count]=await Promise.all([this.db.client.accessRoleAssignmentHistory.findMany({where,orderBy:{historySeq:'desc'},take,skip}),this.db.client.accessRoleAssignmentHistory.count({where})]);
      total=count;items=rows.map(row=>({id:row.historySeq.toString(),eventAt:row.eventAt,eventType:row.eventType,actorId:row.updatedBy??row.createdBy,reason:row.memo,
        summary:`${row.isActive?'미회수':'회수'} · ${row.effectiveFrom?.toISOString()??'시작 제한 없음'} ~ ${row.effectiveTo?.toISOString()??'종료 제한 없음'}`}));
    } else if(kind==='menu') {
      const where={menuId:key,applicationCode:application};
      const [rows,count]=await Promise.all([this.db.client.menuHistory.findMany({where,orderBy:{historySeq:'desc'},take,skip}),this.db.client.menuHistory.count({where})]);
      total=count;items=rows.map(row=>({id:row.historySeq.toString(),eventAt:row.eventAt,eventType:row.eventType,actorId:row.updatedBy??row.createdBy,reason:row.memo,
        summary:`${row.menuName} · ${row.isActive?'활성':'비활성'} · ${row.isVisible?'표시':'숨김'} · ${row.menuPath??'분류'} · ${row.requiredPermissionCode ? `표시 조건: ${row.requiredPermissionCode}` : DEFAULT_ACCESS_LABELS[row.defaultAccessType] ?? row.defaultAccessType}`}));
    } else if(kind==='role') {
      if(!await this.db.client.role.count({where:{roleId:key,applicationCode:application}}))throw new NotFoundException('이 앱의 역할을 찾을 수 없습니다.');
      const where={roleId:key};
      const [rows,count]=await Promise.all([this.db.client.rolePermissionHistory.findMany({where,orderBy:[{eventAt:'desc'},{historySeq:'desc'},{rolePermissionId:'desc'}],take,skip}),this.db.client.rolePermissionHistory.count({where})]);
      const permissions=await this.db.client.permission.findMany({where:{permissionId:{in:rows.map(row=>row.permissionId)}},select:{permissionId:true,permissionName:true}});
      const names=new Map(permissions.map(permission=>[permission.permissionId.toString(),permission.permissionName]));
      total=count;items=rows.map(row=>({id:`${row.rolePermissionId}:${row.historySeq}`,eventAt:row.eventAt,eventType:row.eventType,actorId:row.updatedBy??row.createdBy,reason:row.memo,
        summary:`${names.get(row.permissionId.toString())??'삭제된 기능'} · ${row.isActive?'연결':'회수'}`}));
    } else throw new BadRequestException('지원하지 않는 이력 유형입니다.');
    const actors=await this.db.user.findMany({where:{id:{in:items.flatMap(item=>item.actorId?[item.actorId]:[])}},select:{id:true,userName:true,displayName:true}});
    const names=new Map(actors.map(user=>[user.id.toString(),user.displayName||user.userName]));
    return {items:items.map(item=>({...item,eventAt:item.eventAt.toISOString(),actorId:undefined,actorName:item.actorId?names.get(item.actorId.toString())??'삭제된 사용자':'시스템'})),total,page,limit:take};
  }
}
