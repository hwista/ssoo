import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { ACCOUNT_HEADERS, ORG_HEADERS, POSITION_HEADERS, TEMPLATE_VERSION, readWorkbook, renderSql } from './org-accounts-seed.mjs';

const ORGS = [
  ['EX-CO', '예시회사', '회사', '', '내부', 'Y', ''],
  ['EX-BU1', '예시1사업부', '사업부', 'EX-CO', '내부', '', ''],
  ['EX-BU1-T1', '예시1팀', '팀', 'EX-BU1', '내부', 'Y', ''],
  ['EX-OPS', '경영지원팀', '팀', 'EX-CO', '내부', 'Y', ''],
  ['EX-CUST1', "고객's 회사", '회사', '', '외부', 'Y', '고객사'],
];
const POSITIONS = [['STAFF', '사원', 10, 'Y'], ['SENIOR', '선임', 20, 'Y'], ['PRINCIPAL', '책임', '', 'Y']];
const ACCOUNTS = [
  ['hong.gd', '홍길동', 'Hong.GD@example.com', 'EX-BU1', '', '책임', 'Y', 'E0001', '', 'Microsoft', '매니저', '매니저', '사용자', '사용자', '사용자', 'Y', '사업부장'],
  ['kim.cs', '김철수', 'kim.cs@example.com', 'EX-BU1-T1', 'EX-BU1', '선임', 'N', 'E0002', '', 'Microsoft', '사용자', '사용자', '사용자', '조회자', '', '', ''],
  ['ops.admin', '운영관리자', 'ops.admin@example.com', 'EX-OPS', '', '', '', '', '', '비밀번호', '관리자', '', '', '', '', 'Y', ''],
];

function workbook({ version = TEMPLATE_VERSION, orgs = ORGS, positions = POSITIONS, accounts = ACCOUNTS, orgHeaders = ORG_HEADERS, mutate } = {}) {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['SSOO 조직·계정 입력 양식', ''], ['양식 버전', version]]), '안내');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([orgHeaders, ...orgs]), '조직');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([POSITION_HEADERS, ...positions]), '직위');
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([ACCOUNT_HEADERS, ...accounts]), '계정');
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
  assert.match(errorsOf({ orgs: withOrg(2, 3, 'NOPE') }).join('\n'), /상위 조직코드 NOPE/);
  assert.match(errorsOf({ orgs: withOrg(2, 4, '외부') }).join('\n'), /구분\(내부\/외부\)이 상위 조직/);
  assert.match(errorsOf({ orgs: withOrg(0, 3, 'EX-BU1-T1') }).join('\n'), /순환/);
  assert.match(errorsOf({ orgs: withOrg(1, 5, 'N') }).join('\n'), /상위 조직 EX-BU1가 사용 안 함/);
  assert.match(errorsOf({ orgs: withOrg(0, 2, '부서') }).join('\n'), /유형/);
});

test('rejects invalid accounts', () => {
  assert.match(errorsOf({ accounts: [...ACCOUNTS, ['HONG.GD', '중복', 'x@example.com', 'EX-BU1', '', '', '', '', '', '비밀번호', '사용자', '', '', '', '', '', '']] }).join('\n'), /로그인ID HONG.GD가 중복/);
  assert.match(errorsOf({ accounts: withAccount(1, 2, 'HONG.GD@EXAMPLE.COM') }).join('\n'), /이메일 hong.gd@example.com이 중복/);
  assert.match(errorsOf({ accounts: withAccount(0, 3, 'EX-CUST1') }).join('\n'), /주 소속은 내부 조직/);
  assert.match(errorsOf({ accounts: withAccount(1, 4, 'EX-BU1-T1') }).join('\n'), /주 소속과 같습니다/);
  assert.match(errorsOf({ accounts: withAccount(0, 5, '부장') }).join('\n'), /직위 부장이 직위 시트에 없습니다/);
  assert.match(errorsOf({ accounts: withAccount(0, 11, '관리자') }).join('\n'), /BMS 역할: 미사용 \/ 조회자 \/ 사용자 \/ 매니저/);
  assert.match(errorsOf({ accounts: withAccount(2, 10, '사용자') }).join('\n'), /관리자\(공통 역할 관리자\)가 한 명 이상/);
  assert.match(errorsOf({ accounts: withAccount(2, 15, 'N') }).join('\n'), /관리자\(공통 역할 관리자\)가 한 명 이상/);
  assert.match(errorsOf({ accounts: withAccount(0, 9, 'SSO') }).join('\n'), /로그인 방식/);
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
  assert.match(sql, /no usable platform administrator would remain/);
  assert.match(sql, /exactly one active primary organization/);
});
