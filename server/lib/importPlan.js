import { LEVELS } from "./levels.js";
import { normText, FLAG_CODE_RX } from "./text.js";

const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

// validates one raw row -> { item, error }
export function normalizeItem(raw) {
  const item = { category: str(raw?.category), points: Number(raw?.points), q: str(raw?.q), a: str(raw?.a), img: str(raw?.img) };
  let error = "";
  if (!item.category) error = "الفئة مفقودة";
  else if (!LEVELS.includes(item.points)) error = "المستوى يجب أن يكون 200 أو 400 أو 600";
  else if (!item.q || !item.a) error = "السؤال والإجابة مطلوبان";
  else if (item.q.length > 600) error = "السؤال طويل (الحد 600)";
  else if (item.a.length > 300) error = "الإجابة طويلة (الحد 300)";
  else if (item.img && !FLAG_CODE_RX.test(item.img)) error = "رمز العلم غير صالح";
  return { item, error };
}

// Decides what to do with every row (pure: no database access).
//   lookup(ref)  -> category key or undefined
//   existing     -> ["<categoryKey>|<normalised question>", ...] already in the database
export function planImport(rawItems, { lookup, existing = [], createMissing = false }) {
  const seen = new Set(existing);
  const plan = { add: [], duplicates: [], invalid: [], missing: new Map() };
  rawItems.forEach((raw, i) => {
    const row = Number.isInteger(raw?.row) ? raw.row : i + 1;
    const { item, error } = normalizeItem(raw);
    if (error) return void plan.invalid.push({ row, error });
    const key = lookup(item.category) ?? null;
    if (!key && !createMissing) return void plan.invalid.push({ row, error: `الفئة «${item.category}» غير موجودة` });
    const ref = normText(item.category);
    if (!key && !plan.missing.has(ref)) plan.missing.set(ref, item.category);
    const dupKey = `${key ?? "new:" + ref}|${normText(item.q)}|${item.img.toLowerCase()}`;
    if (seen.has(dupKey)) return void plan.duplicates.push({ row, q: item.q });
    seen.add(dupKey);
    plan.add.push({ row, categoryKey: key, categoryRef: ref, points: item.points, q: item.q, a: item.a, img: item.img });
  });
  return plan;
}
