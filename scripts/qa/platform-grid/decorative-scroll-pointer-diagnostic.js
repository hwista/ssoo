async (page, { runDir }) => { const out = { observations: [], checks: [], failure: null }; await page.setViewportSize({ width: 1440, height: 1000 }); await page.getByRole('button', { name: '긴 목록 전환', exact: true }).click(); await page.getByRole('button', { name: '가로 스크롤 전환', exact: true }).click(); await page.waitForTimeout(400); const root = page.locator('.ag-grid-viewport'); const state = () => root.evaluate(e => ({ top: e.scrollTop, left: e.scrollLeft })); const sel = '.ag-body-horizontal-scroll-viewport,.ag-body-vertical-scroll-viewport'; const originals = await page.locator(sel).evaluateAll(es => es.map(e => e.getAttribute('tabindex'))); try {
    for (const mode of ['patched', 'original-null']) {
        await page.locator(sel).evaluateAll((es, mode) => es.forEach(e => mode === 'original-null' ? e.removeAttribute('tabindex') : e.setAttribute('tabindex', '-1')), mode);
        for (const axis of ['vertical', 'horizontal']) {
            const r = await page.locator('.ag-body-' + axis + '-scroll-viewport').boundingBox();
            const x = axis === 'vertical' ? r.x + r.width - 2 : r.x + 180, y = axis === 'vertical' ? r.y + 25 : r.y + r.height - 2;
            await page.mouse.move(x, y);
            await page.waitForTimeout(700);
            const before = await state();
            const hit = await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return { className: e?.className, tag: e?.tagName }; }, { x, y });
            await page.mouse.down();
            await page.mouse.move(axis === 'vertical' ? x : x + 320, axis === 'vertical' ? y + 175 : y, { steps: 16 });
            await page.mouse.up();
            await page.waitForTimeout(350);
            const after = await state();
            out.observations.push({ mode, axis, point: { x, y }, hit, before, after, moved: axis === 'vertical' ? after.top !== before.top : after.left !== before.left });
        }
    }
}
catch (e) {
    out.failure = e.name + ':comparison-failed';
}
finally {
    await page.locator(sel).evaluateAll((es, attrs) => es.forEach((e, i) => attrs[i] === null ? e.removeAttribute('tabindex') : e.setAttribute('tabindex', attrs[i])), originals);
} out.checks.push({ name: 'exact attributes restored after DOM comparison', pass: JSON.stringify(await page.locator(sel).evaluateAll(es => es.map(e => e.getAttribute('tabindex')))) === JSON.stringify(originals) }); out.pointerProven = out.observations.length === 4 && out.observations.every(x => x.moved); out.conclusion = out.pointerProven ? 'pointer observed' : 'pointer movement not demonstrated; compare patched/original observations without attributing failure to patch'; out.pending = page.__pending.size; out.observation = page.__qa; return out; };
