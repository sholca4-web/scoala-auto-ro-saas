import assert from "node:assert/strict";
import { files, plan } from "../.github/deploy/plan.mjs";
files();
const base = [
  "20261218084539",
  "20261218084559",
  "20261218084627",
  "20261218111309",
  "20261218170127",
].map((version) => ({ version }));
const next = {
  version: "20270101000000",
  name: "test",
  file: "20270101000000_test.sql",
  sql: "select 1",
};
assert.equal(plan([], base), null);
assert.throws(() => plan([], []));
assert.throws(() => plan([next], base));
assert.throws(() => plan([next], base, "wrong"));
assert.equal(plan([next], base, next.file), next);
assert.equal(plan([next], [...base, next]), null);
assert.throws(() => plan([next], [...base, next], next.file));
assert.throws(() => plan([next], [...base, { ...next, sql: "select 2" }]));
assert.throws(() => plan([next, next], base, next.file));
console.log("Verificări migrări OK");
