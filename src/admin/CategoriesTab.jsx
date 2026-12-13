import { useEffect, useState } from "react";
import { api } from "../api.js";

const MODE_LABEL = { normal: "عادي", secret: "سرّي (QR)" };

export default function CategoriesTab({ cats, groups, say, reload }) {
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
  }, [c.name, c.icon, c.groupKey, c.mode]);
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
