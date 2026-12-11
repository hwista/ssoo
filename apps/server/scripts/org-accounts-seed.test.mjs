import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import {
  ACCOUNT_HEADERS, ORG_HEADERS, POSITION_HEADERS, PREVIOUS_TEMPLATE_VERSION, TEMPLATE_VERSION, V2_ACCOUNT_HEADERS, V2_ORG_HEADERS,
  readCsvFolder, readWorkbook, renderSql,
} from './org-accounts-seed.mjs';

const CSV_TEMPLATE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../packages/database/prisma/seeds/input/org-accounts-csv');

const ORGS = [
  ['EX-CO', '예시회사', '회사', '', '내부', 'Y', '', ''],
  ['EX-BU1', '예시1사업부', '사업부', 'EX-CO', '내부', '', 'EX-BU1', ''],
  ['EX-BU1-T1', '예시1팀', '팀', 'EX-BU1', '내부', 'Y', 'EX-BU1', ''],
  ['EX-OPS', '경영지원팀', '팀', 'EX-CO', '내부', 'Y', '', ''],
  ['EX-CUST1', "고객's 회사", '회사', '', '외부', 'Y', '', '고객사'],
];
const POSITIONS = [['STAFF', '사원', 10, 'Y'], ['SENIOR', '선임', 20, 'Y'], ['PRINCIPAL', '책임', '', 'Y']];
const ACCOUNTS = [
  ['hong.gd', '홍길동', 'Hong.GD@example.com', 'EX-BU1', '', '책임', 'Y', '', 'E0001', '', 'Microsoft', '매니저', '매니저', '사용자', '사용자', '사용자', 'Y', '사업부장'],
  ['kim.cs', '김철수', 'kim.cs@example.com', 'EX-BU1-T1', 'EX-BU1', '선임', 'N', 'AM', 'E0002', '', 'Microsoft', '사용자', '사용자', '사용자', '조회자', '', '', ''],
  ['ops.admin', '운영관리자', 'ops.admin@example.com', 'EX-OPS', '', '', '', '', '', '', '비밀번호', '관리자', '', '', '', '', 'Y', ''],
];
/** The same rows in the version 2 layout (no BMS 사업부 키, no 직책). */
const V2_ORGS = ORGS.map((row) => row.filter((_, index) => index !== 6));
const V2_ACCOUNTS = ACCOUNTS.map((row) => row.filter((_, index) => index !== 7));

function workbook({ version = TEMPLATE_VERSION, orgs = ORGS, positions = POSITIONS, accounts = ACCOUNTS, orgHeaders = ORG_HEADERS, accountHeaders = ACCOUNT_HEADERS, mutate } = {}) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['SSOO 조직·계정 입력 양식', ''], ['양식 버전', version]]), '안내');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([orgHeaders, ...orgs]), '조직');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([POSITION_HEADERS, ...positions]), '직위');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([accountHeaders, ...accounts]), '계정');
  mutate?.(book);
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' });
}
const errorsOf = (options) => readWorkbook(workbook(options)).errors;
const withAccount = (index, column, value) => ACCOUNTS.map((row, i) => i === index ? row.map((cell, c) => c === column ? value : cell) : row);
const withOrg = (index, column, value) => ORGS.map((row, i) => i === index ? row.map((cell, c) => c === column ? value : cell) : row);

test('a valid workbook parses with normalized values', () => {
  const parsed = readWorkbook(workbook());
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.orgs.length, 5);
  assert.equal(parsed.orgs[1].active, true, 'blank 사용 defaults to Y');
  assert.equal(parsed.positions[2].sort, 30, 'blank order follows the row count');
  const [hong, kim, ops] = parsed.accounts;
  assert.equal(hong.email, 'hong.gd@example.com');
  assert.equal(hong.positionCode, 'PRINCIPAL');
  assert.equal(hong.duty, null);
  assert.equal(kim.duty, 'AM');
  assert.deepEqual(parsed.orgs.map((org) => org.bmsDivision), [null, 'EX-BU1', 'EX-BU1', null, null]);
  assert.deepEqual(kim.concurrent, ['EX-BU1']);
  assert.deepEqual(kim.serviceRoles, { bms: 'user', pms: 'user', dms: 'viewer', sns: null });
  assert.equal(ops.role, 'admin');
  assert.deepEqual(ops.serviceRoles, { bms: null, pms: null, dms: null, sns: null });
});

