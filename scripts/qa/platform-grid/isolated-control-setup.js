async (page, { runDir, bundle = 'fixture.js' }) => {
    // The caller owns a fresh, disposable context. No actual app/server route is allowed.
    const base = 'http://grid-qa.invalid';
    const state = { requests: [], blocked: [], console: [], errors: [], failed: [] };
    const pending = new Map();
    page.__qa = state;
    page.__pending = pending;
    page.__nativeGets = [];
    page.on('request', request => {
        pending.set(request, request.url());
        state.requests.push({ method: request.method(), url: request.url() });
    });
    page.on('requestfinished', request => pending.delete(request));
    page.on('requestfailed', request => {
        state.failed.push({ url: request.url(), error: request.failure()?.errorText });
        pending.delete(request);
    });
    page.on('pageerror', error => state.errors.push(error.message));
    page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) {
            state.console.push({ type: message.type(), text: message.text() });
        }
    });
    await page.context().route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== base || request.method() !== 'GET') {
            state.blocked.push({ method: request.method(), url: request.url() });
            return route.abort();
        }
        if (url.pathname === '/fixture.js') {
            return route.fulfill({ path: `${runDir}/${bundle}`, contentType: 'application/javascript' });
        }
        if (url.pathname === '/fixture.css') {
            return route.fulfill({ path: `${runDir}/fixture.css`, contentType: 'text/css' });
        }
        if (url.pathname === '/business-plan') {
            page.__nativeGets.push({ method: request.method(), query: Object.fromEntries(url.searchParams) });
            return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<h1>격리 GET 수신</h1>' });
        }
        if (url.pathname === '/favicon.ico')
            return route.fulfill({ status: 204, body: '' });
        if (url.pathname === '/') {
            return route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: '<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>',
            });
        }
        state.blocked.push({ method: request.method(), url: request.url() });
        return route.abort();
    });
};
