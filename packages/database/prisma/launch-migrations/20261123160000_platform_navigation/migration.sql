BEGIN;
-- Relocate the same tables: IDs, foreign keys, favorites and history remain intact.
ALTER TABLE pms.cm_menu_m SET SCHEMA common;
ALTER TABLE pms.cm_menu_h SET SCHEMA common;
ALTER TABLE pms.cm_role_menu_r SET SCHEMA common;
ALTER TABLE pms.cm_role_menu_h SET SCHEMA common;
ALTER TABLE pms.cm_user_menu_r SET SCHEMA common;
ALTER TABLE pms.cm_user_menu_h SET SCHEMA common;
ALTER TABLE pms.cm_user_favorite_r SET SCHEMA common;
ALTER SEQUENCE IF EXISTS pms.cm_menu_h_seq SET SCHEMA common;
CREATE SEQUENCE IF NOT EXISTS common.cm_menu_h_seq;
ALTER SEQUENCE IF EXISTS pms.cm_role_menu_h_seq SET SCHEMA common;
CREATE SEQUENCE IF NOT EXISTS common.cm_role_menu_h_seq;
ALTER SEQUENCE IF EXISTS pms.cm_user_menu_h_seq SET SCHEMA common;
CREATE SEQUENCE IF NOT EXISTS common.cm_user_menu_h_seq;
ALTER TABLE common.cm_menu_m
 ADD COLUMN application_code text NOT NULL DEFAULT 'pms',
 ADD COLUMN default_access_type text NOT NULL DEFAULT 'none',
 ADD COLUMN required_permission_code text;
ALTER TABLE common.cm_menu_h
 ADD COLUMN application_code text NOT NULL DEFAULT 'pms',
 ADD COLUMN default_access_type text NOT NULL DEFAULT 'none',
 ADD COLUMN required_permission_code text;
