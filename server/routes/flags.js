import { Router } from "express";
import express from "express";
import Flag, { FLAG_CODE } from "../models/Flag.js";
import { requireAdmin } from "../middleware/admin.js";

const router = Router();

// GET /api/flags -> ["ae","bh",...]
router.get("/", async (_req, res, next) => {
  try {
    const rows = await Flag.find({}, { code: 1, _id: 0 }).sort({ code: 1 }).lean();
    res.json(rows.map((r) => r.code));
  } catch (e) {
    next(e);
  }
});

// GET /api/flags/sa.svg -> the image (used as <img src="/api/flags/sa.svg">)
router.get("/:code.svg", async (req, res, next) => {
  try {
    const code = String(req.params.code).toLowerCase();
    const flag = FLAG_CODE.test(code) && (await Flag.findOne({ code }, { svg: 1 }).lean());
    if (!flag) return res.status(404).type("text/plain").send("not found");
    res.set({
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      // if someone opens the URL directly, nothing inside the SVG may run
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });
    res.send(flag.svg);
  } catch (e) {
    next(e);
  }
});

// PUT /api/flags/xx { svg } -> add or replace a flag
router.put("/:code", requireAdmin, express.json({ limit: "1.5mb" }), async (req, res, next) => {
  try {
    const code = String(req.params.code).toLowerCase();
    const svg = typeof req.body?.svg === "string" ? req.body.svg.trim() : "";
    if (!FLAG_CODE.test(code)) return res.status(400).json({ error: "رمز العلم غير صالح (حروف/أرقام لاتينية فقط)" });
    if (!/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(svg))
      return res.status(400).json({ error: "الملف ليس SVG صالحاً" });
    if (svg.length > 1_000_000) return res.status(400).json({ error: "الملف كبير (الحد 1MB)" });
    if (/<script|javascript:|\son\w+\s*=|<foreignObject/i.test(svg))
      return res.status(400).json({ error: "الـ SVG يحتوي على عناصر غير مسموحة" });
    await Flag.updateOne({ code }, { $set: { svg } }, { upsert: true });
    res.json({ ok: true, code });
  } catch (e) {
    next(e);
  }
});

router.delete("/:code", requireAdmin, async (req, res, next) => {
  try {
    const r = await Flag.deleteOne({ code: String(req.params.code).toLowerCase() });
    if (!r.deletedCount) return res.status(404).json({ error: "العلم غير موجود" });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
