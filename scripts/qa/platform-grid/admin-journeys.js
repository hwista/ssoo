/* Dedicated page with inherited authentication. UI reads, navigation and editor cancellation only.
 * Returns failures/skips separately. Does not claim browser verification until root runs it.
 */
async (initialPage, { runDir = 'output/playwright/platform-grid-standard-20261113' } = {}) => {
  const page = await initialPage.context().newPage();
  await page.bringToFront();
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  const output = runDir;
  const report = { evidenceKind: 'ADMIN_JOURNEYS_REAL_THEN_READ_RESPONSE_FIXTURE', cases: [], consoleErrors: [], runtimeErrors: [], failedRequests: [], httpErrors: [], apiReads: [], blockedWrites: [] };
  page.on('console', message => { if (message.type() === 'error') report.consoleErrors.push(message.text()); });
  page.on('pageerror', error => report.runtimeErrors.push(error.message));
  page.on('requestfailed', request => report.failedRequests.push({ url: request.url(), method: request.method(), reason: request.failure()?.errorText }));
  page.on('response', response => {
    const url = response.url();
    if (url.includes('/api/')) {
      if (response.request().method() === 'GET') report.apiReads.push({ url, status: response.status(), fixture: response.headers()['x-ssoo-qa-response-fixture'] ?? null });
      if (response.status() >= 400) report.httpErrors.push({ url, status: response.status() });
    }
  });
  // Keep authentication refresh requests untouched; block only writes in programs this script opens.
  await page.route(url => /^\/api\/(?:access\/(?:ops|participation)|organizations)(?:\/|$)/.test(url.pathname), async route => {
    const request = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
    report.blockedWrites.push({ url: request.url(), method: request.method() });
    await route.abort('blockedbyclient');
  });
  const visibleGrid = id => page.locator(`[data-grid-id="${id}"]:not([aria-hidden="true"] *):visible`).first();
  const go = async (path, id) => {
    await page.waitForLoadState("networkidle", { timeout: 30000 });
    await page.goto(`http://localhost:3000${path}`, { waitUntil: 'domcontentloaded' });
    if (id) await visibleGrid(id).waitFor({ state: 'visible', timeout: 25000 });
    await page.waitForLoadState('networkidle', { timeout: 30000 });
  };
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const run = async (width, name, evidence, action) => {
    const entry = { width, name, evidence, status: 'running' };
    report.cases.push(entry);
    try { Object.assign(entry, await action()); await page.waitForLoadState('networkidle', {timeout:30000}); entry.status = entry.skipped ? 'unverified' : 'passed'; }
    catch (error) { entry.status = 'failed'; entry.error = error.message; }
    entry.url = page.url();
    try { entry.screenshot = `${output}/admin-journey-${width}-${name}.png`; await page.screenshot({ path: entry.screenshot, fullPage: true }); } catch (error) { entry.screenshotError = error.message; }
  };
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await run(width, 'application-grant-return', 'real-api', async () => {
      await go('/applications', 'admin.applications');
      await visibleGrid('admin.applications').getByRole('button', { name: 'BMS 이용권 보기', exact: true }).click();
      await visibleGrid('admin.service-grants').waitFor({ state: 'visible', timeout: 20000 });
      if(width===390)await page.getByRole('button',{name:'검색 조건 펼치기',exact:true}).click();
      const select = page.getByRole('combobox', { name: '애플리케이션', exact: true });
      await select.waitFor({ state: 'visible' });
      check(await select.inputValue() === 'bms', 'BMS 이용권 진입 후 애플리케이션 필터가 bms이 아님');
      const heading = page.getByRole('heading', { name: '서비스 이용권 관리', exact: true });
      check(await heading.isVisible(), '도착 프로그램 제목 누락');
      const arrival = { url: page.url(), filter: await select.inputValue(), heading: await heading.innerText() };
      await page.getByRole('button', { name: '애플리케이션 기준 보기', exact: true }).click();
      await visibleGrid('admin.applications').waitFor({ state: 'visible', timeout: 15000 });
      check(await visibleGrid('admin.applications').getByRole('button', { name: 'BMS 이용권 보기', exact: true }).isVisible(), '복귀 후 BMS 대상·작업 유실');
      await page.waitForTimeout(750);return { arrival, returnedGrid: 'admin.applications', settled: true };
    });
    await run(width, 'grid-tools', 'real-api', async () => {
      await go('/applications', 'admin.applications');
      const grid = visibleGrid('admin.applications');
      let filterResult = 'desktop branch only';
      if (width === 1440) {
        const field = grid.locator('.ag-floating-filter[col-id="name"] input').first();
        await field.fill('BMS');
        await page.waitForFunction(() => {
          const grid = [...document.querySelectorAll('[data-grid-id="admin.applications"]')].find(el => el.getBoundingClientRect().width > 0);
          return grid?.querySelectorAll('.ag-row[row-id]:not(.ag-full-width-row)').length === 1;
        }, null, { timeout: 10000 });
        check(await grid.getByRole('button', { name: 'BMS 이용권 보기', exact: true }).isVisible(), '필터 후 BMS 행 작업 유실');
        await field.fill('');
        await page.waitForFunction(() => {
          const grid = [...document.querySelectorAll('[data-grid-id="admin.applications"]')].find(el => el.getBoundingClientRect().width > 0);
          return grid?.querySelectorAll('.ag-row[row-id]:not(.ag-full-width-row)').length === 5;
        }, null, { timeout: 10000 });
        filterResult = 'BMS 필터 1행 → 해제 5행';
      }
      await grid.getByRole('button', { name: '열 설정', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: '열 설정', exact: true });
      await dialog.waitFor({ state: 'visible' });
      const checkbox = dialog.getByRole('checkbox', { name: '이용 정책 표시', exact: true });
      const wasChecked = await checkbox.isChecked();
      await checkbox.click();
      check(await checkbox.isChecked() !== wasChecked, '열 표시 설정 토글 실패');
      await checkbox.click();
      check(await checkbox.isChecked() === wasChecked, '열 표시 설정 복원 실패');
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      return { filterResult, visibility: '이용 정책 토글 후 원상 복원', persistedViewSaved: false };
    });
    await run(width, 'membership-history-diff', 'real-api', async () => {
      const attempts = [];
      for (let index = 0; index < 3; index++) {
        await go('/memberships', 'admin.memberships');
        const buttons = visibleGrid('admin.memberships').getByRole('button', { name: '변경 이력', exact: true });
        await buttons.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
        if (await buttons.count() <= index) break;
        const button = buttons.nth(index);
        const subjectId = await button.evaluate(el => el.closest('[data-ssoo-mobile-record]')?.getAttribute('data-row-id') || el.closest('.ag-row')?.getAttribute('row-id'));
        await button.click();
        await visibleGrid('admin.history').waitFor({ state: 'visible', timeout: 20000 });
        const historyContext = await page.locator('body').innerText();
        check(historyContext.includes(subjectId), '변경 이력 진입 후 소속 대상 ID 문맥 누락');
        const details = visibleGrid('admin.history').getByRole('button', { name: '변경 상세', exact: true });
        await details.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
        if (!await details.count()) { attempts.push({ subjectId, result: '실제 이력 없음' }); continue; }
        await details.first().click();
        const section = page.getByRole('region', { name: '선택한 이력 상세', exact: true });
        await section.locator('table').waitFor({ state: 'visible', timeout: 20000 });
        const fields = section.getByRole('button', { name: '전체 항목 보기', exact: true });
        if (await fields.isVisible()) await fields.click();
        const table = section.locator('table');
        check(await table.locator('tbody tr').count() > 0, '실제 변경 비교 표 내용 없음');
        const headers = await table.locator('thead').innerText();
        check(['항목', '이전 값', '현재 값'].every(label => headers.includes(label)), '비교 표 열 제목 누락');
        await page.waitForTimeout(500);await table.locator('thead').scrollIntoViewIfNeeded();const panel=page.locator('[data-ssoo-data-grid-second-panel]').filter({visible:true}).first();const panelBounds=await panel.boundingBox();check(panelBounds.height>=200,'비교 패널이 너무 낮아 표를 읽기 어려움');await table.locator('tbody tr').first().scrollIntoViewIfNeeded();return { subjectId, attempts, detailRows: await table.locator('tbody tr').count(), headers, panelHeight:panelBounds.height };
      }
      return { skipped: true, reason: '첫 3개 실제 소속에서 비교 가능한 이력을 찾지 못함. fixture로 실제 이력 통과를 대체하지 않음.', attempts };
    });
  }
  const installFixtures = /* playwright-cli run-code: install in an authenticated Admin page, then navigate normally.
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
};
  const fixture = await installFixtures(page);
  report.fixtureMetadata = { evidenceKind: fixture.evidenceKind, exactGetPaths: fixture.exactGetPaths };
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    for (const kind of ['organization', 'user']) {
      await run(width, `${kind}-permission-cancel`, 'read-response-fixture-not-database', async () => {
        const path = kind === 'organization' ? '/organization-permissions' : '/user-permissions';
        await go(path, `admin.permissions.${kind}`);
        const grid = visibleGrid(`admin.permissions.${kind}`);
        const id = `grid-fixture-${kind}-active`;
        const row = width === 390 ? grid.locator(`[data-row-id="${id}"]`) : grid.locator(`.ag-row[row-id="${id}"]`);
        await row.getByRole('button', { name: '변경', exact: true }).click();
        const dialog = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: '저장', exact: true }) });
        await dialog.waitFor({ state: 'visible', timeout: 10000 });
        const footerGap = await dialog.evaluate(d=>{const buttons=[...d.querySelectorAll('button')];const save=buttons.find(b=>b.textContent.trim()==='저장'),cancel=buttons.find(b=>b.textContent.trim()==='취소');const a=save.getBoundingClientRect(),b=cancel.getBoundingClientRect();return innerWidth<640?Math.max(a.top,b.top)-Math.min(a.bottom,b.bottom):Math.max(a.left,b.left)-Math.min(a.right,b.right);});
        check(Math.abs(footerGap-8)<=1, '편집창 저장·취소 공용 간격8px 불일치: '+footerGap);
        const target = dialog.getByRole('combobox').first();
        check(await target.inputValue() === `grid-fixture-${kind}-target`, '편집 대상 ID 불일치');
        check(await target.isDisabled(), '기존 권한 편집 중 대상 변경이 잠기지 않음');
        const reason = dialog.getByLabel('변경 사유', { exact: true });
        const originalReason = await reason.inputValue();
        await reason.fill(`${originalReason} 취소 검증용 미저장 입력`);
        await dialog.getByRole('button', { name: '취소', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        check(await row.getByRole('button', { name: '변경', exact: true }).isVisible(), '취소 후 동일 대상 행/작업 유실');
        await row.getByRole('button', { name: '변경', exact: true }).click();
        await dialog.waitFor({ state: 'visible' });
        check(await dialog.getByLabel('변경 사유', { exact: true }).inputValue() === originalReason, '취소한 미저장 입력이 다음 편집에 남음');
        await dialog.getByRole('button', { name: '취소', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        return { rowId: id, targetId: `grid-fixture-${kind}-target`, cancelledDraftDiscarded: true, rowContextPreserved: true };
      });
    }
  }
  report.noBusinessWrites = report.blockedWrites.length === 0;
  report.summary = report.cases.reduce((summary, entry) => { summary[entry.status] = (summary[entry.status] || 0) + 1; return summary; }, {});
  // Leave the final fixture page open for root's manual screenshot review; it is explicitly labelled.
  report.qaPageUrl = page.url();
  return report;
}
