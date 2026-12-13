import { useMemo } from "react";
import CategoryPicker from "../CategoryPicker.jsx";
import ChosenBar from "../components/ChosenBar.jsx";
import Extras from "../components/Extras.jsx";
import RulesPanel from "../components/RulesPanel.jsx";
import { DEFAULT_NAMES, MAX_TEAMS } from "../constants.js";
import { randomPicks } from "../game/categories.js";

export default function Setup({ game, dispatch, categories, groups, busy, error, onStart, onResetUsed }) {
  const { names, chosen, rules } = game;
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const setNames = (next) => dispatch({ type: "SET_NAMES", names: next });
  const toggle = (id) => dispatch({ type: "TOGGLE_CAT", id });

  return (
    <div className="wrap">
      <h1>🏆 تحدي الفرق</h1>
      {error && <div className="err">{error}</div>}

      <div className="teams">
        {names.map((n, i) => (
          <div key={i} className="tname">
            <input
              value={n}
              maxLength={30}
              placeholder={DEFAULT_NAMES[i]}
              onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
            />
            {names.length > 2 && i === names.length - 1 && (
              <button className="btn alt sm" title="حذف الفريق" onClick={() => setNames(names.slice(0, -1))}>
                ✕
              </button>
            )}
          </div>
        ))}
        {names.length < MAX_TEAMS && (
          <button className="btn alt sm" onClick={() => setNames([...names, DEFAULT_NAMES[names.length]])}>
            ＋ فريق
          </button>
        )}
      </div>

      <RulesPanel rules={rules} dispatch={dispatch} />

      <p className="hint">
        اختر {rules.cats} فئات ({chosen.length}/{rules.cats})
      </p>
      <ChosenBar chosen={chosen} max={rules.cats} catMap={catMap} onRemove={toggle} />
      <Extras chosen={chosen} categories={categories} dispatch={dispatch} />
      <CategoryPicker categories={categories} groups={groups} chosen={chosen} toggle={toggle} />

      <div className="row">
        <button className="btn alt" onClick={() => dispatch({ type: "SET_CHOSEN", ids: randomPicks(categories, rules.cats) })}>
          اختيار عشوائي
        </button>
        <button className="btn alt" disabled={!chosen.length} onClick={() => dispatch({ type: "SET_CHOSEN", ids: [] })}>
          مسح الاختيار
        </button>
        <button className="btn" disabled={chosen.length !== rules.cats || busy} onClick={onStart}>
          {busy ? "جاري التحميل…" : "ابدأ اللعبة"}
        </button>
      </div>
      <p className="hint small">
        <a href="#/admin">⚙️ إدارة الأسئلة والفئات</a> ·{" "}
        <button className="link" onClick={onResetUsed}>
          إعادة ضبط الأسئلة المستخدمة
        </button>
      </p>
    </div>
  );
}
