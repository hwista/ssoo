import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
const root = new URL("../", import.meta.url);
const source = fs.readFileSync(
  new URL("packages/web-shell/src/data-grid/model.ts", root),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;
const module = { exports: {} };
vm.runInNewContext(`(function(module,exports){${compiled}\n})`)(
  module,
  module.exports,
);
const {
  sanitizeGridView,
  safeGridCsvValue,
  gridPreferenceKey,
  gridSortingEnabled,
  gridSelectionSignature,
  gridDateCompare,
  gridDateFilterCompare,
} = module.exports;
const plain = (value) => JSON.parse(JSON.stringify(value));
assert.equal(
  gridPreferenceKey("users", undefined),
  undefined,
  "No anonymous cross-user storage",
);
assert.notEqual(
  gridPreferenceKey("users", "a"),
  gridPreferenceKey("users", "b"),
);
assert.notEqual(
  gridPreferenceKey("users", "a"),
  gridPreferenceKey("roles", "a"),
);
const clean = plain(
  sanitizeGridView(
    {
      columns: [
        { colId: "name", hide: true, width: 0, secret: "forbidden" },
        { colId: "amount", width: 99999, sort: "asc" },
        { colId: "password", hide: false },
        { colId: "amount", width: 77 },
      ],
    },
    ["name", "amount", "actions"],
    ["name", "actions"],
  ),
);
assert.deepEqual(clean, {
  columns: [
    { colId: "name", hide: false, width: 60 },
    { colId: "amount", width: 10000 },
    { colId: "actions", hide: false },
  ],
});
const migrated = plain(
  sanitizeGridView(
    {
      visibility: { amount: false },
      order: ["amount", "name"],
      sizing: { name: 240 },
      pinning: { left: ["name"] },
    },
    ["name", "amount"],
    ["name"],
  ),
);
assert.deepEqual(migrated, {
  columns: [
    { colId: "amount", hide: true, pinned: null },
    { colId: "name", hide: false, width: 240, pinned: "left" },
  ],
});
assert.equal(sanitizeGridView(null, []), undefined);
assert.deepEqual(plain(sanitizeGridView({columns:[{colId:'name',width:240,flex:1},{colId:'amount',width:100,flex:null}],density:'compact',query:'private'},['name','amount'])),{columns:[{colId:'name',width:240,flex:1},{colId:'amount',width:100,flex:null}],density:'compact'});
assert.ok(gridDateCompare('2026-11-12T09:30:00+09:00','2026-11-12T00:00:00Z') > 0, 'Timestamp sort retains time and offset');
assert.equal(gridDateCompare('invalid',null),0);
assert.ok(gridDateCompare(null,'2026-11-12') < 0);
assert.equal(gridDateFilterCompare(new Date(2026,10,12), '2026-11-12T12:00:00'),0);
assert.equal(
  gridSortingEnabled(true, true),
  false,
  "Server pages must not sort locally",
);
assert.equal(gridSortingEnabled(true, false), true);
assert.equal(gridSortingEnabled(false, false), false);
assert.equal(
  gridSortingEnabled(true, true, () => {}),
  true,
);
assert.equal(safeGridCsvValue("=1+1"), "'=1+1");
assert.equal(safeGridCsvValue(" \t@SUM(A1)"), "' \t@SUM(A1)");
assert.equal(safeGridCsvValue(-1), "-1");
assert.equal(safeGridCsvValue({ secret: "value" }), "");
assert.equal(
  gridSelectionSignature([{ id: "A", revision: 1 }]),
  gridSelectionSignature([{ id: "A", revision: 1 }]),
);
assert.notEqual(
  gridSelectionSignature([{ id: "A", revision: 1 }]),
  gridSelectionSignature([{ id: "A", revision: 2 }]),
);
const cycle = { id: "A" };
cycle.self = cycle;
assert.match(gridSelectionSignature([cycle]), /Circular/);
const gridSource = fs.readFileSync(
  new URL("packages/web-shell/src/data-grid/grid.tsx", root),
  "utf8",
);
assert.match(gridSource, /AgGridReact/, "Use the verified grid implementation");
const themeSource = fs.readFileSync(
  new URL("packages/web-shell/src/styles/ssoo-global.css", root),
  "utf8",
);
for (const [, variable] of gridSource.matchAll(/var\((--[a-z-]+)\)/g)) {
  assert.ok(
    themeSource.includes(`${variable}:`),
    `Undefined grid theme variable: ${variable}`,
  );
}
assert.match(
  gridSource,
  /AllCommunityModule/,
  "Register only the free community engine",
);
const dependencies = JSON.parse(
  fs.readFileSync(new URL("packages/web-shell/package.json", root), "utf8"),
).dependencies;
assert.equal(dependencies["ag-grid-community"], "36.3.0");
assert.equal(
  dependencies["ag-grid-enterprise"],
  undefined,
  "Paid features are not authorized",
);
assert.equal(
  dependencies["@tanstack/react-table"],
  undefined,
  "Do not keep two competing row engines",
);
console.log(
  "[platform-grid] AG Community boundary, server sort protection, selection revisions, user/program isolation, layout whitelist/migration and CSV formula protection passed",
);
