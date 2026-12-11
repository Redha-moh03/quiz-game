import { Router } from "express";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Question from "../models/Question.js";
import Reveal from "../models/Reveal.js";
import { limit } from "../middleware/rateLimit.js";

// "Secret word" flow (yes/no category):
//   1. host opens the question      -> POST /api/reveal {questionId}  -> { token }   (QR = <site>/#/w/<token>)
//   2. host polls                   -> GET  /api/reveal/:token/status -> { viewed }
//   3. player's phone taps "show"   -> GET  /api/reveal/:token        -> { word }    (marks it viewed => timer starts)
//   4. host presses "show answer"   -> GET  /api/reveal/:token/answer -> { q, a }
const router = Router();
const TOKEN = /^[a-f0-9]{24}$/;

router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post("/", limit(60), async (req, res, next) => {
  try {
    const id = String(req.body?.questionId || "");
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "معرّف السؤال غير صالح" });
    const question = await Question.findById(id, { categoryKey: 1 }).lean();
    if (!question) return res.status(404).json({ error: "السؤال غير موجود" });
    const cat = await Category.findOne({ key: question.categoryKey }, { mode: 1 }).lean();
    if (cat?.mode !== "secret")
      return res.status(400).json({ error: "هذه الفئة لا تستخدم الكشف عبر الهاتف" });

    const token = crypto.randomBytes(12).toString("hex");
    await Reveal.create({ token, questionId: question._id });
    res.status(201).json({ token });
  } catch (e) {
    next(e);
  }
});

const find = async (req, res) => {
  const token = String(req.params.token);
  const r = TOKEN.test(token) && (await Reveal.findOne({ token }).lean());
  if (!r) {
    res.status(404).json({ error: "الرابط منتهي أو غير صالح" });
    return null;
  }
  return r;
};

router.get("/:token/status", limit(300), async (req, res, next) => {
  try {
    const r = await find(req, res);
    if (r) res.json({ viewed: Boolean(r.viewedAt) });
  } catch (e) {
    next(e);
  }
});

router.get("/:token/answer", limit(120), async (req, res, next) => {
  try {
    const r = await find(req, res);
    if (!r) return;
    const q = await Question.findById(r.questionId).lean();
    if (!q) return res.status(404).json({ error: "السؤال غير موجود" });
    res.json({ q: q.q, a: q.a, ...(q.img && { img: q.img }), ...(q.media && { media: q.media }) });
  } catch (e) {
    next(e);
  }
});

router.get("/:token", limit(120), async (req, res, next) => {
  try {
    const r = await find(req, res);
    if (!r) return;
    const q = await Question.findById(r.questionId, { q: 1 }).lean();
    if (!q) return res.status(404).json({ error: "السؤال غير موجود" });
    // remember the FIRST view only (filter matches null or missing)
    await Reveal.updateOne({ token: r.token, viewedAt: null }, { $set: { viewedAt: new Date() } });
    res.json({ word: q.q });
  } catch (e) {
    next(e);
  }
});

export default router;
