import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Migration-time verification against the retained source snapshot. This does
// not pin future dependency updates to today's dependency checksums.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [baseline, mappingFile] = process.argv.slice(2);
const regeneratedTypeDoc = process.argv.includes('--regenerated-typedoc');
assert.ok(baseline && mappingFile, 'Usage: node scripts/verify-bms-source-preservation.mjs <baseline-directory> <classification-and-moves.json>');
assert.notEqual(path.resolve(baseline), root, 'Baseline must be independent of the candidate');
const mapping = JSON.parse(fs.readFileSync(mappingFile, 'utf8'));
const beforeLock = fs.readFileSync(path.join(baseline, 'pnpm-lock.yaml'), 'utf8');
const afterLock = fs.readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8');
assert.equal(afterLock, beforeLock.replace('  apps/web/crm:', '  apps/web/bms:'), 'Only the workspace importer path may change in the migration lockfile; dependency integrity is opaque');

const failures = [];
const regeneratedOmissions = [];
let preservedFiles = 0;
let comparedTextFiles = 0;
// Base64/SRI payloads may coincidentally contain CRM letters. Never rewrite
// their bytes as names, including embedded logos and generated documentation.
const opaquePattern = /(?:sha(?:256|384|512)-[A-Za-z0-9+/=]+|data:[^\s"'<>]+;base64,[A-Za-z0-9+/=]+)/g;
for (const entry of mapping) {
  const beforePath = path.join(baseline, entry.old);
  const afterPath = path.join(root, entry.new);
  if (fs.existsSync(beforePath) && !fs.existsSync(afterPath) && regeneratedTypeDoc
    && /^docs\/(?:common|pms)\/reference\/typedoc\/[^/]+\//.test(entry.new)) {
    // TypeDoc cleans stale symbol pages when rebuilt from current sources.
    // Callers must have separately verified fresh documentation generation.
    const outputRoot = entry.new.split('/').slice(0, 5).join('/');
    assert.ok(fs.existsSync(path.join(root, outputRoot, 'index.html')), 'Regenerated TypeDoc output must exist');
    regeneratedOmissions.push(entry.new);
    continue;
  }
  if (!fs.existsSync(beforePath) || !fs.existsSync(afterPath)) {
    failures.push(`${entry.new}: missing source or destination`);
    continue;
  }
  const before = fs.readFileSync(beforePath);
  const after = fs.readFileSync(afterPath);
  const immutable = entry.action === 'preserve-binary'
    || /\/(?:evidence|_archive|archive|prisma\/(?:migrations|launch-migrations|compat))\//.test(entry.old);
  if (immutable) {
    preservedFiles++;
    if (!before.equals(after)) failures.push(`${entry.new}: retained artifact changed`);
    continue;
  }
  comparedTextFiles++;
  const text = before.toString('utf8');
  const updatedText = after.toString('utf8');
  for (const opaque of text.match(opaquePattern) ?? []) {
    if (/crm/i.test(opaque) && !updatedText.includes(opaque)) failures.push(`${entry.new}: opaque payload changed`);
  }
}
assert.deepEqual(failures, [], 'Migration must preserve immutable source artifacts and opaque payloads');
console.log(JSON.stringify({ passed: true, preservedFiles, comparedTextFiles, regeneratedOmissions, lockfile: 'workspace importer path only' }));
