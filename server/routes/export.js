import { Router } from "express";
import Category from "../models/Category.js";
import Group from "../models/Group.js";
import Question, { LEVELS } from "../models/Question.js";
import { requireAdmin } from "../middleware/admin.js";

// GET /api/export?format=js|txt|json   (admin)
//   js   -> same layout as the old src/data/questions.js  (export const QUESTIONS = { ... })
//   txt  -> human readable list, grouped by category and level
//   json -> full backup with category/group info
const router = Router();
const js = (s) => JSON.stringify(s);
const ident = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : js(k)); // quote keys that aren't valid identifiers
const oneLine = (s) => String(s ?? "").replace(/[\r\n\u2028\u2029]+/g, " ");

async function load() {
  const [cats, groups, questions] = await Promise.all([
    Category.find().sort({ order: 1, _id: 1 }).lean(),
    Group.find().sort({ order: 1, _id: 1 }).lean(),
    Question.find().sort({ _id: 1 }).lean(), // insertion order = the order they were seeded/added
  ]);
  const by = new Map(cats.map((c) => [c.key, { 200: [], 400: [], 600: [] }]));
  let total = 0;
  for (const q of questions) {
    const lvl = by.get(q.categoryKey)?.[q.points];
    if (lvl) {
      lvl.push(q);
      total++;
    }
  }
  return { cats, groups, by, total, groupName: new Map(groups.map((g) => [g.key, `${g.icon} ${g.name}`])) };
}

const row = (q) => `[${[q.q, q.a, q.img].filter((x) => x).map(js).join(", ")}]`;

function toJs({ cats, by, total }) {
  const out = [
    "// الصيغة: [ 'السؤال', 'الإجابة' ] أو [ 'السؤال', 'الإجابة', 'رمز العلم' ]",
    `// تم التصدير من قاعدة البيانات في ${new Date().toISOString()} — ${total} سؤال`,
    "export const QUESTIONS = {",
  ];
  for (const c of cats) {
    out.push("", `  // ${oneLine(c.icon)} ${oneLine(c.name)}`, `  ${ident(c.key)}: {`);
    for (const p of LEVELS) {
      out.push(`    ${p}: [`);
      for (const q of by.get(c.key)[p]) out.push(`      ${row(q)},`);
      out.push("    ],");
    }
    out.push("  },");
  }
  out.push("};", "");
  return out.join("\n");
}

function toTxt({ cats, by, total, groupName }) {
  const line = "═".repeat(48);
  const out = [`تحدي الفرق — تصدير الأسئلة`, `${new Date().toISOString().slice(0, 10)} — ${cats.length} فئة، ${total} سؤال`, ""];
  for (const c of cats) {
    out.push(line, `${oneLine(c.icon)} ${oneLine(c.name)}   (${c.key})`);
    out.push(`المجموعة: ${groupName.get(c.groupKey) || "أخرى"}${c.mode === "secret" ? " — نمط سرّي (QR)" : ""}`, line);
    for (const p of LEVELS) {
      const list = by.get(c.key)[p];
      out.push("", `── ${p} نقطة (${list.length}) ──`);
      list.forEach((q, i) => {
        out.push(`${String(i + 1).padStart(3)}. ${oneLine(q.q)}`);
        out.push(`     ← ${oneLine(q.a)}${q.img ? `   [علم: ${q.img}]` : ""}`);
      });
    }
    out.push("");
  }
  return out.join("\n");
}

function toJson({ cats, groups, by }) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      groups: groups.map((g) => ({ key: g.key, name: g.name, icon: g.icon })),
      categories: cats.map((c) => ({
        key: c.key,
        name: c.name,
        icon: c.icon,
        groupKey: c.groupKey ?? null,
        mode: c.mode || "normal",
        questions: Object.fromEntries(
          LEVELS.map((p) => [p, by.get(c.key)[p].map((q) => ({ q: q.q, a: q.a, ...(q.img && { img: q.img }) }))]),
        ),
      })),
    },
    null,
    2,
  );
}

const FORMATS = {
  js: { make: toJs, type: "text/plain; charset=utf-8", ext: "js" },
  txt: { make: toTxt, type: "text/plain; charset=utf-8", ext: "txt" },
  json: { make: toJson, type: "application/json; charset=utf-8", ext: "json" },
};

router.get("/", requireAdmin, async (req, res, next) => {
  try {
    const f = FORMATS[String(req.query.format || "js")];
    if (!f) return res.status(400).json({ error: "الصيغة يجب أن تكون js أو txt أو json" });
    const body = f.make(await load());
    res.set({
      "Content-Type": f.type,
      "Content-Disposition": `attachment; filename="questions-${new Date().toISOString().slice(0, 10)}.${f.ext}"`,
      "Cache-Control": "no-store",
    });
    res.send(body);
  } catch (e) {
    next(e);
  }
});

export default router;
