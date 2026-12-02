// Generates a playwright-cli run-code flow. Requires a normal UI login to the isolated QA origin.
const inspect = async (page, { origin, evidence }) => {
  page.setDefaultTimeout(15000);
  const runs = [], errors = [], consoleErrors = [], httpFailures = [], blockedWrites = [];
  const pendingWrites = new Set();
  let stage = 'setup', profileStatus = 0, holdSave = false, release = () => {};
  const check = (value, message) => { if (!value) throw Error(message); };
  const onError = error => errors.push(error.message);
  const onConsole = message => { if (message.type() === 'error') consoleErrors.push(message.text()); };
  const onResponse = response => { if (response.url().includes('/api/') && response.status() >= 400) httpFailures.push({ status: response.status(), url: response.url(), stage }); };
  page.on('pageerror', onError); page.on('response', onResponse); page.on('console', onConsole);
  const handler = async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (profileStatus && request.method() === 'GET' && path === '/api/sns/profiles/me') {
      await route.fulfill({ status: profileStatus, contentType: 'application/json', body: JSON.stringify({ success: false, error: { statusCode: profileStatus, code: profileStatus === 404 ? 'Not Found' : 'Bad Request', message: '격리 검수용 조회 실패' } }) }); return;
    }
    if (path.startsWith('/api/sns/profiles/') && !['GET', 'OPTIONS', 'HEAD'].includes(request.method())) {
      const task = (async () => {
        blockedWrites.push({ path, method: request.method(), stage });
        if (holdSave) await new Promise(resolve => { release = resolve; });
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { statusCode: 503, message: '격리 검수용 저장 실패' } }) });
      })();
      pendingWrites.add(task);
      try { await task; } finally { pendingWrites.delete(task); }
      return;
    }
    await route.continue();
  };
  const refreshProfile = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('ssoo-user-surface-changed', { detail: { type: 'user.profile.updated' } })));
  const career = () => page.getByRole('dialog', { name: '경력 추가', exact: true, includeHidden: true });
  const discard = () => page.getByRole('alertdialog', { name: '경력 변경 폐기', exact: true });
  const fillCareer = async value => {
    await career().getByRole('textbox', { name: /^프로젝트명/, includeHidden: true }).fill(value);
    await career().getByRole('textbox', { name: /^담당 역할/ }).fill('공용 검수');
    await career().getByLabel(/^시작일/).fill('2026-11-26');
  };
  const openCareer = async () => {
    await page.getByRole('button', { name: '경력 추가', exact: true }).click();
    await career().waitFor();
  };
  await page.route('**/api/**', handler);
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.goto(`${origin}/__user/profile/me?profileView=about`);
      await page.getByRole('button', { name: '경력 추가', exact: true }).waitFor();
      stage = `empty-close-${width}`;
      await openCareer(); await page.keyboard.press('Escape');
      await career().waitFor({ state: 'hidden' });
      check(await page.getByRole('alertdialog').count() === 0, 'unchanged draft must not prompt');
      check(await page.getByRole('button', { name: '경력 추가', exact: true }).evaluate(element => element === document.activeElement), 'empty close restores opener focus');
      runs.push(stage);
      stage = `dirty-cancel-${width}`;
      await openCareer(); await fillCareer(`초안 유지 ${width}`);
      const project = career().getByRole('textbox', { name: /^프로젝트명/, includeHidden: true });
      await project.focus(); await page.keyboard.press('Escape');
      await discard().getByRole('button', { name: '계속 편집' }).click();
      await discard().waitFor({ state: 'hidden' });
      check(await project.inputValue() === `초안 유지 ${width}`, 'cancel retains career draft');
      await page.waitForFunction(element => element === document.activeElement, await project.elementHandle(), { timeout: 5000 });
      await page.screenshot({ path: `${evidence}/career-retained-${width}.png`, animations: 'disabled' });
      runs.push(stage);
      for (const method of ['outside', 'close-button']) {
        stage = `dirty-${method}-${width}`;
        if (method === 'outside') await page.mouse.click(1, 200);
        else await career().getByRole('button', { name: 'Close', exact: true }).click();
        await discard().waitFor();
        check(await project.inputValue() === `초안 유지 ${width}`, 'opening discard confirmation retains underlying draft');
        if (method === 'close-button') await page.screenshot({ path: `${evidence}/career-discard-${width}.png`, animations: 'disabled' });
        await discard().getByRole('button', { name: '계속 편집' }).click();
        await discard().waitFor({ state: 'hidden' });
        check(await project.inputValue() === `초안 유지 ${width}`, 'all exit gestures retain the same draft on cancel');
        runs.push(stage);
      }
      for (const status of [400, 404]) {
        stage = `reload-${status}-retains-${width}`; profileStatus = status;
        await refreshProfile();
        await career().getByRole('alert').filter({ hasText: '프로필을 다시 확인할 때까지 저장할 수 없습니다.' }).waitFor();
        check(await project.inputValue() === `초안 유지 ${width}`, 'same-target load failure retains mounted draft');
        check(await career().getByRole('button', { name: '경력 저장' }).isDisabled(), 'failed profile verification blocks save');
        profileStatus = 0;
        await career().getByRole('button', { name: '프로필 다시 확인' }).click();
        await page.waitForFunction(element => !element.disabled, await project.elementHandle());
        check(await project.inputValue() === `초안 유지 ${width}`, 'recovery retains draft'); runs.push(stage);
      }
      stage = `busy-close-${width}`; holdSave = true;
      const captured = page.waitForRequest(request => request.method() === 'POST' && new URL(request.url()).pathname === '/api/sns/profiles/me/careers');
      await career().getByRole('button', { name: '경력 저장', exact: true }).click(); await captured;
      await page.waitForFunction(element => element.disabled, await project.elementHandle());
      await page.keyboard.press('Escape');
      const busy = page.getByRole('alertdialog', { name: '처리 중인 작업', exact: true });
      await busy.waitFor(); check(await busy.getByRole('button').count() === 1, 'busy dialog has acknowledgement only');
      await page.screenshot({ path: `${evidence}/career-busy-${width}.png`, animations: 'disabled' });
      await busy.getByRole('button', { name: '확인', exact: true }).click();
      holdSave = false; release();
      await page.waitForFunction(element => !element.disabled, await project.elementHandle());
      check(await project.inputValue() === `초안 유지 ${width}`, 'failed save retains draft'); runs.push(stage);
      stage = `discard-${width}`;
      await career().getByRole('button', { name: '취소', exact: true }).click();
      await discard().getByRole('button', { name: '변경 버리고 닫기' }).click();
      await career().waitFor({ state: 'hidden' });
      await openCareer(); check(await career().getByRole('textbox', { name: /^프로젝트명/, includeHidden: true }).inputValue() === '', 'explicit discard resets only this draft');
      await page.keyboard.press('Escape'); await career().waitFor({ state: 'hidden' }); runs.push(stage);
    }
    check(errors.length === 0, 'no runtime errors');
    check(httpFailures.every(item => item.url.includes('/api/sns/profiles/') && [400, 404, 503].includes(item.status)), 'no unrelated API failures');
    check(consoleErrors.every(message => /Failed to load resource.*(?:400|404|503)/.test(message)), 'only injected HTTP failures may appear in console');
    check(blockedWrites.length === 2, 'only two intentionally failed career saves, all blocked before server');
    return { passed: true, runs, errors, consoleErrors, httpFailures, blockedWrites, forwardedBusinessWrites: 0, faultInjection: true };
  } catch (error) {
    await page.screenshot({ path: `${evidence}/failure.png`, animations: 'disabled' });
    return { passed: false, stage, error: String(error), runs, errors, consoleErrors, httpFailures, blockedWrites, faultInjection: true };
  } finally {
    release(); await Promise.all([...pendingWrites]); await page.unroute('**/api/**', handler);
    page.off('pageerror', onError); page.off('response', onResponse); page.off('console', onConsole);
  }
};
process.stdout.write(`async page => (${inspect.toString()})(page, ${JSON.stringify({ origin: process.argv[2] ?? 'http://localhost:3504', evidence: process.argv[3] ?? 'output/playwright/shared-editor-ux-20261126' })})\n`);
