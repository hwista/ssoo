import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CRM_RESET_DELETE_ORDER,
  CRM_RESET_HISTORY_TABLES,
  CRM_RESET_KEPT_TABLES,
  assertClassified,
  assertResetConfirmation,
  describeResetTarget,
} from './crm-transaction-reset.mjs';

const schemaPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'prisma', 'schema.prisma');

function crmTablesFromSchema() {
  const blocks = fs.readFileSync(schemaPath, 'utf8').split(/\n(?=model )/u);
  return blocks
    .filter((block) => block.includes('@@schema("crm")'))
    .map((block) => block.match(/@@map\("([^"]+)"\)/u)?.[1])
    .filter(Boolean)
    .sort();
}

test('every CRM table in the Prisma schema is classified exactly once', () => {
  assert.doesNotThrow(() => assertClassified(crmTablesFromSchema()));
});

test('an unclassified CRM table blocks the reset', () => {
  assert.throws(() => assertClassified([...crmTablesFromSchema(), 'crm_new_thing_m']), /unclassified=\[crm_new_thing_m\]/u);
});

test('master data stays out of the delete lists', () => {
  const cleared = [...CRM_RESET_DELETE_ORDER, ...CRM_RESET_HISTORY_TABLES];
  for (const kept of ['crm_customer_m', 'crm_labor_unit_price_m', 'crm_business_year_m', 'crm_config_m']) {
    assert.ok(CRM_RESET_KEPT_TABLES.includes(kept));
    assert.ok(!cleared.includes(kept));
  }
});

test('children are deleted before their parents', () => {
  const before = (child, parent) => assert.ok(CRM_RESET_DELETE_ORDER.indexOf(child) < CRM_RESET_DELETE_ORDER.indexOf(parent), `${child} before ${parent}`);
  before('crm_contract_line_d', 'crm_contract_m');
  before('crm_contract_approval_m', 'crm_contract_m');
  before('crm_contract_m', 'crm_opportunity_m');
  before('crm_opportunity_line_d', 'crm_opportunity_m');
  before('crm_customer_activity_d', 'crm_opportunity_m');
  before('crm_business_plan_line_d', 'crm_business_plan_m');
});

test('target label hides credentials', () => {
  assert.equal(describeResetTarget('postgresql://user:secret@db.internal:6543/ssoo_prod?schema=public'), 'db.internal:6543/ssoo_prod');
  assert.throws(() => describeResetTarget(undefined), /DATABASE_URL is required/u);
  assert.throws(() => describeResetTarget('mysql://x@y/z'), /PostgreSQL/u);
});

test('apply requires the exact target as confirmation', () => {
  const target = 'localhost:5432/ssoo_dev';
  assert.throws(() => assertResetConfirmation({ target, confirm: undefined }), /CRM_TRANSACTION_RESET_CONFIRM=localhost:5432\/ssoo_dev/u);
  assert.throws(() => assertResetConfirmation({ target, confirm: 'localhost:5432/ssoo_prod' }));
  assert.doesNotThrow(() => assertResetConfirmation({ target, confirm: target }));
});
