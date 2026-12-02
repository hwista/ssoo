-- Preserve existing Admin search aliases in the common menu directory.
ALTER TABLE common.cm_menu_m ADD COLUMN search_keywords TEXT;
ALTER TABLE common.cm_menu_h ADD COLUMN search_keywords TEXT;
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
        application_code, default_access_type, required_permission_code, search_keywords,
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
        v_record.application_code, v_record.default_access_type, v_record.required_permission_code, v_record.search_keywords,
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
UPDATE common.cm_menu_m SET search_keywords='회사 부서 신설 폐쇄 복구', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/organizations' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='직원 계정 등록 이름', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/users' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='구성원 인사 이동 주 소속 배치 전보 겸직 종료', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/memberships' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='로그인 잠금 비밀번호 초기화 퇴사 세션', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/accounts' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='서비스 앱 목록 기준', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/applications' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='서비스 이용 접근 허용 기간 회수', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/service-grants' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='역할 & 권한 편집 기능 명세', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/roles' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='부서 권한 부여 종료 회수', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/organization-permissions' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='사용자 공통 예외 허용 차단', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/user-permissions' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='권한 조회 접근 불가 거부 진단', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/access-diagnosis' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='승인 권한 위임 담당자 교체', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/approval-authorities' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='신청 승인 가입 반려 취소', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/approvals' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='감사 이벤트 운영 이력 기록', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/operation-history' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='Microsoft SSO 로그인 설정', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/auth' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='SMTP Graph 메일 전달 이메일 수신함 시험 발송', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/email-operations' AND search_keywords IS NULL;
UPDATE common.cm_menu_m SET search_keywords='AI 운영 임베딩 Azure 인덱싱 색인 제공자 worker', last_source='platform-navigation', last_activity='menu.search-migration' WHERE application_code='admin' AND menu_path='/ai-operations' AND search_keywords IS NULL;
