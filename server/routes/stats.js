import { Router } from "express";
import Question from "../models/Question.js";
import { LEVELS } from "../lib/levels.js";
import { TARGET, review } from "../lib/difficulty.js";
import { requireAdmin } from "../middleware/admin.js";
import { limit } from "../middleware/rateLimit.js";
import { clean, validId } from "../lib/util.js";

const router = Router();

// POST /api/stats/result { id, outcome: "correct" | "missed", undo? }   (sent from the game when a question is closed)
// "undo" takes the result back again (the host pressed "undo last question")
router.post("/result", limit(600), async (req, res, next) => {
  try {
    const { id, outcome, undo } = req.body || {};
    if (!validId(String(id))) return res.status(400).json({ error: "معرّف غير صالح" });
    if (!["correct", "missed"].includes(outcome)) return res.status(400).json({ error: "نتيجة غير صالحة" });
    const n = undo ? -1 : 1;
    const filter = { _id: id };
    if (undo) {
      filter.asked = { $gte: 1 }; // never go below zero
      if (outcome === "correct") filter.correct = { $gte: 1 };
    }
    // timestamps:false -> a result does not count as "the question was edited"
    await Question.updateOne(filter, { $inc: { asked: n, ...(outcome === "correct" && { correct: n }) } }, { timestamps: false });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// GET /api/stats/overview?minAsked=3
// -> per level / per category success rates + questions whose rate does not fit their level
router.get("/overview", requireAdmin, async (req, res, next) => {
  try {
    const minAsked = Math.min(50, Math.max(1, Number(req.query.minAsked) || 3));
    const rows = await Question.find({ asked: { $gt: 0 } }, { categoryKey: 1, points: 1, q: 1, a: 1, asked: 1, correct: 1 }).lean();

    const levels = Object.fromEntries(LEVELS.map((p) => [p, { points: p, asked: 0, correct: 0, questions: 0 }]));
    const cats = new Map();
    const suggestions = [];
    let totalAsked = 0;
    for (const r of rows) {
      const correct = r.correct || 0;
      totalAsked += r.asked;
      const l = levels[r.points];
      if (l) {
        l.asked += r.asked;
        l.correct += correct;
        l.questions++;
      }
      const c = cats.get(r.categoryKey) || { id: r.categoryKey, asked: 0, correct: 0 };
      c.asked += r.asked;
      c.correct += correct;
      cats.set(r.categoryKey, c);

      const v = review({ points: r.points, asked: r.asked, correct }, minAsked);
      if (v)
        suggestions.push({
          id: String(r._id), q: r.q, a: r.a, categoryKey: r.categoryKey, points: r.points,
          asked: r.asked, correct, rate: v.rate, suggest: v.suggest, dist: v.dist,
        });
    }
    suggestions.sort((a, b) => b.dist - a.dist);

    res.json({
      minAsked,
      targets: TARGET,
      totalAsked,
      levels: Object.values(levels).map((l) => ({ ...l, rate: l.asked ? l.correct / l.asked : null })),
      categories: [...cats.values()].map((c) => ({ ...c, rate: c.correct / c.asked })).sort((a, b) => a.rate - b.rate),
      suggestions: suggestions.slice(0, 100),
    });
  } catch (e) {
    next(e);
  }
});

// POST /api/stats/reset { categoryKey? } -> zero the counters (of one category, or of everything)
router.post("/reset", requireAdmin, async (req, res, next) => {
  try {
    const key = clean(req.body?.categoryKey);
    const r = await Question.updateMany(key ? { categoryKey: key } : {}, { $set: { asked: 0, correct: 0 } }, { timestamps: false });
    res.json({ ok: true, reset: r.modifiedCount });
  } catch (e) {
    next(e);
  }
});

export default router;
