const inspect = async page => {
  const errors = [], consoleErrors = [], runs = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.setDefaultTimeout(10000);
  const check = (value, message) => { if (!value) throw Error(message); };
  const state = async () => {
    await page.getByRole('button', { name: '상태 확인', exact: true }).click();
    return JSON.parse(await page.locator('output').textContent());
  };
  let stage = 'setup';
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 }); await page.goto('http://127.0.0.1:3499');
      const field = page.getByRole('textbox', { name: '직접 입력(필수)', exact: true });
      const trigger = page.getByRole('combobox', { name: '담당 선택(필수)', exact: true });
      await field.waitFor(); await trigger.waitFor();
      stage = `header-state-${width}`;
      const status = page.locator('[data-ssoo-page-status]');
      await status.waitFor();
      check(await status.getByText('실행 단계', { exact: true }).isVisible()
        && await status.getByText('진행 중', { exact: true }).isVisible(), 'decision state remains visible in compact header');
      const phaseBounds = await status.getByText('실행 단계', { exact: true }).boundingBox();
      const progressBounds = await status.getByText('진행 중', { exact: true }).boundingBox();
      check(progressBounds.x > phaseBounds.x + phaseBounds.width || progressBounds.y >= phaseBounds.y + phaseBounds.height,
        'separate state labels remain visually distinguishable');
      const bounds = await status.boundingBox();
      check(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'decision state stays within viewport');
      const header = page.locator('[data-ssoo-page-header]');
      check(await header.getByRole('button', { name: '프로젝트 편집', exact: true }).isVisible(), 'primary action remains visible with a long title');
      check(await header.evaluate(element => element.scrollWidth <= element.clientWidth + 1), 'long title, state and primary action do not overflow the header');
      check(!await page.getByText('프로젝트 일반 사용 안내', { exact: true }).isVisible(), 'general guidance remains behind contextual help');
      await page.getByRole('button', { name: '여러 조직이 함께 참여하는 업무 전환 준비 프로젝트 도움말', exact: true }).click();
      await page.getByText('프로젝트 일반 사용 안내', { exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await page.screenshot({ path: `output/playwright/shared-editor-ux-20261126/controls/header-${width}.png` });
      runs.push(stage);
      stage = `field-${width}`;
      check(await field.getAttribute('required') !== null, 'direct input required preserved');
      check(await trigger.getAttribute('aria-required') === 'true', 'compound trigger is required');
      const description = await trigger.getAttribute('aria-describedby');
      check(await page.locator(`[id="${description}"]`).textContent() === '선택 안내', 'hint describes actual trigger');
      await page.getByText('담당 선택(필수)', { exact: true }).click();
      // Label activation may open the select; Escape returns focus to its trigger.
      await page.keyboard.press('Escape');
      await page.waitForFunction(element => element === document.activeElement, await trigger.elementHandle());
      await page.getByRole('button', { name: '필드 오류 전환' }).click();
      check(await trigger.getAttribute('aria-invalid') === 'true', 'compound validation reaches trigger');
      check((await page.locator(`[id="${description}"]`).textContent()).includes('선택 오류'), 'same description now contains error');
      runs.push(stage);
      stage = `dialog-focus-${width}`;
      await page.getByRole('button', { name: '편집창 열기', exact: true }).click();
      await page.getByRole('button', { name: '호출 버튼 재생성', exact: true }).click();
      await page.getByRole('button', { name: '편집창 닫기', exact: true }).click();
      await page.waitForFunction(() => document.activeElement === document.querySelector('[data-current-trigger]'));
      await page.getByRole('button', { name: '편집창 열기', exact: true }).click();
      await page.getByRole('button', { name: '다음 창 열기', exact: true }).click();
      const next = page.getByRole('dialog', { name: '새 편집창', exact: true });
      await next.waitFor();
      await page.waitForFunction(() => !document.querySelector('[role="dialog"][data-state="closed"]'));
      check(await next.evaluate(element => element.contains(document.activeElement)), 'old dialog does not steal focus from newer dialog');
      await page.getByRole('button', { name: '새 창 닫기', exact: true }).click();
      runs.push(stage);

      const draft = page.getByRole('textbox', { name: '행 초안', exact: true });
      await draft.waitFor(); const before = await state();
      check(before.writes === 0, 'clean mounted cells must not write tabs');
      stage = `cell-state-${width}`;
      await draft.fill(`보존 ${width}`); const dirty = await state();
      check(dirty.dirty && dirty.mounts === before.mounts, 'dirty registration rerender retains mounted cell');
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '같은 행 재조회' }).click();
      check(await draft.inputValue() === `보존 ${width}`, 'same row updates retain draft');
      const refreshed = await state();
      check(refreshed.mounts === before.mounts && refreshed.dirty, 'inline render callback changes do not remount');
      await page.getByRole('button', { name: '처리 상태 전환' }).click();
      check((await state()).busy, 'pending registration reflected in MDI');
      await page.getByRole('button', { name: '처리 상태 전환' }).click();
      check(!(await state()).busy, 'pending cleanup removes only busy protection');
      await draft.fill(''); const clean = await state();
      check(!clean.dirty && !clean.busy, 'clean transition unregisters both protections');
      await page.getByRole('button', { name: '그리드 표시 전환' }).click();
      check(!(await state()).dirty, 'unmounted cell leaves no stale reader');
      runs.push(stage);
    }
    check(errors.length === 0 && consoleErrors.length === 0, 'no console/runtime errors');
    return { passed: true, runs, errors, consoleErrors, scope: 'actual shared React/AG Grid/field sources in isolated fixture; not app acceptance' };
  } catch (error) {
    await page.screenshot({ path: 'output/playwright/shared-editor-ux-20261126/controls/failure.png' });
    return { passed: false, stage, error: String(error), runs, errors, consoleErrors };
  }
};
process.stdout.write(`async page => (${inspect.toString()})(page)\n`);
