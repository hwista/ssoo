import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { isDeepStrictEqual } from 'node:util';

const applications = ['admin', 'bms', 'pms', 'dms', 'sns'];
const grids = new Set(['SsooFormGrid', 'SsooSettingsFields']);
const fields = new Set(['SsooField', 'SsooReadonlyField', 'SsooToggleField', 'SsooEntityPickerField']);
const controls = new Set(['Input', 'Textarea', 'NativeSelect', 'Select']);
const domains = new Set(['SsooDataGrid', 'Table']);

/**
 * A bounded source guard for consumers which already use shared form geometry.
 * It does not mandate FormGrid for every page or inspect editor/table/media internals.
 * Imports, namespace imports and file-local aliases are resolved by TS symbols.
 * Cross-file application re-exports, opaque components and runtime class generation
 * still require consumer/DOM review; a passing scan is not a visual acceptance.
 */
export function inspectFormLayout(text, file = 'fixture.tsx', sourceCounts) {
  const filename = path.resolve(file);
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const host = {
    getSourceFile: name => path.resolve(name) === filename ? source : undefined,
    getDefaultLibFileName: () => '', writeFile() {}, getCurrentDirectory: () => process.cwd(),
    getDirectories: () => [], fileExists: name => path.resolve(name) === filename,
    readFile: name => path.resolve(name) === filename ? text : undefined,
    getCanonicalFileName: name => name, useCaseSensitiveFileNames: () => true, getNewLine: () => '\n',
  };
  const checker = ts.createProgram([filename], { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve }, host).getTypeChecker();
  const failures = [];
  const reported = new Set();
  const fail = (node, code, message) => {
    const key = `${node.pos}:${code}`;
    if (reported.has(key)) return;
    reported.add(key);
    failures.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: [${code}] ${message}`);
  };
  for (const diagnostic of source.parseDiagnostics) {
    failures.push(`${file}:${source.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1}: [form-parse] ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
  }
  const unwrap = node => {
    while (node && (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
    return node;
  };
  const importModule = declaration => {
    for (let node = declaration; node; node = node.parent) {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) return node.moduleSpecifier.text;
    }
    return undefined;
  };
  const imported = (module, name) => {
    const relativeShell = /(?:^|\/)packages\/web-shell\/src\//.test(file.replaceAll('\\', '/'))
      && /^\.\/(?:form-grid|settings-fields|entity-picker-field|data-grid(?:\/grid)?)$/.test(module ?? '');
    if (module === '@ssoo/web-shell' || relativeShell) return name;
    if (module === 'react' && name === 'Fragment') return '#fragment';
    if ((module === '@ssoo/web-ui' || /\/ui\/(?:input|textarea|select|native-select|table)$/.test(module ?? '')) && (controls.has(name) || domains.has(name))) return name;
    return undefined;
  };
  function resolve(node, member, seen = new Set()) {
    node = unwrap(node);
    if (!node) return undefined;
    if (ts.isPropertyAccessExpression(node)) return resolve(node.expression, node.name.text, seen);
    if (ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)) return resolve(node.expression, node.argumentExpression.text, seen);
    if (!ts.isIdentifier(node)) return undefined;
    const symbol = checker.getSymbolAtLocation(node);
    if (!symbol || seen.has(symbol)) return undefined;
    const next = new Set([...seen, symbol]);
    for (const declaration of symbol.declarations ?? []) {
      if (ts.isImportSpecifier(declaration) && !member) return imported(importModule(declaration), (declaration.propertyName ?? declaration.name).text);
      if (ts.isNamespaceImport(declaration) && member) return imported(importModule(declaration), member);
      if (ts.isVariableDeclaration(declaration)) return resolve(declaration.initializer, member, next);
      if (ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
        const variable = declaration.parent.parent;
        if (ts.isVariableDeclaration(variable)) return resolve(variable.initializer, (declaration.propertyName ?? declaration.name).getText(source), next);
      }
    }
    return undefined;
  }
  const opening = node => ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined;
  const owner = node => resolve(opening(node)?.tagName);
  const native = node => opening(node)?.tagName.getText(source);
  const isDomain = node => domains.has(owner(node)) || ['table', 'svg', 'canvas', 'pre'].includes(native(node));

  function initializer(node, seen = new Set()) {
    node = unwrap(node);
    if (!node || seen.has(node)) return node;
    const next = new Set([...seen, node]);
    if (node && ts.isPropertyAccessExpression(node)) {
      const value = property(node.expression, node.name.text, next);
      return value ? initializer(value, next) : node;
    }
    if (node && ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression)) {
      const value = property(node.expression, node.argumentExpression.text, next);
      return value ? initializer(value, next) : node;
    }
    if (!node || !ts.isIdentifier(node)) return node;
    const symbol = checker.getSymbolAtLocation(node);
    if (!symbol || seen.has(symbol)) return node;
    const declaration = symbol.valueDeclaration;
    return declaration && ts.isVariableDeclaration(declaration) && declaration.initializer
      ? initializer(declaration.initializer, new Set([...next, symbol])) : node;
  }
  function strings(node, seen = new Set()) {
    node = initializer(node);
    if (!node || seen.has(node)) return '';
    const next = new Set([...seen, node]);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) return node.text;
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) return ''; // unresolved runtime property, not every property of its object
    const values = [];
    ts.forEachChild(node, child => { values.push(strings(child, next)); });
    return values.join(' ');
  }
  function property(node, name, seen = new Set()) {
    node = initializer(node, seen);
    if (!node || seen.has(node) || !ts.isObjectLiteralExpression(node)) return undefined;
    const next = new Set([...seen, node]);
    for (const item of [...node.properties].reverse()) {
      if ((ts.isPropertyAssignment(item) || ts.isShorthandPropertyAssignment(item)) && item.name.getText(source).replace(/^['"]|['"]$/g, '') === name) return ts.isPropertyAssignment(item) ? item.initializer : item.name;
      if (ts.isSpreadAssignment(item)) {
        const value = property(item.expression, name, next);
        if (value) return value;
      }
    }
    return undefined;
  }
  const attribute = (element, name) => {
    for (const item of [...opening(element).attributes.properties].reverse()) {
      if (ts.isJsxAttribute(item) && item.name.getText(source) === name) return item.initializer;
      if (ts.isJsxSpreadAttribute(item)) {
        const value = property(item.expression, name);
        if (value) return value;
      }
    }
    return undefined;
  };
  const localColumns = element => /(?:^|[\s:])(?:grid-cols-|col-span-)/.test(strings(attribute(element, 'className')))
    || Boolean(property(attribute(element, 'style'), 'gridTemplateColumns') || property(attribute(element, 'style'), 'gridColumn'));

  // Fragments/conditions/array callbacks produce siblings, not an intervening DOM box.
  function elements(node, callback, seen = new Set()) {
    node = initializer(node);
    if (!node || seen.has(node)) return;
    const next = new Set([...seen, node]);
    if (opening(node)) {
      if (owner(node) === '#fragment') {
        if (ts.isJsxElement(node)) node.children.forEach(child => elements(child, callback, next));
      } else callback(node);
      return;
    }
    ts.forEachChild(node, child => elements(child, callback, next));
  }
  function containsField(node) {
    let found = false;
    if (ts.isJsxElement(node)) for (const child of node.children) elements(child, element => {
      if (fields.has(owner(element))) found = true;
      else if (!grids.has(owner(element)) && owner(element) !== 'SsooFormRegion' && !isDomain(element)) found ||= containsField(element);
    });
    return found;
  }
  function containsOrdinaryControl(node) {
    let found = fields.has(owner(node)) || controls.has(owner(node)) || ['input', 'select', 'textarea'].includes(native(node));
    if (!found && ts.isJsxElement(node)) for (const child of node.children) elements(child, element => {
      if (!grids.has(owner(element)) && !isDomain(element)) found ||= containsOrdinaryControl(element);
    });
    return found;
  }
  function inspectLane(element, direct) {
    const shared = owner(element);
    if (grids.has(shared)) return; // independently checked by the AST walk below
    if (isDomain(element)) return;
    if (fields.has(shared)) {
      if (localColumns(element)) fail(opening(element), 'form-columns', 'Shared fields declare span; local column recipes do not own form geometry.');
      return; // one field may contain a specialized control, e.g. checkbox options
    }
    if (shared === 'SsooFormRegion') {
      if (localColumns(element)) fail(opening(element), 'form-columns', 'Use the shared region span rather than local column recipes.');
      if (ts.isJsxElement(element)) element.children.forEach(child => elements(child, candidate => inspectLane(candidate, false)));
      return;
    }
    if (direct && /^[a-z]/.test(native(element) ?? '') && containsField(element)) {
      fail(opening(element), 'form-wrapper', 'A DOM wrapper separates shared fields from the form subgrid. Put fields directly in the shared grid; non-field content belongs in FormRegion.');
    }
    if (localColumns(element) && containsOrdinaryControl(element)) {
      fail(opening(element), 'form-columns', 'Ordinary form columns belong to FormGrid/SettingsFields. A region does not authorize a second field grid.');
    }
    if (ts.isJsxElement(element)) element.children.forEach(child => elements(child, candidate => inspectLane(candidate, false)));
  }
  function visit(node) {
    if (opening(node) && grids.has(owner(node))) {
      if (sourceCounts) sourceCounts[owner(node)] = (sourceCounts[owner(node)] ?? 0) + 1;
      if (localColumns(node)) fail(opening(node), 'form-columns', 'Declare shared columns/span props instead of local grid columns.');
      if (ts.isJsxElement(node)) node.children.forEach(child => elements(child, element => inspectLane(element, true)));
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return failures;
}

export function verifyFormLayouts(root = fileURLToPath(new URL('../', import.meta.url)), apps = applications) {
  if (!apps.length || apps.some(app => !applications.includes(app))) throw new Error('Select at least one known form application.');
  const failures = [];
  const sourceSites = {};
  let files = 0;
  const scan = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) scan(file);
      else if (entry.isFile() && file.endsWith('.tsx')) {
        files++;
        const relative = path.relative(root, file);
        const counts = {};
        failures.push(...inspectFormLayout(fs.readFileSync(file, 'utf8'), relative, counts));
        if (Object.keys(counts).length) sourceSites[relative] = counts;
      }
    }
  };
  for (const directory of [...new Set(apps)].map(app => `apps/web/${app}/src`).concat(['packages/web-auth/src', 'packages/web-shell/src'])) scan(path.join(root, directory));
  return { files, failures, sourceSites };
}

/** Recording is an explicit inventory review, including removal of an old consumer. */
export function verifyFormCoverage(manifest, sourceSites, { record = false, apps } = {}) {
  if (!manifest || !manifest.expectedSourceSites || typeof manifest.expectedSourceSites !== 'object' || Array.isArray(manifest.expectedSourceSites)) {
    throw new Error('Form inventory must define expectedSourceSites.');
  }
  if (apps && (!apps.length || apps.some(app => !applications.includes(app)))) throw new Error('Select at least one known form application.');
  if (record && apps) throw new Error('Partial form inventory recording is forbidden; record only the complete platform.');
  const expected = apps ? Object.fromEntries(Object.entries(manifest.expectedSourceSites).filter(([file]) =>
    apps.some(app => file.startsWith(`apps/web/${app}/src/`)) || file.startsWith('packages/web-auth/src/') || file.startsWith('packages/web-shell/src/'))) : manifest.expectedSourceSites;
  if (!record) {
    if (!isDeepStrictEqual(expected, sourceSites)) throw new Error('Shared form source inventory changed: classify added, changed and removed consumers before recording.');
    return manifest;
  }
  if (!Array.isArray(manifest.entries)) throw new Error('Form inventory recording requires reviewed entries.');
  const entries = new Map();
  for (const entry of manifest.entries) {
    if (!entry || typeof entry.file !== 'string' || entries.has(entry.file)) throw new Error('Form inventory entries need unique file paths.');
    entries.set(entry.file, entry);
  }
  const missing = [];
  for (const file of new Set([...Object.keys(manifest.expectedSourceSites), ...Object.keys(sourceSites)])) {
    const entry = entries.get(file);
    if (!entry || typeof entry.classification !== 'string' || !entry.classification.trim()
      || typeof entry.reason !== 'string' || !entry.reason.trim()
      || !isDeepStrictEqual(entry.reviewedCounts, sourceSites[file] ?? {})) missing.push(file);
  }
  if (missing.length) throw new Error(`Every current/previous form consumer needs an explicit classification matching current counts before recording: ${missing.join(', ')}`);
  return { ...manifest, expectedSourceSites: sourceSites };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const rawArgs = process.argv.slice(2);
    const args = [];
    let selectedApp;
    for (let index = 0; index < rawArgs.length; index++) {
      const arg = rawArgs[index];
      if (arg === '--app' || arg.startsWith('--app=')) {
        if (selectedApp) throw new Error('Select only one --app.');
        selectedApp = arg === '--app' ? rawArgs[++index] : arg.slice('--app='.length);
        if (!applications.includes(selectedApp)) throw new Error('Select a known --app name.');
      } else args.push(arg);
    }
    if (args.some(arg => arg !== '--record' && !arg.startsWith('--manifest='))) throw new Error('Use only --record and --manifest=<inventory.json>.');
    const manifestArgs = args.filter(arg => arg.startsWith('--manifest='));
    if (manifestArgs.length > 1 || manifestArgs[0] === '--manifest=') throw new Error('Provide one nonempty manifest path.');
    const root = fileURLToPath(new URL('../', import.meta.url));
    const manifestPath = path.resolve(root, manifestArgs[0]?.slice('--manifest='.length) ?? 'docs/common/explanation/architecture/2026-12-04-form-layout-inventory.json');
    const apps = selectedApp ? [selectedApp] : undefined;
    if (args.includes('--record') && apps) throw new Error('Partial form inventory recording is forbidden; record only the complete platform.');
    const { files, failures, sourceSites } = verifyFormLayouts(root, apps);
    if (failures.length) throw new Error(failures.join('\n'));
    const record = args.includes('--record');
    const manifest = verifyFormCoverage(JSON.parse(fs.readFileSync(manifestPath, 'utf8')), sourceSites, { record, apps });
    if (record) fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`[form-layout] ${files} TSX files, ${Object.keys(sourceSites).length} direct consumer files: scoped composition and inventory ${record ? 'recorded' : 'passed'}; opaque adapters and rendered usability still require review`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
