import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Rename variable keys only. URLs, passwords, paths, comments and business
// values are copied byte-for-byte; the caller reviews the new private file.
export function migrateBmsEnv(source) {
  const keyPattern = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=)/gm;
  const keys = [...source.matchAll(keyPattern)].map(match => match[2]);
  const nextKey = key => /^(?:NEXT_PUBLIC_)?CRM_/.test(key) ? key.replaceAll('CRM', 'BMS') : key;
  const targets = keys.map(nextKey);
  for (const [index, key] of targets.entries()) {
    assert.equal(targets.indexOf(key), index, `Duplicate or conflicting environment key: ${key}`);
  }
  return source.replace(keyPattern, (_, prefix, key, equals) => prefix + nextKey(key) + equals);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) {
    const source = '# CRM history\r\nexport CRM_SERVER_API_URL="https://crm.example/api"\r\nNEXT_PUBLIC_CRM_APP_URL=http://localhost:3001\r\nCRM_API_TOKEN=secret-CRM-token\r\nSALES_DEPARTMENT=SALES\r\n';
    const expected = source.replace('export CRM_SERVER_API_URL=', 'export BMS_SERVER_API_URL=').replace('NEXT_PUBLIC_CRM_APP_URL=', 'NEXT_PUBLIC_BMS_APP_URL=').replace('CRM_API_TOKEN=', 'BMS_API_TOKEN=');
    assert.equal(migrateBmsEnv(source), expected);
    assert.equal(migrateBmsEnv(expected), expected);
    assert.throws(() => migrateBmsEnv('CRM_PORT=3001\nBMS_PORT=3501\n'), /conflicting/);
    console.log('[bms-env] key migration, value/line-ending preservation and collision rejection passed');
  } else {
    const [input, output] = process.argv.slice(2);
    assert.ok(input && output, 'Usage: node scripts/migrate-bms-env.mjs <existing-env> <new-env>');
    assert.notEqual(path.resolve(input), path.resolve(output), 'Write to a new reviewable file');
    const migrated = migrateBmsEnv(fs.readFileSync(input, 'utf8'));
    fs.writeFileSync(output, migrated, { flag: 'wx', mode: 0o600 });
    console.log('[bms-env] Wrote private candidate environment file; values were not logged');
  }
}
