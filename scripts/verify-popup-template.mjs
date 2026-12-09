import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const regions = new Set(['SsooWorkspaceDialogContent', 'SsooWorkspaceAlertDialogContent', 'SsooWorkspaceDialogHeader', 'SsooWorkspaceDialogBody', 'SsooWorkspaceDialogFooter', 'SsooWorkspaceDialogForm']);
const contents = new Set(['SsooWorkspaceDialogContent', 'SsooWorkspaceAlertDialogContent']);
const rawContents = new Set(['DialogContent', 'DialogSurface', 'AlertDialogContent']);

/** Geometry is shared; domain handlers, fields and data remain app-owned. */
export function inspectPopupTemplate(text, file = 'fixture.tsx') {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = new Map(), namespaces = new Map(), failures = [];
  const fail = (node, message) => failures.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${message}`);
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const module = statement.moduleSpecifier.text;
    const kind = module === '@ssoo/web-shell' || /(?:^|\/)workspace-dialog$/.test(module) ? 'shared'
      : module === '@ssoo/web-ui' || /\/ui\/(?:alert-)?dialog$/.test(module) ? 'primitive' : null;
    if (!kind) continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) for (const binding of bindings.elements) names.set(binding.name.text, {kind, name: (binding.propertyName ?? binding.name).text});
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.set(bindings.name.text, kind);
  }
  const owner = node => {
    const tag = node.tagName.getText(source), [namespace, name] = tag.split('.');
    return names.get(tag) ?? (namespaces.has(namespace) ? {kind: namespaces.get(namespace), name} : null);
  };
  const visit = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const component = owner(node);
      if (component?.kind === 'primitive' && rawContents.has(component.name)) fail(node, 'Popup viewport and regions must use the shared workspace dialog.');
      if (component?.kind === 'shared' && regions.has(component.name)) {
        if (['SsooWorkspaceDialogHeader','SsooWorkspaceDialogBody','SsooWorkspaceDialogFooter'].includes(component.name)) {
          for (let parent = ts.isJsxOpeningElement(node) ? node.parent.parent : node.parent; parent; parent = parent.parent) {
            if (!ts.isJsxElement(parent)) continue;
            const ancestor = owner(parent.openingElement);
            if (ancestor?.kind !== 'shared') continue;
            if (contents.has(ancestor.name)) break;
            if (['SsooWorkspaceDialogHeader','SsooWorkspaceDialogBody','SsooWorkspaceDialogFooter'].includes(ancestor.name)) {
              fail(node, 'Header, Body and Footer must be sibling regions, optionally inside the same Form.');
              break;
            }
          }
        }
        for (const attr of node.attributes.properties) {
          if (ts.isJsxSpreadAttribute(attr)) fail(attr, 'Pass explicit popup props; spreads bypass the layout boundary.');
          else if (['className','style'].includes(attr.name.getText(source))) fail(attr, 'Popup sizing, spacing and scroll regions belong to the shared recipe.');
        }
        if (contents.has(component.name)) {
          const found = new Set();
          const descendants = child => {
            const opening = ts.isJsxElement(child) ? child.openingElement : ts.isJsxSelfClosingElement(child) ? child : null;
            if (opening) {
              const nested = owner(opening);
              if (nested?.kind === 'shared' && contents.has(nested.name)) return;
            }
            if (ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) {
              const nested = owner(child);
              if (nested?.kind === 'shared') found.add(nested.name);
            }
            ts.forEachChild(child, descendants);
          };
          if (ts.isJsxOpeningElement(node)) node.parent.children.forEach(descendants);
          for (const region of ['SsooWorkspaceDialogHeader','SsooWorkspaceDialogBody']) if (!found.has(region)) fail(node, `Declare ${region} explicitly inside the popup owner.`);
        }
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && ['window','globalThis'].includes(node.expression.expression.getText(source)) && node.expression.name.text === 'confirm') {
      fail(node, 'Use the shared confirmation flow and revalidate the current owner after awaiting it.');
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return failures;
}

const applications = ['admin', 'bms', 'pms', 'dms', 'sns'];

export function verifyPopupTemplates(root = fileURLToPath(new URL('../', import.meta.url)), selectedApps = applications) {
  if (!selectedApps.length || selectedApps.some(app => !applications.includes(app))) throw new Error('Select a known popup application.');
  const failures = [], files = [];
  const scan = directory => {
    for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
      const absolute = path.join(directory,entry.name);
      if (entry.isDirectory()) scan(absolute);
      else if (/\.tsx?$/.test(absolute)) {
        const file = path.relative(root,absolute);
        files.push(file);
        if (file !== 'packages/web-shell/src/workspace-dialog.tsx') failures.push(...inspectPopupTemplate(fs.readFileSync(absolute,'utf8'),file));
      }
    }
  };
  for (const app of selectedApps) scan(path.join(root,'apps/web',app,'src'));
  for (const pkg of ['web-auth','web-shell']) scan(path.join(root,'packages',pkg,'src'));
  return {files:files.length,failures};
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--app' || !applications.includes(args[1]))) throw new Error('Usage: verify-popup-template.mjs [--app admin|bms|pms|dms|sns]');
  const result=verifyPopupTemplates(undefined, args.length ? [args[1]] : applications);
  if(result.failures.length){console.error(result.failures.join('\n'));process.exitCode=1;}
  else console.log(`[popup-template] ${result.files} source files: shared popup boundaries passed`);
}
