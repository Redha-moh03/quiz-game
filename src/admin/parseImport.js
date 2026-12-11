// Reads the files the admin import accepts and turns them into
// { items: [{ row, category, points, q, a, img }], categories: [meta] }.
// Accepted: the JSON made by "export", a JSON list of rows, or CSV (category, points, q, a, img).

const COLS = {
  category: ["category", "cat", "categoryid", "categorykey", "الفئة", "فئة"],
  points: ["points", "level", "المستوى", "النقاط", "نقاط"],
  q: ["q", "question", "السؤال", "سؤال"],
  a: ["a", "answer", "الإجابة", "الاجابة", "إجابة"],
  img: ["img", "flag", "العلم", "علم"],
};

// minimal CSV parser: quotes, "" escapes, comma / semicolon / tab, CRLF
export function parseCsv(text) {
  const t = text.replace(/^\uFEFF/, "");
  const first = t.split(/\r?\n/, 1)[0] || "";
  const delim = [",", ";", "\t"].map((d) => [d, first.split(d).length]).sort((x, y) => y[1] - x[1])[0][0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"') {
        if (t[i + 1] === '"') (cell += '"'), i++;
        else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) (row.push(cell), (cell = ""));
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) (row.push(cell), rows.push(row));
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function fromCsv(text) {
  const rows = parseCsv(text);
  const head = rows[0].map((c) => c.trim().toLowerCase());
  const idx = {};
  for (const [field, names] of Object.entries(COLS)) idx[field] = head.findIndex((h) => names.includes(h));
  const hasHeader = idx.category >= 0 && idx.q >= 0;
  if (!hasHeader) Object.assign(idx, { category: 0, points: 1, q: 2, a: 3, img: 4 });
  const body = hasHeader ? rows.slice(1) : rows;
  const offset = hasHeader ? 2 : 1; // row numbers match the spreadsheet
  return {
    categories: [],
    items: body.map((r, i) => ({
      row: i + offset,
      category: r[idx.category] ?? "",
      points: r[idx.points] ?? "",
      q: r[idx.q] ?? "",
      a: r[idx.a] ?? "",
      img: idx.img >= 0 ? (r[idx.img] ?? "") : "",
    })),
  };
}

function fromJson(data) {
  if (Array.isArray(data)) return { categories: [], items: data.map(rowOf) };
  if (Array.isArray(data?.items)) return { categories: data.categories || [], items: data.items.map(rowOf) };
  if (Array.isArray(data?.categories)) {
    // the layout produced by the "export JSON" button
    const items = [];
    for (const c of data.categories)
      for (const [points, list] of Object.entries(c.questions || {}))
        for (const x of list || []) items.push({ row: items.length + 1, category: c.key || c.name, points, q: x.q, a: x.a, img: x.img });
    return { categories: data.categories.map(({ key, name, icon, groupKey, mode }) => ({ key, name, icon, groupKey, mode })), items };
  }
  throw new Error("صيغة JSON غير معروفة");
}

const rowOf = (x, i) => ({
  row: i + 1,
  category: x?.category ?? x?.categoryKey ?? x?.categoryId ?? "",
  points: x?.points ?? x?.level ?? "",
  q: x?.q ?? x?.question ?? "",
  a: x?.a ?? x?.answer ?? "",
  img: x?.img ?? "",
});

export function parseImportText(text) {
  const t = String(text || "").trim();
  if (!t) throw new Error("الملف فارغ");
  if (t[0] === "{" || t[0] === "[") {
    let data;
    try {
      data = JSON.parse(t);
    } catch {
      throw new Error("ملف JSON غير صالح");
    }
    return fromJson(data);
  }
  return fromCsv(t);
}

export const CSV_TEMPLATE = "\uFEFFcategory,points,question,answer,img\nمعلومات عامة,200,ما عاصمة البحرين؟,المنامة,\nمعلومات عامة,400,كم عدد أيام السنة الكبيسة؟,366,\n";
