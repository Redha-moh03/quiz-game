import { useState } from "react";
import * as api from "./api.js";
import "./addquestion.css";

const LEVELS = [
  { points: 200, label: "200 (سهل)" },
  { points: 400, label: "400 (متوسط)" },
  { points: 600, label: "600 (صعب)" },
];

export default function AddQuestion({
  categories,
  adminKeyRequired,
  onClose,
  onChanged,
}) {
  const [mode, setMode] = useState("existing"); // "existing" | "new"
  const [catId, setCatId] = useState(categories[0]?.id || "");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [points, setPoints] = useState(200);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [img, setImg] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }

  const cat = categories.find((c) => c.id === catId);
  const isFlags = mode === "existing" && catId === "flags";
  const canSend =
    !busy &&
    q.trim() &&
    a.trim() &&
    (mode === "new" ? name.trim() : catId);

  const submit = async (e) => {
    e.preventDefault();
    if (!canSend) return;
    setBusy(true);
    setMsg(null);
    let id = catId;
    let created = false;
    try {
      if (mode === "new") {
        const c = await api.createCategory({ name, icon }, adminKey);
        id = c.id;
        created = true;
        // from now on we are adding to an existing category (the one we just made)
        setCatId(id);
        setMode("existing");
      }
      await api.addQuestion(
        { categoryId: id, points, q, a, img: isFlags ? img : undefined },
        adminKey,
      );
      setQ("");
      setA("");
      setImg("");
      await onChanged(); // refresh categories + counts first
      setMsg({
        ok: true,
        text: created
          ? "تم إنشاء الفئة وإضافة السؤال ✅ — يمكنك إضافة سؤال آخر"
          : "تمت إضافة السؤال ✅",
      });
    } catch (err) {
      if (created) await onChanged(); // the new (still empty) category must show up
      setMsg({
        ok: false,
        text: created
          ? `تم إنشاء الفئة لكن فشلت إضافة السؤال: ${err.message}`
          : err.message,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal addq">
      <div className="card">
        <h2>➕ إضافة سؤال</h2>

        <div className="tabs">
          <button
            type="button"
            className={"btn" + (mode === "existing" ? "" : " alt")}
            onClick={() => setMode("existing")}
          >
            فئة موجودة
          </button>
          <button
            type="button"
            className={"btn" + (mode === "new" ? "" : " alt")}
            onClick={() => setMode("new")}
          >
            فئة جديدة
          </button>
        </div>

        <form onSubmit={submit}>
          {mode === "existing" ? (
            <label>
              الفئة
              <select value={catId} onChange={(e) => setCatId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
              {cat?.counts && (
                <span className="counts">
                  عدد الأسئلة الحالية — 200: {cat.counts[200]} · 400:{" "}
                  {cat.counts[400]} · 600: {cat.counts[600]}
                </span>
              )}
            </label>
          ) : (
            <>
              <label>
                اسم الفئة الجديدة
                <input
                  value={name}
                  maxLength={60}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أسئلة عن الطبخ"
                />
              </label>
              <label>
                أيقونة (إيموجي)
                <input
                  value={icon}
                  maxLength={8}
                  onChange={(e) => setIcon(e.target.value)}
                  placeholder="🍳"
                />
                <span className="small">
                  الفئة الجديدة تظهر ضمن مجموعة «أخرى» في صفحة الاختيار.
                </span>
              </label>
            </>
          )}

          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>المستوى</div>
            <div className="levels">
              {LEVELS.map((l) => (
                <button
                  type="button"
                  key={l.points}
                  className={"btn" + (points === l.points ? "" : " alt")}
                  onClick={() => setPoints(l.points)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <label>
            السؤال
            <textarea
              value={q}
              maxLength={600}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <label>
            الإجابة
            <input
              value={a}
              maxLength={300}
              onChange={(e) => setA(e.target.value)}
            />
          </label>

          {isFlags && (
            <label>
              رمز العلم (اختياري)
              <input
                dir="ltr"
                value={img}
                maxLength={20}
                onChange={(e) => setImg(e.target.value)}
                placeholder="sa"
              />
              <span className="small">
                يجب أن يكون الملف public/flags/&lt;الرمز&gt;.svg موجوداً.
              </span>
            </label>
          )}

          {adminKeyRequired && (
            <label>
              مفتاح الإدارة
              <input
                type="password"
                dir="ltr"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
              />
            </label>
          )}

          {msg && <p className={"msg " + (msg.ok ? "ok" : "err")}>{msg.text}</p>}

          <div className="row">
            <button className="btn" type="submit" disabled={!canSend}>
              {busy ? "جارٍ الحفظ..." : mode === "new" ? "إنشاء الفئة وإضافة السؤال" : "إضافة السؤال"}
            </button>
            <button className="btn alt" type="button" onClick={onClose}>
              إغلاق
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
