import ts from 'typescript';

const frames = new Set(['SsooWorkspacePage', 'SsooDataWorkspacePage', 'SsooSettingsPage']);
const recipes = new Set([...frames, 'SsooWorkspaceSection', 'SsooWorkspaceCollection', 'SsooWorkspaceSummary', 'SsooWorkspaceDisclosure', 'SsooWorkspaceFilters', 'SsooWorkspaceFilterField', 'SsooWorkspacePicker', 'SsooWorkspaceResults', 'SsooWorkspaceDialogContent', 'SsooWorkspaceAlertDialogContent', 'SsooWorkspaceDialogHeader', 'SsooWorkspaceDialogBody', 'SsooWorkspaceDialogFooter', 'SsooWorkspaceDialogForm', 'SsooSettingsFields']);
const forbidden = new Set(['className', 'contentClassName', 'style', 'contentWidth', 'frameWidth']);

/** Check owners, not component spelling: aliases and namespace imports count too. */
export function inspectWorkspaceTemplate(text, file = 'fixture.tsx', { panelSurfacePolicy = 'shared', settingsFieldFiles = [] } = {}) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = new Map();
  const namespaces = new Set();
  const dialogs = new Set();
  const uiNamespaces = new Set();
  const variables = new Map();
  const failures = [];
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && /(?:@ssoo\/web-ui|\/ui\/dialog)$/.test(statement.moduleSpecifier.text)) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) for (const binding of bindings.elements) if ((binding.propertyName ?? binding.name).text === 'DialogContent') dialogs.add(binding.name.text);
      if (bindings && ts.isNamespaceImport(bindings)) uiNamespaces.add(bindings.name.text);
    }
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== '@ssoo/web-shell') continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) for (const binding of bindings.elements) names.set(binding.name.text, (binding.propertyName ?? binding.name).text);
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
  }
  const owner = node => {
    const tag = node.tagName.getText(source);
    const [namespace, name] = tag.split('.');
    return names.get(tag) ?? (namespaces.has(namespace) ? name : undefined);
  };
  const fail = (node, message) => failures.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${message}`);
  const strings = node => {
    const values = [];
    const walk = n => { if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateTail(n)) values.push(n.text); ts.forEachChild(n, walk); };
    if (node) walk(node);
    return values.join(' ');
  };
  const resolve = (node, seen = new Set()) => {
    if (!node) return undefined;
    if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return resolve(node.expression, seen);
    if (ts.isIdentifier(node) && variables.has(node.text) && !seen.has(node.text)) return resolve(variables.get(node.text), new Set([...seen, node.text]));
    return node;
  };
  const property = (node, key) => {
    const object = resolve(node);
    if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
    for (const p of [...object.properties].reverse()) {
      if (ts.isPropertyAssignment(p) && p.name.getText(source) === key) return resolve(p.initializer);
      if (ts.isSpreadAssignment(p)) { const value = property(p.expression, key); if (value) return value; }
    }
    return undefined;
  };
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'width') {
      for (let parent = node.parent; parent && !ts.isFunctionLike(parent); parent = parent.parent) {
        if (ts.isPropertyAssignment(parent) && parent.name.getText(source) === 'filters') {
          fail(node, 'Filter field widths belong to the shared standard/wide intents.');
          break;
        }
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) variables.set(node.name.text, node.initializer);
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'filterSlot') {
      let value = node.initializer;
      if (ts.isIdentifier(value)) value = variables.get(value.text) ?? value;
      while (ts.isParenthesizedExpression(value)) value = value.expression;
      const opening = ts.isJsxElement(value) ? value.openingElement : ts.isJsxSelfClosingElement(value) ? value : undefined;
      if (opening && /^[a-z]/.test(opening.tagName.getText(source))) fail(value, 'Filter geometry belongs to shared Filters/Field or Section recipes.');
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const shared = owner(node);
      const tag = node.tagName.getText(source);
      const [namespace, member] = tag.split('.');
      const before = text.slice(0, node.getStart(source));
      const sourceDocument = before.lastIndexOf('design/source-fidelity-override:start') > before.lastIndexOf('design/source-fidelity-override:end');
      if (!sourceDocument && (dialogs.has(tag) || (uiNamespaces.has(namespace) && member === 'DialogContent'))) fail(node, 'Use SsooWorkspaceDialogContent with a semantic size; popup viewport policy is shared.');
      const attribute = name => node.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(source) === name)?.initializer;
      if (settingsFieldFiles.some(name => file.endsWith(name))
        && /\bgrid-cols-/.test(strings(attribute('className')))) {
        fail(node, 'Settings field widths belong to SsooSettingsFields; do not stretch fields with page-local columns.');
      }
      if (shared === 'SsooWorkspaceCollection' && !attribute('viewport')) {
        fail(node, 'Declare the collection viewport explicitly: workspace for primary results, content/choices for embedded records.');
      }
      if (shared === 'SsooDataWorkspacePage') {
        const mode = property(attribute('table'), 'heightMode');
        if (mode && (!ts.isStringLiteral(mode) || mode.text !== 'fill')) fail(node, 'An independent Admin data workspace must fill its result viewport.');
        const fit = property(attribute('content'), 'fitContent');
        if (fit && fit.kind !== ts.SyntaxKind.FalseKeyword) fail(node, 'Independent Admin workspaces cannot shrink to their row count.');
      }
      if (shared === 'SsooDataGrid') {
        for (let parent = node.parent; parent && !ts.isFunctionLike(parent); parent = parent.parent) {
          if (ts.isJsxElement(parent) && ['SsooDataWorkspacePage', 'SsooWorkspaceResults'].includes(owner(parent.openingElement))) {
            const mode = resolve(attribute('heightMode')) ?? [...node.attributes.properties].reverse().filter(ts.isJsxSpreadAttribute).map(a => property(a.expression, 'heightMode')).find(Boolean);
            if ((mode && (!ts.isStringLiteral(mode) || mode.text !== 'fill')) || (!mode && node.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(source) === 'fitViewport'))) fail(node, 'The direct workspace result must use fill; content/bounded belongs to embedded tables.');
            break;
          }
        }
      }
      if (['div', 'section'].includes(tag) && attribute('hidden')) {
        const element = ts.isJsxOpeningElement(node) ? node.parent : node;
        const parent = element.parent;
        if (parent && ts.isJsxElement(parent) && frames.has(owner(parent.openingElement))) fail(node, 'Page view wrappers must use shared Section layout; raw hidden wrappers break height propagation.');
      }
      if (shared === 'SsooDataGridPagination') fail(node, 'Pagination must belong to SsooDataGrid or SsooWorkspaceCollection.');
      if (recipes.has(shared)) for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) fail(attribute, 'Pass explicit recipe props; spreads can bypass the layout boundary.');
        else if (forbidden.has(attribute.name.getText(source))) fail(attribute, 'Shared recipes own frame width, spacing and surfaces.');
      }
      const classAttribute = node.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(source) === 'className');
      const classes = strings(classAttribute?.initializer);
      if (shared === 'SsooSearchInput' && node.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(source) === 'intent' && strings(a.initializer) === 'data-filter')) {
        if (/(?:max-w-|min-w-|w-|flex-|col-span-)/.test(classes)) fail(node, 'Data filter sizing belongs to the shared filter field.');
        const parent = node.parent;
        if (ts.isJsxElement(parent) && /^[a-z]/.test(parent.openingElement.tagName.getText(source))) {
          const layout = parent.openingElement.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(source) === 'className');
          if (/\b(?:grid|flex)\b/.test(strings(layout?.initializer))) fail(parent.openingElement, 'Use shared filter fields instead of a local query layout.');
        }
      }
      if (panelSurfacePolicy === 'shared' && ['section', 'article', 'details'].includes(tag) && /(?:^|\s)border(?:\s|$)/.test(classes)) fail(node, 'Use shared Section/Disclosure for a panel surface.');
      if (panelSurfacePolicy === 'shared' && tag === 'div' && /(?:^|\s)border(?:\s|$)/.test(classes)) {
        let parent = node.parent?.parent;
        while (parent && (ts.isParenthesizedExpression(parent) || ts.isConditionalExpression(parent) || ts.isJsxExpression(parent) || ts.isJsxFragment(parent))) parent = parent.parent;
        if (parent && (ts.isReturnStatement(parent) || (ts.isJsxElement(parent) && frames.has(owner(parent.openingElement))))) fail(node, 'A page/panel root must delegate its surface to a shared recipe.');
      }
      if (frames.has(shared)) {
        for (let parent = node.parent; parent && !ts.isFunctionLike(parent); parent = parent.parent) {
          if (!ts.isJsxElement(parent) || parent.openingElement === node) continue;
          const attr = parent.openingElement.attributes.properties.find(a => ts.isJsxAttribute(a) && ['className', 'style'].includes(a.name.getText(source)));
          if (attr && /(?:maxWidth|padding|margin|(?:^|\s)(?:\w+:)?(?:max-w-|w-\[|p[xy]?-[\d\[]|m[xy]-|container))/.test(strings(attr.initializer))) fail(parent.openingElement, 'Do not constrain or pad the shared page from an outer wrapper.');
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return failures;
}

