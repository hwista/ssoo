const inspect = async (page, { port, evidence, targetRoleId }) => {
  const failures = [], errors = [], consoleErrors = [], mutations = [], runs = [];
  page.on('response', response => {
    if (response.status() >= 400 && response.url().includes('/api/')) failures.push({ status: response.status(), url: response.url() });
  });
  page.on('requestfailed', request => {
    if (request.url().includes('/api/') && !request.failure()?.errorText.includes('ERR_ABORTED')) failures.push({ url: request.url(), error: request.failure()?.errorText });
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('request', request => {
    if (request.url().includes('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && !request.url().includes('/auth/')) mutations.push({ method: request.method(), url: request.url() });
  });
  const assert = (value, message) => { if (!value) throw Error(message); };
  const read = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('admin-mdi-tabs')).state);
  const tab = id => page.locator(`[role=tab][data-mdi-tab-id=${JSON.stringify(id)}]`);
  const detail = page.getByRole('dialog', { name: '변경 상세', exact: true });
  const prompt = page.getByRole('alertdialog');
  const appSelect = page.getByRole('combobox', { name: '대상 앱', exact: true });
  const roleSelect = page.getByRole('combobox', { name: '편집할 역할', exact: true });
  const reason = page.getByRole('textbox', { name: /^기능 권한 변경 사유/ });
  const openDetail = async () => {
    await page.getByRole('button', { name: '변경 상세', exact: true }).first().click();
    await detail.waitFor();
    await detail.locator('tbody tr').first().waitFor();
    return detail.getByRole('link', { name: /열기$/ }).first();
  };
  for (const width of [1440, 390]) {
    let stage = 'history';
    try {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.goto(`http://localhost:${port}/operation-history?category=role&subjectId=${encodeURIComponent(targetRoleId)}`);
      const link = await openDetail();
      const href = await link.getAttribute('href');
      const target = new URL(href, `http://localhost:${port}`);
      assert(target.pathname === '/roles' && target.searchParams.get('accessApp') === 'pms' && target.searchParams.get('roleId') === targetRoleId, 'history identifies the owning app and role');
      const identity = await detail.locator('h3').innerText();
      const historyId = (await read()).activeTabId;
      await link.click();
      await detail.waitFor({ state: 'hidden' });
      await reason.waitFor();
      await page.waitForFunction(({ role }) => {
        const label = [...document.querySelectorAll('select')].find(select => [...select.options].some(option => option.value === role));
        return label?.value === role;
      }, { role: targetRoleId });
      assert(await appSelect.inputValue() === 'pms' && await roleSelect.inputValue() === targetRoleId, 'initial app role restored');
      const roleTabId = (await read()).activeTabId;

      stage = 'edit-other-app';
      const loaded = page.waitForResponse(response => response.request().method() === 'GET' && response.url().includes('/access/applications/bms/roles') && response.status() === 200);
      await appSelect.selectOption('bms');
      await loaded;
      await page.waitForFunction(element => !element.disabled && [...element.options].some(option => option.value && !option.disabled), await roleSelect.elementHandle());
      const otherRole = await roleSelect.locator('option').evaluateAll(options => options.find(option => option.value && !option.disabled)?.value);
      assert(otherRole, 'editable BMS role exists');
      await roleSelect.selectOption(otherRole);
      const draft = `앱 역할 이동 보호 검수 ${width} - 저장하지 않음`;
      await reason.fill(draft);
      const editedPath = (await read()).tabs.find(item => item.id === roleTabId).path;

      stage = 'cancel';
      await tab(historyId).click();
      await (await openDetail()).click();
      await prompt.getByRole('heading', { name: '탭 화면 변경', exact: true }).waitFor();
      await prompt.getByRole('button', { name: '취소', exact: true }).click();
      await prompt.waitFor({ state: 'hidden' });
      assert((await read()).tabs.find(item => item.id === roleTabId).path === editedPath, 'cancel preserves pane path');
      await page.keyboard.press('Escape');
      await detail.waitFor({ state: 'hidden' });
      await tab(roleTabId).click();
      assert(await appSelect.inputValue() === 'bms' && await roleSelect.inputValue() === otherRole && await reason.inputValue() === draft, 'cancel preserves app, role and exact draft');

      stage = 'accept';
      await tab(historyId).click();
      await (await openDetail()).click();
      await prompt.getByRole('button', { name: '이동', exact: true }).click();
      await prompt.waitFor({ state: 'hidden' });
      await detail.waitFor({ state: 'hidden', timeout: 5000 });
      await reason.waitFor();
      await page.waitForFunction(({ select, id }) => !select.disabled && select.value === id, { select: await roleSelect.elementHandle(), id: targetRoleId });
      assert(await appSelect.inputValue() === 'pms' && await roleSelect.inputValue() === targetRoleId && await reason.inputValue() === '', 'confirmed navigation restores owner target and discards only confirmed draft');

      stage = 'reload-return';
      await page.reload();
      await reason.waitFor();
      await page.waitForFunction(element => !element.disabled && element.value !== '', await roleSelect.elementHandle());
      assert(await appSelect.inputValue() === 'pms' && await roleSelect.inputValue() === targetRoleId, 'reload preserves owner target');
      await tab(historyId).click();
      await openDetail();
      assert(await detail.locator('h3').innerText() === identity, 'return preserves original history event');
      await page.screenshot({ animations: 'disabled', path: `${evidence}admin-app-role-${width}.png` });
      await page.keyboard.press('Escape');
      await detail.waitFor({ state: 'hidden' });
      runs.push({ width, pass: true, targetRoleId, editedApp: 'bms', editedRole: otherRole, cancelledDraftPreserved: true, confirmedTargetRestored: true, reloadRestored: true, originalHistoryPreserved: true });
    } catch (error) {
      await page.screenshot({ animations: 'disabled', path: `${evidence}admin-app-role-${width}-failure.png` });
      runs.push({ width, pass: false, stage, error: String(error), tabState: await read(), openDialogs: await page.getByRole('dialog').allTextContents() });
      break;
    }
  }
  return { runs, failures, errors, consoleErrors, mutations };
};

process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({ port: 3000, evidence: process.argv[3] ?? 'output/playwright/shared-tab-refine-20261125/', targetRoleId: process.argv[4] ?? '653' })})\n`);
