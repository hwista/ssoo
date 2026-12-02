// Creates and removes exactly one named career in the allocated clone DB through normal UI.
const inspect = async (page, { origin, evidence }) => {
  page.setDefaultTimeout(15000);
  const fixtureName = 'qa_shared_editor_20261126';
  const runs = [], errors = [], writes = [], blocked = [];
  let stage = 'setup', failureStatus = 0, protectDeletion = true, fixtureId = null;
  const check = (value, message) => { if (!value) throw Error(message); };
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  const handler = async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (failureStatus && path === '/api/sns/profiles/me' && request.method() === 'GET') {
      await route.fulfill({ status: failureStatus, contentType: 'application/json', body: JSON.stringify({ success: false, error: { statusCode: failureStatus, message: '격리 검수용 조회 실패' } }) }); return;
    }
    if (request.method() === 'DELETE' && path.startsWith('/api/sns/profiles/me/careers/')) {
      if (protectDeletion || !fixtureId || !path.endsWith(`/${fixtureId}`)) {
        blocked.push({ stage, path }); await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return;
      }
      writes.push({ stage, method: 'DELETE', path });
    } else if (path.startsWith('/api/sns/profiles/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
      if (request.method() !== 'POST' || path !== '/api/sns/profiles/me/careers' || request.postDataJSON()?.projectName !== fixtureName) {
        blocked.push({ stage, path }); await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return;
      }
      writes.push({ stage, method: 'POST', path });
    }
    await route.continue();
  };
  await page.route('**/api/**', handler);
  const row = () => page.getByText(fixtureName, { exact: true }).locator('..');
  try {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${origin}/__user/profile/me?profileView=about`);
    await page.getByRole('button', { name: '경력 추가', exact: true }).waitFor();
    check(await page.getByText(fixtureName, { exact: true }).count() === 0, 'reserved fixture name must be unused');
    stage = 'create-fixture';
    await page.getByRole('button', { name: '경력 추가', exact: true }).click();
    const editor = page.getByRole('dialog', { name: '경력 추가', exact: true });
    await editor.getByRole('textbox', { name: /^프로젝트명/ }).fill(fixtureName);
    await editor.getByRole('textbox', { name: /^담당 역할/ }).fill('공용 종료 검수');
    await editor.getByLabel(/^시작일/).fill('2026-11-26');
    const created = page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/sns/profiles/me/careers');
    await editor.getByRole('button', { name: '경력 저장', exact: true }).click();
    const response = await created;
    check(response.ok(), 'fixture creation succeeds');
    const payload = await response.json(); fixtureId = String(payload.data?.id ?? payload.id ?? '');
    check(/^\d+$/.test(fixtureId), 'created career identity is known for narrow cleanup');
    await editor.waitFor({ state: 'hidden' }); await row().waitFor(); runs.push(stage);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      for (const status of [400, 404]) {
        stage = `delete-confirm-then-${status}-${width}`;
        await row().getByRole('button', { name: '경력 삭제', exact: true }).click();
        const confirmation = page.getByRole('alertdialog', { name: '경력 삭제', exact: true });
        await confirmation.waitFor(); failureStatus = status;
        const failure = page.waitForResponse(result => new URL(result.url()).pathname === '/api/sns/profiles/me' && result.status() === status);
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('ssoo-user-surface-changed', { detail: { type: 'user.profile.updated' } })));
        await failure;
        // Wait for the response-driven DOM commit before exercising the previously opened confirmation.
        await page.waitForFunction(() => document.querySelector('[data-ssoo-error="validation"], [data-ssoo-error="not-found"]') !== null);
        await confirmation.getByRole('button', { name: '경력 삭제', exact: true }).click();
        await confirmation.waitFor({ state: 'hidden' });
        check(blocked.length === 0, 'stale delete confirmation must not even issue DELETE');
        await page.screenshot({ path: `${evidence}/delete-guard-${status}-${width}.png`, animations: 'disabled' });
        failureStatus = 0;
        await page.getByRole('button', { name: '다시 시도', exact: true }).click();
        const deleteButton = row().getByRole('button', { name: '경력 삭제', exact: true });
        await page.waitForFunction(element => !element.disabled, await deleteButton.elementHandle());
        runs.push(stage);
      }
    }
    stage = 'remove-fixture'; protectDeletion = false;
    await row().getByRole('button', { name: '경력 삭제', exact: true }).click();
    const removed = page.waitForResponse(result => result.request().method() === 'DELETE' && new URL(result.url()).pathname === `/api/sns/profiles/me/careers/${fixtureId}`);
    await page.getByRole('alertdialog', { name: '경력 삭제', exact: true }).getByRole('button', { name: '경력 삭제', exact: true }).click();
    check((await removed).ok(), 'fixture removal succeeds');
    await page.getByText(fixtureName, { exact: true }).waitFor({ state: 'hidden' });
    await page.reload(); await page.getByRole('button', { name: '경력 추가', exact: true }).waitFor();
    check(await page.getByText(fixtureName, { exact: true }).count() === 0, 'fixture absent after reload');
    check(writes.length === 2 && blocked.length === 0 && errors.length === 0, 'only fixture create/remove reached server');
    runs.push(stage);
    return { passed: true, runs, errors, writes, blocked, fixtureId, fixtureRemoved: true };
  } catch (error) {
    await page.screenshot({ path: `${evidence}/delete-race-failure.png`, animations: 'disabled' });
    return { passed: false, stage, error: String(error), runs, errors, writes, blocked, fixtureId, fixtureRemoved: false };
  } finally { await page.unroute('**/api/**', handler); page.off('pageerror', onError); }
};
process.stdout.write(`async page => (${inspect.toString()})(page, ${JSON.stringify({ origin: process.argv[2] ?? 'http://localhost:3504', evidence: process.argv[3] ?? 'output/playwright/shared-editor-ux-20261126' })})\n`);
