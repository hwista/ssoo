#!/usr/bin/env node
/**
 * Converts the org/account input (version SSOO-ORG-ACCOUNT-3, or the earlier -2) into one idempotent data SQL for an existing database.
 * The input is either the workbook packages/database/prisma/seeds/input/org-accounts-input-template.xlsx or a copy of
 * the plain-text folder packages/database/prisma/seeds/input/org-accounts-csv/ (안내.md + 조직.csv·직위.csv·계정.csv, UTF-8).
 *
 *   node apps/server/scripts/org-accounts-seed.mjs <filled.xlsx|folder>                 # validate only
 *   node apps/server/scripts/org-accounts-seed.mjs <filled.xlsx|folder> --out <file.sql> # validate and write SQL
 *
 * The SQL runs in one transaction and re-checks its result (an active platform administrator remains,
 * every listed active account has exactly one active primary organization) before COMMIT.
 * It writes no usable password: each new login gets a bcrypt hash of a discarded random value.
 * Not part of fresh provisioning (apply_all_seeds.sql / db-seed); see docs/common/guides/org-account-data.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';

export const TEMPLATE_VERSION = 'SSOO-ORG-ACCOUNT-3';
/** Version 2 has no BMS division or duty columns: its input leaves the BMS mapping as it is and sets no duty. */
export const PREVIOUS_TEMPLATE_VERSION = 'SSOO-ORG-ACCOUNT-2';
/** Demo organizations retired by 61_demo_accounts_deactivate.sql: a real organization must not take over their key. */
const DEMO_ORG_KEYS = new Set(['ADMIN', 'SM', 'DEV', 'PM', 'SALES', 'AM']);
export const ORG_HEADERS = ['조직 키*', '조직명*', '유형*', '상위 조직 키', '구분*', '사용', 'BMS 사업부 키', '비고'];
export const POSITION_HEADERS = ['직위코드*', '직위명*', '정렬순서', '사용'];
export const ACCOUNT_HEADERS = ['로그인ID*', '이름*', '이메일*', '주 소속 조직 키*', '겸직 조직 키', '직위', '조직장', '직책', '사번', '연락처',
  '로그인 방식*', '공통 역할*', 'BMS 역할', 'PMS 역할', 'DMS 역할', 'SNS 역할', '사용', '비고'];
export const V2_ORG_HEADERS = ORG_HEADERS.filter((header) => header !== 'BMS 사업부 키');
export const V2_ACCOUNT_HEADERS = ACCOUNT_HEADERS.filter((header) => header !== '직책');
/** 조직 내 직책 (common code ORG_DUTY, migration 20261211120000_bms_organization_scope). The SQL re-checks the database. */
const DUTIES = new Set(['AM']);
const ORG_TYPES = { 회사: 'company', 본부: 'headquarters', 사업부: 'business_unit', 팀: 'team' };
const SCOPES = { 내부: 'internal', 외부: 'external' };
const BASE_ROLES = { 조회자: 'viewer', 사용자: 'user', 매니저: 'manager', 관리자: 'admin' };
const SERVICE_ROLES = { 미사용: null, 조회자: 'viewer', 사용자: 'user', 매니저: 'manager' };
const LOGIN_METHODS = { Microsoft: 'microsoft', 비밀번호: 'password' };
const SERVICES = ['bms', 'pms', 'dms', 'sns'];
const SOURCE = 'seed:org-accounts';
const ACTIVITY = 'org-accounts.apply';

const text = (value) => value === undefined || value === null ? '' : String(value).trim();

function rowsOf(book, sheetName, headers, errors) {
  const sheet = book.Sheets[sheetName];
  if (!sheet) { errors.push(`"${sheetName}" 시트가 없습니다.`); return []; }
  const [head = [], ...body] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });
  const actual = headers.map((_, i) => text(head[i]));
  if (actual.join('|') !== headers.join('|') || head.slice(headers.length).some((cell) => text(cell))) {
    errors.push(`"${sheetName}" 시트 머리글이 양식과 다릅니다. 기대: ${headers.join(', ')}`);
    return [];
  }
  return body.map((cells, index) => ({ line: index + 2, cells: headers.map((_, i) => text(cells[i])) }))
    .filter((row) => row.cells.some(Boolean));
}

function yesNo(value, fallback, where, errors) {
  if (!value) return fallback;
  if (value === 'Y' || value === 'N') return value === 'Y';
  errors.push(`${where}: Y 또는 N만 입력할 수 있습니다("${value}").`);
  return fallback;
}

