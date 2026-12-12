import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRules, DEFAULT_RULES } from "../src/game/rules.js";
import { computeDeltas, effectiveValue } from "../src/game/scoring.js";
import { gameReducer, initialGame } from "../src/game/reducer.js";
import { isReady, pickBonusKey, randomPicks } from "../src/game/categories.js";
import { pickQuestion } from "../src/game/picks.js";
import { fitSize } from "../src/game/fit.js";
import { isTicking, openQuestion, questionReducer, secondsLeft } from "../src/game/question.js";

const LVL = { points: 200, seconds: 20 };

test("normalizeRules clamps everything and fills defaults", () => {
  assert.deepEqual(normalizeRules(undefined), DEFAULT_RULES);
  const r = normalizeRules({ cats: 99, seconds: { 200: 1, 400: "45" }, penalty: 7, bonus: "x" });
  assert.equal(r.cats, 10);
  assert.equal(r.seconds[200], 5);
  assert.equal(r.seconds[400], 45);
  assert.equal(r.seconds[600], 80);
  assert.equal(r.penalty, 0);
  assert.equal(r.bonus, "off");
  assert.equal(normalizeRules({ cats: 1 }).cats, 4);
});

test("computeDeltas: winner, penalty and wager", () => {
  assert.deepEqual(computeDeltas({ teams: 3, winner: 1, value: 400 }), [0, 400, 0]);
  assert.deepEqual(computeDeltas({ teams: 3, winner: 1, missed: [0], value: 400, penaltyPct: 50 }), [-200, 400, 0]);
  assert.deepEqual(computeDeltas({ teams: 2, winner: null, missed: [0, 1], value: 200, penaltyPct: 100 }), [-200, -200]);
  assert.deepEqual(computeDeltas({ teams: 2, winner: null, missed: [1], value: 300, penaltyPct: 0, wager: true }), [0, -300]);
  assert.equal(effectiveValue(400, "double"), 800);
  assert.equal(effectiveValue(400, "wager", 250), 250);
});

test("reducer: finish, undo and the end of the game", () => {
  let s = { ...initialGame(), names: ["a", "b"], scores: [0, 0], chosen: ["x", "y", "z", "w"] };
  s.rules = { ...s.rules, ownBoards: false }; // shared board
  s = gameReducer(s, { type: "START", names: ["a", "b"], bonusKey: "x-200" });
  assert.equal(s.phase, "board");
  s = gameReducer(s, { type: "FINISH", entry: { key: "x-200", qid: "1", deltas: [200, 0], outcome: "correct" } });
  assert.deepEqual(s.scores, [200, 0]);
  assert.equal(s.turn, 1);
  assert.equal(gameReducer(s, { type: "FINISH", entry: { key: "x-200", deltas: [5, 5] } }), s); // same tile twice is ignored
  s = gameReducer(s, { type: "UNDO" });
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(s.turn, 0);
  assert.deepEqual(s.done, []);
  for (const c of ["x", "y", "z", "w"]) for (const p of [200, 400, 600]) s = gameReducer(s, { type: "FINISH", entry: { key: `${c}-${p}`, deltas: [0, 0] } });
  assert.equal(s.phase, "end");
  s = gameReducer(s, { type: "REMATCH", bonusKey: null });
  assert.equal(s.phase, "board");
  assert.deepEqual(s.chosen, ["x", "y", "z", "w"]);
  assert.deepEqual(s.done, []);
});

test("reducer: category count follows the rules", () => {
  let s = { ...initialGame(), chosen: ["a", "b", "c", "d", "e", "f"] };
  s = gameReducer(s, { type: "SET_RULES", patch: { cats: 4 } });
  assert.equal(s.chosen.length, 4);
  s = gameReducer(s, { type: "TOGGLE_CAT", id: "z" });
  assert.equal(s.chosen.length, 4); // full
  s = gameReducer(s, { type: "TOGGLE_CAT", id: "a" });
  assert.equal(s.chosen.length, 3);
});

test("categories: randomPicks spreads over groups; bonus key is on the board", () => {
  const cats = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, groupKey: i < 3 ? "g1" : "g2", counts: { 200: 1, 400: 1, 600: 1 } }));
  cats.push({ id: "empty", groupKey: "g3", counts: { 200: 0, 400: 1, 600: 1 } });
  const picks = randomPicks(cats, 4);
  assert.equal(new Set(picks).size, 4);
  assert.ok(!picks.includes("empty"));
  assert.ok(picks.some((id) => "abc".includes(id)) && picks.some((id) => "def".includes(id)));
  assert.equal(isReady(cats[6]), false);
  assert.equal(pickBonusKey(["a", "b"], () => 0), "a-200");
  assert.equal(pickBonusKey(["a", "b"], () => 0.99), "b-600");
});