test('rejects structural problems instead of guessing', () => {
  assert.match(errorsOf({ version: 'OTHER' }).join('\n'), /양식 버전/);
  assert.match(errorsOf({ orgHeaders: ['조직코드*', '조직명*', '유형*', '상위 조직코드', '구분*', '정렬순서', '사용', '비고'] }).join('\n'), /머리글이 양식과 다릅니다/);
  assert.match(errorsOf({ mutate: (book) => { book.Sheets['계정'].H2 = { t: 'n', v: 1, f: '1+0' }; } }).join('\n'), /수식/);
});

test('rejects invalid organizations', () => {
  assert.match(errorsOf({ orgs: [...ORGS, ['EX-CO', '중복', '회사', '', '내부', 'Y', '']] }).join('\n'), /EX-CO가 중복/);
  assert.match(errorsOf({ orgs: withOrg(0, 0, 'ORG-000001') }).join('\n'), /ORG-로 시작/);
  assert.match(errorsOf({ orgs: withOrg(2, 3, 'NOPE') }).join('\n'), /상위 조직 키 NOPE/);
  assert.match(errorsOf({ orgs: withOrg(2, 4, '외부') }).join('\n'), /구분\(내부\/외부\)이 상위 조직/);
  assert.match(errorsOf({ orgs: withOrg(0, 3, 'EX-BU1-T1') }).join('\n'), /순환/);
  assert.match(errorsOf({ orgs: withOrg(1, 5, 'N') }).join('\n'), /상위 조직 EX-BU1가 사용 안 함/);
  assert.match(errorsOf({ orgs: withOrg(0, 2, '부서') }).join('\n'), /유형/);
  assert.match(errorsOf({ orgs: withOrg(3, 0, 'SM') }).join('\n'), /SM는 비활성화할 데모 조직의 키/);
});

test('checks the BMS division of each organization', () => {
  assert.match(errorsOf({ orgs: withOrg(3, 6, 'NOPE') }).join('\n'), /BMS 사업부 키 NOPE가 조직 시트에 없습니다/);
  assert.match(errorsOf({ orgs: withOrg(3, 6, 'EX-BU1-T1') }).join('\n'), /자기 자신을 BMS 사업부 키로 적은 조직/);
  assert.match(errorsOf({ orgs: withOrg(4, 6, 'EX-BU1') }).join('\n'), /내부 조직끼리만/);
  assert.match(errorsOf({ orgs: withOrg(1, 6, '') }).join('\n'), /BMS 사업부 EX-BU1는 자기 자신을/, 'a team cannot point to an organization that left BMS');
});

test('accepts version 2 input without touching the BMS mapping', () => {
  const v2 = readWorkbook(workbook({ version: PREVIOUS_TEMPLATE_VERSION, orgs: V2_ORGS, accounts: V2_ACCOUNTS, orgHeaders: V2_ORG_HEADERS, accountHeaders: V2_ACCOUNT_HEADERS }));
  assert.deepEqual(v2.errors, []);
  assert.deepEqual(v2.orgs.map((org) => org.bmsDivision), [null, null, null, null, null]);
  assert.deepEqual(v2.accounts.map((account) => account.duty), [null, null, null]);
  const sql = renderSql(v2, { sourceName: 'v2.xlsx', sourceSha256: 'abc', hash: () => 'HASH' });
  assert.doesNotMatch(sql, /INSERT INTO bms\.bms_org_unit_m|UPDATE bms\.bms_org_unit_m/);
  assert.match(sql, /BMS organization mapping: unchanged/);
  assert.match(errorsOf({ version: PREVIOUS_TEMPLATE_VERSION }).join('\n'), /머리글이 양식과 다릅니다/, 'version 2 keeps its own columns');
});