function pick(map, value, where, errors, fallback) {
  if (!value && fallback !== undefined) return map[fallback];
  if (Object.hasOwn(map, value)) return map[value];
  errors.push(`${where}: ${Object.keys(map).join(' / ')} 중 하나를 입력해 주세요("${value}").`);
  return undefined;
}

/** Parses and validates the workbook. Returns { errors, orgs, positions, accounts }. */
export function readWorkbook(buffer) {
  let book;
  try { book = XLSX.read(buffer, { type: 'buffer', cellFormula: true }); } catch { return { errors: ['엑셀 파일을 읽을 수 없습니다.'] }; }
  return readBook(book);
}

export const CSV_GUIDE = '안내.md';
export const CSV_SHEETS = ['조직', '직위', '계정'];

/** RFC 4180 records: comma separated, double quotes around a value that holds a comma, quote or line break. */
function parseCsv(source) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (source[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('unclosed quote');
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/**
 * Reads the plain-text input folder: 안내.md (holds "양식 버전: SSOO-ORG-ACCOUNT-3") and 조직.csv·직위.csv·계정.csv in UTF-8.
 * Values stay text (no number or date conversion). Returns readBook's result plus the bytes read, in a fixed order.
 */
export function readCsvFolder(dir) {
  const errors = [];
  const files = [];
  const read = (name) => {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) { errors.push(`${name} 파일이 없습니다.`); return null; }
    const bytes = fs.readFileSync(file);
    files.push({ name, bytes });
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''); } catch {
      errors.push(`${name}을 UTF-8로 읽을 수 없습니다. 메모장 등에서 인코딩을 UTF-8로 골라 저장해 주세요.`);
      return null;
    }
  };
  const guide = read(CSV_GUIDE);
  const book = { Sheets: { 안내: { B2: { v: guide?.match(/양식 버전:\s*(\S+)/)?.[1] ?? '' } } } };
  for (const sheet of CSV_SHEETS) {
    const source = read(`${sheet}.csv`);
    if (source === null) continue;
    try { book.Sheets[sheet] = XLSX.utils.aoa_to_sheet(parseCsv(source)); } catch {
      errors.push(`${sheet}.csv에 닫히지 않은 큰따옴표가 있습니다.`);
    }
  }
  if (errors.length) return { errors, files };
  return { ...readBook(book), files };
}

