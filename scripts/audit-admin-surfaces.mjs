import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Source inventory, not a usability pass. Includes routes, nested views and dialogs.
const root = 'apps/web/admin/src';
const files = [];
function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(file);
    else if (file.endsWith('.tsx')) files.push(file);
  }
}
scan(root);
const inventory = files.sort().map(file => {
  const text = fs.readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const surfaces = [], controls = [], localLayout = [];
  const line = node => source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      if (/Ssoo.*(?:Page|Section|Collection|Disclosure|Summary|Grid|Filters|Field|Picker)|DialogContent|DialogTitle/.test(tag)) surfaces.push({ line: line(node), tag });
      if (/^(?:NativeSelect|Input|SsooSearchInput|form|ul|details)$/.test(tag)) controls.push({ line: line(node), tag });
      for (const attr of node.attributes.properties) if (ts.isJsxAttribute(attr) && attr.name.getText() === 'className' && attr.initializer) {
        const value = attr.initializer.getText(source);
        if (/max-[wh]-|overflow-|grid-cols-|flex-wrap/.test(value)) localLayout.push({ line: line(node), tag, value });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { file, lines: text.split('\n').length, surfaces, controls, localLayout };
});
console.log(JSON.stringify({ scope: root, sourceFiles: inventory.length, meaning: 'Source inventory only; runtime and business states require separate evidence.', inventory }, null, 2));
