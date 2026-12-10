import { Router } from "express";
import crypto from "node:crypto";
import Group from "../models/Group.js";
import Category from "../models/Category.js";
import { requireAdmin } from "../middleware/admin.js";

const router = Router();
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const iconOk = (icon) => [...new Intl.Segmenter().segment(icon)].length <= 4;
const shape = (g) => ({ id: g.key, name: g.name, icon: g.icon });

// GET /api/groups -> [{ id, name, icon }]
router.get("/", async (_req, res, next) => {
  try {
    const groups = await Group.find().sort({ order: 1, _id: 1 }).lean();
    res.set("Cache-Control", "no-store");
    res.json(groups.map(shape));
  } catch (e) {
    next(e);
  }
});

// POST /api/groups { name, icon? }
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const name = clean(req.body?.name);
    const icon = clean(req.body?.icon) || "📦";
    if (!name || name.length > 60) return res.status(400).json({ error: "اسم المجموعة غير صالح" });
    if (!iconOk(icon)) return res.status(400).json({ error: "الأيقونة يجب أن تكون إيموجي واحداً" });
    if (await Group.exists({ name })) return res.status(409).json({ error: "توجد مجموعة بهذا الاسم مسبقاً" });
    const g = await Group.create({ key: "grp_" + crypto.randomBytes(4).toString("hex"), name, icon });
    res.status(201).json(shape(g));
  } catch (e) {
    next(e);
  }
});

// PUT /api/groups/:id { name?, icon? }
router.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    const g = await Group.findOne({ key: req.params.id });
    if (!g) return res.status(404).json({ error: "المجموعة غير موجودة" });
    const b = req.body || {};
    if ("name" in b) {
      const name = clean(b.name);
      if (!name || name.length > 60) return res.status(400).json({ error: "اسم المجموعة غير صالح" });
      if (await Group.exists({ name, key: { $ne: g.key } }))
        return res.status(409).json({ error: "توجد مجموعة بهذا الاسم مسبقاً" });
      g.name = name;
    }
    if ("icon" in b) {
      const icon = clean(b.icon) || "📦";
      if (!iconOk(icon)) return res.status(400).json({ error: "الأيقونة يجب أن تكون إيموجي واحداً" });
      g.icon = icon;
    }
    await g.save();
    res.json(shape(g));
  } catch (e) {
    next(e);
  }
});

// DELETE /api/groups/:id  -> its categories move to "أخرى" (groupKey = null)
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const g = await Group.findOneAndDelete({ key: req.params.id });
    if (!g) return res.status(404).json({ error: "المجموعة غير موجودة" });
    await Category.updateMany({ groupKey: g.key }, { $set: { groupKey: null } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