test('rejects invalid accounts', () => {
  assert.match(errorsOf({ accounts: [...ACCOUNTS, ['HONG.GD', '중복', 'x@example.com', 'EX-BU1', '', '', '', '', '', '', '비밀번호', '사용자', '', '', '', '', '', '']] }).join('\n'), /로그인ID HONG.GD가 중복/);
  assert.match(errorsOf({ accounts: withAccount(1, 2, 'HONG.GD@EXAMPLE.COM') }).join('\n'), /이메일 hong.gd@example.com이 중복/);
  assert.match(errorsOf({ accounts: withAccount(0, 3, 'EX-CUST1') }).join('\n'), /주 소속은 내부 조직/);
  assert.match(errorsOf({ accounts: withAccount(1, 4, 'EX-BU1-T1') }).join('\n'), /주 소속과 같습니다/);
  assert.match(errorsOf({ accounts: withAccount(0, 5, '부장') }).join('\n'), /직위 부장이 직위 시트에 없습니다/);
  assert.match(errorsOf({ accounts: withAccount(0, 12, '관리자') }).join('\n'), /BMS 역할: 미사용 \/ 조회자 \/ 사용자 \/ 매니저/);
  assert.match(errorsOf({ accounts: withAccount(2, 11, '사용자') }).join('\n'), /관리자\(공통 역할 관리자\)가 한 명 이상/);
  assert.match(errorsOf({ accounts: withAccount(2, 16, 'N') }).join('\n'), /관리자\(공통 역할 관리자\)가 한 명 이상/);
  assert.match(errorsOf({ accounts: withAccount(0, 10, 'SSO') }).join('\n'), /로그인 방식/);
  assert.match(errorsOf({ accounts: withAccount(0, 7, '팀장') }).join('\n'), /직책은 AM 중 하나이거나 빈 칸/);
});

test('renders one guarded transaction with escaped literals and no usable password', () => {
  const parsed = readWorkbook(workbook());
  const sql = renderSql(parsed, { sourceName: 'x.xlsx', sourceSha256: 'abc', hash: (account) => `HASH-${account.login}` });
  assert.match(sql, /^-- Generated by/);
  assert.match(sql, /\nBEGIN;\n[\s\S]*\nCOMMIT;\n$/);
  assert.match(sql, /'고객''s 회사'/);
  assert.match(sql, /Counts: organizations 5, positions 3, accounts 3, memberships 4, service grants 10 \(account x service x membership organization\)\./);
  assert.ok(sql.indexOf("('EX-CO'") < sql.indexOf("('EX-BU1'") && sql.indexOf("('EX-BU1'") < sql.indexOf("('EX-BU1-T1'"), 'parents first');
  assert.match(sql, /ON CONFLICT \(user_id\) DO UPDATE SET login_id = excluded.login_id, account_status_code = excluded.account_status_code/);
  assert.doesNotMatch(sql.split('-- Login accounts')[1].split('-- Platform enrollment')[0], /password_hash = /, 'existing passwords are never replaced');
  assert.match(sql, /INSERT INTO common.cm_organization_m \(source_code, org_name,/, 'the permanent org_code comes from the database sequence');
  assert.doesNotMatch(sql.split('-- Organizations:')[1].split('-- Users')[0], /ON CONFLICT/, 'a re-run draws no sequence number for existing organizations');
  assert.doesNotMatch(sql, /org_code\s*=|\(org_code,/, 'the converter never writes org_code');
  assert.ok(sql.indexOf('AS input_key') < sql.lastIndexOf('COMMIT;'), 'issued codes are listed while the staging tables exist');
  assert.match(sql, /no usable platform administrator would remain/);
  assert.match(sql, /exactly one active primary organization/);
  assert.match(sql, /\('kim.cs', 'EX-BU1-T1', true, false, 'AM'\),\n  \('kim.cs', 'EX-BU1', false, false, NULL\)/, 'the duty applies to the primary organization');
  assert.match(sql, /m\.duty AS position_code/);
  assert.match(sql, /a duty is not an active ORG_DUTY code/);
  const mapping = sql.split('-- BMS organization mapping (template v3)')[1].split('-- Service grants')[0];
  assert.ok(mapping.indexOf('INSERT INTO bms.bms_org_unit_m') < mapping.indexOf('UPDATE bms.bms_org_unit_m'), 'new divisions exist before rows are re-pointed');
  assert.match(sql, /no longer a BMS division/);
});

const csvCell = (value) => /[",\r\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
const csvText = (rows) => `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
function csvFolder({ guide = `# 안내\n\n양식 버전: ${TEMPLATE_VERSION}\n`, files = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'org-accounts-csv-'));
  tempDirs.push(dir);
  const all = { '안내.md': guide, '조직.csv': csvText([ORG_HEADERS, ...ORGS]), '직위.csv': csvText([POSITION_HEADERS, ...POSITIONS]),
    '계정.csv': csvText([ACCOUNT_HEADERS, ...ACCOUNTS]), ...files };
  for (const [name, content] of Object.entries(all)) if (content !== null) fs.writeFileSync(path.join(dir, name), content);
  return dir;
}
const tempDirs = [];
test.after(() => { for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true }); });
const strip = ({ errors, orgs, positions, accounts }) => ({ errors, orgs, positions, accounts });