function readBook(book) {
  const errors = [];
  const version = text(book.Sheets['안내']?.B2?.v);
  const v3 = version === TEMPLATE_VERSION;
  if (!v3 && version !== PREVIOUS_TEMPLATE_VERSION) errors.push(`양식 버전이 ${TEMPLATE_VERSION}이 아닙니다("${version}").`);
  const orgHeaders = v3 ? ORG_HEADERS : V2_ORG_HEADERS;
  const accountHeaders = v3 ? ACCOUNT_HEADERS : V2_ACCOUNT_HEADERS;
  for (const name of ['조직', '직위', '계정']) {
    const sheet = book.Sheets[name];
    if (sheet && Object.keys(sheet).some((key) => !key.startsWith('!') && sheet[key].f)) errors.push(`"${name}" 시트에 수식이 있습니다. 값만 입력해 주세요.`);
  }

  const orgs = new Map();
  for (const { line, cells } of rowsOf(book, '조직', orgHeaders, errors)) {
    const [code, name, type, parent, scope, active, bmsDivision, memo] = v3 ? cells : [...cells.slice(0, 6), '', cells[6]];
    const at = `조직 ${line}행`;
    if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(code)) errors.push(`${at}: 조직 키는 영문 대문자·숫자·-·_ 40자 이내입니다("${code}").`);
    else if (code.startsWith('ORG-')) errors.push(`${at}: ORG-로 시작하는 값은 시스템이 발급하는 조직코드라 조직 키로 쓸 수 없습니다("${code}").`);
    else if (DEMO_ORG_KEYS.has(code)) errors.push(`${at}: ${code}는 비활성화할 데모 조직의 키라 쓸 수 없습니다.`);
    if (orgs.has(code)) errors.push(`${at}: 조직 키 ${code}가 중복됩니다.`);
    if (!name || name.length > 100) errors.push(`${at}: 조직명은 1~100자입니다.`);
    orgs.set(code, { line, code, name, type: pick(ORG_TYPES, type, `${at} 유형`, errors), parent: parent || null,
      scope: pick(SCOPES, scope, `${at} 구분`, errors), active: yesNo(active, true, `${at} 사용`, errors), bmsDivision: bmsDivision || null, memo: memo || null });
  }
  // BMS 사업부: an organization acting as a division names itself; others name a division listed here. Blank: no BMS.
  for (const org of orgs.values()) {
    if (!org.bmsDivision) continue;
    const at = `조직 ${org.line}행`;
    const division = orgs.get(org.bmsDivision);
    if (!division) errors.push(`${at}: BMS 사업부 키 ${org.bmsDivision}가 조직 시트에 없습니다.`);
    else if (division.bmsDivision !== division.code) errors.push(`${at}: BMS 사업부 ${division.code}는 자기 자신을 BMS 사업부 키로 적은 조직이어야 합니다.`);
    else if (org.scope !== 'internal' || division.scope !== 'internal') errors.push(`${at}: BMS 사업부는 내부 조직끼리만 지정합니다.`);
    else if (org.active && !division.active) errors.push(`${at}: BMS 사업부 ${division.code}가 사용 안 함 조직입니다.`);
  }
  for (const org of orgs.values()) {
    const at = `조직 ${org.line}행`;
    if (!org.parent) continue;
    const parent = orgs.get(org.parent);
    if (!parent) { errors.push(`${at}: 상위 조직 키 ${org.parent}가 조직 시트에 없습니다.`); continue; }
    if (parent.scope && org.scope && parent.scope !== org.scope) errors.push(`${at}: 구분(내부/외부)이 상위 조직 ${parent.code}와 다릅니다.`);
    if (org.active && !parent.active) errors.push(`${at}: 사용 중인 조직의 상위 조직 ${parent.code}가 사용 안 함입니다.`);
    const seen = new Set([org.code]);
    for (let cursor = parent; cursor; cursor = cursor.parent ? orgs.get(cursor.parent) : null) {
      if (seen.has(cursor.code)) { errors.push(`${at}: 상위 조직 관계가 순환합니다(${[...seen].join(' → ')}).`); break; }
      seen.add(cursor.code);
    }
  }

  const positions = new Map();
  const positionByName = new Map();
  for (const { line, cells: [code, name, order, active] } of rowsOf(book, '직위', POSITION_HEADERS, errors)) {
    const at = `직위 ${line}행`;
    if (!/^[A-Z0-9_]{1,30}$/.test(code)) errors.push(`${at}: 직위코드는 영문 대문자·숫자·_ 30자 이내입니다("${code}").`);
    if (positions.has(code)) errors.push(`${at}: 직위코드 ${code}가 중복됩니다.`);
    if (!name || name.length > 50) errors.push(`${at}: 직위명은 1~50자입니다.`);
    if (positionByName.has(name)) errors.push(`${at}: 직위명 ${name}이 중복됩니다.`);
    const sort = order === '' ? positions.size * 10 + 10 : Number(order);
    if (!Number.isInteger(sort) || sort < 0 || sort > 1000000) errors.push(`${at}: 정렬순서는 0 이상의 정수입니다("${order}").`);
    const position = { line, code, name, sort, active: yesNo(active, true, `${at} 사용`, errors) };
    positions.set(code, position);
    positionByName.set(name, position);
  }

  const accounts = [];
  const logins = new Set();
  const emails = new Set();
  for (const { line, cells } of rowsOf(book, '계정', accountHeaders, errors)) {
    const [login, name, rawEmail, primary, concurrent, positionName, leader, duty, employeeNumber, phone, method, baseRole, bms, pms, dms, sns, active, memo] = v3
      ? cells : [...cells.slice(0, 7), '', ...cells.slice(7)];
    const at = `계정 ${line}행`;
    const email = rawEmail.toLowerCase();
    if (!/^[A-Za-z0-9][A-Za-z0-9._@-]{1,99}$/.test(login)) errors.push(`${at}: 로그인ID는 영문·숫자·._@- 2~100자입니다("${login}").`);
    if (logins.has(login.toLowerCase())) errors.push(`${at}: 로그인ID ${login}가 중복됩니다(대소문자 무시).`);
    logins.add(login.toLowerCase());
    if (!name || name.length > 100) errors.push(`${at}: 이름은 1~100자입니다.`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.push(`${at}: 이메일 형식이 아닙니다("${rawEmail}").`);
    if (emails.has(email)) errors.push(`${at}: 이메일 ${email}이 중복됩니다(대소문자 무시).`);
    emails.add(email);
    const isActive = yesNo(active, true, `${at} 사용`, errors);
    const primaryOrg = orgs.get(primary);
    if (!primaryOrg) errors.push(`${at}: 주 소속 조직 키 ${primary || '(빈 값)'}가 조직 시트에 없습니다.`);
    else if (primaryOrg.scope !== 'internal') errors.push(`${at}: 주 소속은 내부 조직이어야 합니다(${primary}).`);
    else if (isActive && !primaryOrg.active) errors.push(`${at}: 주 소속 ${primary}가 사용 안 함 조직입니다.`);
    const extra = concurrent ? concurrent.split(/[,;]/).map((code) => code.trim()).filter(Boolean) : [];
    if (new Set(extra).size !== extra.length) errors.push(`${at}: 겸직 조직 키가 중복됩니다.`);
    for (const code of extra) {
      if (code === primary) errors.push(`${at}: 겸직 조직 ${code}가 주 소속과 같습니다.`);
      else if (!orgs.has(code)) errors.push(`${at}: 겸직 조직 키 ${code}가 조직 시트에 없습니다.`);
      else if (isActive && !orgs.get(code).active) errors.push(`${at}: 겸직 조직 ${code}가 사용 안 함 조직입니다.`);
    }
    const position = positionName ? positionByName.get(positionName) : null;
    if (positionName && !position) errors.push(`${at}: 직위 ${positionName}이 직위 시트에 없습니다.`);
    else if (position && isActive && !position.active) errors.push(`${at}: 직위 ${positionName}이 사용 안 함 직위입니다.`);
    if (duty && !DUTIES.has(duty)) errors.push(`${at}: 직책은 ${[...DUTIES].join(' / ')} 중 하나이거나 빈 칸입니다("${duty}").`);
    const serviceRoles = Object.fromEntries(SERVICES.map((service, i) => [service, pick(SERVICE_ROLES, [bms, pms, dms, sns][i], `${at} ${service.toUpperCase()} 역할`, errors, '미사용')]));
    accounts.push({
      line, login, name, email, primary, concurrent: extra, positionCode: position?.code ?? null, leader: yesNo(leader, false, `${at} 조직장`, errors), duty: duty || null,
      employeeNumber: employeeNumber || null, phone: phone || null, method: pick(LOGIN_METHODS, method, `${at} 로그인 방식`, errors),
      role: pick(BASE_ROLES, baseRole, `${at} 공통 역할`, errors), serviceRoles, active: isActive, memo: memo || null,
    });
  }
  if (!accounts.some((account) => account.active && account.role === 'admin')) {
    errors.push('계정 시트에 사용 중인 관리자(공통 역할 관리자)가 한 명 이상 있어야 합니다.');
  }
  return { errors, version, orgs: [...orgs.values()], positions: [...positions.values()], accounts };
}

