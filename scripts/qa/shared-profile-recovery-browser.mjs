// Run through playwright-cli after normal UI login. Write requests are intercepted, never forwarded.
const inspect = async (page, { origin, evidence }) => {
  page.setDefaultTimeout(15000);
  const runs = [], errors = [], consoleErrors = [], responses = [], blockedWrites = [];
  const pendingWrites = new Set();
  let stage = 'setup', failureStatus = 0, hold = false, release = () => {};
  const check = (value, message) => { if (!value) throw Error(message); };
  const onError = error => errors.push(error.message);
  const onConsole = message => { if (message.type() === 'error') consoleErrors.push(message.text()); };
  const onResponse = response => { if (response.url().includes('/api/') && response.status() >= 400) responses.push({ stage, status: response.status(), url: response.url() }); };
  page.on('pageerror', onError); page.on('console', onConsole); page.on('response', onResponse);
  const handler = async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (failureStatus && path === '/api/sns/profiles/me' && request.method() === 'GET') {
      await route.fulfill({ status: failureStatus, contentType: 'application/json', body: JSON.stringify({ success: false, error: { statusCode: failureStatus, message: '격리 검수용 조회 실패' } }) }); return;
    }
    if (path.startsWith('/api/sns/profiles/') && !['GET', 'OPTIONS', 'HEAD'].includes(request.method())) {
      const task = (async () => {
        blockedWrites.push({ path, method: request.method(), stage });
        if (hold) await new Promise(resolve => { release = resolve; });
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { statusCode: 503, message: '격리 검수용 저장 실패' } }) });
      })();
      pendingWrites.add(task);
      try { await task; } finally { pendingWrites.delete(task); }
      return;
    }
    await route.continue();
  };
  const refreshProfile = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('ssoo-user-surface-changed', { detail: { type: 'user.profile.updated' } })));
  await page.route('**/api/**', handler);
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      for (const [id, status, title] of [['not-an-id', 400, '프로필 주소를 확인해 주세요'], ['899999999', 404, '프로필을 찾을 수 없습니다']]) {
        stage = `actual-target-${status}-${width}`;
        const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === `/api/sns/profiles/${id}`);
        await page.goto(`${origin}/__user/profile/${id}`);
        const response = await responsePromise;
        check(response.status() === status, `actual API must return ${status}`);
        const panel = page.locator('[data-ssoo-error]').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
        await panel.waitFor();
        check(await panel.getByRole('link', { name: '서비스 이용 확인 (Admin)' }).count() === 0, 'invalid/missing target is not presented as service access failure');
        await panel.getByRole('link', { name: '홈으로 이동', exact: true }).waitFor();
        await page.screenshot({ path: `${evidence}/profile-target-${status}-${width}.png`, animations: 'disabled' });
        runs.push(stage);
      }
      stage = `temporary-failure-${width}`; failureStatus = 500;
      await page.goto(`${origin}/__user/profile/me`);
      await page.getByRole('heading', { name: '프로필을 불러오지 못했습니다', exact: true }).waitFor();
      check(await page.getByRole('heading', { name: '프로필 주소를 확인해 주세요', exact: true }).count() === 0, 'server error is not an invalid address');
      failureStatus = 0;
      await page.getByRole('button', { name: '다시 시도', exact: true }).click();
      await page.getByRole('button', { name: '프로필 기본 정보 편집', exact: true }).waitFor(); runs.push(stage);
      stage = `settings-draft-${width}`;
      await page.goto(`${origin}/__user/settings`);
      const bio = page.getByRole('textbox', { name: '프로필 소개', exact: true });
      await bio.waitFor();
      const originalBio = await bio.inputValue();
      await bio.fill(`설정 초안 보존 ${width}`); failureStatus = 404;
      await refreshProfile();
      await page.getByRole('heading', { name: '프로필을 찾을 수 없습니다', exact: true }).waitFor();
      check(await bio.inputValue() === `설정 초안 보존 ${width}`, 'settings draft remains visible after profile failure');
      check(await bio.isDisabled(), 'unverified profile form is locked');
      failureStatus = 0;
      await page.getByRole('button', { name: '다시 시도', exact: true }).click();
      await page.waitForFunction(element => !element.matches(':disabled'), await bio.elementHandle());
      check(await bio.inputValue() === `설정 초안 보존 ${width}`, 'settings recovery preserves draft');
      runs.push(stage);
      await bio.fill(originalBio);
      await page.goto(`${origin}/__user/profile/me`);
      await page.getByRole('button', { name: '프로필 기본 정보 편집', exact: true }).click();
      const name = page.getByRole('textbox', { name: '표시 이름', exact: true });
      const avatar = page.getByRole('textbox', { name: '프로필 이미지 URL', exact: true });
      await name.fill(`저장 보류 ${width}`);
      stage = `profile-save-lock-${width}`; hold = true;
      const captured = page.waitForRequest(request => request.method() === 'PUT' && new URL(request.url()).pathname === '/api/sns/profiles/me');
      await page.getByRole('button', { name: '프로필 기본 정보 저장', exact: true }).click(); await captured;
      await page.waitForFunction(element => element.matches(':disabled'), await name.elementHandle());
      check(await avatar.isDisabled(), 'avatar field is also locked while saving');
      await page.screenshot({ path: `${evidence}/profile-save-lock-${width}.png`, animations: 'disabled' });
      hold = false; release();
      await page.waitForFunction(element => !element.matches(':disabled'), await name.elementHandle());
      check(await name.inputValue() === `저장 보류 ${width}`, 'failed save keeps current draft');
      await page.getByRole('button', { name: '편집 취소', exact: true }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: '변경 버리기', exact: true }).click();
      runs.push(stage);
    }
    check(errors.length === 0, 'no runtime errors');
    check(blockedWrites.length === 2, 'only two intercepted profile saves');
    check(responses.every(item => item.url.includes('/api/sns/profiles/') && [400, 404, 500, 503].includes(item.status)), 'no unrelated API failures');
    check(consoleErrors.every(message => /Failed to load resource.*(?:400|404|500|503)/.test(message)), 'only tested HTTP errors in console');
    return { passed: true, runs, errors, consoleErrors, responses, blockedWrites, forwardedBusinessWrites: 0, note: 'Direct target 400/404 use actual QA API; 500/503 and own-profile 404 are injected.' };
  } catch (error) {
    await page.screenshot({ path: `${evidence}/profile-recovery-failure.png`, animations: 'disabled' });
    return { passed: false, stage, error: String(error), runs, errors, consoleErrors, responses, blockedWrites };
  } finally {
    release(); await Promise.all([...pendingWrites]); await page.unroute('**/api/**', handler);
    page.off('pageerror', onError); page.off('console', onConsole); page.off('response', onResponse);
  }
};
process.stdout.write(`async page => (${inspect.toString()})(page, ${JSON.stringify({ origin: process.argv[2] ?? 'http://localhost:3504', evidence: process.argv[3] ?? 'output/playwright/shared-editor-ux-20261126' })})\n`);
