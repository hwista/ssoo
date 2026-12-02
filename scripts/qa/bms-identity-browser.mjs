// Run with playwright-cli run-code. Callers supply the real route inventory and
// a fresh artifact directory. Record-required cases must supply real QA IDs.
export async function auditBmsIdentity(page, cases, output) {
  const results = [], events = [];
  let current = '';
  const onError = error => events.push({ current, kind: 'runtime', message: error.message });
  const onConsole = message => {
    if (['error', 'warning'].includes(message.type())) events.push({ current, kind: 'console', message: message.text() });
  };
  const onResponse = response => {
    if (response.status() >= 400) events.push({ current, kind: 'http', status: response.status(), url: response.url().split('?')[0] });
  };
  const onRequestFailed = request => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') events.push({ current, kind: 'requestfailed', url: request.url().split('?')[0], error: request.failure()?.errorText });
  };
  page.on('pageerror', onError); page.on('console', onConsole);
  page.on('response', onResponse); page.on('requestfailed', onRequestFailed);
  try {
    for (const item of cases) {
      current = item.id;
      const row = { id: item.id, requestedUrl: item.url, expectedTitle: item.title ?? 'SSOOT Business', states: [] };
      results.push(row);
      try {
        await page.evaluate(() => sessionStorage.clear());
        await page.goto(item.url, { waitUntil: 'domcontentloaded' });
        if (item.readySelector) await page.locator(item.readySelector).first().waitFor({ timeout: 30000 });
        else if (item.auth !== false) await page.getByRole('button', { name: '사용자 메뉴', exact: true }).waitFor({ timeout: 30000 });
        else await page.locator('main').waitFor();
        await page.waitForTimeout(1300);
        if (item.requiredText) await page.getByText(item.requiredText, { exact: false }).filter({ visible: true }).first().waitFor({ state: 'visible' });
        if (item.requiredSelector) await page.locator(item.requiredSelector).first().waitFor({ state: 'visible' });
        for (const [width, height] of [[1280, 720], [390, 844]]) {
          await page.setViewportSize({ width, height }); await page.waitForTimeout(350);
          if (item.scrollText) await page.getByText(item.scrollText, { exact: true }).filter({ visible: true }).first().scrollIntoViewIfNeeded();
          if (item.popup === 'user') await page.getByRole('button', { name: '사용자 메뉴', exact: true }).click();
          if (item.popup === 'notifications') await page.getByTitle('알림', { exact: true }).click();
          if (item.popup) await page.waitForTimeout(350);
          const state = await page.evaluate(() => {
            const clean = text => text.trim().replace(/\s+/g, ' ').slice(0, 300);
            const visible = elements => [...elements].filter(element => element.checkVisibility());
            return {
              title: document.title, url: location.href,
              headings: visible(document.querySelectorAll('h1,h2')).map(element => clean(element.innerText)),
              actions: visible(document.querySelectorAll('button')).map(element => clean(element.innerText)).filter(Boolean),
              matches: [...new Set(document.body.innerText.split('\n').map(clean).filter(text => /crm|sales|bms|business|사업관리|영업/i.test(text)))],
              missingSelectedRecord: document.body.innerText.includes('선택한 계약을 찾을 수 없습니다.'),
              legacyBrand: /SSOT Sales|Sales Blue/.test(document.body.innerText + document.title),
              overflow: document.documentElement.scrollWidth > innerWidth + 2,
            };
          });
          const screenshot = `${output}/${item.id}-${width}.png`;
          await page.screenshot({ path: screenshot });
          row.states.push({ width, height, ...state, screenshot });
          if (item.popup === 'notifications') await page.getByRole('button', { name: '알림 닫기', exact: true }).click();
          else if (item.popup) await page.keyboard.press('Escape');
        }
        row.loaded = !row.states.some(state => state.missingSelectedRecord);
      } catch (error) { row.loaded = false; row.error = error.message; }
    }
  } finally {
    page.off('pageerror', onError); page.off('console', onConsole);
    page.off('response', onResponse); page.off('requestfailed', onRequestFailed);
  }
  return { scope: 'isolated QA naming and rendered work surfaces; no save', results, events, passed: results.every(row => row.loaded && row.states.every(state => state.title === row.expectedTitle && !state.overflow && !state.legacyBrand)) && events.length === 0 };
}
