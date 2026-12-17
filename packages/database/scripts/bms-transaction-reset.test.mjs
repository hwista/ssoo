import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BMS_RESET_DELETE_ORDER,
  BMS_RESET_HISTORY_TABLES,
  BMS_RESET_KEPT_TABLES,
  assertClassified,
  assertResetConfirmation,
  describeResetTarget,
} from './bms-transaction-reset.mjs';

const schemaPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'prisma', 'schema.prisma');

function bmsTablesFromSchema() {
  const blocks = fs.readFileSync(schemaPath, 'utf8').split(/\n(?=model )/u);
  return blocks
    .filter((block) => block.includes('@@schema("bms")'))
    .map((block) => block.match(/@@map\("([^"]+)"\)/u)?.[1])
    .filter(Boolean)
    .sort();
}

test('every BMS table in the Prisma schema is classified exactly once', () => {
  assert.doesNotThrow(() => assertClassified(bmsTablesFromSchema()));
});

test('an unclassified BMS table blocks the reset', () => {
  assert.throws(() => assertClassified([...bmsTablesFromSchema(), 'bms_new_thing_m']), /unclassified=\[bms_new_thing_m\]/u);
});

test('master data stays out of the delete lists', () => {
  const cleared = [...BMS_RESET_DELETE_ORDER, ...BMS_RESET_HISTORY_TABLES];
  for (const kept of ['bms_customer_m', 'bms_labor_unit_price_m', 'bms_business_year_m', 'bms_config_m', 'bms_org_unit_m']) {
    assert.ok(BMS_RESET_KEPT_TABLES.includes(kept));
    assert.ok(!cleared.includes(kept));
  }
});

test('per-record access goes with the transactions', () => {
  assert.ok(BMS_RESET_DELETE_ORDER.includes('bms_record_access_r'));
  assert.ok(BMS_RESET_HISTORY_TABLES.includes('bms_record_access_h'));
});

test('children are deleted before their parents', () => {
  const before = (child, parent) => assert.ok(BMS_RESET_DELETE_ORDER.indexOf(child) < BMS_RESET_DELETE_ORDER.indexOf(parent), `${child} before ${parent}`);
  before('bms_contract_line_d', 'bms_contract_m');
  before('bms_contract_approval_m', 'bms_contract_m');
  before('bms_contract_m', 'bms_opportunity_m');
  before('bms_opportunity_line_d', 'bms_opportunity_m');
  before('bms_customer_activity_d', 'bms_opportunity_m');
  before('bms_business_plan_line_d', 'bms_business_plan_m');
});

test('target label hides credentials', () => {
  assert.equal(describeResetTarget('postgresql://user:secret@db.internal:6543/ssoo_prod?schema=public'), 'db.internal:6543/ssoo_prod');
  assert.throws(() => describeResetTarget(undefined), /DATABASE_URL is required/u);
  assert.throws(() => describeResetTarget('mysql://x@y/z'), /PostgreSQL/u);
});

test('apply requires the exact target as confirmation', () => {
  const target = 'localhost:5432/ssoo_dev';
  assert.throws(() => assertResetConfirmation({ target, confirm: undefined }), /BMS_TRANSACTION_RESET_CONFIRM=localhost:5432\/ssoo_dev/u);
  assert.throws(() => assertResetConfirmation({ target, confirm: 'localhost:5432/ssoo_prod' }));
  assert.doesNotThrow(() => assertResetConfirmation({ target, confirm: target }));
});
