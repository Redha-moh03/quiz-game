import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { LEVELS } from "../constants.js";
import MediaField from "./MediaField.jsx";

const POINTS = LEVELS.map((l) => l.points);

export default function QuestionsTab({ cats, say, onChanged, focus }) {
  const [f, setF] = useState({ cat: "", points: "", search: focus?.search || "" });
  const [applied, setApplied] = useState(f);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState(() => new Set()); // ids ticked for a bulk action

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.adminQuestions({ ...applied, page }));
    } catch (e) {
      say(e.message, true);
    } finally {
      setLoading(false);
    }
  }, [applied, page, say]);
  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    await load();
    onChanged(); // category counters
  };
  const pickFilter = (patch) => {
    const n = { ...f, ...patch };
    setF(n);
    setApplied(n);
    setPage(1);
    setSel(new Set());
  };
  const submitSearch = (e) => {
    e.preventDefault();
    setApplied(f);
    setPage(1);
    setSel(new Set());
  };
  const goPage = (p) => {
    setPage(p);
    setSel(new Set());
  };
  const toggle = (id) =>
    setSel((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <>
      <AddQuestion cats={cats} defaultCat={f.cat} say={say} onAdded={refresh} />

      <h3>تعديل الأسئلة</h3>
      <form className="row filters" onSubmit={submitSearch}>
        <select value={f.cat} onChange={(e) => pickFilter({ cat: e.target.value })}>
          <option value="">كل الفئات</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name}
            </option>
          ))}
        </select>
        <select value={f.points} onChange={(e) => pickFilter({ points: e.target.value })}>
          <option value="">كل المستويات</option>
          {POINTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <input type="search" placeholder="بحث في السؤال/الإجابة…" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} />
        <button className="btn" type="submit">
          بحث
        </button>
      </form>

      <BulkBar
        count={sel.size}
        cats={cats}
        onSelectPage={() => setSel(new Set(data.items.map((r) => r._id)))}
        onClear={() => setSel(new Set())}
        say={say}
        run={async (body, done) => {
          try {
            const r = await api.bulkQuestions({ ids: [...sel], ...body });
            say(done(r));
            setSel(new Set());
            await refresh();
          } catch (e) {
            say(e.message, true);
          }
        }}
      />

      <p className="hint">
        {loading ? "…" : `${data.total} سؤال`} — صفحة {data.page || page} من {data.pages}
      </p>
      {data.items.map((r) => (
        <QuestionRow key={r._id} r={r} cats={cats} say={say} refresh={refresh} checked={sel.has(r._id)} onCheck={() => toggle(r._id)} />
      ))}
      {!loading && !data.items.length && <p className="hint">لا توجد أسئلة</p>}

      <div className="row">
        <button className="btn alt" disabled={page <= 1} onClick={() => goPage(page - 1)}>
          السابق
        </button>
        <button className="btn alt" disabled={page >= data.pages} onClick={() => goPage(page + 1)}>
          التالي
        </button>
      </div>
    </>
  );
}

// toolbar for the ticked questions: move to another level / category, or delete
function BulkBar({ count, cats, onSelectPage, onClear, run }) {
  const [points, setPoints] = useState("");
  const [cat, setCat] = useState("");
  if (!count)
    return (
      <p className="hint small">
        <button className="link" onClick={onSelectPage}>
          تحديد كل أسئلة هذه الصفحة
        </button>{" "}
        لتنفيذ إجراء جماعي (نقل / حذف)
      </p>
    );
  const move = () =>
    run({ action: "move", points, categoryKey: cat }, (r) => `تم نقل ${r.moved} سؤال${r.duplicates ? ` (تخطي ${r.duplicates} مكرر)` : ""} ✓`);
  const del = () => {
    if (window.confirm(`حذف ${count} سؤال نهائياً؟`)) run({ action: "delete" }, (r) => `تم حذف ${r.deleted} سؤال`);
  };
  return (
    <div className="row bulk">
      <b>{count} محدد</b>
      <select value={points} onChange={(e) => setPoints(e.target.value)}>
        <option value="">المستوى: بدون تغيير</option>
        {POINTS.map((p) => (
          <option key={p} value={p}>
            نقل إلى {p}
          </option>
        ))}
      </select>
      <select value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">الفئة: بدون تغيير</option>
        {cats.map((c) => (
          <option key={c.id} value={c.id}>
            نقل إلى {c.icon} {c.name}
          </option>
        ))}
      </select>
      <button className="btn sm" disabled={!points && !cat} onClick={move}>
        نقل
      </button>
      <button className="btn alt danger sm" onClick={del}>
        حذف المحدد
      </button>
      <button className="link" onClick={onClear}>
        إلغاء التحديد
      </button>
    </div>
  );
}

