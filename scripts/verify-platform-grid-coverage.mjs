import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import ts from "typescript";
const root = path.resolve(import.meta.dirname, "..");
const manifestPath = path.join(
  root,
  "docs/common/explanation/architecture/2026-11-10-platform-grid-inventory.json",
);
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const entries = Object.values(manifest.implementation).flatMap(
  (item) => item.entries ?? item.sites ?? [],
);
const reviewedFiles = new Set(entries.map((entry) => entry.file));
const current = {};
function visitDirectory(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", "dist", ".git"].includes(entry.name))
      continue;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      visitDirectory(absolute);
      continue;
    }
    if (!entry.name.endsWith(".tsx")) continue;
    const file = path.relative(root, absolute);
    const text = fs.readFileSync(absolute, "utf8");
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const aliases = new Map();
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement)) continue;
      if (ts.isStringLiteral(statement.moduleSpecifier))
        assert.equal(
          /^(ag-grid-community|ag-grid-react|@ag-grid-community\/)/.test(statement.moduleSpecifier.text),
          false,
          `${file}: consume the shared grid contract instead of creating an app-owned AG engine`,
        );
      const names = statement.importClause?.namedBindings;
      if (names && ts.isNamedImports(names))
        for (const item of names.elements)
          aliases.set(
            item.name.text,
            item.propertyName?.text ?? item.name.text,
          );
    }
    const counts = {};
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag =
          aliases.get(node.tagName.getText(source)) ??
          node.tagName.getText(source);
        const workspace =
          tag === "SsooDataWorkspacePage" &&
          node.attributes.properties.some(
            (a) => ts.isJsxAttribute(a) && a.name.getText(source) === "table",
          );
        if (
          ["Table", "table", "DataGrid", "SsooDataGrid"].includes(tag) ||
          workspace
        ) {
          const key = workspace ? "workspace-table" : tag;
          counts[key] = (counts[key] ?? 0) + 1;
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    if (Object.keys(counts).length) current[file] = counts;
  }
}
for (const app of ["admin", "bms", "pms", "dms", "sns"])
  visitDirectory(path.join(root, `apps/web/${app}/src`));
visitDirectory(path.join(root, "packages/web-auth/src"));
if (process.argv.includes("--record")) {
  const missing = Object.keys(current).filter(
    (file) => !reviewedFiles.has(file),
  );
  assert.deepEqual(
    missing,
    [],
    "Every surface needs a reviewed inventory classification before recording",
  );
  manifest.expectedSourceSites = current;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
} else {
  assert.deepEqual(
    current,
    manifest.expectedSourceSites,
    "Table/grid source inventory changed: classify ownership and browser coverage before updating the ledger",
  );
  assert.equal(
    fs.existsSync(
      path.join(root, "apps/web/pms/src/components/common/datagrid/Body.tsx"),
    ),
    false,
    "Do not restore the duplicate PMS grid engine",
  );
}
const totals = {};
for (const [file, counts] of Object.entries(current)) {
  const app = file.startsWith("packages/") ? "shared" : file.split("/")[2];
  totals[app] ??= {};
  for (const [tag, count] of Object.entries(counts))
    totals[app][tag] = (totals[app][tag] ?? 0) + count;
}
console.log(
  "[platform-grid-coverage]",
  JSON.stringify({ files: Object.keys(current).length, totals }),
);
