import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectWorkspaceTemplate } from './workspace-template-contract.mjs';

export function verifySnsTemplates(root = fileURLToPath(new URL('../', import.meta.url))) {
  const base = path.join(root, 'apps/web/sns/src/components/pages');
  const contracts = JSON.parse(fs.readFileSync(path.join(root, 'scripts/qa/sns-body-contracts.json'), 'utf8'));
  const failures = [], ids = new Set(), routes = new Set();
  for (const contract of contracts) {
    if (!contract.id || ids.has(contract.id) || !contract.route || routes.has(contract.route)
      || !contract.bodyKind || !contract.primary || !contract.scrollOwner || !contract.owner) failures.push(`Incomplete or duplicate SNS body contract: ${contract.id}`);
    ids.add(contract.id); routes.add(contract.route);
    const owner = contract.owner?.startsWith('packages/') ? path.join(root, contract.owner) : path.join(base, contract.owner ?? '');
    if (!fs.existsSync(owner)) failures.push(`Missing SNS body owner: ${contract.owner}`);
  }
  const files = fs.readdirSync(base, { recursive: true }).filter(file => file.endsWith('.tsx'));
  for (const relative of files) {
    const file = path.join(base, relative);
    // SNS owns activity cards and business fields; shared recipes own their outer layout.
    failures.push(...inspectWorkspaceTemplate(fs.readFileSync(file, 'utf8'), path.relative(root, file), { panelSurfacePolicy: 'owner-content' }));
  }
  return { files: files.length, contracts: contracts.length, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = verifySnsTemplates();
  if (result.failures.length) { console.error(result.failures.join('\n')); process.exitCode = 1; }
  else console.log(`[sns-template] ${result.files} files, ${result.contracts} required bodies: shared ownership passed`);
}