function AddQuestion({ cats, defaultCat, say, onAdded }) {
  const [d, setD] = useState({ categoryId: "", points: 200, q: "", a: "", img: "", media: "" });
  const cat = d.categoryId || defaultCat || cats[0]?.id || "";
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.addQuestion({ ...d, categoryId: cat, points: Number(d.points) });
      say("تمت إضافة السؤال ✓");
      setD({ ...d, categoryId: cat, q: "", a: "", img: "", media: "" });
      onAdded();
    } catch (err) {
      say(err.message, true);
    }
  };

  return (
    <details className="addbox">
      <summary>➕ إضافة سؤال جديد</summary>
      <form className="arow" onSubmit={submit}>
        <textarea rows={2} maxLength={600} placeholder="السؤال" value={d.q} onChange={set("q")} />
        <input maxLength={300} placeholder="الإجابة" value={d.a} onChange={set("a")} />
        <div className="arow-side">
          <select value={cat} onChange={set("categoryId")}>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
          <select value={d.points} onChange={set("points")}>
            {POINTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input list="flag-codes" placeholder="رمز العلم (اختياري)" value={d.img} onChange={set("img")} />
          <MediaField value={d.media} onChange={(media) => setD({ ...d, media })} say={say} />
          <button className="btn" type="submit">
            إضافة
          </button>
        </div>
      </form>
    </details>
  );
}

const fields = (r) => ({ q: r.q, a: r.a, points: r.points, categoryKey: r.categoryKey, img: r.img || "", media: r.media || "" });

function QuestionRow({ r, cats, say, refresh, checked, onCheck }) {
  const init = fields(r);
  const [d, setD] = useState(init);
  useEffect(() => setD(fields(r)), [JSON.stringify(fields(r))]);

  const dirty = Object.keys(init).some((k) => d[k] !== init[k]);
  const set = (k) => (e) => setD({ ...d, [k]: k === "points" ? Number(e.target.value) : e.target.value });
  const asked = r.asked || 0;

  const save = async () => {
    try {
      await api.updateQuestion(r._id, d);
      say("تم الحفظ ✓");
      await refresh();
    } catch (e) {
      say(e.message, true);
    }
  };
  const del = async () => {
    if (!window.confirm("حذف هذا السؤال نهائياً؟")) return;
    try {
      await api.deleteQuestion(r._id);
      say("تم الحذف");
      await refresh();
    } catch (e) {
      say(e.message, true);
    }
  };

  return (
    <div className={"arow qrow" + (dirty ? " dirty" : "")}>
      <input type="checkbox" className="pick" checked={checked} onChange={onCheck} aria-label="تحديد" />
      <div className="qtext">
        <textarea rows={2} maxLength={600} value={d.q} onChange={set("q")} />
        {asked > 0 && (
          <small className="hint" title="نسبة الإجابات الصحيحة في الألعاب السابقة">
            لُعب {asked} مرة · صحيح {Math.round(((r.correct || 0) / asked) * 100)}%
          </small>
        )}
      </div>
      <input maxLength={300} value={d.a} onChange={set("a")} />
      <div className="arow-side">
        <select value={d.points} onChange={set("points")} title="المستوى">
          {POINTS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select value={d.categoryKey} onChange={set("categoryKey")} title="الفئة">
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name}
            </option>
          ))}
        </select>
        <input list="flag-codes" placeholder="علم" value={d.img} onChange={set("img")} />
        <MediaField value={d.media} onChange={(media) => setD({ ...d, media })} say={say} />
        <button className="btn" disabled={!dirty} onClick={save}>
          حفظ
        </button>
        <button className="btn alt danger" onClick={del}>
          حذف
        </button>
      </div>
    </div>
  );
}