const lit = (value) => value === null || value === undefined ? 'NULL'
  : typeof value === 'boolean' ? (value ? 'true' : 'false')
  : typeof value === 'number' ? String(value) : `'${String(value).replace(/'/g, "''")}'`;
const values = (rows) => rows.length ? rows.map((row) => `  (${row.map(lit).join(', ')})`).join(',\n') : null;
const insertInto = (table, rows) => rows.length ? `INSERT INTO ${table} VALUES\n${values(rows)};` : `-- (no rows for ${table})`;

/** Orders organizations so a parent is always written before its children. */
function topological(orgs) {
  const byCode = new Map(orgs.map((org) => [org.code, org]));
  const done = new Set(); const ordered = [];
  const visit = (org) => { if (done.has(org.code)) return; done.add(org.code); if (org.parent) visit(byCode.get(org.parent)); ordered.push(org); };
  orgs.forEach(visit);
  return ordered;
}

export function renderSql({ version = TEMPLATE_VERSION, orgs, positions, accounts }, { sourceName, sourceSha256, hash }) {
  const managesBms = version === TEMPLATE_VERSION;
  const orgRows = topological(orgs).map((org, index) => [org.code, org.name, org.type, org.parent, org.scope, org.active, org.bmsDivision ?? null, org.memo, index]);
  const positionRows = positions.map((position) => [position.code, position.name, position.sort, position.active]);
  const userRows = accounts.map((account, index) => [account.login, account.name, account.email, account.phone, account.positionCode,
    account.employeeNumber, account.role, account.active, account.memo, hash(account), account.method, index]);
  // 조직장 and 직책 apply to the primary organization.
  const membershipRows = accounts.flatMap((account) => [
    [account.login, account.primary, true, account.leader, account.duty ?? null],
    ...account.concurrent.map((code) => [account.login, code, false, false, null]),
  ]);
  const grantRows = accounts.flatMap((account) => SERVICES.filter((service) => account.serviceRoles[service]).map((service) => [account.login, service, account.serviceRoles[service]]));
  const grantCount = accounts.reduce((sum, account) => sum + SERVICES.filter((service) => account.serviceRoles[service]).length * (1 + account.concurrent.length), 0);
  const audit = `last_source = ${lit(SOURCE)}, last_activity = ${lit(ACTIVITY)}, updated_at = CURRENT_TIMESTAMP`;
  return `-- Generated by apps/server/scripts/org-accounts-seed.mjs from ${sourceName} (sha256 ${sourceSha256}).
-- Do not edit by hand: change the input and regenerate. Applies to an existing database in one transaction;
-- re-running with the same input changes nothing. Not part of fresh provisioning (apply_all_seeds.sql).
-- Counts: organizations ${orgs.length}, positions ${positions.length}, accounts ${accounts.length}, memberships ${membershipRows.length}, service grants ${grantCount} (account x service x membership organization).
\\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE seed_org (code text PRIMARY KEY, name text NOT NULL, org_type text NOT NULL, parent_code text, scope text NOT NULL, active boolean NOT NULL, bms_division text, memo text, ord int NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE seed_position (code text PRIMARY KEY, name text NOT NULL, sort int NOT NULL, active boolean NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE seed_user (login text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE, phone text, position_code text, employee_number text,
  role_code text NOT NULL, active boolean NOT NULL, memo text, password_hash text NOT NULL, login_method text NOT NULL, ord int NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE seed_membership (login text NOT NULL, org_key text NOT NULL, is_primary boolean NOT NULL, is_leader boolean NOT NULL, duty text, PRIMARY KEY (login, org_key)) ON COMMIT DROP;
CREATE TEMP TABLE seed_grant (login text NOT NULL, service text NOT NULL, role_code text NOT NULL, PRIMARY KEY (login, service)) ON COMMIT DROP;

${insertInto('seed_org', orgRows)}
${insertInto('seed_position', positionRows)}
${insertInto('seed_user', userRows)}
${insertInto('seed_membership', membershipRows)}
${insertInto('seed_grant', grantRows)}

-- Positions (common code USER_POSITION).
INSERT INTO common.cm_code_m (code_group, code_value, display_name_ko, sort_order, is_active, last_source, last_activity)
SELECT 'USER_POSITION', code, name, sort, active, ${lit(SOURCE)}, ${lit(ACTIVITY)} FROM seed_position
ON CONFLICT (code_group, code_value) DO UPDATE SET display_name_ko = excluded.display_name_ko, sort_order = excluded.sort_order, is_active = excluded.is_active, ${audit}
WHERE (cm_code_m.display_name_ko, cm_code_m.sort_order, cm_code_m.is_active) IS DISTINCT FROM (excluded.display_name_ko, excluded.sort_order, excluded.is_active);

-- Organizations: the input key is the private source_code link. A new organization's permanent org_code is issued by the
-- database default (common.next_organization_code(), ORG-000001 ...); an existing one keeps its code. Update and insert are
-- separate statements: a single upsert would draw a sequence number for every existing row on each re-run.
UPDATE common.cm_organization_m o SET org_name = s.name, org_type = s.org_type, org_class = 'permanent', scope = s.scope, is_active = s.active, memo = s.memo, ${audit}
FROM seed_org s
WHERE o.source_code = s.code
  AND (o.org_name, o.org_type, o.org_class, o.scope, o.is_active, o.memo) IS DISTINCT FROM (s.name, s.org_type, 'permanent', s.scope, s.active, s.memo);
INSERT INTO common.cm_organization_m (source_code, org_name, org_type, org_class, scope, is_active, memo, last_source, last_activity)
SELECT code, name, org_type, 'permanent', scope, active, memo, ${lit(SOURCE)}, ${lit(ACTIVITY)} FROM seed_org s
WHERE NOT EXISTS (SELECT 1 FROM common.cm_organization_m o WHERE o.source_code = s.code) ORDER BY ord;
UPDATE common.cm_organization_m o SET parent_org_id = p.org_id, ${audit}
FROM seed_org s LEFT JOIN common.cm_organization_m p ON p.source_code = s.parent_code
WHERE o.source_code = s.code AND o.parent_org_id IS DISTINCT FROM p.org_id;

-- Users, matched by e-mail (case-insensitive).
UPDATE common.cm_user_m u SET user_name = s.name, display_name = s.name, email = s.email, phone = s.phone, position_code = s.position_code,
  employee_number = s.employee_number, role_code = s.role_code, is_active = s.active, memo = s.memo, ${audit}
FROM seed_user s
WHERE lower(u.email) = s.email
  AND (u.user_name, u.display_name, u.email, u.phone, u.position_code, u.employee_number, u.role_code, u.is_active, u.memo)
  IS DISTINCT FROM (s.name, s.name, s.email, s.phone, s.position_code, s.employee_number, s.role_code, s.active, s.memo);
INSERT INTO common.cm_user_m (user_name, display_name, email, phone, position_code, employee_number, role_code, is_active, memo, last_source, last_activity)
SELECT s.name, s.name, s.email, s.phone, s.position_code, s.employee_number, s.role_code, s.active, s.memo, ${lit(SOURCE)}, ${lit(ACTIVITY)}
FROM seed_user s WHERE NOT EXISTS (SELECT 1 FROM common.cm_user_m u WHERE lower(u.email) = s.email) ORDER BY s.ord;
CREATE TEMP TABLE seed_user_id ON COMMIT DROP AS
SELECT s.login, u.user_id, s.active FROM seed_user s JOIN common.cm_user_m u ON lower(u.email) = s.email;
DO $check$ BEGIN
  IF (SELECT count(*) FROM seed_user_id) <> (SELECT count(*) FROM seed_user) OR EXISTS (SELECT login FROM seed_user_id GROUP BY login HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'org-accounts: e-mail must match exactly one user per account';
  END IF;
END $check$;

-- Login accounts: an existing password hash is never replaced.
INSERT INTO common.cm_user_auth_m (user_id, login_id, password_hash, account_status_code, last_source, last_activity)
SELECT i.user_id, s.login, s.password_hash, CASE WHEN s.active THEN 'active' ELSE 'suspended' END, ${lit(SOURCE)}, ${lit(ACTIVITY)}
FROM seed_user s JOIN seed_user_id i USING (login)
ON CONFLICT (user_id) DO UPDATE SET login_id = excluded.login_id, account_status_code = excluded.account_status_code, ${audit}
WHERE (cm_user_auth_m.login_id, cm_user_auth_m.account_status_code) IS DISTINCT FROM (excluded.login_id, excluded.account_status_code);

-- Platform enrollment.
INSERT INTO common.cm_platform_enrollment_m (user_id, status_code, source_code, is_active, last_source, last_activity)
SELECT user_id, CASE WHEN active THEN 'active' ELSE 'suspended' END, 'migration', true, ${lit(SOURCE)}, ${lit(ACTIVITY)} FROM seed_user_id
ON CONFLICT (user_id) DO UPDATE SET status_code = excluded.status_code, is_active = true, ${audit}
WHERE (cm_platform_enrollment_m.status_code, cm_platform_enrollment_m.is_active) IS DISTINCT FROM (excluded.status_code, true);

-- Memberships: the workbook is authoritative for listed accounts. position_code holds the 조직 내 직책 (ORG_DUTY).
DO $check$ BEGIN
  IF EXISTS (SELECT 1 FROM seed_membership m WHERE m.duty IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM common.cm_code_m c WHERE c.code_group = 'ORG_DUTY' AND c.code_value = m.duty AND c.is_active)) THEN
    RAISE EXCEPTION 'org-accounts: a duty is not an active ORG_DUTY code';
  END IF;
END $check$;
CREATE TEMP TABLE seed_membership_id ON COMMIT DROP AS
SELECT i.user_id, o.org_id, m.is_primary, m.is_leader, m.duty AS position_code, s.employee_number
FROM seed_membership m JOIN seed_user_id i USING (login) JOIN seed_user s USING (login) JOIN common.cm_organization_m o ON o.source_code = m.org_key;
UPDATE common.cm_user_org_r r SET is_active = false, effective_to = CURRENT_TIMESTAMP, ${audit}
FROM seed_user_id i
WHERE r.user_id = i.user_id AND r.is_active
  AND NOT EXISTS (SELECT 1 FROM seed_membership_id d WHERE d.user_id = r.user_id AND d.org_id = r.org_id);
UPDATE common.cm_user_org_r r SET is_primary = d.is_primary, is_leader = d.is_leader, position_code = d.position_code, employee_number = d.employee_number,
  effective_to = NULL, ${audit}
FROM seed_membership_id d
WHERE r.user_id = d.user_id AND r.org_id = d.org_id AND r.is_active
  AND (r.is_primary, r.is_leader, r.position_code, r.employee_number, r.effective_to)
  IS DISTINCT FROM (d.is_primary, d.is_leader, d.position_code, d.employee_number, NULL::timestamp);
INSERT INTO common.cm_user_org_r (user_id, org_id, is_primary, is_leader, position_code, employee_number, is_active, last_source, last_activity)
SELECT d.user_id, d.org_id, d.is_primary, d.is_leader, d.position_code, d.employee_number, true, ${lit(SOURCE)}, ${lit(ACTIVITY)}
FROM seed_membership_id d
WHERE NOT EXISTS (SELECT 1 FROM common.cm_user_org_r r WHERE r.user_id = d.user_id AND r.org_id = d.org_id AND r.is_active);

${managesBms ? `-- BMS organization mapping (template v3): listed organizations are authoritative; a blank BMS 사업부 키 ends the mapping.
CREATE TEMP TABLE seed_bms_unit ON COMMIT DROP AS
SELECT o.org_id, d.org_id AS division_org_id
FROM seed_org s JOIN common.cm_organization_m o ON o.source_code = s.code LEFT JOIN common.cm_organization_m d ON d.source_code = s.bms_division;
-- New rows first: an existing row may be re-pointed to a division that this input adds.
INSERT INTO bms.bms_org_unit_m (org_id, division_org_id, last_source, last_activity)
SELECT org_id, division_org_id, ${lit(SOURCE)}, ${lit(ACTIVITY)} FROM seed_bms_unit b
WHERE b.division_org_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM bms.bms_org_unit_m u WHERE u.org_id = b.org_id);
UPDATE bms.bms_org_unit_m u SET division_org_id = b.division_org_id, is_active = true, ${audit}
FROM seed_bms_unit b
WHERE u.org_id = b.org_id AND b.division_org_id IS NOT NULL AND (u.division_org_id, u.is_active) IS DISTINCT FROM (b.division_org_id, true);
UPDATE bms.bms_org_unit_m u SET is_active = false, ${audit}
FROM seed_bms_unit b
WHERE u.org_id = b.org_id AND b.division_org_id IS NULL AND u.is_active;

