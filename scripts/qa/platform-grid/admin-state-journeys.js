/* Admin presentation regressions. Real reads, browser-local views and cancelled drafts only. */
async (initial, { runDir }) => {
  const page = await initial.context().newPage();
  await page.bringToFront();
  page.setDefaultTimeout(15000);
  const report = { cases: [], errors: [], httpErrors: [], blockedWrites: [] };
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) report.httpErrors.push({ url: response.url().split('?')[0], status: response.status() }); });
  await page.route(url => url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/'), async route => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())) return route.continue();
    report.blockedWrites.push({ method: route.request().method(), url: route.request().url().split('?')[0] });
    await route.abort('blockedbyclient');
  });
  const grid = id => page.locator(`[data-grid-id="${id}"]`).filter({ visible: true }).first();
  const go = async (path, id) => {
    await page.goto(`http://localhost:3000${path}`);
    await grid(id).waitFor();
    await page.waitForLoadState('networkidle');
  };
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  const run = async (name, action) => {
    const entry = { name };
    report.cases.push(entry);
    try { Object.assign(entry, await action()); entry.status = 'passed'; }
    catch (error) {
      entry.status = 'failed'; entry.error = error.message;
      entry.screenshot = `${runDir}/${name}-failed.png`;
      await page.screenshot({ path: entry.screenshot }).catch(() => {});
    }
  };
  let originalViews;
  try {
    await run('saved-view-width-order-pinning-and-breakpoint-return', async () => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await go('/applications', 'admin.applications');
      originalViews = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('ssoo:grid:') && key.includes('admin.applications'))));
      const app = grid('admin.applications');
      await app.getByRole('button', { name: '열 설정', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: '열 설정', exact: true });
      await dialog.getByRole('checkbox', { name: '이용 정책 표시', exact: true }).uncheck();
      await dialog.getByRole('spinbutton', { name: '식별자·이름 너비', exact: true }).fill('230');
      await dialog.getByRole('combobox', { name: '식별자·이름 고정', exact: true }).click();
      await page.getByRole('option', { name: '왼쪽 고정', exact: true }).click();
      await dialog.getByRole('button', { name: '식별자·이름 앞으로', exact: true }).click();
      const viewName = 'QA 어드민 배치 회귀';
      await dialog.getByRole('textbox', { name: '보기 이름', exact: true }).fill(viewName);
      await dialog.getByRole('button', { name: '보기 저장', exact: true }).click();
      await dialog.getByRole('button', { name: '닫기', exact: true }).click();
      const filter = app.locator('.ag-floating-filter[col-id="name"] input').first();
      await filter.fill('BMS');
      await page.waitForTimeout(500);
      await page.setViewportSize({ width: 390, height: 844 });
      await app.locator('[data-ssoo-mobile-record]').first().waitFor();
      await page.waitForTimeout(500);
      assert(await app.getByRole('button', { name: 'BMS 이용권 보기', exact: true }).count() === 1, 'Filtered target was lost on mobile');
      await page.screenshot({ path: `${runDir}/saved-view-mobile.png` });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await filter.waitFor();
      assert(await filter.inputValue() === 'BMS', 'Filter lost on desktop return');
      await page.reload();
      await app.waitFor();
      await page.waitForLoadState('networkidle');
      assert((await app.getByRole('combobox', { name: '목록 보기', exact: true }).innerText()).includes(viewName), 'Saved view not restored on refresh');
      await app.getByRole('button', { name: '열 설정', exact: true }).click();
      assert(!await dialog.getByRole('checkbox', { name: '이용 정책 표시', exact: true }).isChecked(), 'Hidden column not restored');
      assert(await dialog.getByRole('spinbutton', { name: '식별자·이름 너비', exact: true }).inputValue() === '230', 'Column width not restored');
      assert((await dialog.getByRole('combobox', { name: '식별자·이름 고정', exact: true }).innerText()).includes('왼쪽'), 'Column pinning not restored');
      assert(await dialog.getByRole('button', { name: '식별자·이름 앞으로', exact: true }).isDisabled(), 'Column order not restored');
      await dialog.getByRole('button', { name: '보기 삭제', exact: true }).click();
      await dialog.getByRole('button', { name: '열 초기화', exact: true }).click();
      await dialog.getByRole('button', { name: '닫기', exact: true }).click();
      await page.screenshot({ path: `${runDir}/saved-view-restored.png` });
      return { filterAcrossWidths: true, savedViewAfterReload: true, removedQaView: true };
    });
    for (const width of [1440, 390]) {
      await run(`exceptions-current-and-history-${width}`, async () => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
        const responseFor = () => page.waitForResponse(response =>
          new URL(response.url()).pathname === '/api/access/ops/exceptions' && response.request().method() === 'GET');
        const firstResponse = responseFor();
        await page.goto('http://localhost:3000/user-permissions?tab=exceptions');
        const current = (await (await firstResponse).json()).data;
        const toggle = page.getByRole('checkbox', { name: '비활성 포함', exact: true });
        await page.waitForLoadState('networkidle');
        assert(!await toggle.isChecked() && current.filters.includeInactive === false, 'Unchecked filter included inactive exceptions');
        const isCurrent = item => item.isActive && (!item.expiresAt || Date.parse(item.expiresAt) > Date.now());
        assert(current.items.every(isCurrent), 'Default results contain revoked or expired exceptions');
        const historyResponse = responseFor();
        await toggle.check();
        const history = (await (await historyResponse).json()).data;
        await page.waitForLoadState('networkidle');
        assert(history.filters.includeInactive === true, 'History filter was not applied');
        assert(history.items.some(item => !isCurrent(item)), 'Existing historical exceptions are not reachable');
        await grid('admin.exceptions').waitFor();
        await page.screenshot({ path: `${runDir}/exceptions-history-${width}.png` });
        await toggle.uncheck();
        await page.waitForLoadState('networkidle');
        await page.screenshot({ path: `${runDir}/exceptions-current-${width}.png` });
        return { currentCount: current.total, historyCount: history.total, currentOnly: true, historyReachable: true };
      });
    }
    const editors = [
      { id: 'users', route: '/users', grid: 'admin.users', action: '정보 수정', title: '사용자 수정', input: '#admin-user-userName' },
      { id: 'organizations', route: '/organizations', grid: 'admin.organizations', action: '정보 수정', title: '조직 수정', label: '조직명' },
      { id: 'codes', route: '/codes', grid: 'admin.codes', action: '수정', title: '코드 수정', input: '[data-testid="code-form-name"]' },
    ];
    for (const width of [1440, 390]) for (const editor of editors) {
      await run(`${editor.id}-draft-resize-cancel-${width}`, async () => {
        await page.keyboard.press('Escape');
        await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
        await go(editor.route, editor.grid);
        const button = grid(editor.grid).getByRole('button', { name: editor.action, exact: true }).first();
        await button.click();
        const dialog = page.getByRole('dialog', { name: editor.title, exact: true });
        const field = editor.input ? dialog.locator(editor.input) : dialog.getByLabel(editor.label, { exact: true });
        const before = await field.inputValue();
        await field.fill(`${before} QA 미저장`);
        await page.setViewportSize({ width: width === 390 ? 1440 : 390, height: width === 390 ? 1000 : 844 });
        assert(await field.inputValue() === `${before} QA 미저장`, 'Draft lost on viewport change');
        const bounds = await dialog.evaluate(el => ({ width: el.clientWidth, scrollWidth: el.scrollWidth }));
        assert(bounds.scrollWidth <= bounds.width + 1, 'Editor overflows horizontally');
        const cancel = dialog.getByRole('button', { name: '취소', exact: true });
        await cancel.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${runDir}/${editor.id}-draft-${width}.png` });
        await cancel.click();
        await dialog.waitFor({ state: 'hidden' });
        await button.click();
        assert(await field.inputValue() === before, 'Cancelled draft leaked into next edit');
        await dialog.getByRole('button', { name: '취소', exact: true }).click();
        return { originalTargetPresent: before.length > 0, draftRetainedOnResize: true, cancelledDraftDiscarded: true, bounds };
      });
    }
    return report;
  } finally {
    if (originalViews) await page.evaluate(saved => {
      for (const key of Object.keys(localStorage)) if (key.startsWith('ssoo:grid:') && key.includes('admin.applications')) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
    }, originalViews);
    await page.close();
  }
}
