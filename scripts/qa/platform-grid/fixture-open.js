async (page, { runDir = 'output/playwright/platform-grid-qa', baseUrl = 'http://localhost:3000', cssPath } = {}) => {
 await page.bringToFront();
 await page.goto(`${baseUrl}/login`);await page.locator('link[rel=stylesheet]').first().waitFor({state:'attached'});
 const css=await page.locator('link[rel=stylesheet]').evaluateAll(links=>links.map(l=>l.href));
 const cssBodies=await Promise.all(css.map(async url=>(await page.request.get(url)).text()));
 await page.route('**/__grid_qa.css',route=>route.fulfill(cssPath?{contentType:'text/css',path:cssPath}:{contentType:'text/css',body:cssBodies.join('\n')}));
 await page.route('**/__grid_qa.js',route=>route.fulfill({path:`${runDir}/fixture.js`,contentType:'application/javascript'}));
 await page.route('**/__grid_qa',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/__grid_qa.css"></head><body><div id="root"></div><script src="/__grid_qa.js"></script></body></html>`}));
 await page.goto(`${baseUrl}/__grid_qa`);
 await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();
 return {rows:await page.locator('.ag-row[row-id]').count(),buttons:await page.getByRole('button').allTextContents()};
}