` : `-- BMS organization mapping: unchanged (template ${version} has no BMS 사업부 키).

`}-- Service grants: an approved role in every membership organization; other grants of listed accounts end.
CREATE TEMP TABLE seed_grant_id ON COMMIT DROP AS
SELECT d.user_id, d.org_id, g.service, g.role_code
FROM seed_grant g JOIN seed_user_id i USING (login) JOIN seed_membership_id d ON d.user_id = i.user_id;
UPDATE common.cm_service_grant_m g SET is_active = false, ${audit}
FROM seed_user_id i
WHERE g.user_id = i.user_id AND g.is_active
  AND NOT EXISTS (SELECT 1 FROM seed_grant_id d WHERE d.user_id = g.user_id AND d.service = g.service_code AND d.org_id::text = g.scope_key AND g.source_code = 'approval');
INSERT INTO common.cm_service_grant_m (user_id, org_id, service_code, role_code, scope_key, source_code, is_active, last_source, last_activity)
SELECT user_id, org_id, service, role_code, org_id::text, 'approval', true, ${lit(SOURCE)}, ${lit(ACTIVITY)} FROM seed_grant_id
ON CONFLICT (user_id, service_code, scope_key) DO UPDATE SET org_id = excluded.org_id, role_code = excluded.role_code, source_code = 'approval',
  is_active = true, expires_at = NULL, ${audit}
WHERE (cm_service_grant_m.org_id, cm_service_grant_m.role_code, cm_service_grant_m.source_code, cm_service_grant_m.is_active, cm_service_grant_m.expires_at)
  IS DISTINCT FROM (excluded.org_id, excluded.role_code, 'approval', true, NULL::timestamp);

-- Result checks before COMMIT.
DO $check$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM common.cm_user_m u
    JOIN common.cm_user_auth_m a ON a.user_id = u.user_id AND a.account_status_code = 'active' AND (a.locked_until IS NULL OR a.locked_until <= CURRENT_TIMESTAMP)
    JOIN common.cm_platform_enrollment_m e ON e.user_id = u.user_id AND e.status_code = 'active' AND e.is_active
    JOIN common.cm_role_m r ON r.role_code = u.role_code AND r.application_code IS NULL AND r.is_active
    JOIN common.cm_role_permission_r rp ON rp.role_id = r.role_id AND rp.is_active
    JOIN common.cm_permission_m p ON p.permission_id = rp.permission_id AND p.permission_code = 'system.override' AND p.is_active
    WHERE u.is_active) THEN
    RAISE EXCEPTION 'org-accounts: no usable platform administrator would remain';
  END IF;
  IF EXISTS (
    SELECT 1 FROM seed_user_id i WHERE i.active AND (
      SELECT count(*) FROM common.cm_user_org_r r JOIN common.cm_organization_m o ON o.org_id = r.org_id AND o.is_active AND o.org_class = 'permanent'
      WHERE r.user_id = i.user_id AND r.is_active AND r.is_primary AND (r.effective_to IS NULL OR r.effective_to > CURRENT_TIMESTAMP)) <> 1) THEN
    RAISE EXCEPTION 'org-accounts: every active listed account needs exactly one active primary organization';
  END IF;
  IF EXISTS (
    SELECT 1 FROM common.cm_user_org_r r JOIN common.cm_user_m u ON u.user_id = r.user_id AND u.is_active
    JOIN common.cm_organization_m o ON o.org_id = r.org_id JOIN seed_org s ON s.code = o.source_code AND NOT s.active
    WHERE r.is_active AND (r.effective_to IS NULL OR r.effective_to > CURRENT_TIMESTAMP)) THEN
    RAISE EXCEPTION 'org-accounts: an organization marked unused still has active members';
  END IF;
  IF EXISTS (
    SELECT 1 FROM bms.bms_org_unit_m u WHERE u.is_active AND NOT EXISTS (
      SELECT 1 FROM bms.bms_org_unit_m d WHERE d.org_id = u.division_org_id AND d.is_active AND d.division_org_id = d.org_id)) THEN
    RAISE EXCEPTION 'org-accounts: a BMS mapping points to an organization that is no longer a BMS division';
  END IF;
END $check$;

-- Issued permanent codes for the input keys (printed before COMMIT; the staging tables drop at COMMIT).
SELECT s.code AS input_key, o.org_code, o.org_name, o.is_active, s.bms_division AS bms_division_key FROM seed_org s JOIN common.cm_organization_m o ON o.source_code = s.code ORDER BY s.ord;

COMMIT;
`;
}

