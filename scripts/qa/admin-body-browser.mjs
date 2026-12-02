import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Prints a playwright-cli run-code function. A missing primary body fails, even
// if every element that happened to exist has otherwise valid dimensions.
import { inspectWorkspaceBody as inspect } from './workspace-body-browser.mjs';

export function buildAdminBodyBrowserScript(cases, outputPath) {
  return `async page => {
    const inspect = ${inspect.toString()};
    const results=[], events=[], expectedAborts=[];
    for (const c of ${JSON.stringify(cases)}) for (const width of [1920,1280,390]) {
      const result=await inspect(page,{cases:[c],width,skipNavigation:width!==1920,baseUrl:'http://localhost:3000',storageKey:'admin-mdi-tabs',outputPath:${JSON.stringify(outputPath)}});
      results.push(...result.results); events.push(...result.events); expectedAborts.push(...result.expectedAborts);
    }
    return {results,events,expectedAborts,passed:results.length===${cases.length * 3}&&results.every(result=>result.passed)&&events.length===0};
  }`;
}

if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const part=Number(process.argv[2]);
  const cases=JSON.parse(fs.readFileSync(new URL('./admin-body-contracts.json',import.meta.url),'utf8'));
  // Keep each CLI response small enough to finish before a long-run timeout.
  const batchSize=6;
  const parts=Math.ceil(cases.length/batchSize);
  if(!Number.isInteger(part)||part<0||part>=parts||!process.argv[3]) throw Error(`Usage: node scripts/qa/admin-body-browser.mjs <part 0..${parts-1}> <output path>`);
  console.log(buildAdminBodyBrowserScript(cases.slice(part*batchSize,(part+1)*batchSize),process.argv[3]));
}
