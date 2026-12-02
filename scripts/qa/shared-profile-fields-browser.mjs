const inspect = async (page, { app, port, evidence }) => {
  const failures = [], errors = [], consoleErrors = [], mutations = [], observedSideEffects = [], runs = [];
  let stage = 'setup';
  const assert = (value, message) => { if (!value) throw Error(message); };
  page.on('response', response => {
    if (response.url().includes('/api/') && response.status() >= 400) failures.push({ status: response.status(), url: response.url() });
  });
  page.on('requestfailed', request => {
    if (request.url().includes('/api/') && !request.failure()?.errorText.includes('ERR_ABORTED')) failures.push({ url: request.url(), error: request.failure()?.errorText });
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('request', request => {
    if (!request.url().includes('/api/') || ['GET', 'HEAD', 'OPTIONS'].includes(request.method()) || request.url().includes('/auth/')) return;
    const path = new URL(request.url()).pathname;
    if (app === 'dms' && path === '/api/file' && ['read', 'metadata'].includes(request.postDataJSON()?.action)) return;
    const entry = { method: request.method(), url: request.url() };
    if (app === 'dms' && ['/api/home/seen', '/api/home/visits', '/api/notifications/read-by-reference', '/api/collaboration', '/api/collaboration/lock/renew'].includes(path)) observedSideEffects.push(entry);
    else mutations.push(entry);
  });
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      stage = `personal-settings-${width}`;
      await page.goto(`http://localhost:${port}/__user/settings`);
      const introduction = page.getByRole('textbox', { name: '프로필 소개', exact: true });
      await introduction.waitFor();
      await introduction.scrollIntoViewIfNeeded();
      assert(await introduction.evaluate(element => Boolean(element.getAttribute('aria-labelledby')) && !element.required), 'personal introduction has an accessible name and remains optional');
      await page.screenshot({ animations: 'disabled', path: `${evidence}${app}-profile-settings-${width}.png` });

      stage = `profile-introduction-${width}`;
      await page.goto(`http://localhost:${port}/__user/profile/me`);
      await page.getByRole('button', { name: '프로필 기본 정보 편집', exact: true }).click();
      const profileIntroduction = page.getByRole('textbox', { name: '프로필 소개', exact: true });
      await profileIntroduction.waitFor();
      await profileIntroduction.scrollIntoViewIfNeeded();
      assert(await profileIntroduction.evaluate(element => Boolean(element.getAttribute('aria-labelledby')) && !element.required), 'profile introduction has the same accessible optional field contract');
      await page.screenshot({ animations: 'disabled', path: `${evidence}${app}-profile-introduction-${width}.png` });
      await page.getByRole('button', { name: '편집 취소', exact: true }).click();
      await page.getByRole('button', { name: '프로필 기본 정보 편집', exact: true }).waitFor();

      stage = `career-required-${width}`;
      await page.getByRole('tab', { name: '소개', exact: true }).click();
      const opener = page.getByRole('button', { name: '경력 추가', exact: true });
      await opener.click();
      const dialog = page.getByRole('dialog', { name: '경력 추가', exact: true });
      await dialog.waitFor();
      for (const name of ['프로젝트명', '담당 역할', '시작일']) {
        const field = dialog.getByLabel(new RegExp(`^${name}.*필수`));
        await field.waitFor();
        assert(await field.evaluate(element => element.required && element.getAttribute('aria-required') === 'true' && element.closest('[data-ssoo-field]')?.textContent.includes('(필수)')), `${name} has visible and semantic required indicators`);
      }
      const company = dialog.getByRole('textbox', { name: '회사', exact: true });
      assert(await company.evaluate(element => !element.required && element.getAttribute('aria-required') !== 'true'), 'company remains optional');
      assert(await dialog.getByRole('button', { name: '경력 저장', exact: true }).isDisabled(), 'blank career cannot be saved');
      const bounds = await dialog.boundingBox();
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'career form fits viewport width');
      await page.screenshot({ animations: 'disabled', path: `${evidence}${app}-career-required-${width}.png` });
      await dialog.getByRole('button', { name: '취소', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert(await page.getByRole('alertdialog').count() === 0, 'untouched career closes without a discard confirmation');
      await page.waitForFunction(element => element === document.activeElement, await opener.elementHandle());
      runs.push({ width, personalIntroductionNamed: true, profileIntroductionNamed: true, requiredFields: ['프로젝트명', '담당 역할', '시작일'], companyOptional: true, cancelledWithoutSave: true, focusRestored: true });
    }
    assert(!mutations.length, 'no business write request');
    return { app, runs, failures, errors, consoleErrors, mutations, observedSideEffects };
  } catch (error) {
    await page.screenshot({ animations: 'disabled', path: `${evidence}${app}-profile-fields-failure.png` });
    return { app, stage, error: String(error), runs, failures, errors, consoleErrors, mutations, observedSideEffects };
  }
};

const ports = { admin: 3000, bms: 3001, pms: 3002, dms: 3003, sns: 3004 };
const app = process.argv[2];
if (!ports[app]) throw Error('Specify app');
const port = process.argv[4] === undefined ? ports[app] : Number(process.argv[4]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Specify a valid local port');
process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({ app, port, evidence: process.argv[3] ?? 'output/playwright/shared-tab-refine-20261125/' })})\n`);
