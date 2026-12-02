import fs from 'node:fs';

// Run through playwright-cli against an explicit disposable project. This is a
// layout contract, not a substitute for each owner's functional scenarios.
const inspect = async (page, { programs, projectId, outputPath }) => {
  const results = [];
  await page.evaluate(() => window.pmsEvidence());
  for (const { key: program, label } of programs) {
    await page.goto(`http://localhost:3002/work?program=${program}&projectId=${projectId}`);
    const overflowDialog = page.getByRole('alertdialog');
    const body = page.locator('[data-testid="pms-project-detail"]:visible');
    const heading = page.getByRole('heading', { name: new RegExp('^' + label + ' · ') });
    const entry = await Promise.race([heading.waitFor().then(() => 'body'), overflowDialog.waitFor().then(() => 'limit')]);
    if (entry === 'limit') await overflowDialog.getByRole('button', { name: '오래된 화면 닫고 이동', exact: true }).click();
    await heading.waitFor();
    await body.waitFor();
    await page.waitForFunction(() => {
      const body = [...document.querySelectorAll('[data-testid="pms-project-detail"]')].find(e => e.checkVisibility());
      if (!body) return false;
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (parent && !parent.closest('.ag-aria-description-container') && parent.checkVisibility() && /확인하는 중|불러오는 중|로딩 중/.test(node.textContent)) return false;
      }
      return true;
    });
    for (const [width, height] of [[1920, 1080], [1280, 720], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(800);
      await body.evaluate(e => { e.scrollTop = 0; for (const child of e.querySelectorAll('*')) child.scrollTop = 0; });
      const layout = await body.evaluate(e => {
        const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, bottom: r.bottom }; };
        const visible = node => node.checkVisibility() && node.getBoundingClientRect().width > 0;
        const regions = [...e.querySelectorAll('[data-ssoo-workspace-results], [data-ssoo-section-layout="scroll"]')].filter(visible);
        return {
          body: box(e), outerScroll: { height: e.scrollHeight, client: e.clientHeight },
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          regions: regions.map(node => {
            const before = box(node);
            const scroll = node.querySelector('[data-ssoo-section-scroll], [data-ssoo-grid-body]');
            let followingHeight = 0;
            for (let current = node; current && current !== e; current = current.parentElement) {
              const style = getComputedStyle(current.parentElement);
              followingHeight += (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderBottomWidth) || 0);
              for (let next = current.nextElementSibling; next; next = next.nextElementSibling) {
                if (visible(next) && !['absolute', 'fixed'].includes(getComputedStyle(next).position)) followingHeight += next.getBoundingClientRect().height + (parseFloat(style.rowGap) || 0);
              }
            }
            if (scroll) scroll.scrollTop = scroll.scrollHeight;
            const after = box(node);
            const stable = before.y === after.y && before.h === after.h;
            if (scroll) scroll.scrollTop = 0;
            return { ...before, followingHeight, stable, innerScroll: Boolean(scroll), scrollHeight: scroll?.scrollHeight, clientHeight: scroll?.clientHeight };
          }),
          grids: [...e.querySelectorAll('[data-grid-id]')].filter(visible).map(g => ({ id: g.dataset.gridId, mode: g.dataset.gridHeightMode })),
        };
      });
      const overview = ['information', 'stage'].includes(program);
      const checks = {
        overflow: !layout.overflow,
        primaryPresent: overview || layout.regions.length > 0,
        minimumHeight: overview || layout.regions.every(r => r.h >= (width === 390 ? 320 : 256) - 1),
        fillsRemainingHeight: overview || layout.regions.some(r => layout.body.bottom - r.bottom <= r.followingHeight + 2),
        allocatedHeight: overview || layout.regions.every(r => Math.abs(r.h - Math.max(width === 390 ? 320 : 256, layout.body.bottom - r.y - r.followingHeight)) < 2),
        innerScroll: overview || layout.regions.every(r => r.innerScroll && r.stable),
        gridFill: layout.grids.every(g => g.mode === 'fill'),
      };
      const text = await body.innerText();
      if (/불러오지 못했습니다|문제가 발생했습니다/.test(text)) checks.readSucceeded = false;
      await page.screenshot({ path: `${outputPath}/body-${program}-${width}.png` });
      results.push({ program, width, height, checks, passed: Object.values(checks).every(Boolean), layout, view: await body.ariaSnapshot() });
    }
  }
  const events = await page.evaluate(() => window.pmsEvidence());
  const expectedAborts = events.filter(e => e.kind === 'request' && e.url.endsWith('/notifications/events') && e.failure === 'net::ERR_ABORTED');
  const errors = events.filter(e => !expectedAborts.includes(e));
  return { results, errors, expectedAborts, passed: results.every(r => r.passed) && errors.length === 0 };
};
const source = fs.readFileSync('apps/web/pms/src/lib/project-programs.ts', 'utf8');
const programs = [...source.matchAll(/\{ key: '([^']+)', label: '([^']+)'/g)].map(match => ({ key: match[1], label: match[2] }));
const [part, projectId, outputPath] = process.argv.slice(2);
if (!/^\d+$/.test(part ?? '') || !/^[1-9]\d*$/.test(projectId ?? '') || !outputPath) throw Error('Usage: node scripts/qa/pms-body-browser.mjs <part 0..4> <disposable project id> <output directory>');
const cases = programs.slice(Number(part) * 4, (Number(part) + 1) * 4);
if (!cases.length) throw Error('Unknown program batch');
console.log(`async page => (${inspect.toString()})(page, ${JSON.stringify({ programs: cases, projectId, outputPath })})`);