function main(argv) {
  const [input, ...rest] = argv;
  const outIndex = rest.indexOf('--out');
  const out = outIndex >= 0 ? rest[outIndex + 1] : null;
  if (!input || (outIndex >= 0 && !out)) {
    console.error('usage: node apps/server/scripts/org-accounts-seed.mjs <filled.xlsx|folder> [--out <file.sql>]');
    return 2;
  }
  const digest = crypto.createHash('sha256');
  let parsed;
  if (fs.statSync(input).isDirectory()) {
    parsed = readCsvFolder(input);
    for (const { name, bytes } of parsed.files) digest.update(`${name}\0${bytes.length}\0`).update(bytes);
  } else {
    const buffer = fs.readFileSync(input);
    digest.update(buffer);
    parsed = readWorkbook(buffer);
  }
  if (parsed.errors.length) {
    console.error(`[org-accounts] ${parsed.errors.length}건의 입력 오류:`);
    for (const error of parsed.errors) console.error(`  - ${error}`);
    return 1;
  }
  const summary = { version: parsed.version, organizations: parsed.orgs.length, positions: parsed.positions.length, accounts: parsed.accounts.length,
    bmsDivisions: parsed.orgs.filter((org) => org.bmsDivision === org.code).map((org) => org.code),
    admins: parsed.accounts.filter((a) => a.active && a.role === 'admin').map((a) => a.login),
    passwordLogins: parsed.accounts.filter((a) => a.active && a.method === 'password').map((a) => a.login),
    microsoftLogins: parsed.accounts.filter((a) => a.active && a.method === 'microsoft').map((a) => a.login) };
  console.log(`[org-accounts] 입력 검증 통과: ${JSON.stringify(summary)}`);
  if (!out) return 0;
  const sql = renderSql(parsed, {
    sourceName: path.basename(input),
    sourceSha256: digest.digest('hex'),
    // Unusable on purpose: nobody knows the value. Initial passwords are set by an administrator after applying.
    hash: () => bcrypt.hashSync(`seed-unusable:${crypto.randomBytes(32).toString('base64url')}`, 12),
  });
  fs.writeFileSync(out, sql);
  console.log(`[org-accounts] SQL 작성: ${out}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
