import { Router } from "express";
import express from "express";
import crypto from "node:crypto";
import Category, { MODES } from "../models/Category.js";
import Group from "../models/Group.js";
import Question from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";
import { clean, isDup } from "../lib/util.js";
import { normText } from "../lib/text.js";
import { planImport } from "../lib/importPlan.js";

const router = Router();
const MAX_ROWS = 5000;
const KEY = /^[a-z0-9_-]{1,40}$/i;
const iconOk = (icon) => [...new Intl.Segmenter().segment(icon)].length <= 4;

// POST /api/import
//   { items: [{ category, points, q, a, img? }], categories?: [{ key, name, icon, groupKey, mode }],
//     createMissing?: bool, dryRun?: bool }
// "category" can be a category key or its name. Questions that already exist (same category + same text,
// ignoring spacing / punctuation / diacritics) are skipped. With dryRun nothing is written.
router.post("/", requireAdmin, express.json({ limit: "6mb" }), async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : null;
    if (!items?.length) return res.status(400).json({ error: "لا توجد أسئلة للاستيراد" });
    if (items.length > MAX_ROWS) return res.status(400).json({ error: `الحد الأقصى ${MAX_ROWS} سؤال في المرة الواحدة` });
    const dryRun = Boolean(req.body.dryRun);
    const createMissing = Boolean(req.body.createMissing);
    const metas = Array.isArray(req.body.categories) ? req.body.categories : [];

    const cats = await Category.find({}, { key: 1, name: 1 }).lean();
    const byKey = new Map(cats.map((c) => [c.key, c.key]));
    const byName = new Map(cats.map((c) => [normText(c.name), c.key]));
    const lookup = (ref) => byKey.get(ref) ?? byName.get(normText(ref));

    const rows = await Question.find({}, { categoryKey: 1, q: 1 }).lean();
    const existing = rows.map((r) => `${r.categoryKey}|${normText(r.q)}`);
    const plan = planImport(items, { lookup, existing, createMissing });

    const created = new Map(); // normalised category ref -> new key
    if (dryRun) {
      for (const [ref] of plan.missing) created.set(ref, "");
    } else {
      for (const [ref, given] of plan.missing) {
        const meta = metas.find((m) => m && (m.key === given || normText(m.name) === ref));
        const key = meta?.key && KEY.test(meta.key) && !byKey.has(meta.key) ? meta.key : "custom_" + crypto.randomBytes(4).toString("hex");
        const icon = clean(meta?.icon);
        const groupKey = meta?.groupKey && (await Group.exists({ key: meta.groupKey })) ? meta.groupKey : null;
        await Category.create({
          key,
          name: (clean(meta?.name) || given).slice(0, 60),
          icon: icon && iconOk(icon) ? icon : "❓",
          groupKey,
          mode: MODES.includes(meta?.mode) ? meta.mode : "normal",
          source: "user",
        });
        byKey.set(key, key);
        created.set(ref, key);
      }
    }

    let added = 0;
    let raceDuplicates = 0;
    if (!dryRun) {
      for (let i = 0; i < plan.add.length; i += 50) {
        const results = await Promise.allSettled(
          plan.add.slice(i, i + 50).map((it) =>
            Question.create({
              categoryKey: it.categoryKey || created.get(it.categoryRef),
              points: it.points,
              q: it.q,
              a: it.a,
              ...(it.img && { img: it.img }),
              source: "user",
            }),
          ),
        );
        for (const r of results) {
          if (r.status === "fulfilled") added++;
          else if (isDup(r.reason)) raceDuplicates++;
          else throw r.reason;
        }
      }
    }

    res.json({
      dryRun,
      total: items.length,
      added: dryRun ? plan.add.length : added,
      duplicates: plan.duplicates.length + raceDuplicates,
      duplicateSamples: plan.duplicates.slice(0, 30),
      invalid: plan.invalid.length,
      invalidSamples: plan.invalid.slice(0, 30),
      createdCategories: [...plan.missing.values()],
    });
  } catch (e) {
    next(e);
  }
});

export default router;
