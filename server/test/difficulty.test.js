import { test } from "node:test";
import assert from "node:assert/strict";
import { review, suggestLevel } from "../lib/difficulty.js";

test("suggestLevel picks the nearest level", () => {
  assert.equal(suggestLevel(0.9), 200);
  assert.equal(suggestLevel(0.5), 400);
  assert.equal(suggestLevel(0.1), 600);
});

test("review needs enough games before judging", () => {
  assert.equal(review({ points: 600, asked: 2, correct: 2 }), null);
});

test("review flags questions that are too easy or too hard for their level", () => {
  assert.equal(review({ points: 600, asked: 5, correct: 5 }).suggest, 200);
  assert.equal(review({ points: 200, asked: 5, correct: 0 }).suggest, 600);
  assert.equal(review({ points: 400, asked: 10, correct: 5 }), null);
  assert.equal(review({ points: 200, asked: 4, correct: 3 }), null);
});
