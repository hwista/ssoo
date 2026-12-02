async page => {
  // Playwright CLI run-code installer. Dedicated authenticated PMS QA page only.
  // Browser interception only: no fixture is persisted, and PMS writes are rejected.
  const now = '2026-11-13T03:00:00.000Z';
  const corsHeaders = { 'access-control-allow-origin': 'http://localhost:3002', 'access-control-allow-credentials': 'true' };
  const prefix = 'QA 표시 전용';
  const stages = ['request', 'proposal', 'execution', 'transition'];
  const ids = Object.fromEntries(stages.map((stage, index) => [stage, 99001301 + index]));
  const auth = await page.evaluate(() => JSON.parse(localStorage.getItem('ssoo-auth') || '{}').state?.user);
  if (!auth?.userId) throw Error('PMS origin의 인증된 전용 QA 페이지에서 설치하세요.');
  const userId = String(auth.userId);
  const user = { id: userId, userName: 'qa-display-owner', displayName: `${prefix} 담당자`, email: 'qa-display@example.invalid' };
  const ok = data => ({ success: true, data, message: 'QA browser read fixture — not persisted' });
  const projects = stages.map(stage => ({
    id: ids[stage], projectName: `${prefix} ${stage} — 긴 프로젝트 이름과 고객·실행 자산 연결을 확인하는 검수 표본`,
    statusCode: stage, stageCode: 'in_progress', lifecycle: { phase: stage === 'transition' ? 'operation' : stage, status: 'active' },
    currentOwnerUserId: Number(userId), ownerOrganizationId: '99001', isActive: true,
    customerId: '99001', customerName: `${prefix} 고객`, customerCode: 'QA-CUSTOMER',
    customerOrganizationId: '99001', customerOrganizationName: `${prefix} 고객 조직`,
    plantId: '99002', plantSiteName: `${prefix} 사업장`, plantSiteCode: 'QA-SITE',
    systemInstanceId: '99003', systemInstanceName: `${prefix} 실행 시스템`, systemInstanceCode: 'QA-SYSTEM',
    createdAt: now, updatedAt: now,
    requestDetail: { requestSourceCode: 'customer', requestChannelCode: 'email', requestSummary: `${prefix} 요청 상세 — 여러 줄의 요약과 담당자 표시`, requestReceivedAt: now, requestPriorityCode: 'high', requestOwnerUserId: userId, memo: '조회용 표본' },
    proposalDetail: { proposalOwnerUserId: userId, proposalDueAt: now, estimateAmount: 123456789, estimateUnitCode: 'KRW', proposalScopeSummary: '표시 검수' },
    executionDetail: { contractSignedAt: now, contractAmount: 123456789, contractUnitCode: 'KRW', billingTypeCode: 'fixed', deliveryMethodCode: 'project' },
    transitionDetail: { transitionSummary: '표시 검수', transitionTypeCode: 'operation' },
    projectStatuses: stages.map(statusCode => ({ projectId: ids[stage], statusCode, statusGoal: `${prefix} 단계 목표`, statusOwnerUserId: userId, expectedStartAt: now, expectedEndAt: '2026-12-20T03:00:00.000Z' })),
  }));
  const features = Object.fromEntries(['canViewProject', 'canEditProject', 'canManageMembers', 'canManageTasks', 'canManageMilestones', 'canManageIssues', 'canManageDeliverables', 'canManageCloseConditions', 'canAdvanceStage'].map(key => [key, true]));
  const base = { projectId: ids.execution, isActive: true, sortOrder: 1 };
  const objectives = [
    { ...base, id: '990101', objectiveCode: 'QA-OBJ-1', objectiveName: `${prefix} 상위 목표`, statusCode: 'in_progress', depth: 0, dueAt: now },
    { ...base, id: '990102', parentObjectiveId: '990101', objectiveCode: 'QA-OBJ-1.1', objectiveName: `${prefix} 하위 목표 — 계층 들여쓰기 확인`, statusCode: 'not_started', depth: 1, dueAt: now },
  ];
  const wbs = [
    { ...base, id: '990201', objectiveId: '990101', wbsCode: 'QA-WBS-1', wbsName: `${prefix} 상위 WBS`, statusCode: 'in_progress', depth: 0 },
    { ...base, id: '990202', objectiveId: '990102', parentWbsId: '990201', wbsCode: 'QA-WBS-1.1', wbsName: `${prefix} 하위 WBS`, statusCode: 'not_started', depth: 1 },
  ];
  const tasks = [
    { ...base, id: '990301', wbsId: '990201', taskCode: 'QA-TASK-1', taskName: `${prefix} 첫 작업`, statusCode: 'in_progress', priorityCode: 'high', assigneeUserId: userId, assignee: user, progressRate: 35, estimatedHours: 123.5, actualHours: 12.5, depth: 0, plannedStartAt: now, plannedEndAt: '2026-12-01T03:00:00.000Z' },
    { ...base, id: '990302', wbsId: '990202', parentTaskId: '990301', taskCode: 'QA-TASK-1.1', taskName: `${prefix} 하위 작업 — 긴 이름과 편집 컨트롤 확인`, statusCode: 'not_started', priorityCode: 'normal', progressRate: 0, estimatedHours: null, actualHours: null, depth: 1 },
  ];
  const members = [
    { ...base, userId, user, roleCode: 'pm', accessLevel: 'owner', isPhaseOwner: true, assignedAt: now, allocationRate: 100 },
    { ...base, userId: '990099', user: { id: '990099', userName: 'qa-participant', displayName: `${prefix} 참여자` }, roleCode: 'developer', accessLevel: 'participant', isPhaseOwner: false, assignedAt: now, allocationRate: 50 },
  ];
  const events = [{ ...base, eventId: '990701', eventCode: 'QA-EVENT-1', eventName: `${prefix} 리뷰 이벤트`, eventTypeCode: 'review', statusCode: 'planned', scheduledAt: now, summary: '조회용 리뷰 표본', ownerUserId: userId }];
  events.push(
    ...['planned', 'approval_requested', 'approved', 'rejected', 'completed'].map((statusCode, index) => ({ ...base, eventId: String(990710 + index), eventCode: `QA-PMR-${index + 1}`, eventName: `${prefix} PMR/PRR ${statusCode}`, eventTypeCode: 'report', statusCode, ownerUserId: userId, scheduledAt: now, summary: '주기: 월간 · 승인자: QA 담당자 · 조회 검수', memo: 'pmr-prr-workflow' })),
    { ...base, eventId: '990720', eventCode: 'QA-PMR-MANUAL', eventName: `${prefix} PMR/PRR 수동 기록`, eventTypeCode: 'report', statusCode: 'completed', occurredAt: now, memo: 'pmr-prr-ledger' },
    { ...base, eventId: '990721', eventCode: 'QA-PMR-OTHER', eventName: `${prefix} PMR/PRR 다른 승인자`, eventTypeCode: 'report', statusCode: 'approval_requested', ownerUserId: '990099', scheduledAt: now, memo: 'pmr-prr-workflow' },
  );
  events.push({ ...base, eventId: '990722', eventCode: 'QA-EVENT-UNKNOWN', eventName: `${prefix} 알 수 없는 상태`, eventTypeCode: 'general', statusCode: 'qa_unknown', scheduledAt: now });
  for (const [index,event] of events.slice(0,3).entries()) {
    const linked=index!==2, ready=index===1;
    event.rollup={statusCodes:linked?['execution','transition']:[],deliverables:{total:linked?2:0,completed:ready?2:0,pending:linked&&!ready?2:0,byStatus:linked?(ready?{approved:2}:{not_submitted:1,submitted:1}):{}},closeConditions:{total:linked?1:0,checked:ready?1:0,unchecked:linked&&!ready?1:0,requiresDeliverable:linked?1:0},readiness:{isReady:ready,blockingDeliverables:linked&&!ready?2:0,blockingCloseConditions:linked&&!ready?1:0}};
  }
  const templateBase = { groupCode: 'QA-DISPLAY', groupName: `${prefix} 표준 그룹`, sortOrder: 1, approvalStatusCode: 'draft', versionNo: 1, isActive: true };
  const templateGroups = {
    deliverables: [{ ...templateBase, items: [{ deliverableCode: 'QA-DLV-1', deliverableName: `${prefix} 검수 산출물`, description: '표시용 항목', sortOrder: 1, isActive: true }] }],
    'close-conditions': [{ ...templateBase, items: [{ conditionCode: 'QA-COND-1', requiresDeliverable: true, sortOrder: 1, isActive: true }] }],
  };
  const childData = {
    members, objectives, wbs, tasks,
    'organizations/lookup': [{ organizationId: '99001', organizationCode: 'QA-ORG', organizationName: `${prefix} 담당 조직`, organizationType: 'company', organizationClass: 'company', organizationScope: 'internal', isActive: true }],
    'members/lookup': [{ userId, userName: user.userName, displayName: user.displayName, primaryOrganizationId: '99001', primaryOrganizationName: `${prefix} 담당 조직` }],
    'tasks/assignees': [{ userId, label: user.displayName }],
    'tasks/effort-logs': [{ ...base, effortLogId: '990401', taskId: '990301', userId, workDate: now, actualHours: 12.5, workTypeCode: 'development', summary: `${prefix} 공수 기록`, createdAt: now, updatedAt: now, task: tasks[0], user }],
    milestones: [{ ...base, id: '990501', objectiveId: '990101', milestoneCode: 'QA-MS-1', milestoneName: `${prefix} 검수 완료`, statusCode: 'not_started', dueAt: now }],
    issues: [{ ...base, id: '990601', issueCode: 'QA-LEGACY-1', issueTitle: `${prefix} 기존 이슈`, issueTypeCode: 'inquiry', statusCode: 'open', priorityCode: 'high', reportedAt: now, assignee: user }],
    'issues/archive': [{ archiveId: '990602', sourceIssueId: '990603', projectId: String(ids.execution), issueCode: 'QA-ARCHIVE-1', issueTitle: `${prefix} 보존 이슈`, description: '조회 검수', resolution: '종료 기록', statusCode: 'closed', issueTypeCode: 'inquiry', archivedReasonCode: 'terminal_cleanup', archivedAt: now }],
    'issues/cleanup-summary': { projectId: String(ids.execution), activeCleanupCount: 1, pendingCleanupCount: 1, terminalCleanupCount: 0, archivedCleanupCount: 1, readyForPhysicalRemoval: false, statusCounts: [], issueTypeCounts: [], generatedAt: now },
    'control/issues': [{ ...base, projectIssueId: '990611', issueCode: 'QA-ISSUE-1', issueTitle: `${prefix} 런칭 피드백`, issueTypeCode: 'improvement', memo: 'review-feedback', statusCode: 'open', priorityCode: 'high', reportedAt: now, ownerUserId: userId }],
    'control/requirements': [{ ...base, requirementId: '990621', requirementCode: 'QA-REQ-1', requirementTitle: `${prefix} 요구사항`, statusCode: 'open', priorityCode: 'high' }],
    'control/risks': [{ ...base, riskId: '990631', riskCode: 'QA-RISK-1', riskTitle: `${prefix} 리스크`, statusCode: 'identified', impactCode: 'high', likelihoodCode: 'medium' }],
    'control/changes': [{ ...base, changeRequestId: '990641', changeCode: 'QA-CHANGE-1', changeTitle: `${prefix} 변경 요청`, statusCode: 'requested', priorityCode: 'normal', requestedAt: now }],
    'control/events': events,
    deliverables: [{ ...base, statusCode: 'execution', deliverableCode: 'QA-DLV-1', deliverableName: `${prefix} 산출물`, submissionStatusCode: 'not_submitted', originalFileName: 'QA-read-only.txt', approvalSteps: [], eventId: '990701', event: events[0], deliverable: { deliverableName: `${prefix} 산출물`, sortOrder: 1 } }],
    'deliverables/templates': [], 'close-conditions': [], 'close-conditions/templates': [], organizations: [], relations: [], contracts: [], handoffs: [],
    'transition-readiness': { canComplete: false, deliverables: { total: 1, completed: 0, approved: 0, pending: 1 }, closeConditions: { total: 0, checked: 0, unchecked: 0 } },
    'dashboard/summary': {
      projectId: String(ids.execution), generatedAt: now,
      cost: { source: 'bms_contract_snapshot', currencyCode: 'KRW', contractCount: 0, paymentCount: 0, contractTotalAmount: '0', scheduledPaymentAmount: '0', paidPaymentAmount: '0', boundaryNote: 'QA 조회용' },
      schedule: { taskTotal: 2, taskCompleted: 0, taskDelayed: 0, milestoneTotal: 1, milestoneAchieved: 0, milestoneDelayed: 0, nextMilestoneName: 'QA 검수', nextMilestoneDueAt: now },
      performance: { objectiveTotal: 2, objectiveCompleted: 0, averageTaskProgress: 17.5, estimatedHours: 123.5, actualHours: 12.5, deliverableTotal: 1, deliverableCompleted: 0, closeConditionTotal: 0, closeConditionChecked: 0, completionRate: 0 },
      controls: { openIssueCount: 1, blockingIssueCount: 0, openRiskCount: 1, highRiskCount: 1, openChangeRequestCount: 1, openRequirementCount: 1, openLaunchFeedbackCount: 1, reviewEventCount: 1, reportEventCount: 0 },
      readiness: { canCompleteCurrentStage: false, blockerCount: 1, nextActionLabel: 'QA 산출물 확인' },
    },
  };
  childData.deliverables.push({ ...childData.deliverables[0], deliverableCode: 'QA-DLV-2', deliverableName: `${prefix} 승인단계 산출물`, deliverable: { deliverableName: `${prefix} 승인단계 산출물`, sortOrder: 2 }, approvalSteps: ['pending','approved','rejected','skipped'].map((approvalStatusCode,index) => ({ approvalStepId: String(990801+index), sequenceNo: index+1, approverUserId: index === 0 ? userId : '990099', approvalStatusCode })) });
  const trace = [];
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api/, '');
    const scoped = path === '/master/import' || path === '/projects' || path.startsWith('/projects/') || path === '/pms/settings' || path.startsWith('/pms/template-groups/');
    if (path.startsWith('/auth/')) return route.fallback();
    if (path === '/master/import' && request.method() === 'POST' && request.postDataJSON()?.mode === 'preview') {
      trace.push({ kind: 'fixture-read-preview', method: 'POST', path });
      return route.fulfill({ headers: corsHeaders, status: 200, json: ok({ mode: 'preview', applied: false, summary: { total: 4, create: 1, update: 1, skip: 1, error: 1 }, rows: ['create','update','skip','error'].map((status,index) => ({ entityType: 'site', index, code: `QA-PREVIEW-${index+1}`, name: `${prefix} 반입 검수 ${index+1}`, status, message: `${prefix} ${status} — 서버 저장 없는 브라우저 미리보기` })) }) });
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
      trace.push({ kind: 'blocked-write', method: request.method(), path });
      return route.fulfill({ headers: corsHeaders, status: 409, json: { success: false, data: null, message: 'QA 읽기 전용: 저장/삭제 요청은 전송하지 않습니다.' } });
    }
    if (!scoped || request.method() === 'OPTIONS') return route.fallback();
    const fulfill = data => { trace.push({ kind: 'fixture-read', path }); return route.fulfill({ headers: corsHeaders, status: 200, json: data }); };
    if (path === '/pms/settings') return fulfill(ok({ showCompletedTasks: true, defaultProjectView: 'list', notifyTaskAssignment: false, notifyIssueUpdate: false }));
    if (path.startsWith('/pms/template-groups/')) {
      const kind = path.split('/')[3];
      if (path.endsWith('/history')) return fulfill(ok([]));
      if (Object.hasOwn(templateGroups, kind)) return fulfill(ok(templateGroups[kind]));
    }
    if (path === '/projects') {
      const status = url.searchParams.get('statusCode');
      const search = (url.searchParams.get('search') || '').toLowerCase();
      const rows = projects.filter(project => (!status || project.statusCode === status) && (!search || project.projectName.toLowerCase().includes(search)));
      return fulfill({ ...ok(rows), meta: { page: 1, limit: Number(url.searchParams.get('limit')) || 20, total: rows.length } });
    }
    const match = path.match(/^\/projects\/(9900130[1-4])(?:\/(.*))?$/);
    if (!match) return route.fallback();
    const projectId = match[1];
    const suffix = match[2] || '';
    if (!suffix) return fulfill(ok(projects.find(project => String(project.id) === projectId)));
    if (suffix === 'access') return fulfill(ok({ projectId, currentOwnerUserId: userId, ownerOrganizationId: '99001', features, roles: { isProjectOwner: true, isOwnerOrganizationMember: true, isProjectMember: true, memberRoleCodes: ['pm'], memberAccessLevels: ['owner'], phaseOwnerRoleCodes: ['pm'], memberOrganizationIds: ['99001'] }, policy: {} }));
    if (Object.hasOwn(childData, suffix)) {
      let data = childData[suffix];
      if (Array.isArray(data)) data = data.map(item => ({ ...item, projectId }));
      if (suffix === 'deliverables') data = data.filter(item => !url.searchParams.get('statusCode') || item.statusCode === url.searchParams.get('statusCode'));
      return fulfill(ok(data));
    }
    trace.push({ kind: 'unmapped-synthetic-read', path });
    return route.fulfill({ headers: corsHeaders, status: 501, json: { success: false, data: null, message: `QA 응답 계약 미준비: ${suffix}` } });
  });
  // Run-code can call this exposed function later; trace contains paths only, never tokens.
  await page.exposeFunction('readPmsFixtureTrace', () => trace);
  return {
    mode: 'browser-read-interception-only', ids, userId,
    cases: [
      ...stages.map(stage => ({ id: `pms-${stage}-fixture`, path: `/${stage}`, selector: `[data-grid-id="pms.${stage}.projects"]`, expectedRows: 1 })),
      { id: 'pms-request-detail-fixture', path: '/request', activate: 'first row', selector: '[data-grid-id="pms.request.detail"]', expectedRows: 1 },
      { id: 'pms-my-projects-fixture', path: '/my-projects', selector: '[data-grid-id="pms.my-projects.list"]', expectedRows: 4 },
      ...['members', 'tasks', 'milestones', 'controls', 'deliverables', 'review'].map(managementTab => ({ id: `pms-${managementTab}-fixture`, path: '/project/detail', params: { id: String(ids.execution), managementTab } })),
    ],
    traceRead: 'await page.evaluate(() => window.readPmsFixtureTrace())',
    caveats: ['실제 API/권한/저장 성공 검증 아님', '응답은 현재 소스 타입 기준이며 브라우저 실행 전 준비 상태', 'PMR/PRR 7행 표본: planned/approval_requested/approved/rejected/completed/수동/다른 승인자. 저장 없이 버튼 노출과 disabled 상태만 검사', '명시 fixture 이외 실제 API 조회는 기존 서버 응답 유지', '전용 페이지를 닫으면 route interceptor가 제거됨'],
  };
}
