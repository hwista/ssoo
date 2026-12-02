import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspectWorkspaceBody } from './workspace-body-browser.mjs';

export function buildBmsBodyBrowserScript(cases, outputPath, { baseUrl = 'http://localhost:3001', sizes = [[1920,1080],[1280,720],[1024,768],[390,844]] } = {}) {
  if (cases.some(c => c.requiresRecord && c.route.includes('{'))) throw new Error('Resolve the selected-record fixture before browser verification.');
  return `async page => {
    const inspect = ${inspectWorkspaceBody.toString()};
    const results=[],events=[],expectedAborts=[];
    for (const c of ${JSON.stringify(cases)}) {
      let first=true;
      for (const [width,height] of ${JSON.stringify(sizes)}) {
        const result=await inspect(page,{cases:[c],width,height,skipNavigation:!first,baseUrl:${JSON.stringify(baseUrl)},storageKey:'bms-mdi-tabs',outputPath:${JSON.stringify(outputPath)}});
        first=false;results.push(...result.results);events.push(...result.events);expectedAborts.push(...result.expectedAborts);
      }
    }
    return {results,events,expectedAborts,passed:results.length===${cases.length*sizes.length}&&results.every(r=>r.passed)&&events.length===0};
  }`;
}
if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const cases=JSON.parse(fs.readFileSync(new URL('./bms-body-contracts.json',import.meta.url),'utf8'));
  const ids=(process.argv[2] ?? '').split(',');
  const selected=cases.filter(c=>ids.includes(c.id));
  if(!selected.length || !process.argv[3])throw new Error('Usage: node scripts/qa/bms-body-browser.mjs <case ids> <output directory>');
  console.log(buildBmsBodyBrowserScript(selected,process.argv[3]));
}
