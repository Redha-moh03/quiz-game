import { useState } from "react";
import { store } from "../storage.js";

// saved category sets + the winners of earlier games (kept in this browser)
export default function Extras({ chosen, categories, dispatch }) {
  const [presets, setPresets] = useState(() => store.get("qg_presets", []));
  const [history, setHistory] = useState(() => store.get("qg_history", []));
  const save = (next) => {
    setPresets(next);
    store.set("qg_presets", next);
  };
  const add = () => {
    const name = window.prompt("اسم المجموعة المحفوظة")?.trim();
    if (name) save([...presets.filter((p) => p.name !== name), { name, ids: chosen }]);
  };
  const load = (ids) => {
    const known = new Set(categories.map((c) => c.id));
    dispatch({ type: "SET_RULES", patch: { cats: ids.length } });
    dispatch({ type: "SET_CHOSEN", ids: ids.filter((id) => known.has(id)) });
  };
  const wins = {};
  for (const g of history) for (const n of g.winners) wins[n] = (wins[n] || 0) + 1;
  const top = Object.entries(wins).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <>
      <div className="row">
        <button className="btn alt sm" disabled={!chosen.length} onClick={add}>
          💾 حفظ الاختيار
        </button>
        {presets.map((p) => (
          <span key={p.name}>
            <button className="btn alt sm" onClick={() => load(p.ids)}>
              {p.name}
            </button>
            <button className="link" title="حذف" onClick={() => save(presets.filter((x) => x !== p))}>
              ✕
            </button>
          </span>
        ))}
      </div>
      {top.length > 0 && (
        <p className="hint">
          🏅 {top.map(([n, w]) => `${n}: ${w}`).join(" · ")}{" "}
          <button className="link" onClick={() => (store.del("qg_history"), setHistory([]))}>
            مسح
          </button>
        </p>
      )}
    </>
  );
}
