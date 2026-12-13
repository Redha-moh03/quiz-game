import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeItem, planImport } from "../lib/importPlan.js";
import { normText } from "../lib/text.js";

const lookup = (ref) => ({ messi: "messi", "ميسي": "messi" })[ref];

test("normText ignores spacing, punctuation, diacritics and alef forms", () => {
  assert.equal(normText("  أَحمد،  هل؟ "), normText("احمد هل"));
  assert.equal(normText("إسلام"), normText("اسلام"));
});

test("normalizeItem validates a row", () => {
  assert.equal(normalizeItem({ category: "x", points: 200, q: "s", a: "j" }).error, "");
  assert.match(normalizeItem({ category: "x", points: 300, q: "s", a: "j" }).error, /المستوى/);
  assert.match(normalizeItem({ category: "", points: 200, q: "s", a: "j" }).error, /الفئة/);
  assert.match(normalizeItem({ category: "x", points: "400", q: "s" }).error, /مطلوبان/);
  assert.equal(normalizeItem({ category: "x", points: "400", q: "s", a: "j" }).item.points, 400);
});

test("planImport adds new rows, skips duplicates and reports invalid ones", () => {
  const items = [
    { category: "messi", points: 200, q: "من هو؟", a: "ميسي" },
    { category: "ميسي", points: 400, q: "من   هو", a: "x" }, // same question as above once normalised
    { category: "messi", points: 600, q: "قديم", a: "y" }, // already in the database
    { category: "nope", points: 200, q: "q", a: "a" },
    { category: "messi", points: 999, q: "q", a: "a" },
  ];
  const plan = planImport(items, { lookup, existing: ["messi|" + normText("قديم") + "|"] });
  assert.equal(plan.add.length, 1);
  assert.equal(plan.duplicates.length, 2);
  assert.deepEqual(plan.invalid.map((x) => x.row), [4, 5]);
});

test("planImport collects missing categories when createMissing is on", () => {
  const items = [
    { category: "جديدة", points: 200, q: "a1", a: "x" },
    { category: "جديدة", points: 200, q: "a1", a: "x" },
    { category: "جديدة", points: 400, q: "a2", a: "x" },
  ];
  const plan = planImport(items, { lookup, createMissing: true });
  assert.equal(plan.add.length, 2);
  assert.equal(plan.duplicates.length, 1);
  assert.deepEqual([...plan.missing.values()], ["جديدة"]);
  assert.equal(plan.add[0].categoryKey, null);
});

test("same text with different flags is not a duplicate", () => {
  const row = (img) => ({ category: "messi", points: 200, q: "ما هذا العلم؟", a: img, img });
  assert.equal(planImport([row("bh"), row("qa")], { lookup }).add.length, 2);
});
