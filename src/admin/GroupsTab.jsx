import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function GroupsTab({ cats, groups, say, reload }) {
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
  useEffect(() => setD({ name: g.name, icon: g.icon }), [g.name, g.icon]);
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
