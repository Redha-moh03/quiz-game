import { Router } from "express";
import Category from "../models/Category.js";
import Question, { LEVELS } from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";

const router = Router();
const clean = (v) => (typeof v === "string" ? v.trim() : "");

// GET /api/questions?cats=messi,flags,...
// Returns the SAME shape as src/data/questions.js:
//   { messi: { 200: [[q, a], ...], 400: [...], 600: [...] }, flags: { 200: [[q, a, "sa"], ...] } }
router.get("/", async (req, res, next) => {
  try {
    const keys = String(req.query.cats || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    if (!keys.length)
      return res.status(400).json({ error: "حدد الفئات عبر ?cats=a,b,c" });

    const rows = await Question.find({ categoryKey: { $in: keys } })
      .sort({ _id: 1 }) // stable order: new questions are always appended
      .lean();

    const out = {};
    for (const k of keys) out[k] = { 200: [], 400: [], 600: [] };
    for (const r of rows) out[r.categoryKey][r.points].push(r.img ? [r.q, r.a, r.img] : [r.q, r.a]);
    res.json(out);
  } catch (e) {
    next(e);
  }
});

// POST /api/questions  { categoryId, points, q, a, img? }
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const categoryKey = clean(req.body?.categoryId);
    const points = Number(req.body?.points);
    const q = clean(req.body?.q);
    const a = clean(req.body?.a);
    const img = clean(req.body?.img);

    if (!LEVELS.includes(points))
      return res.status(400).json({ error: "المستوى يجب أن يكون 200 أو 400 أو 600" });
    if (!q || !a) return res.status(400).json({ error: "السؤال والإجابة مطلوبان" });
    if (q.length > 600) return res.status(400).json({ error: "السؤال طويل (الحد 600 حرف)" });
    if (a.length > 300) return res.status(400).json({ error: "الإجابة طويلة (الحد 300 حرف)" });
    if (img && !/^[a-z0-9_-]{1,20}$/i.test(img))
      return res.status(400).json({ error: "رمز الصورة غير صالح" });

    if (!(await Category.exists({ key: categoryKey })))
      return res.status(404).json({ error: "الفئة غير موجودة" });

    try {
      await Question.create({ categoryKey, points, q, a, ...(img && { img }), source: "user" });
    } catch (e) {
      if (e?.code === 11000)
        return res.status(409).json({ error: "هذا السؤال موجود مسبقاً في نفس الفئة والمستوى" });
      throw e;
    }
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
