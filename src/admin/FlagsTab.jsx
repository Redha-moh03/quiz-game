import { useState } from "react";
import { api, flagUrl } from "../api.js";

export default function FlagsTab({ flags, say, reload }) {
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
