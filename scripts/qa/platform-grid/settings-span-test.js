async (page, { runDir } = {}) => {
  if (!runDir?.startsWith('output/playwright/')) throw Error('Evidence directory required');
  const errors = [], checks = [], views = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = 'http://settings-span.invalid';
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (url.pathname === '/fixture.js') return route.fulfill({ path: runDir + '/fixture.js', contentType: 'application/javascript' });
    if (url.pathname === '/fixture.css') return route.fulfill({ path: runDir + '/fixture.css', contentType: 'text/css' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="ko"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><body data-ssoo-theme="bms"><div id="root"></div><script src="/fixture.js"></script></body></html>' });
  });
  await page.goto(base);
  await page.getByRole('heading', { name: '설정 필드 전체 열 검증' }).waitFor();
  for (const [width, height] of [[1440, 1000], [390, 844], [1440, 600], [390, 568]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const measurement = await page.locator('[data-case]').evaluateAll(sections => sections.map(section => {
      const grid = section.querySelector('[data-ssoo-settings-fields]');
      const rect = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right }; };
      return { id: section.getAttribute('data-case'), grid: rect(grid), columns: getComputedStyle(grid).gridTemplateColumns, fields: [...grid.children].filter(child => child.hasAttribute('data-ssoo-field')).map(field => ({ field: rect(field), label: rect(field.children[0]), control: rect(field.querySelector('input')), hint: rect(field.children[2]) })), regions: [...grid.children].filter(child => child.hasAttribute('data-ssoo-form-region')).map(region => ({ rect: rect(region), column: getComputedStyle(region).gridColumn })), overflow: section.scrollWidth > section.clientWidth + 1 };
    }));
    for (const m of measurement) {
      const horizontal = width === 1440;
      checks.push({ name: `${width}x${height} ${m.id} label/control alignment`, pass: horizontal ? Math.abs(m.fields[0].label.y - m.fields[1].label.y) < 1 && Math.abs(m.fields[0].control.y - m.fields[1].control.y) < 1 : m.fields[1].field.y >= m.fields[0].field.bottom - 1 });
      checks.push({ name: `${width}x${height} ${m.id} readable bounds`, pass: !m.overflow && m.fields.every(f => f.control.width >= 180 && f.control.width <= (m.id === 'short' ? 192 : 320) + 1 && f.control.y - f.label.bottom <= 13) });
      if (m.regions.length) checks.push({ name: `${width}x${height} regions full-row and ordered`, pass: m.regions.every((r, i) => r.column === '1 / -1' && r.rect.x === m.grid.x && r.rect.width >= Math.max(...m.fields.map(f => f.field.right)) - m.grid.x && r.rect.y >= (i ? m.regions[i - 1].rect.bottom : Math.max(...m.fields.map(f => f.field.bottom))) - 1) });
    }
    const screenshot = `${runDir}/settings-${width}-${height}.png`;
    await page.screenshot({ path: screenshot, fullPage: true });
    await page.getByRole('spinbutton', { name: '대기 시간', exact: true }).scrollIntoViewIfNeeded();
    const finalControl = await page.getByRole('spinbutton', { name: '대기 시간', exact: true }).evaluate(node => {
      const r = node.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, viewportWidth: innerWidth, viewportHeight: innerHeight, centerHit: hit === node || node.contains(hit) };
    });
    checks.push({ name: `${width}x${height} final control reachable`, pass: finalControl.x >= 0 && finalControl.y >= 0 && finalControl.right <= finalControl.viewportWidth && finalControl.bottom <= finalControl.viewportHeight && finalControl.centerHit, actual: finalControl });
    await page.screenshot({ path: `${runDir}/settings-end-${width}-${height}.png` });
    views.push({ width, height, measurement, screenshot });
  }
  await page.getByRole('textbox', { name: '운영 메모', exact: true }).fill('수정된 로컬 초안');
  checks.push({ name: 'local memo handler and accessible label retained', pass: await page.getByRole('textbox', { name: '운영 메모', exact: true }).inputValue() === '수정된 로컬 초안' });
  checks.push({ name: 'runtime errors empty', pass: errors.length === 0 });
  return { actualApplication: false, businessRequests: 0, views, checks, errors, passed: checks.every(check => check.pass) };
}