test("pickQuestion avoids used ids and recycles when all are used", () => {
  const pool = [{ id: "1" }, { id: "2" }];
  assert.equal(pickQuestion(pool, new Set(["1"]), () => 0).item.id, "2");
  const r = pickQuestion(pool, new Set(["1", "2"]), () => 0);
  assert.equal(r.recycled, true);
  assert.equal(pickQuestion([], new Set()).item, null);
});

test("fitSize shrinks long texts", () => {
  const size = (t) => Number(/clamp\(([\d.]+)rem/.exec(fitSize(t))[1]);
  assert.ok(size("x".repeat(500)) < size("قصير"));
});

test("question timer works from a deadline, pauses and adds time", () => {
  const t0 = 1_000_000;
  let cur = openQuestion({ cat: "a", level: LVL, seconds: 20, item: { id: "1", q: "q", a: "a" }, bonus: null, turn: 0, now: t0 });
  assert.equal(cur.phase, "running");
  assert.equal(secondsLeft(cur, t0), 20);
  assert.equal(secondsLeft(cur, t0 + 5500), 15);
  cur = questionReducer(cur, { type: "PAUSE", now: t0 + 5000 });
  assert.equal(isTicking(cur), false);
  assert.equal(secondsLeft(cur, t0 + 99999), 15); // frozen while paused
  cur = questionReducer(cur, { type: "PAUSE", now: t0 + 60000 });
  assert.equal(secondsLeft(cur, t0 + 62000), 13);
  cur = questionReducer(cur, { type: "ADD_TIME" });
  assert.equal(secondsLeft(cur, t0 + 62000), 23);
  cur = questionReducer(cur, { type: "ANSWER", now: t0 + 62000 });
  assert.equal(cur.phase, "answer");
  assert.equal(secondsLeft(cur, t0 + 90000), 23);
});

test("bonus tiles: double points and wager flow", () => {
  const dbl = openQuestion({ cat: "a", level: { points: 400, seconds: 50 }, seconds: 50, item: { id: "1", q: "q", a: "a" }, bonus: "double", turn: 0, now: 0 });
  assert.equal(dbl.value, 800);
  let w = openQuestion({ cat: "a", level: LVL, seconds: 20, item: { id: "1", q: "q", a: "a" }, bonus: "wager", turn: 1, now: 0 });
  assert.equal(w.phase, "wager");
  assert.equal(w.endsAt, null);
  w = questionReducer(w, { type: "WAGER", amount: 350, now: 1000 });
  assert.equal(w.phase, "running");
  assert.equal(w.value, 350);
  assert.equal(secondsLeft(w, 1000), 20);
  const secret = openQuestion({ cat: "a", level: LVL, seconds: 20, item: { id: "1", secret: true }, bonus: null, turn: 0, now: 0 });
  assert.equal(secret.phase, "waiting");
  assert.equal(questionReducer(secret, { type: "STARTED", now: 500 }).endsAt, 20500);
});

import { parseCsv, parseImportText } from "../src/admin/parseImport.js";

test("import parser: CSV with quotes, header and Arabic columns", () => {
  const rows = parseCsv('a,b\n"x, y","he said ""hi"""\r\nlast,row');
  assert.deepEqual(rows, [["a", "b"], ["x, y", 'he said "hi"'], ["last", "row"]]);
  const r = parseImportText("الفئة;المستوى;السؤال;الإجابة\nعامة;200;س1;ج1\nعامة;400;س2;ج2");
  assert.equal(r.items.length, 2);
  assert.deepEqual(r.items[1], { row: 3, category: "عامة", points: "400", q: "س2", a: "ج2", img: "" });
});

test("import parser: export JSON and plain row lists", () => {
  const exported = { categories: [{ key: "k", name: "N", icon: "🎯", questions: { 200: [{ q: "q", a: "a" }], 400: [], 600: [{ q: "q2", a: "a2", img: "sa" }] } }] };
  const r = parseImportText(JSON.stringify(exported));
  assert.equal(r.items.length, 2);
  assert.equal(r.items[1].img, "sa");
  assert.equal(r.categories[0].name, "N");
  assert.equal(parseImportText('[{"category":"k","points":200,"q":"q","a":"a"}]').items[0].category, "k");
  assert.throws(() => parseImportText("{bad"), /JSON/);
});