ALTER TABLE common.cm_role_menu_r ADD COLUMN baseline_access_type text NOT NULL DEFAULT 'none';
ALTER TABLE common.cm_role_menu_h ADD COLUMN baseline_access_type text NOT NULL DEFAULT 'none';
CREATE INDEX ix_cm_menu_m_application ON common.cm_menu_m(application_code,is_active);
CREATE OR REPLACE FUNCTION fn_cm_menu_m_history()
RETURNS TRIGGER AS $$
DECLARE
    v_event_type CHAR(1);
    v_record common.cm_menu_m%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_event_type := 'C';
        v_record := NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        v_event_type := 'U';
        v_record := NEW;
    ELSIF TG_OP = 'DELETE' THEN
        v_event_type := 'D';
        v_record := OLD;
    END IF;

    INSERT INTO common.cm_menu_h (
        menu_id, history_seq, event_type, event_at,
        application_code, default_access_type, required_permission_code,
        menu_code, menu_name, menu_name_en, menu_type,
        parent_menu_id, menu_path, icon, sort_order, menu_level,
        is_visible, is_enabled, is_admin_menu, open_type, description,
        is_active, memo, created_by, created_at, updated_by, updated_at,
        last_source, last_activity, transaction_id
    ) VALUES (
        v_record.menu_id,
        nextval('common.cm_menu_h_seq'),
        v_event_type,
        NOW(),
        v_record.application_code, v_record.default_access_type, v_record.required_permission_code,
        v_record.menu_code,
        v_record.menu_name,
        v_record.menu_name_en,
        v_record.menu_type,
        v_record.parent_menu_id,
        v_record.menu_path,
        v_record.icon,
        v_record.sort_order,
        v_record.menu_level,
        v_record.is_visible,
        v_record.is_enabled,
        v_record.is_admin_menu,
        v_record.open_type,
        v_record.description,
        v_record.is_active,
        v_record.memo,
        v_record.created_by,
        COALESCE(v_record.created_at, NOW()),
        v_record.updated_by,
        COALESCE(v_record.updated_at, NOW()),
        v_record.last_source,
        v_record.last_activity,
        v_record.transaction_id
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION fn_cm_role_menu_r_history()
RETURNS TRIGGER AS $$
DECLARE
    v_event_type CHAR(1);
    v_record common.cm_role_menu_r%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_event_type := 'C';
        v_record := NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        v_event_type := 'U';
        v_record := NEW;
    ELSIF TG_OP = 'DELETE' THEN
        v_event_type := 'D';
        v_record := OLD;
    END IF;

    INSERT INTO common.cm_role_menu_h (
        role_menu_id, history_seq, event_type, event_at,
        role_code, menu_id, access_type, baseline_access_type,
        is_active, memo, created_by, created_at, updated_by, updated_at,
        last_source, last_activity, transaction_id
    ) VALUES (
        v_record.role_menu_id,
        nextval('common.cm_role_menu_h_seq'),
        v_event_type,
        NOW(),
        v_record.role_code,
        v_record.menu_id,
        v_record.access_type, v_record.baseline_access_type,
        v_record.is_active,
        v_record.memo,
        v_record.created_by,
        COALESCE(v_record.created_at, NOW()),
        v_record.updated_by,
        COALESCE(v_record.updated_at, NOW()),
        v_record.last_source,
        v_record.last_activity,
        v_record.transaction_id
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION fn_cm_user_menu_r_history()
RETURNS TRIGGER AS $$
DECLARE
    v_event_type CHAR(1);
    v_record common.cm_user_menu_r%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_event_type := 'C';
        v_record := NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        v_event_type := 'U';
        v_record := NEW;
    ELSIF TG_OP = 'DELETE' THEN
        v_event_type := 'D';
        v_record := OLD;
    END IF;

    INSERT INTO common.cm_user_menu_h (
        user_menu_id, history_seq, event_type, event_at,
        user_id, menu_id, access_type, override_type,
        expires_at, granted_by, granted_at, grant_reason,
        is_active, memo, created_by, created_at, updated_by, updated_at,
        last_source, last_activity, transaction_id
    ) VALUES (
        v_record.user_menu_id,
        nextval('common.cm_user_menu_h_seq'),
        v_event_type,
        NOW(),
        v_record.user_id,
        v_record.menu_id,
        v_record.access_type,
        v_record.override_type,
        v_record.expires_at,
        v_record.granted_by,
        v_record.granted_at,
        v_record.grant_reason,
        v_record.is_active,
        v_record.memo,
        v_record.created_by,
        COALESCE(v_record.created_at, NOW()),
        v_record.updated_by,
        COALESCE(v_record.updated_at, NOW()),
        v_record.last_source,
        v_record.last_activity,
        v_record.transaction_id
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;


SELECT setval('common.cm_menu_h_seq', GREATEST(COALESCE((SELECT MAX(history_seq) FROM common.cm_menu_h),1),(SELECT last_value FROM common.cm_menu_h_seq)), true);
SELECT setval('common.cm_role_menu_h_seq', GREATEST(COALESCE((SELECT MAX(history_seq) FROM common.cm_role_menu_h),1),(SELECT last_value FROM common.cm_role_menu_h_seq)), true);
SELECT setval('common.cm_user_menu_h_seq', GREATEST(COALESCE((SELECT MAX(history_seq) FROM common.cm_user_menu_h),1),(SELECT last_value FROM common.cm_user_menu_h_seq)), true);

ALTER TABLE common.cm_role_m ADD COLUMN navigation_priority integer NOT NULL DEFAULT 0;
ALTER TABLE common.cm_role_h ADD COLUMN navigation_priority integer NOT NULL DEFAULT 0;
CREATE OR REPLACE FUNCTION fn_cm_role_h_trigger()
RETURNS TRIGGER AS $$
DECLARE
  v_history_seq BIGINT;
  v_record RECORD;
  v_event_type CHAR(1);
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_event_type := 'C';
    v_record := NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    v_event_type := 'U';
    v_record := NEW;
  ELSE
    v_event_type := 'D';
    v_record := OLD;
  END IF;

  SELECT COALESCE(MAX(history_seq), 0) + 1
  INTO v_history_seq
  FROM common.cm_role_h
  WHERE role_id = v_record.role_id;

  INSERT INTO common.cm_role_h (
    role_id, history_seq, event_type, event_at,
    role_code, role_name, role_scope_code, application_code, navigation_priority, description, sort_order,
    is_active, memo, created_by, created_at, updated_by, updated_at,
    last_source, last_activity, transaction_id
  ) VALUES (
    v_record.role_id, v_history_seq, v_event_type, NOW(),
    v_record.role_code, v_record.role_name, v_record.role_scope_code, v_record.application_code, v_record.navigation_priority, v_record.description, v_record.sort_order,
    v_record.is_active, v_record.memo, v_record.created_by, v_record.created_at, v_record.updated_by, v_record.updated_at,
    v_record.last_source, v_record.last_activity, v_record.transaction_id
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Explicit legacy precedence is permission policy, independent of display sort order.
UPDATE common.cm_role_m SET navigation_priority=CASE role_code WHEN 'admin' THEN 400 WHEN 'manager' THEN 300 WHEN 'user' THEN 200 WHEN 'viewer' THEN 100 END
WHERE application_code IS NULL AND role_code IN ('admin','manager','user','viewer');
-- Materialize the historical code baseline as data, keeping active/inactive overrides unchanged.
INSERT INTO common.cm_role_menu_r(role_code,menu_id,access_type,baseline_access_type,is_active,updated_at,last_source)
SELECT r.role_code,m.menu_id,'none',
 CASE WHEN m.is_admin_menu THEN 'none' WHEN r.role_code IN ('admin','manager') THEN 'full'
 WHEN r.role_code='user' OR (r.role_code='viewer' AND m.menu_code='dashboard') THEN 'read' ELSE 'none' END,
 false,CURRENT_TIMESTAMP,'platform-navigation-migration'
FROM common.cm_menu_m m CROSS JOIN (VALUES ('admin'),('manager'),('user'),('viewer')) r(role_code)
ON CONFLICT(role_code,menu_id) DO UPDATE SET baseline_access_type=EXCLUDED.baseline_access_type;
UPDATE common.cm_menu_m SET required_permission_code='system.override' WHERE is_admin_menu;
-- Role/menu management may be delegated within PMS; unrelated domain administration is unchanged.
UPDATE common.cm_menu_m SET required_permission_code='pms.access.manage' WHERE menu_code IN ('admin.menu','admin.role');

-- Common application menu directory. Runtime navigation consumes these database records.
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.group.people','조직·사용자','group',NULL,NULL,'Building2',0,1,NULL,'none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.organizations','회사·조직 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.people'),'/organizations','Building2',1,2,'system.override','none','조직 계층과 운영 상태를 관리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.users','사용자 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.people'),'/users','Users',2,2,'system.override','none','사용자를 등록하고 기본정보와 역할을 변경합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.memberships','사용자 소속 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.people'),'/memberships','Network',3,2,'system.override','none','소속 배치·겸직·전보·종료를 처리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.accounts','계정 상태·복구','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.people'),'/accounts','UserCog',4,2,'system.override','none','계정 중지·잠금 해제·세션 회수·비밀번호 복구를 처리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.group.access','이용·권한','group',NULL,NULL,'Shield',5,1,NULL,'none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.applications','애플리케이션 기준','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/applications','AppWindow',1,2,'system.override','none','5개 앱의 접속 경로와 이용 정책을 확인합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.service-grants','서비스 이용권 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/service-grants','Ticket',2,2,'system.override','none','사용자·조직별 앱 이용권을 부여·변경·회수합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.roles','역할·기능 권한','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/roles','Shield',3,2,'system.override','none','역할별 허용 기능과 변경 영향을 확인합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.organization-permissions','조직 공통 권한','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/organization-permissions','Building2',4,2,'system.override','none','조직 구성원에게 적용할 공통 권한을 관리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.user-permissions','사용자 권한 예외','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/user-permissions','User',5,2,'system.override','none','개별 사용자의 공통 권한 허용·차단 예외를 관리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.access-diagnosis','유효 권한 진단','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/access-diagnosis','Search',6,2,'system.override','none','사용자가 앱에 접근할 수 있는지와 판정 근거를 확인합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.approval-authorities','승인 담당자·위임','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/approval-authorities','UserCheck',7,2,'system.override','none','승인 담당자의 범위·기간을 지정하고 회수합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.group.operations','신청·이력','group',NULL,NULL,'ClipboardCheck',13,1,NULL,'none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.approvals','공통 신청 처리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.operations'),'/approvals','ClipboardCheck',1,2,'common.requests.review','none','가입·조직·소속·서비스 신청을 승인하거나 반려합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.operation-history','공통 변경 이력','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.operations'),'/operation-history','History',2,2,'system.override','none','대상·기간·처리자로 변경 전후와 사유를 추적합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.group.system','시스템 운영','group',NULL,NULL,'Settings',16,1,NULL,'none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.codes','공통코드 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.system'),'/codes','Code2',1,2,'system.override','none','공통 코드와 사용 범위·참조 영향을 관리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.auth','인증 정책','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.system'),'/auth','KeyRound',2,2,'system.override','none','로그인·가입·비밀번호 복구 정책을 설정합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.email-operations','인증 메일 운영','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.system'),'/email-operations','Mail',3,2,'system.override','none','메일 연결·발송·실패 재시도·로컬 수신함을 확인합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.program.ai-operations','AI 실행 운영','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.system'),'/ai-operations','Bot',4,2,'system.override','none','임베딩 연결과 색인 작업의 실행·실패·재시도를 관리합니다.',CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.group.personal','내 업무','group',NULL,NULL,'User',90,1,NULL,'none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.my-organizations','내 소속','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.personal'),'/my-organizations','User',1,2,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.my-services','내 서비스 이용','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.personal'),'/my-services','AppWindow',2,2,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('admin','admin.application-access','앱 메뉴·역할 관리','menu',(SELECT menu_id FROM common.cm_menu_m WHERE menu_code='admin.group.access'),'/roles?tab=application-access','Shield',8,2,'common.access.manage','none',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.2','영업기회 현황','menu',NULL,'/opportunities?sourceSurface=list','List',2,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.3','영업기회 등록','menu',NULL,'/opportunities?sourceSurface=form&create=opportunity','FilePlus2',3,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.4','계약서 생성','menu',NULL,'/opportunities?sourceSurface=contract-document','FileText',4,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.5','영업기회 작업공간','menu',NULL,'/opportunities','Layers',5,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.6','고객/활동','menu',NULL,'/customers','UsersRound',6,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.7','회사 정보','menu',NULL,'/quote-settings?mode=source-compatible','FolderTree',7,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.8','견적 설정','menu',NULL,'/quote-settings','FileText',8,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.9','계약현황','menu',NULL,'/contracts?sourceSurface=list','List',9,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.10','계약등록','menu',NULL,'/contracts?sourceSurface=form&create=contract','FilePlus2',10,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.11','계약청구실적','menu',NULL,'/contracts?sourceSurface=billing-actual','CircleDollarSign',11,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.12','계약 원장','menu',NULL,'/contracts','CircleDollarSign',12,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.13','계약대비실적(월별)','menu',NULL,'/contract-performance?mode=source-compatible','BarChart3',13,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.14','계약대비실적','menu',NULL,'/contract-performance','BarChart3',14,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.15','보고 Preview','menu',NULL,'/reports','PieChart',15,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.16','사업연도 관리','menu',NULL,'/business-years','ClipboardList',16,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.17','사업계획 등록','menu',NULL,'/business-plan?mode=source-compatible','ClipboardList',17,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.18','사업계획 Preview','menu',NULL,'/business-plan','ClipboardList',18,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.19','사업계획대비실적(월별)','menu',NULL,'/business-plan-performance?mode=source-compatible','LineChart',19,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.20','사업계획대비실적 Preview','menu',NULL,'/business-plan-performance','LineChart',20,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.21','내부원가 등록','menu',NULL,'/cost-plan?sourceSurface=internal-cost','Calculator',21,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.22','공급업체 관리','menu',NULL,'/cost-plan?sourceSurface=ams-vendor','UsersRound',22,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.23','연간 외부원가','menu',NULL,'/cost-plan?sourceSurface=ams-cost','Calculator',23,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.24','원가/AMS Preview','menu',NULL,'/cost-plan','Calculator',24,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.25','운영 기준·제어','menu',NULL,'/operations','SlidersHorizontal',25,1,NULL,'read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.access-management','CRM 역할·권한','menu',NULL,'/operations/access','ShieldCheck',28,1,'crm.access.manage','read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,parent_menu_id,menu_path,icon,sort_order,menu_level,required_permission_code,default_access_type,description,updated_at) VALUES ('crm','crm.program.29','CRM 시스템 설정','menu',NULL,'/operations/settings','Settings',29,1,'crm.operations.read','read',NULL,CURRENT_TIMESTAMP) ON CONFLICT(menu_code) DO NOTHING;
-- Reestablish data baselines after fresh PMS menu seed; never overwrite a user's active override.
INSERT INTO common.cm_role_menu_r(role_code,menu_id,access_type,baseline_access_type,is_active,updated_at,last_source)
SELECT r.role_code,m.menu_id,'none',
 CASE WHEN m.is_admin_menu THEN 'none' WHEN r.role_code IN ('admin','manager') THEN 'full'
 WHEN r.role_code='user' OR (r.role_code='viewer' AND m.menu_code='dashboard') THEN 'read' ELSE 'none' END,
 false,CURRENT_TIMESTAMP,'platform-navigation-seed'
FROM common.cm_menu_m m CROSS JOIN (VALUES ('admin'),('manager'),('user'),('viewer')) r(role_code)
WHERE m.application_code='pms'
ON CONFLICT(role_code,menu_id) DO UPDATE SET baseline_access_type=EXCLUDED.baseline_access_type;
UPDATE common.cm_menu_m SET required_permission_code='system.override' WHERE application_code='pms' AND is_admin_menu AND required_permission_code IS NULL;
UPDATE common.cm_menu_m SET required_permission_code='pms.access.manage' WHERE application_code='pms' AND menu_code IN ('admin.menu','admin.role');

INSERT INTO common.cm_menu_m(application_code,menu_code,menu_name,menu_type,menu_path,icon,sort_order,menu_level,is_enabled,default_access_type,updated_at) VALUES
 ('crm','crm.program.27','PMS 인계','menu',NULL,'Handshake',27,1,false,'read',CURRENT_TIMESTAMP),
 ('crm','crm.program.28','공용 Admin','menu',NULL,'ShieldCheck',28,1,false,'read',CURRENT_TIMESTAMP)
ON CONFLICT(menu_code) DO NOTHING;

-- CRM owns the owner relationship; common roles own its capability mapping.
INSERT INTO common.cm_role_m(role_code,role_name,role_scope_code,application_code,description,is_active,last_source,last_activity,updated_at)
VALUES ('crm.opportunity-owner','영업기회 담당자','object:crm.opportunity','crm','영업기회 담당 관계에 적용되는 역할',true,'platform-access-migration','crm-owner.import',CURRENT_TIMESTAMP),
 ('crm.customer-owner','고객 담당자','object:crm.customer','crm','고객 담당 관계에 적용되는 역할',true,'platform-access-migration','crm-owner.import',CURRENT_TIMESTAMP)
ON CONFLICT(role_code) DO NOTHING;
INSERT INTO common.cm_role_permission_r(role_id,permission_id,is_active,last_source,last_activity,updated_at)
SELECT role.role_id,permission.permission_id,true,'platform-access-migration','crm-owner.import',CURRENT_TIMESTAMP
FROM common.cm_role_m role CROSS JOIN common.cm_permission_m permission
WHERE (role.role_code='crm.opportunity-owner' AND permission.permission_code IN ('crm.opportunity.read','crm.opportunity.write'))
 OR (role.role_code='crm.customer-owner' AND permission.permission_code IN ('crm.customer.read','crm.customer.write','crm.customer.activity.read','crm.customer.activity.write'))
ON CONFLICT(role_id,permission_id) DO NOTHING;
COMMIT;
