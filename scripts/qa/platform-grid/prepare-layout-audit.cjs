// Materialize read-only current-app audits; prior reports never substitute for fresh results.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const out = process.argv[2] || 'output/playwright/grid-rework-20261118/baseline';
if (!path.resolve(out).startsWith(path.resolve('output/playwright') + path.sep)) throw Error('Use output/playwright');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const audit = read('layout-audit.js');
const batches=[];
const save=(app,name,code,count)=>{
  new Function('return ('+code.trim()+');');
  const file=path.join(out,app,name+'.js'); fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,code);
  batches.push({app,name,file,count});
};
const adminCases=JSON.parse(read('admin-browser-cases.json'));
for(const width of [1440,390])for(const mode of ['actual','fixture'])for(let i=0;i<adminCases[mode].length;i+=3){
  const cases=adminCases[mode].slice(i,i+3),runDir=out+'/admin';
  const runner=read('admin-browser-runner.js').replace("phase='inspection';r.grids=await measure(page);",`phase='inspection';r.layout=await (${audit})(page,{id:c.id+(readResponseFixture?'-fixture':''),width,runDir});r.grids=await measure(page);`);
  const invoke=`(${runner})(page,${JSON.stringify({cases,width,runDir,readResponseFixture:mode==='fixture'})})`;
  const code=`async original => { const page=await original.context().newPage();await page.bringToFront();try { ${mode==='fixture'?`await (${read('admin-read-fixtures.js')})(page);`:''}return await ${invoke};}finally{await page.close();}}`;
  save('admin',`${mode}-${width}-${i}`,code,cases.length);
}
execFileSync(process.execPath,[path.join(__dirname,'bms-build-runners.cjs'),out+'/bms']);
for(const name of fs.readdirSync(out+'/bms').filter(n=>/^(actual|fixture)-\d+-\d+\.js$/.test(n)).sort()){
  const file=out+'/bms/'+name;
  let code=fs.readFileSync(file,'utf8');
  code=code.replace('r.measure=await tab.evaluate(()=>{',`r.layout=await (${audit})(tab,{id:phase+'-'+c.id,width,runDir});r.measure=await tab.evaluate(()=>{`);
  fs.writeFileSync(file,code);
  const cases=JSON.parse(code.match(/const cases=(.*?), width=/)[1]);
  batches.push({app:'bms',name:name.slice(0,-3),file,count:cases.length});
}
const pms=JSON.parse(read('pms-layout-cases.json'));
for(const width of [1440,390])for(const mode of ['real','fixture'])for(let i=0;i<pms[mode].length;i+=3){
  const cases=pms[mode].slice(i,i+3),runDir=out+'/pms';
  let runner=read('pms-browser-runner.js').replace('__CASES__',JSON.stringify(cases)).replace('__WIDTH__',String(width))
    .replace("const out = 'output/playwright/platform-grid-standard-20261113/pms';",'const out = '+JSON.stringify(runDir)+';')
    .replace("result.snapshot=await page.locator('body').ariaSnapshot();",`result.layout=await (${audit})(page,{id:c.id,width,runDir:out});result.snapshot=await page.locator('body').ariaSnapshot();`);
  save('pms',`${mode}-${width}-${i}`,`async original => {const page=await original.context().newPage();await page.bringToFront();try{await page.goto('http://localhost:3002/');await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor({timeout:30000});${mode==='fixture'?`await (${read('pms-read-fixtures.js')})(page);`:''}return await (${runner})(page);}finally{await page.close();}}`,cases.length);
}
const dmsCases=[{id:'dms-grants',route:'/settings/management/documentAccess'},{id:'dms-ingest',route:'/settings/operations/ingest-runtime'}];
for(const width of [1440,390])for(const fixture of [false,true]){
  const cases=JSON.stringify(dmsCases),runDir=out+'/dms';
  save('dms',`${fixture?'fixture':'actual'}-${width}`,`async original => {const page=await original.context().newPage();await page.bringToFront();const results=[],events=[];let current;page.on('pageerror',e=>events.push({id:current,kind:'runtime',message:e.message}));page.on('console',m=>{if(m.type()==='error')events.push({id:current,kind:'console',message:m.text()})});page.on('response',r=>{if(r.status()>=400)events.push({id:current,kind:'http',status:r.status(),url:r.url().split('?')[0]})});page.on('requestfailed',r=>events.push({id:current,kind:'request',reason:r.failure()?.errorText,url:r.url().split('?')[0]}));try{await page.setViewportSize({width:${width},height:${width===390?844:1000}});${fixture?`await (${read('dms-read-fixtures.js')})(page);`:''}for(const c of ${cases}){current=c.id;const r={id:c.id,width:${width},readResponseFixture:${fixture},route:c.route};results.push(r);try{await page.goto('http://localhost:3003'+c.route);await page.getByRole('heading',{name:c.id==='dms-grants'?'문서 권한 관리':'수집 큐 상태',exact:true}).filter({visible:true}).first().waitFor({timeout:30000});await page.waitForLoadState('networkidle');await page.waitForTimeout(700);r.layout=await (${audit})(page,{id:c.id+${fixture?"'-fixture'":"''"},width:${width},runDir:${JSON.stringify(runDir)}});r.snapshot=await page.locator('body').ariaSnapshot();}catch(e){r.error=e.message;}}return {results,events};}finally{await page.close();}}`,2);
}
fs.writeFileSync(out+'/batches.json',JSON.stringify(batches,null,2));
console.log(JSON.stringify({batches:batches.length,visits:batches.reduce((n,b)=>n+b.count,0),byApp:Object.fromEntries(['admin','bms','pms','dms'].map(app=>[app,batches.filter(b=>b.app===app).reduce((n,b)=>n+b.count,0)]))}));
