import { Router } from "express";
import crypto from "node:crypto";
import Category from "../models/Category.js";
import Question from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";

const router = Router();
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const emptyCounts = () => ({ 200: 0, 400: 0, 600: 0 });

// GET /api/categories  ->  [{ id, name, icon, counts: {200,400,600} }]
router.get("/", async (_req, res, next) => {
  try {
    const [cats, counts] = await Promise.all([
      Category.find().sort({ order: 1, _id: 1 }).lean(),
      Question.aggregate([
        { $group: { _id: { k: "$categoryKey", p: "$points" }, n: { $sum: 1 } } },
      ]),
    ]);
    const map = {};
    for (const c of counts) (map[c._id.k] ||= emptyCounts())[c._id.p] = c.n;

    res.json(
      cats.map((c) => ({
        id: c.key,
        name: c.name,
        icon: c.icon,
        counts: map[c.key] || emptyCounts(),
      })),
    );
  } catch (e) {
    next(e);
  }
});

// POST /api/categories  { name, icon }  ->  the new category
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const name = clean(req.body?.name);
    const icon = clean(req.body?.icon) || "❓";

    if (!name) return res.status(400).json({ error: "اسم الفئة مطلوب" });
    if (name.length > 60)
      return res.status(400).json({ error: "اسم الفئة طويل (الحد 60 حرفاً)" });
    const iconLen = [...new Intl.Segmenter().segment(icon)].length;
    if (iconLen > 4)
      return res.status(400).json({ error: "الأيقونة يجب أن تكون إيموجي واحداً" });

    if (await Category.exists({ name }))
      return res.status(409).json({ error: "توجد فئة بهذا الاسم مسبقاً" });

    const key = "custom_" + crypto.randomBytes(4).toString("hex");
    await Category.create({ key, name, icon, source: "user" });
    res.status(201).json({ id: key, name, icon, counts: emptyCounts() });
  } catch (e) {
    next(e);
  }
});

export default router;
