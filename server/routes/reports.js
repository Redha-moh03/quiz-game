import { Router } from "express";
import Question from "../models/Question.js";
import Report, { REASONS } from "../models/Report.js";
import { requireAdmin } from "../middleware/admin.js";
import { limit } from "../middleware/rateLimit.js";
import { clean, validId } from "../lib/util.js";

const router = Router();

// POST /api/reports { questionId, reason, note? }   (sent from the game, no admin key)
router.post("/", limit(30), async (req, res, next) => {
  try {
    const questionId = clean(req.body?.questionId);
    const reason = clean(req.body?.reason);
    const note = clean(req.body?.note).slice(0, 300);
    if (!validId(questionId)) return res.status(400).json({ error: "معرّف السؤال غير صالح" });
    if (!REASONS.includes(reason)) return res.status(400).json({ error: "سبب البلاغ غير صالح" });

    const q = await Question.findById(questionId, { categoryKey: 1, points: 1, q: 1, a: 1 }).lean();
    if (!q) return res.status(404).json({ error: "السؤال غير موجود" });

    // the same question + reason is merged into one open report
    await Report.updateOne(
      { questionId, reason, status: "open" },
      {
        $inc: { count: 1 },
        $set: { ...(note && { note }), snapshot: { categoryKey: q.categoryKey, points: q.points, q: q.q, a: q.a } },
      },
      { upsert: true, setDefaultsOnInsert: false }, // questionId / reason / status come from the filter itself
    );
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// GET /api/reports/count -> { open }
router.get("/count", requireAdmin, async (_req, res, next) => {
  try {
    res.json({ open: await Report.countDocuments({ status: "open" }) });
  } catch (e) {
    next(e);
  }
});

// GET /api/reports?status=open|resolved|all
router.get("/", requireAdmin, async (req, res, next) => {
  try {
    const status = String(req.query.status || "open");
    const rows = await Report.find(status === "all" ? {} : { status })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    const alive = new Set(
      (await Question.find({ _id: { $in: rows.map((r) => r.questionId) } }, { _id: 1 }).lean()).map((x) => String(x._id)),
    );
    res.json(rows.map((r) => ({ ...r, id: String(r._id), questionId: String(r.questionId), questionExists: alive.has(String(r.questionId)) })));
  } catch (e) {
    next(e);
  }
});

// PUT /api/reports/:id { status: "open" | "resolved" }
router.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ error: "معرّف غير صالح" });
    const status = req.body?.status;
    if (!["open", "resolved"].includes(status)) return res.status(400).json({ error: "حالة غير صالحة" });
    const r = await Report.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!r) return res.status(404).json({ error: "البلاغ غير موجود" });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ error: "معرّف غير صالح" });
    const r = await Report.findByIdAndDelete(req.params.id);
    if (!r) return res.status(404).json({ error: "البلاغ غير موجود" });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
