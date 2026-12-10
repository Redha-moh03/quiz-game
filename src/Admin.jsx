import { useCallback, useEffect, useRef, useState } from "react";
import { api, flagUrl, getAdminKey, setAdminKey } from "./api.js";
import { LEVELS } from "./constants.js";

const POINTS = LEVELS.map((l) => l.points);
const MODE_LABEL = { normal: "عادي", secret: "سرّي (QR)" };
const EXPORTS = [
  ["js", "questions.js (نفس صيغة الملف القديم)"],
  ["txt", "ملف نصي مقروء (.txt)"],
  ["json", "JSON (نسخة كاملة)"],
];

export default function Admin() {
  const [auth, setAuth] = useState("checking"); // checking | need-key | ok | error
  const [keyInput, setKeyInput] = useState("");
  const [tab, setTab] = useState("questions");
  const [cats, setCats] = useState([]);
  const [groups, setGroups] = useState([]);
  const [flags, setFlags] = useState([]);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const say = useCallback((text, bad = false) => {
    setToast({ text, bad });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const reload = useCallback(async () => {
    const [c, g, f] = await Promise.all([api.categories(), api.groups(), api.flags()]);
    setCats(c);
    setGroups(g);
    setFlags(f);
  }, []);

  const check = useCallback(async () => {
    try {
      await api.adminCheck();
      await reload();
      setAuth("ok");
    } catch (e) {
      if (e.status === 401) {
        setAuth("need-key");
        if (getAdminKey()) say("المفتاح غير صحيح", true);
      } else {
        setAuth("error");
        say(e.message, true);
      }
    }
  }, [reload, say]);

  useEffect(() => {
    check();
  }, [check]);

  const submitKey = (e) => {
    e.preventDefault();
    setAdminKey(keyInput.trim());
    setAuth("checking");
    check();
  };

  const header = (
    <>
      <h1>⚙️ إدارة اللعبة</h1>
      <p className="hint">
        <a href="#/">← العودة للعبة</a>
      </p>
    </>
  );

  if (auth === "checking")
    return (
      <div className="wrap center admin">
        {header}
        <p className="hint">جاري التحقق…</p>
      </div>
    );

  if (auth === "need-key" || auth === "error")
    return (
      <div className="wrap center admin">
        {header}
        {auth === "need-key" ? (
          <form className="row" onSubmit={submitKey}>
            <input
              type="password"
              placeholder="مفتاح الإدارة (ADMIN_KEY)"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              autoFocus
            />
            <button className="btn" type="submit">
              دخول
            </button>
          </form>
        ) : (
          <button className="btn" onClick={() => { setAuth("checking"); check(); }}>
            إعادة المحاولة
          </button>
        )}
        {toast && <div className={"toast" + (toast.bad ? " bad" : "")}>{toast.text}</div>}
      </div>
    );

  const download = async (format) => {
    try {
      const blob = await api.exportFile(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `questions-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say("تم تنزيل الملف ✓");
    } catch (e) {
      say(e.message, true);
    }
  };

  const tabs = [
    ["questions", "الأسئلة"],
    ["categories", "الفئات"],
    ["groups", "المجموعات"],
    ["flags", "الأعلام"],
  ];

  return (
    <div className="wrap admin">
      {header}
      <div className="tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={"btn" + (tab === id ? "" : " alt")} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
        {getAdminKey() && (
          <button
            className="btn alt"
            onClick={() => {
              setAdminKey("");
              setAuth("need-key");
            }}
          >
            خروج
          </button>
        )}
      </div>

      <div className="row export">
        <span>⬇️ تصدير كل الأسئلة:</span>
        {EXPORTS.map(([f, label]) => (
          <button key={f} className="btn alt sm" onClick={() => download(f)}>
            {label}
          </button>
        ))}
      </div>

      <datalist id="flag-codes">
        {flags.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>

      {tab === "questions" && <QuestionsTab cats={cats} say={say} onChanged={reload} />}
      {tab === "categories" && <CategoriesTab cats={cats} groups={groups} say={say} reload={reload} />}
      {tab === "groups" && <GroupsTab cats={cats} groups={groups} say={say} reload={reload} />}
      {tab === "flags" && <FlagsTab flags={flags} say={say} reload={reload} />}

      {toast && <div className={"toast" + (toast.bad ? " bad" : "")}>{toast.text}</div>}
    </div>
  );
}

/* ------------------------------ Questions ------------------------------ */

function QuestionsTab({ cats, say, onChanged }) {
  const [f, setF] = useState({ cat: "", points: "", search: "" });
  const [applied, setApplied] = useState(f);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(false);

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
  };
  const submitSearch = (e) => {
    e.preventDefault();
    setApplied(f);
    setPage(1);
  };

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
        <input
          type="search"
          placeholder="بحث في السؤال/الإجابة…"
          value={f.search}
          onChange={(e) => setF({ ...f, search: e.target.value })}
        />
        <button className="btn" type="submit">
          بحث
        </button>
      </form>

      <p className="hint">
        {loading ? "…" : `${data.total} سؤال`} — صفحة {data.page || page} من {data.pages}
      </p>
      {data.items.map((r) => (
        <QuestionRow key={r._id} r={r} cats={cats} say={say} refresh={refresh} />
      ))}
      {!loading && !data.items.length && <p className="hint">لا توجد أسئلة</p>}

      <div className="row">
        <button className="btn alt" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          السابق
        </button>
        <button className="btn alt" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
          التالي
        </button>
      </div>
    </>
  );
}

function AddQuestion({ cats, defaultCat, say, onAdded }) {
  const [d, setD] = useState({ categoryId: "", points: 200, q: "", a: "", img: "" });
  const cat = d.categoryId || defaultCat || cats[0]?.id || "";
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.addQuestion({ ...d, categoryId: cat, points: Number(d.points) });
      say("تمت إضافة السؤال ✓");
      setD({ ...d, categoryId: cat, q: "", a: "", img: "" });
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
          <button className="btn" type="submit">
            إضافة
          </button>
        </div>
      </form>
    </details>
  );
}

function QuestionRow({ r, cats, say, refresh }) {
  const init = { q: r.q, a: r.a, points: r.points, categoryKey: r.categoryKey, img: r.img || "" };
  const [d, setD] = useState(init);
  useEffect(() => {
    setD({ q: r.q, a: r.a, points: r.points, categoryKey: r.categoryKey, img: r.img || "" });
  }, [r]);

  const dirty = Object.keys(init).some((k) => d[k] !== init[k]);
  const set = (k) => (e) => setD({ ...d, [k]: k === "points" ? Number(e.target.value) : e.target.value });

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
    <div className={"arow" + (dirty ? " dirty" : "")}>
      <textarea rows={2} maxLength={600} value={d.q} onChange={set("q")} />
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

/* ------------------------------ Categories ------------------------------ */

function CategoriesTab({ cats, groups, say, reload }) {
  const [d, setD] = useState({ name: "", icon: "", groupKey: "", mode: "normal" });
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.addCategory({ ...d, groupKey: d.groupKey || null });
      say("تمت إضافة الفئة ✓");
      setD({ name: "", icon: "", groupKey: d.groupKey, mode: "normal" });
      await reload();
    } catch (err) {
      say(err.message, true);
    }
  };

  return (
    <>
      <details className="addbox">
        <summary>➕ إضافة فئة جديدة</summary>
        <form className="row" onSubmit={add}>
          <input className="icon" maxLength={8} placeholder="🙂" value={d.icon} onChange={set("icon")} />
          <input placeholder="اسم الفئة" maxLength={60} value={d.name} onChange={set("name")} />
          <GroupSelect groups={groups} value={d.groupKey} onChange={set("groupKey")} />
          <ModeSelect value={d.mode} onChange={set("mode")} />
          <button className="btn" type="submit">
            إضافة
          </button>
        </form>
      </details>

      <h3>تعديل الفئات ({cats.length})</h3>
      <p className="hint">
        غيّر المجموعة من القائمة ثم احفظ. نمط «سرّي» = الكلمة تظهر على جوال اللاعب فقط (للفئة أي / لا).
      </p>
      {cats.map((c) => (
        <CategoryRow key={c.id} c={c} groups={groups} say={say} reload={reload} />
      ))}
    </>
  );
}

function GroupSelect({ groups, value, onChange }) {
  return (
    <select value={value || ""} onChange={onChange} title="المجموعة">
      <option value="">📦 أخرى (بدون مجموعة)</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.icon} {g.name}
        </option>
      ))}
    </select>
  );
}

function ModeSelect({ value, onChange }) {
  return (
    <select value={value} onChange={onChange} title="النمط">
      {Object.entries(MODE_LABEL).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

function CategoryRow({ c, groups, say, reload }) {
  const init = { name: c.name, icon: c.icon, groupKey: c.groupKey || "", mode: c.mode };
  const [d, setD] = useState(init);
  useEffect(() => {
    setD({ name: c.name, icon: c.icon, groupKey: c.groupKey || "", mode: c.mode });
  }, [c]);
  const dirty = Object.keys(init).some((k) => d[k] !== init[k]);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  const save = async () => {
    try {
      await api.updateCategory(c.id, { ...d, groupKey: d.groupKey || null });
      say("تم الحفظ ✓");
      await reload();
    } catch (e) {
      say(e.message, true);
    }
  };
  const del = async () => {
    if (!window.confirm(`حذف الفئة «${c.name}»؟`)) return;
    try {
      await api.deleteCategory(c.id);
    } catch (e) {
      if (e.status === 409) {
        if (!window.confirm(`${e.message}. سيتم حذف الفئة وكل أسئلتها نهائياً. متأكد؟`)) return;
        try {
          await api.deleteCategory(c.id, true);
        } catch (e2) {
          return say(e2.message, true);
        }
      } else return say(e.message, true);
    }
    say("تم الحذف");
    await reload();
  };

  return (
    <div className={"arow cat-row" + (dirty ? " dirty" : "")}>
      <div className="arow-side">
        <input className="icon" maxLength={8} value={d.icon} onChange={set("icon")} />
        <input value={d.name} maxLength={60} onChange={set("name")} />
      </div>
      <div className="arow-side">
        <GroupSelect groups={groups} value={d.groupKey} onChange={set("groupKey")} />
        <ModeSelect value={d.mode} onChange={set("mode")} />
        <span className="hint small">
          {c.counts[200]} · {c.counts[400]} · {c.counts[600]}
        </span>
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

/* ------------------------------- Groups -------------------------------- */

function GroupsTab({ cats, groups, say, reload }) {
  const [d, setD] = useState({ name: "", icon: "" });
  const add = async (e) => {
    e.preventDefault();
    try {
      await api.addGroup(d);
      say("تمت إضافة المجموعة ✓");
      setD({ name: "", icon: "" });
      await reload();
    } catch (err) {
      say(err.message, true);
    }
  };
  return (
    <>
      <form className="row" onSubmit={add}>
        <input className="icon" maxLength={8} placeholder="📦" value={d.icon} onChange={(e) => setD({ ...d, icon: e.target.value })} />
        <input placeholder="اسم المجموعة" maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        <button className="btn" type="submit">
          ➕ إضافة مجموعة
        </button>
      </form>
      {groups.map((g) => (
        <GroupRow key={g.id} g={g} n={cats.filter((c) => c.groupKey === g.id).length} say={say} reload={reload} />
      ))}
    </>
  );
}

function GroupRow({ g, n, say, reload }) {
  const [d, setD] = useState({ name: g.name, icon: g.icon });
  useEffect(() => setD({ name: g.name, icon: g.icon }), [g]);
  const dirty = d.name !== g.name || d.icon !== g.icon;

  const save = async () => {
    try {
      await api.updateGroup(g.id, d);
      say("تم الحفظ ✓");
      await reload();
    } catch (e) {
      say(e.message, true);
    }
  };
  const del = async () => {
    if (!window.confirm(`حذف المجموعة «${g.name}»؟ فئاتها (${n}) ستنتقل إلى «أخرى».`)) return;
    try {
      await api.deleteGroup(g.id);
      say("تم الحذف");
      await reload();
    } catch (e) {
      say(e.message, true);
    }
  };

  return (
    <div className={"arow cat-row" + (dirty ? " dirty" : "")}>
      <div className="arow-side">
        <input className="icon" maxLength={8} value={d.icon} onChange={(e) => setD({ ...d, icon: e.target.value })} />
        <input value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </div>
      <div className="arow-side">
        <span className="hint small">{n} فئة</span>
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

/* -------------------------------- Flags -------------------------------- */

function FlagsTab({ flags, say, reload }) {
  const [code, setCode] = useState("");
  const [stamp, setStamp] = useState(0); // busts the browser cache after a replace

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const c = (code.trim() || file.name.replace(/\.svg$/i, "")).toLowerCase();
    try {
      await api.putFlag(c, await file.text());
      say(`تم حفظ العلم ${c} ✓`);
      setCode("");
      setStamp(Date.now());
      await reload();
    } catch (err) {
      say(err.message, true);
    }
  };
  const del = async (c) => {
    if (!window.confirm(`حذف العلم ${c}؟`)) return;
    try {
      await api.deleteFlag(c);
      await reload();
    } catch (e) {
      say(e.message, true);
    }
  };

  return (
    <>
      <div className="row">
        <input placeholder="رمز العلم (مثل sa) — اتركه فارغاً لاستخدام اسم الملف" value={code} onChange={(e) => setCode(e.target.value)} />
        <label className="btn">
          ⬆️ رفع ملف SVG
          <input type="file" accept=".svg,image/svg+xml" hidden onChange={upload} />
        </label>
      </div>
      <p className="hint">{flags.length} علم. اكتب الرمز في خانة «علم» عند السؤال ليظهر مع السؤال.</p>
      <div className="flaggrid">
        {flags.map((f) => (
          <div key={f} className="flagcell">
            <img src={`${flagUrl(f)}?v=${stamp}`} alt={f} loading="lazy" />
            <span>{f}</span>
            <button className="link" onClick={() => del(f)}>
              حذف
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
