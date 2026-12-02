/* playwright-cli run-code: install in an authenticated Admin page, then navigate normally.
 * READ-RESPONSE FIXTURE ONLY. No database writes and no login/users/catalog mocks.
 * Close this dedicated browser page to remove routes. Never use mutation success as evidence.
 */
async page => {
  const now = '2026-11-13T03:00:00.000Z';
  const future = '2099-01-01T00:00:00.000Z';
  const past = '2020-01-01T00:00:00.000Z';
  const permission = (kind, id, values = {}) => ({
    id: `grid-fixture-${kind}-${id}`, targetId: `grid-fixture-${kind}-target`,
    targetName: `검수 응답 예시 · ${kind === 'organization' ? '플랫폼 운영 조직' : '운영 담당 사용자'}`,
    permissionCode: 'admin.read', permissionName: '검수 응답 예시 · 공통 관리 조회',
    effect: 'grant', effectiveFrom: null, effectiveTo: null, isActive: true,
    effective: true, inactiveReason: null, reason: '조회 응답만 대체한 UI 검수 자료입니다. 실제 권한이 아닙니다.',
    updatedAt: now, ...values,
  });
  const commonRows = kind => [
    permission(kind, 'active'),
    permission(kind, 'future', { effectiveFrom: future, effective: false, inactiveReason: '적용 시작 전', effect: 'revoke' }),
    permission(kind, 'expired', { effectiveTo: past, effective: false, inactiveReason: '적용 기간 만료', reason: '긴 사유 줄바꿈 검수: 만료된 기록과 실제 접근 가능 여부를 혼동하지 않고 변경 또는 회수를 선택할 수 있어야 합니다.' }),
    permission(kind, 'revoked', { isActive: false, effective: false, inactiveReason: '회수됨' }),
  ];
  const membership = (id, values = {}) => ({
    id: `grid-fixture-membership-${id}`, userId: 'grid-fixture-user-target', userName: '검수 응답 예시 사용자',
    organizationId: 'grid-fixture-organization-target', organizationName: '검수 응답 예시 조직',
    isPrimary: true, isLeader: false, positionCode: null, effectiveFrom: null, effectiveTo: null,
    isActive: true, effective: true, reason: 'READ-RESPONSE FIXTURE', updatedAt: now, ...values,
  });
  const grant = (id, values = {}) => ({
    id: `grid-fixture-grant-${id}`, userId: 'grid-fixture-user-target', userName: '검수 응답 예시 사용자',
    organizationId: 'grid-fixture-organization-target', organizationName: '검수 응답 예시 조직',
    serviceCode: 'bms', roleCode: 'user', expiresAt: null, isActive: true, sourceCode: 'manual',
    effective: true, inactiveReason: null, reason: 'READ-RESPONSE FIXTURE', updatedAt: now, ...values,
  });
  const fixedLists = {
    '/api/access/ops/common-permissions/organization': commonRows('organization'),
    '/api/access/ops/common-permissions/user': commonRows('user'),
    '/api/access/participation/memberships': [membership('active'), membership('inactive', { isActive: false, effective: false }), membership('future', { effectiveFrom: future, effective: false })],
    '/api/access/participation/grants': [grant('active'), grant('inactive', { isActive: false, effective: false, inactiveReason: '회수됨' }), grant('legacy', { organizationId: null, organizationName: null }), grant('expired', { expiresAt: past, effective: false, inactiveReason: '이용 기간 만료' })],
  };
  const exception = (axis, subject, id, values = {}) => ({
    id: `grid-fixture-exception-${axis}-${id}`, userId: subject.userId, loginId: subject.loginId,
    userName: subject.userName, displayName: subject.displayName, roleCode: subject.roleCode,
    permissionCode: axis === 'action' ? 'admin.read' : 'document.read',
    permissionName: axis === 'action' ? '검수 응답 예시 · 공통 기능 조회' : '검수 응답 예시 · 문서 조회',
    exceptionAxis: axis, effectType: 'grant', targetOrgId: null, targetOrgName: null,
    targetObjectType: axis === 'object' ? 'document' : null,
    targetObjectId: axis === 'object' ? 'grid-fixture-document-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' : null,
    appliedByUserId: null, appliedAt: now, expiresAt: null, reason: '실제 권한이 아닌 조회 응답 예시', memo: null,
    isActive: true, createdAt: now, updatedAt: now, ...values,
  });
  const paths = [...Object.keys(fixedLists), '/api/access/ops/inspect'];
  const isFixturePath = pathname => paths.some(path => pathname === path || pathname.startsWith(`${path}/`));
  const requests = [];
  await page.route(url => isFixturePath(url.pathname), async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS' || request.method() === 'HEAD') { await route.continue(); return; }
    if (request.method() !== 'GET') {
      requests.push({ method: request.method(), path: url.pathname, blocked: true });
      await route.abort('blockedbyclient');
      return;
    }
    if (!paths.includes(url.pathname)) { await route.continue(); return; }
    requests.push({ method: 'GET', path: url.pathname, query: url.search, readResponseFixture: true });
    if (url.pathname === '/api/access/ops/inspect') {
      // Preserve the real subject and policy snapshot; replace only previously empty display branches.
      const response = await route.fetch();
      if (!response.ok()) { await route.fulfill({ response }); return; }
      const body = await response.json();
      if (!body.data?.subject) { await route.fulfill({ response }); return; }
      body.data.permissionExceptions = {
        action: [exception('action', body.data.subject, 'grant'), exception('action', body.data.subject, 'deny', { effectType: 'revoke', expiresAt: future })],
        object: [exception('object', body.data.subject, 'grant'), exception('object', body.data.subject, 'revoked', { isActive: false, expiresAt: past })],
      };
      await route.fulfill({ response, headers: { ...response.headers(), 'x-ssoo-qa-response-fixture': 'read-only' }, json: body });
      return;
    }
    const status = url.searchParams.get('status') ?? 'all';
    const rows = fixedLists[url.pathname].filter(row => status === 'all' || (status === 'active' ? row.isActive : !row.isActive));
    const pageNumber = Number(url.searchParams.get('page') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 20);
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'x-ssoo-qa-response-fixture': 'read-only', 'access-control-allow-origin': request.headers()['origin'] || 'http://localhost:3000', 'access-control-allow-credentials': 'true' }, json: {
      success: true, data: { items: rows.slice((pageNumber - 1) * pageSize, pageNumber * pageSize), total: rows.length, page: pageNumber, pageSize },
    } });
  });
  const installMarker = () => {
    const mark = () => {
      if (!document.documentElement) return;
      document.documentElement.dataset.ssooQaResponseFixture = 'admin-grid-read-only';
      if (!document.body || document.getElementById('ssoo-qa-response-fixture-marker')) return;
      const banner = document.createElement('aside');
      banner.id = 'ssoo-qa-response-fixture-marker';
      banner.textContent = 'QA: 조회 응답 예시 · 실제 운영 데이터 아님 · 저장 검증 제외';
      banner.style.cssText = 'position:fixed;right:8px;bottom:4px;z-index:2147483647;padding:4px 8px;background:#fff7dc;color:#5d4500;border:1px solid #b8942f;border-radius:4px;font:12px sans-serif;pointer-events:none;max-width:calc(100vw - 16px)';
      document.body.appendChild(banner);
    };
    mark();
    document.addEventListener('DOMContentLoaded', mark, { once: true });
  };
  await page.addInitScript(installMarker);
  await page.evaluate(installMarker);
  const cases = [
    { path: '/organization-permissions', grid: 'admin.permissions.organization', status: 'all', rowIds: commonRows('organization').map(row => row.id), expected: ['변경', '회수', '변경 이력', '재부여'], checks: '활성/미래/만료 행 변경+회수+이력; 회수 행 재부여+이력, 회수 버튼 없음' },
    { path: '/user-permissions', grid: 'admin.permissions.user', status: 'all', rowIds: commonRows('user').map(row => row.id), expected: ['변경', '회수', '변경 이력', '재부여'], checks: '작업 3개 줄바꿈·같은 높이·긴 사유 보존' },
    { path: '/access-diagnosis', grid: ['admin.diagnosis.exceptions.action', 'admin.diagnosis.exceptions.object'], setup: '기존 사용자 한 명 선택. /access-diagnosis?userId=<실제 사용자 ID>도 가능. /inspect 실제 응답 중 예외 목록만 대체.', expected: ['검수 응답 예시 · 공통 기능 조회', '검수 응답 예시 · 문서 조회', '허용', '차단', '회수됨'] },
    { path: '/memberships', grid: 'admin.memberships', status: 'all', expected: ['소속 변경', '조직 이동', '소속 종료', '다시 배치', '변경 이력'], checks: '활성·미래 행 기존 주 작업 3개+이력; 종료 행 다시 배치+이력' },
    { path: '/service-grants', grid: 'admin.service-grants', status: 'all', expected: ['변경', '회수', '재부여', '변경 이력'], checks: '기존 조직 없는 이용권은 변경 없음, 회수+이력 유지; 회수된 이용권은 재부여+이력' },
  ];
  return { installed: true, evidenceKind: 'READ_RESPONSE_FIXTURE_NOT_DATABASE', exactGetPaths: paths, cases,
    instructions: '설치 뒤 전체 새로고침/새 경로 이동으로 React Query 기존 캐시를 비우고 조회하세요. 상태 필터 전체 기록 선택. 변경/재부여 클릭은 편집기 표시까지만 확인하고 닫기; 저장·회수 확정 금지. 별도 QA page를 닫으면 route 해제.',
    interceptedRequestsAtInstall: requests };
}
