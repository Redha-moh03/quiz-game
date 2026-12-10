import { Router } from "express";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Question, { LEVELS } from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";

const router = Router();
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const validId = mongoose.isValidObjectId;
const IMG = /^[a-z0-9_-]{1,20}$/i;
// duplicate-key error (MongoDB sends code 11000; some compatible servers only send a message)
const isDup = (e) => e?.code === 11000 || /E11000|duplicate key|UNIQUE constraint/i.test(e?.message || "");

// GET /api/questions?cats=messi,flags,...
// -> { messi: { 200: [{id,q,a,img?}], 400: [...], 600: [...] }, ... }
// For categories in "secret" mode (yes/no) only { id, secret: true } is sent:
// the word itself never reaches the main screen, only the player's phone (see routes/reveal.js).
router.get("/", async (req, res, next) => {
  try {
    const keys = String(req.query.cats || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    if (!keys.length) return res.status(400).json({ error: "حدد الفئات عبر ?cats=a,b,c" });

    const [cats, rows] = await Promise.all([
      Category.find({ key: { $in: keys } }, { key: 1, mode: 1 }).lean(),
      Question.find({ categoryKey: { $in: keys } }).sort({ _id: 1 }).lean(),
    ]);
    const secret = new Set(cats.filter((c) => c.mode === "secret").map((c) => c.key));

    const out = {};
    for (const k of keys) out[k] = { 200: [], 400: [], 600: [] };
    for (const r of rows) {
      const id = String(r._id);
      out[r.categoryKey][r.points].push(
        secret.has(r.categoryKey)
          ? { id, secret: true }
          : { id, q: r.q, a: r.a, ...(r.img && { img: r.img }) },
      );
    }
    res.set("Cache-Control", "no-store"); // edits made in the admin page must show up immediately
    res.json(out);
  } catch (e) {
    next(e);
  }
});

// GET /api/questions/admin?cat=messi&points=200&search=word&page=1  (includes _id, paginated)
router.get("/admin", requireAdmin, async (req, res, next) => {
  try {
    const f = {};
    if (req.query.cat) f.categoryKey = String(req.query.cat);
    if (LEVELS.includes(Number(req.query.points))) f.points = Number(req.query.points);
    const s = clean(req.query.search);
    if (s) {
      const rx = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      f.$or = [{ q: rx }, { a: rx }];
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 50;
    const [items, total] = await Promise.all([
      Question.find(f)
        .sort({ _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Question.countDocuments(f),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (e) {
    next(e);
  }
});

// POST /api/questions  { categoryId, points, q, a, img? }
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const categoryKey = clean(req.body?.categoryId ?? req.body?.categoryKey);
    const points = Number(req.body?.points);
    const q = clean(req.body?.q);
    const a = clean(req.body?.a);
    const img = clean(req.body?.img);

    if (!LEVELS.includes(points))
      return res.status(400).json({ error: "المستوى يجب أن يكون 200 أو 400 أو 600" });
    if (!q || !a) return res.status(400).json({ error: "السؤال والإجابة مطلوبان" });
    if (q.length > 600) return res.status(400).json({ error: "السؤال طويل (الحد 600 حرف)" });
    if (a.length > 300) return res.status(400).json({ error: "الإجابة طويلة (الحد 300 حرف)" });
    if (img && !IMG.test(img)) return res.status(400).json({ error: "رمز الصورة غير صالح" });

    if (!(await Category.exists({ key: categoryKey })))
      return res.status(404).json({ error: "الفئة غير موجودة" });

    let doc;
    try {
      doc = await Question.create({ categoryKey, points, q, a, ...(img && { img }), source: "user" });
    } catch (e) {
      if (isDup(e))
        return res.status(409).json({ error: "هذا السؤال موجود مسبقاً في نفس الفئة والمستوى" });
      throw e;
    }
    res.status(201).json(doc);
  } catch (e) {
    next(e);
  }
});

// PUT /api/questions/:id  { q?, a?, points?, categoryKey?, img? }
// e.g. move a question from 200 to 600:  PUT { "points": 600 }
router.put("/:id", requireAdmin, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ error: "معرّف غير صالح" });
    const b = req.body || {};
    const $set = {};
    const $unset = {};

    if ("q" in b) {
      const q = clean(b.q);
      if (!q || q.length > 600) return res.status(400).json({ error: "السؤال غير صالح (الحد 600 حرف)" });
      $set.q = q;
    }
    if ("a" in b) {
      const a = clean(b.a);
      if (!a || a.length > 300) return res.status(400).json({ error: "الإجابة غير صالحة (الحد 300 حرف)" });
      $set.a = a;
    }
    if ("points" in b) {
      const p = Number(b.points);
      if (!LEVELS.includes(p)) return res.status(400).json({ error: "المستوى يجب أن يكون 200 أو 400 أو 600" });
      $set.points = p;
    }
    if ("categoryKey" in b) {
      const k = clean(b.categoryKey);
      if (!(await Category.exists({ key: k }))) return res.status(404).json({ error: "الفئة غير موجودة" });
      $set.categoryKey = k;
    }
    if ("img" in b) {
      const img = clean(b.img);
      if (!img) $unset.img = "";
      else if (!IMG.test(img)) return res.status(400).json({ error: "رمز الصورة غير صالح" });
      else $set.img = img;
    }

    const update = {
      ...(Object.keys($set).length && { $set }),
      ...(Object.keys($unset).length && { $unset }),
    };
    if (!Object.keys(update).length) return res.status(400).json({ error: "لا يوجد ما يُحدَّث" });

    const doc = await Question.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ error: "السؤال غير موجود" });
    res.json(doc);
  } catch (e) {
    if (isDup(e))
      return res.status(409).json({ error: "يوجد سؤال مطابق في نفس الفئة والمستوى" });
    next(e);
  }
});

// DELETE /api/questions/:id
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ error: "معرّف غير صالح" });
    const doc = await Question.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: "السؤال غير موجود" });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