test('a CSV folder parses exactly like the same rows in the workbook', () => {
  const dir = csvFolder();
  const parsed = readCsvFolder(dir);
  assert.deepEqual(strip(parsed), strip(readWorkbook(workbook())));
  assert.deepEqual(parsed.files.map((file) => file.name), ['안내.md', '조직.csv', '직위.csv', '계정.csv']);
  assert.equal(parsed.orgs[4].name, "고객's 회사");
});

test('the committed CSV template and its example are valid input', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'org-accounts-example-'));
  tempDirs.push(dir);
  fs.copyFileSync(path.join(CSV_TEMPLATE, '안내.md'), path.join(dir, '안내.md'));
  for (const name of ['조직.csv', '직위.csv', '계정.csv']) fs.copyFileSync(path.join(CSV_TEMPLATE, '작성예시', name), path.join(dir, name));
  const example = readCsvFolder(dir);
  assert.deepEqual(example.errors, []);
  assert.deepEqual([example.orgs.length, example.positions.length, example.accounts.length], [6, 3, 3]);
  assert.equal(example.accounts[1].memo, '팀원, 사업부 겸직', 'a quoted comma stays inside the value');
  assert.deepEqual(readCsvFolder(CSV_TEMPLATE).errors, ['계정 시트에 사용 중인 관리자(공통 역할 관리자)가 한 명 이상 있어야 합니다.'],
    'the blank template has only headers');
});

test('CSV specifics: separators, encoding, quoting and version', () => {
  const semicolon = ACCOUNTS.map((row, i) => i === 1 ? row.map((cell, c) => c === 4 ? 'EX-BU1; EX-OPS' : cell) : row);
  assert.deepEqual(readCsvFolder(csvFolder({ files: { '계정.csv': csvText([ACCOUNT_HEADERS, ...semicolon]) } })).accounts[1].concurrent, ['EX-BU1', 'EX-OPS']);
  const multiline = ACCOUNTS.map((row, i) => i === 0 ? row.map((cell, c) => c === 17 ? '첫 줄\n둘째 "줄"' : cell) : row);
  assert.equal(readCsvFolder(csvFolder({ files: { '계정.csv': csvText([ACCOUNT_HEADERS, ...multiline]) } })).accounts[0].memo, '첫 줄\n둘째 "줄"');
  const cp949Like = Buffer.concat([Buffer.from(ACCOUNT_HEADERS.join(',').slice(0, 3)), Buffer.from([0xb7, 0xce, 0xb1, 0xd7])]);
  assert.match(readCsvFolder(csvFolder({ files: { '계정.csv': cp949Like } })).errors.join('\n'), /계정.csv을 UTF-8로 읽을 수 없습니다/);
  assert.match(readCsvFolder(csvFolder({ files: { '조직.csv': `${ORG_HEADERS.join(',')}\nEX-CO,"예시회사,회사,,내부,Y,,\n` } })).errors.join('\n'), /조직.csv에 닫히지 않은 큰따옴표/);
  assert.match(readCsvFolder(csvFolder({ files: { '직위.csv': null } })).errors.join('\n'), /직위.csv 파일이 없습니다/);
  assert.match(readCsvFolder(csvFolder({ guide: '# 안내\n' })).errors.join('\n'), /양식 버전/);
  assert.match(readCsvFolder(csvFolder({ files: { '조직.csv': csvText([[...ORG_HEADERS, '추가'], ...ORGS]) } })).errors.join('\n'), /"조직" 시트 머리글이 양식과 다릅니다/);
});
