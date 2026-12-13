// AI question drafts. Nothing is saved: the admin reviews them in the import tab.
import { Router } from "express";
import { requireAdmin } from "../middleware/admin.js";
import { limit } from "../middleware/rateLimit.js";
import { clean } from "../lib/util.js";

const router = Router();

router.post("/", requireAdmin, limit(5), async (req, res, next) => {
  try {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return res.status(400).json({ error: "أضف ANTHROPIC_API_KEY في server/.env" });
    const topic = clean(req.body?.topic).slice(0, 60);
    if (!topic) return res.status(400).json({ error: "اكتب اسم الفئة" });
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 4000,
        messages: [{ role: "user", content: `اكتب 9 أسئلة مسابقات بالعربية عن «${topic}»: 3 سهلة (200) و3 متوسطة (400) و3 صعبة (600). أعد مصفوفة JSON فقط، كل عنصر {"points":200,"q":"","a":""}.` }],
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!r.ok) return res.status(502).json({ error: `فشل طلب الذكاء الاصطناعي (${r.status})` });
    const out = (await r.json()).content.map((c) => c.text || "").join("");
    const rows = JSON.parse(out.slice(out.indexOf("["), out.lastIndexOf("]") + 1));
    res.json(rows.map(({ points, q, a }) => ({ category: topic, points, q, a })));
  } catch (e) {
    next(e);
  }
});

export default router;
