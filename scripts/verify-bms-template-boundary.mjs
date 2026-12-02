import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { inspectWorkspaceTemplate } from './workspace-template-contract.mjs';

export function verifyBmsTemplates(root = fileURLToPath(new URL('../', import.meta.url))) {
  const failures=[];
  const base=path.join(root,'apps/web/bms/src/components/pages');
  const contracts=JSON.parse(fs.readFileSync(path.join(root,'scripts/qa/bms-body-contracts.json'),'utf8'));
  const ids=new Set(),routes=new Set();
  for(const c of contracts){
    if(!c.id || ids.has(c.id) || !c.route || routes.has(c.route) || !c.primary || !c.bodyKind || !c.owner) failures.push(`Incomplete or duplicate BMS body contract: ${c.id}`);
    ids.add(c.id);routes.add(c.route);
    const file=path.resolve(base,c.owner);
    if(!fs.existsSync(file)){failures.push(`Missing BMS body owner: ${c.owner}`);continue;}
    const text=fs.readFileSync(file,'utf8');
    if(!/\bSsoo(?:WorkspacePage|DataWorkspacePage|SettingsPage)\b/.test(text))failures.push(`BMS page owner must consume a shared frame: ${c.owner}`);
    if(/\bmaxWidth\s*:|\bfunction Metric\(/.test(text))failures.push(`Local page width or summary recipe returned: ${c.owner}`);
  }
  let files=0;
  for(const relative of fs.readdirSync(base,{recursive:true}).filter(f=>f.endsWith('.tsx'))){
    const file=path.join(base,relative),text=fs.readFileSync(file,'utf8');files++;
    // BMS owns specialized monthly/line-item/document content. Shared recipes
    // still own their frame, filters, result viewport and popup dimensions.
    failures.push(...inspectWorkspaceTemplate(text,path.relative(root,file),{panelSurfacePolicy:'owner-content'}));
    const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    for(const error of source.parseDiagnostics)failures.push(`${relative}: ${ts.flattenDiagnosticMessageText(error.messageText,' ')}`);
  }
  return {files,contracts:contracts.length,failures:[...new Set(failures)]};
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const result=verifyBmsTemplates();
  if(result.failures.length){console.error(result.failures.join('\n'));process.exitCode=1;}
  else console.log(`[bms-template] ${result.files} files, ${result.contracts} required route/view bodies: ownership passed`);
}
