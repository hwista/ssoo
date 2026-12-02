// Usage: node scripts/qa/platform-grid/bms-build-runners.cjs [output-directory]
// Generated functions are executed with playwright-cli -s=gridstandard-bms run-code --filename=<file>.
const fs=require('fs'),path=require('path');
const sourceDir=__dirname,runDir=process.argv[2]||'output/playwright/platform-grid-standard-20261113/bms';
fs.mkdirSync(runDir,{recursive:true});
const template=fs.readFileSync(path.join(sourceDir,'bms-browser-runner.js'),'utf8');
const schemas=require('./bms-fixture-schema.js');
const source=fs.readFileSync(path.join(sourceDir,'bms-fixtures.js'),'utf8').replace("const schemas = require('./bms-fixture-schema.js');",'const schemas='+JSON.stringify(schemas)+';').replace(/module\.exports=\{installBmsFixtures,[\s\S]*$/,'');
const installer='async ({page,longOpportunityList=false})=>{'+source+'return installBmsFixtures(page,{longOpportunityList});}';
const real=require('./bms-actual-cases.json'),fixture=require('./bms-fixture-cases.js').cases;
for(const width of[1440,390])for(const[phase,cases]of[['actual',real],['fixture',fixture]])for(let i=0;i<cases.length;i+=3){
 const text=template.replace('__CASES__',JSON.stringify(cases.slice(i,i+3))).replace('__WIDTH__',String(width)).replace('__PHASE__',JSON.stringify(phase)).replace('__RUN_DIR__',JSON.stringify(runDir)).replace('__INSTALLER__',phase==='fixture'?installer:'null');
 new Function('return ('+text+')');fs.writeFileSync(path.join(runDir,phase+'-'+width+'-'+i+'.js'),text);
}
for(const [name,id,flag]of[['check-pinning','operations','verifyDefaultPinned'],['check-ams-paint','cost-ams-source','verifyAmsPaint']]){
 const cases=fixture.filter(item=>item.id===id).map(item=>({...item,[flag]:true}));
 const text=template.replace('__CASES__',JSON.stringify(cases)).replace('__WIDTH__','1440').replace('__PHASE__',JSON.stringify('fixture')).replace('__RUN_DIR__',JSON.stringify(runDir)).replace('__INSTALLER__',installer);
 new Function('return ('+text+')');fs.writeFileSync(path.join(runDir,name+'.js'),text);
}
for(const width of[1440,390])for(const[phase,source]of[['actual',real],['fixture',fixture]]){
 const cases=source.filter(item=>phase==='actual'?item.id==='opportunity-workspace':['opportunities-workspace','opportunities-revision','contracts-source-split'].includes(item.id));
 const text=template.replace('__CASES__',JSON.stringify(cases)).replace('__WIDTH__',String(width)).replace('__PHASE__',JSON.stringify(phase)).replace('__RUN_DIR__',JSON.stringify(runDir)).replace('__INSTALLER__',phase==='fixture'?installer:'null');
 new Function('return ('+text+')');fs.writeFileSync(path.join(runDir,'owner-'+phase+'-'+width+'.js'),text);
}
console.log('BMS runners generated:',real.length,'actual routes,',fixture.length,'fixture routes; desktop and mobile:',runDir);
