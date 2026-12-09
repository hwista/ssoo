async (page, { runDir }) => {
    const out = { checks: [], observations: [], captures: [], failure: null };
    const check = (name, pass, detail) => { out.checks.push({ name, pass, detail }); if (!pass)
        throw Error(name); };
    const settle = async () => { await page.waitForTimeout(350); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); };
    const scroll = () => page.locator('.ag-grid-viewport').evaluate(e => ({ top: e.scrollTop, left: e.scrollLeft, width: e.clientWidth, scrollWidth: e.scrollWidth, height: e.clientHeight, scrollHeight: e.scrollHeight, rows: [...e.querySelectorAll('[row-id]')].map(r => r.getAttribute('row-id')) }));
    const shot = async (n) => { await settle(); const meta = await page.evaluate(() => ({ font: document.fonts.status, animations: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length, activeClass: document.activeElement?.className })); if (meta.font !== 'loaded' || meta.animations)
        throw Error('capture-not-settled'); const path = runDir + '/' + n + '.png'; await page.screenshot({ path }); out.captures.push({ path, meta }); };
    try {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.reload();
        await page.getByRole('heading', { name: '공용 그리드 검증' }).waitFor();
        await page.getByRole('button', { name: '긴 목록 전환', exact: true }).click();
        await page.getByRole('button', { name: '가로 스크롤 전환', exact: true }).click();
        await settle();
        let b = await scroll(), a;
        check('desktop both axes overflow established', b.scrollWidth > b.width + 100 && b.scrollHeight > b.height + 100, b);
        const vertical = await page.locator('.ag-grid-viewport').boundingBox();
        await page.mouse.move(vertical.x + vertical.width / 2, vertical.y + 150);
        await page.mouse.wheel(0, 650);
        await settle();
        a = await scroll();
        check('desktop vertical wheel preserves virtual rows', a.top > b.top && a.rows.some(x => Number(x.slice(1)) > 3) && a.rows.length < 40, { before: b, after: a });
        b = a;
        const box = await page.locator('.ag-grid-viewport').boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + 200);
        await page.mouse.wheel(700, 0);
        await settle();
        a = await scroll();
        check('horizontal wheel moves real viewport', a.left > b.left, { before: b.left, after: a.left });
        await shot('desktop-horizontal-wheel');
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload();
        await page.getByRole('heading', { name: '공용 그리드 검증' }).waitFor();
        await page.getByRole('button', { name: '긴 목록 전환', exact: true }).click();
        await settle();
        const mb = await page.locator('.ag-grid-viewport').boundingBox();
        b = await scroll();
        await page.mouse.move(mb.x + mb.width / 2, mb.y + 170);
        await page.mouse.wheel(0, 1800);
        await settle();
        a = await scroll();
        check('mobile wheel virtual rows retained', a.top > b.top && a.rows.some(x => Number(x.slice(1)) > 3) && a.rows.length < 40, { before: b, after: a });
        await page.mouse.wheel(0, 10000);
        await settle();
        const active = () => page.evaluate(() => { const e = document.activeElement; return { label: e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 70), row: e.closest('[row-id]')?.getAttribute('row-id') ?? null, decorative: !!e.closest('.ag-body-horizontal-scroll,.ag-body-vertical-scroll') }; });
        await page.getByRole('button', { name: 'R40 보조', exact: true }).focus();
        const trace = [];
        for (let i = 0; i < 8; i++) {
            await page.keyboard.press('Tab');
            trace.push(await active());
            if (trace.at(-1).label === '목록 뒤')
                break;
        }
        check('long mobile final row exits to actual external button', trace.at(-1).label === '목록 뒤' && !trace.some(x => x.decorative), trace);
        await page.keyboard.press('Shift+Tab');
        const reverse = await active();
        check('long mobile external reverse enters last row', reverse.row === 'R40' && !reverse.decorative, reverse);
        check('scroll operations preserve two excluded replica attributes', await page.locator('.ag-body-horizontal-scroll-viewport,.ag-body-vertical-scroll-viewport').evaluateAll(es => es.length === 2 && es.every(e => e.getAttribute('tabindex') === '-1')));
        await shot('mobile-long-final');
    }
    catch (e) {
        out.failure = e.message;
    }
    out.observation = page.__qa;
    out.pending = page.__pending.size;
    out.passed = !out.failure && out.checks.every(x => x.pass) && out.observation.errors.length === 0;
    return out;
};
