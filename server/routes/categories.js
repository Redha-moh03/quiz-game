import { Router } from "express";
import crypto from "node:crypto";
import Category, { MODES } from "../models/Category.js";
import Group from "../models/Group.js";
import Question from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";

import { dropIfOrphan } from "../lib/media.js";
import { clean, iconOk } from "../lib/util.js";

const router = Router();
const emptyCounts = () => ({ 200: 0, 400: 0, 600: 0 });
const shape = (c, counts = emptyCounts()) => ({
  id: c.key,
  name: c.name,
  icon: c.icon,
  groupKey: c.groupKey ?? null,
  mode: c.mode || "normal",
  counts,
});

// GET /api/categories -> [{ id, name, icon, groupKey, mode, counts: {200,400,600} }]
router.get("/", async (_req, res, next) => {
  try {
    const [cats, counts] = await Promise.all([
      Category.find().sort({ order: 1, _id: 1 }).lean(),
      Question.aggregate([{ $group: { _id: { k: "$categoryKey", p: "$points" }, n: { $sum: 1 } } }]),
    ]);
    const map = {};
    for (const c of counts) (map[c._id.k] ||= emptyCounts())[c._id.p] = c.n;
    res.set("Cache-Control", "no-store");
    res.json(cats.map((c) => shape(c, map[c.key] || emptyCounts())));
  } catch (e) {
    next(e);
  }
});

// POST /api/categories { name, icon?, groupKey?, mode? }
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = clean(b.name);
    const icon = clean(b.icon) || "❓";
    const groupKey = b.groupKey ? clean(b.groupKey) : null;
    const mode = b.mode || "normal";

    if (!name) return res.status(400).json({ error: "اسم الفئة مطلوب" });
    if (name.length > 60) return res.status(400).json({ error: "اسم الفئة طويل (الحد 60 حرفاً)" });
    if (!iconOk(icon)) return res.status(400).json({ error: "الأيقونة يجب أن تكون إيموجي واحداً" });
    if (!MODES.includes(mode)) return res.status(400).json({ error: "نمط غير صالح" });
    if (groupKey && !(await Group.exists({ key: groupKey })))
      return res.status(404).json({ error: "المجموعة غير موجودة" });
    if (await Category.exists({ name })) return res.status(409).json({ error: "توجد فئة بهذا الاسم مسبقاً" });

    const key = "custom_" + crypto.randomBytes(4).toString("hex");
    const cat = await Category.create({ key, name, icon, groupKey, mode, source: "user" });
    res.status(201).json(shape(cat));
  } catch (e) {
    next(e);
  }
});

// PUT /api/categories/:id { name?, icon?, groupKey?, mode? }   (groupKey: null => "أخرى")
router.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    const cat = await Category.findOne({ key: req.params.id });
    if (!cat) return res.status(404).json({ error: "الفئة غير موجودة" });
    const b = req.body || {};

    if ("name" in b) {
      const name = clean(b.name);
      if (!name || name.length > 60) return res.status(400).json({ error: "اسم الفئة غير صالح" });
      if (await Category.exists({ name, key: { $ne: cat.key } }))
        return res.status(409).json({ error: "توجد فئة بهذا الاسم مسبقاً" });
      cat.name = name;
    }
    if ("icon" in b) {
      const icon = clean(b.icon) || "❓";
      if (!iconOk(icon)) return res.status(400).json({ error: "الأيقونة يجب أن تكون إيموجي واحداً" });
      cat.icon = icon;
    }
    if ("groupKey" in b) {
      const gk = b.groupKey ? clean(b.groupKey) : null;
      if (gk && !(await Group.exists({ key: gk }))) return res.status(404).json({ error: "المجموعة غير موجودة" });
      cat.groupKey = gk;
    }
    if ("mode" in b) {
      if (!MODES.includes(b.mode)) return res.status(400).json({ error: "نمط غير صالح" });
      cat.mode = b.mode;
    }
    await cat.save();
    res.json(shape(cat));
  } catch (e) {
    next(e);
  }
});

// DELETE /api/categories/:id            -> refused (409) if it still has questions
// DELETE /api/categories/:id?force=true -> deletes the category AND its questions
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const cat = await Category.findOne({ key: req.params.id });
    if (!cat) return res.status(404).json({ error: "الفئة غير موجودة" });
    const n = await Question.countDocuments({ categoryKey: cat.key });
    if (n && req.query.force !== "true")
      return res.status(409).json({ error: `الفئة فيها ${n} سؤال`, questions: n });
    const media = await Question.distinct("media", { categoryKey: cat.key });
    await Promise.all([Question.deleteMany({ categoryKey: cat.key }), cat.deleteOne()]);
    await Promise.all(media.map(dropIfOrphan));
    res.json({ ok: true, deletedQuestions: n });
  } catch (e) {
    next(e);
  }
});

export default router;
