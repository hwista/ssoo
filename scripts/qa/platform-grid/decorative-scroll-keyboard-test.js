async (page, { runDir }) => {
    const out = { checks: [], traces: {}, captures: [], failure: null };
    const check = (name, pass, detail) => { out.checks.push({ name, pass, detail }); if (!pass)
        throw Error(name); };
    const wait = async (f) => { for (let i = 0; i < 100; i++) {
        if (await f())
            return;
        await page.waitForTimeout(80);
    } throw Error('settle-timeout'); };
    const settle = async () => { await page.evaluate(() => document.fonts.ready); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(150); };
    const active = () => page.evaluate(() => { const e = document.activeElement; return { tag: e.tagName, role: e.getAttribute('role'), label: e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 70), row: e.closest('[row-id]')?.getAttribute('row-id') ?? null, decorative: !!e.closest('.ag-body-horizontal-scroll,.ag-body-vertical-scroll'), hidden: !!e.closest('[aria-hidden=true]') }; });
    const replicas = () => page.locator('.ag-root-wrapper').first().evaluate(e => [...e.querySelectorAll('.ag-body-horizontal-scroll-viewport,.ag-body-vertical-scroll-viewport')].filter(n => n.closest('.ag-root-wrapper') === e).map(n => ({ className: n.className, tabIndex: n.getAttribute('tabindex') })));
    const walk = async (key, target, max = 60) => { const a = []; for (let i = 0; i < max; i++) {
        await page.keyboard.press(key);
        const x = await active();
        a.push(x);
        if (x.label === target)
            return a;
    } throw Error('outside-target-unreached ' + JSON.stringify(a.slice(-4))); };
    const shot = async (name) => { await settle(); const metadata = await page.evaluate(() => ({ fonts: document.fonts.status, bodyWidth: document.body.scrollWidth, viewportWidth: innerWidth, animations: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length, activeLabel: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim().slice(0, 80) })); if (metadata.fonts !== 'loaded' || metadata.animations)
        throw Error('capture-not-settled'); const path = runDir + '/' + name + '.png'; await page.screenshot({ path }); out.captures.push({ path, metadata }); };
    try {
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
            await page.reload();
            await page.getByRole('heading', { name: '공용 그리드 검증' }).waitFor();
            await settle();
            await wait(async () => (await replicas()).length === 2 && (await replicas()).every(x => x.tabIndex === '-1'));
            check(width + ' both decorative replicas excluded', true, await replicas());
            await page.locator('[data-before]').focus();
            const forward = await walk('Tab', '목록 뒤');
            out.traces[width + 'forward'] = forward;
            check(width + ' forward reaches external after without decorative stops', forward.at(-1).label === '목록 뒤' && forward.some(x => x.row === 'R3') && !forward.some(x => x.decorative || x.hidden), forward.slice(-5));
            const backward = await walk('Shift+Tab', '목록 앞');
            out.traces[width + 'backward'] = backward;
            check(width + ' reverse reaches external before without decorative stops', backward.at(-1).label === '목록 앞' && backward.some(x => x.row === 'R3') && !backward.some(x => x.decorative || x.hidden), backward.slice(0, 5));
            await page.locator('[data-after]').focus();
            await shot('finite-' + width);
            await page.getByRole('button', { name: '그리드 재마운트', exact: true }).click();
            await settle();
            await wait(async () => (await replicas()).length === 2 && (await replicas()).every(x => x.tabIndex === '-1'));
            check(width + ' remounted API replicas excluded', await page.locator('[data-generation]').textContent() === '1', await replicas());
            await page.locator('[data-before]').focus();
            const remount = await walk('Tab', '목록 뒤');
            out.traces[width + 'remount'] = remount;
            check(width + ' remount still exits to external button', !remount.some(x => x.decorative || x.hidden));
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
        await settle();
        await wait(async () => await page.locator('[data-grid-view=table]').count() === 1);
        check('resize mobile to desktop leaves both replicas excluded', (await replicas()).every(x => x.tabIndex === '-1'));
        await page.locator('[data-before]').focus();
        out.traces.resize = await walk('Tab', '목록 뒤');
        check('resize external keyboard destination preserved', !out.traces.resize.some(x => x.decorative || x.hidden));
    }
    catch (e) {
        out.failure = e.message;
    }
    out.observation = page.__qa;
    out.pending = page.__pending.size;
    out.passed = !out.failure && out.checks.every(x => x.pass) && out.observation.errors.length === 0;
    return out;
};
