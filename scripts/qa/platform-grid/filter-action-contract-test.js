async (page, { runDir }) => {
    const errorStart = page.__qa.errors.length, consoleStart = page.__qa.console.length;
    const out = { checks: [], requests: [], failure: null };
    const dir = runDir;
    const check = (name, pass, detail) => { out.checks.push({ name, pass, detail }); if (!pass)
        throw Error(name); };
    const bundle = async (file) => { await page.unroute('**/fixture.js'); await page.route('**/fixture.js', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== 'http://grid-qa.invalid' || url.pathname !== '/fixture.js' || request.method() !== 'GET') return route.fallback();
        return route.fulfill({ path: dir + '/' + file, contentType: 'application/javascript' });
    }); };
    try {
        await bundle('form-fixture.js');
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
            await page.goto('http://grid-qa.invalid/');
            await page.getByRole('heading', { name: '공용 필터 form 검증' }).waitFor();
            await page.getByRole('button', { name: '원천 조회', exact: true }).click();
            const result = JSON.parse(await page.locator('[data-form-result]').textContent()), q = Object.fromEntries(new URLSearchParams(result.query));
            check(width + ' canonical owner FormData preserved', result.tag === 'FORM' && q.ownerOrganizationId === '91' && q.mode === 'source-compatible' && q.baseYear === '2026' && q.planId === '17', q);
            await page.getByRole('button', { name: '준비 전환', exact: true }).click();
            const count = (page.__nativeGets ?? []).length;
            await page.getByRole('button', { name: 'GET 조회', exact: true }).click();
            check(width + ' original not-ready guard prevents GET', (page.__nativeGets ?? []).length === count && page.url() === 'http://grid-qa.invalid/');
            await page.getByRole('button', { name: '준비 전환', exact: true }).click();
            await page.getByRole('button', { name: 'GET 조회', exact: true }).click();
            await page.getByRole('heading', { name: '격리 GET 수신' }).waitFor();
            const g = page.__nativeGets.at(-1);
            out.requests.push(g);
            check(width + ' native GET method query hidden owner retained', g.method === 'GET' && g.query.ownerOrganizationId === '91' && g.query.baseYear === '2026' && g.query.search === '공용 조건 & value', g);
        }
        await bundle('collection-fixture.js');
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
            await page.goto('http://grid-qa.invalid/');
            await page.getByRole('heading', { name: '공용 필터 격리 검증' }).waitFor();
            await page.evaluate(() => document.fonts.ready);
            for (const id of ['single-actions-narrow', 'multi-actions-fluid']) {
                const c = page.locator(`[data-case="${id}"]`);
                const select = c.getByRole('combobox', { name: id + ' 상태', exact: true });
                await select.selectOption('pending');
                await c.getByRole('button', { name: '초기화', exact: true }).click();
                const geometry = await c.evaluate(e => ({ width: e.clientWidth, scroll: e.scrollWidth, fields: [...e.querySelectorAll('[data-ssoo-filter-field]')].map(x => x.getBoundingClientRect().width), nestedForms: e.querySelectorAll('form form').length }));
                check(width + ' collection ' + id + ' owner reset and bounded fields', await select.inputValue() === 'all' && geometry.scroll <= geometry.width + 1 && geometry.fields.every(x => x >= 140) && geometry.nestedForms === 0, geometry);
            }
        }
    }
    catch (e) {
        out.failure = e.message;
    }
    out.observation = { ...page.__qa, errors: page.__qa.errors.slice(errorStart), console: page.__qa.console.slice(consoleStart) };
    out.pending = page.__pending.size;
    out.passed = !out.failure && out.checks.every(x => x.pass) && out.observation.errors.length === 0;
    return out;
};
