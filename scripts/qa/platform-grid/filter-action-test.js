async (page, { runDir }) => {
    const cases = [{ "id": "direct-plain", "placement": "direct", "state": "plain" }, { "id": "direct-hint", "placement": "direct", "state": "hint" }, { "id": "direct-error", "placement": "direct", "state": "error" }, { "id": "direct-pending", "placement": "direct", "state": "pending" }, { "id": "slot-plain", "placement": "slot", "state": "plain" }, { "id": "slot-hint", "placement": "slot", "state": "hint" }, { "id": "slot-error", "placement": "slot", "state": "error" }, { "id": "slot-pending", "placement": "slot", "state": "pending" }, { "id": "fragment-plain", "placement": "fragment", "state": "plain" }, { "id": "fragment-hint", "placement": "fragment", "state": "hint" }, { "id": "fragment-error", "placement": "fragment", "state": "error" }, { "id": "fragment-pending", "placement": "fragment", "state": "pending" }, { "id": "direct-long-label", "placement": "direct", "state": "plain", "longLabel": true }, { "id": "slot-wrap", "placement": "slot", "state": "hint", "wrap": true }, { "id": "fragment-narrow", "placement": "fragment", "state": "hint", "narrow": true }, { "id": "slot-wide-date", "placement": "slot", "state": "plain", "wideDate": true }], out = { checks: [], measurements: [], captures: [], failure: null };
    const check = (name, pass, detail) => { out.checks.push({ name, pass, detail }); if (!pass)
        throw Error(name); };
    const settle = async () => { await page.evaluate(() => document.fonts.ready); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(120); };
    try {
        for (const view of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }, { width: 390, height: 600 }])
            for (const c of cases) {
                await page.setViewportSize(view);
                await page.goto('http://grid-qa.invalid/?case=' + c.id);
                await page.getByRole('heading', { name: '필터 작업 정렬 격리 검수' }).waitFor();
                await settle();
                const m = await page.locator('[data-case]').evaluate(e => { const rect = n => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; }; const f = e.querySelector('[data-ssoo-filter-field]'), input = e.querySelector('[data-owner-input]'), a = e.querySelector('[data-owner-action]'), aw = a.closest('[data-ssoo-filter-actions]'), placeholder = aw?.querySelector('span[aria-hidden]'), fields = [...e.querySelectorAll('[data-ssoo-filter-field]')]; return { container: rect(e), field: rect(f), input: rect(input), button: rect(a), wrapper: aw ? rect(aw) : null, span: placeholder ? { display: getComputedStyle(placeholder).display, height: placeholder.getBoundingClientRect().height } : null, rowSpan: aw ? getComputedStyle(aw).gridRowEnd : null, overflow: e.scrollWidth > e.clientWidth + 1, formCount: e.querySelectorAll('form').length, buttonType: a.type, buttonName: a.name, disabled: a.disabled, fields: fields.map(rect), dates: [...e.querySelectorAll('input[type=date]')].map(rect) }; });
                out.measurements.push({ view, c, m });
                check(`${view.width}x${view.height} ${c.id} original action props and wrapper`, !!m.wrapper && m.formCount === 1 && m.buttonType === 'submit' && m.buttonName === 'queryAction' && m.disabled === (c.state === 'pending'), m);
                if (m.container.width >= 400) {
                    check(`${view.width}x${view.height} ${c.id} button aligns control top`, Math.abs(m.button.y - m.input.y) <= 1.5, { button: m.button.y, input: m.input.y });
                }
                else {
                    const last = m.fields.at(-1);
                    const gap = m.wrapper.y - last.bottom;
                    check(`${view.width}x${view.height} ${c.id} narrow no placeholder gap`, m.span?.display === 'none' && m.span.height === 0 && gap >= -1 && gap <= 13 && m.rowSpan === 'span 1', { gap, span: m.span, rowSpan: m.rowSpan });
                }
                check(`${view.width}x${view.height} ${c.id} bounded content`, !m.overflow && m.button.right <= m.container.right + 1 && m.dates.every(x => x.right <= m.container.right + 1), m);
                if ((['direct-hint', 'fragment-error', 'slot-wrap', 'slot-wide-date'].includes(c.id) && (view.height !== 844 || c.id === 'direct-hint')) || (view.width === 1440 && ['direct-long-label', 'fragment-narrow'].includes(c.id))) {
                    const meta = await page.evaluate(() => ({ fonts: document.fonts.status, animations: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length }));
                    if (meta.fonts !== 'loaded' || meta.animations)
                        throw Error('capture-unsettled');
                    const path = `${runDir}/${c.id}-${view.width}x${view.height}.png`;
                    await page.screenshot({ path });
                    out.captures.push({ path, meta });
                }
            }
        for (const placement of ['direct', 'slot', 'fragment']) {
            await page.goto('http://grid-qa.invalid/?case=' + placement + '-plain');
            await page.getByRole('heading', { name: '필터 작업 정렬 격리 검수' }).waitFor();
            await page.locator('[data-owner-input]').fill('원본 Enter & 조건');
            await page.locator('[data-owner-input]').press('Enter');
            await page.waitForFunction(() => !!document.querySelector('[data-submit]') && document.querySelector('[data-submit]').textContent !== 'null');
            const r = JSON.parse(await page.locator('[data-submit]').textContent()), clicks = JSON.parse(await page.locator('[data-clicks]').textContent());
            check(placement + ' original Enter event/FormData/click retained', r.tag === 'FORM' && r.type === 'submit' && r.submitter === 'queryAction' && Object.fromEntries(r.formData).search === '원본 Enter & 조건' && Object.fromEntries(r.formData).ownerOrganizationId === '91' && Object.fromEntries(r.formData).mode === 'source-compatible' && clicks.length === 1 && clicks[0].tag === 'BUTTON' && clicks[0].type === 'click' && !clicks[0].defaultPrevented, { r, clicks });
            await page.goto('http://grid-qa.invalid/?case=' + placement + '-pending');
            await page.getByRole('heading', { name: '필터 작업 정렬 격리 검수' }).waitFor();
            check(placement + ' pending owner disabled and no events', await page.locator('[data-owner-input]').isDisabled() && await page.locator('[data-owner-action]').isDisabled() && await page.locator('[data-submit]').textContent() === 'null' && await page.locator('[data-clicks]').textContent() === '[]');
        }
    }
    catch (e) {
        out.failure = e.message;
    }
    out.observation = page.__qa;
    out.pending = page.__pending.size;
    out.passed = !out.failure && out.checks.every(x => x.pass) && out.observation.errors.length === 0;
    return out;
};
