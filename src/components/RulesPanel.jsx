import { useEffect, useState } from "react";
import { BONUS_OPTIONS, LEVELS, MAX_CATS, MIN_CATS, PENALTY_OPTIONS } from "../constants.js";
import { DEFAULT_RULES } from "../game/rules.js";

// number box that only applies the value when you leave it (so you can type "30" without it jumping at "3")
function SecondsInput({ value, onCommit }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={5}
      max={300}
      step={5}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onCommit(Number(text))}
    />
  );
}

export default function RulesPanel({ rules, dispatch }) {
  const set = (patch) => dispatch({ type: "SET_RULES", patch });
  const catOptions = Array.from({ length: MAX_CATS - MIN_CATS + 1 }, (_, i) => MIN_CATS + i);
  return (
    <details className="rules">
      <summary>⚙️ قواعد اللعبة</summary>
      <div className="rgrid">
        <label>
          عدد الفئات
          <select value={rules.cats} onChange={(e) => set({ cats: Number(e.target.value) })}>
            {catOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {LEVELS.map((l) => (
          <label key={l.points}>
            وقت سؤال {l.points} (ثانية)
            <SecondsInput value={rules.seconds[l.points]} onCommit={(n) => set({ seconds: { [l.points]: n } })} />
          </label>
        ))}
        <label>
          الإجابة الخاطئة
          <select value={rules.penalty} onChange={(e) => set({ penalty: Number(e.target.value) })}>
            {PENALTY_OPTIONS.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          المربع المخفي (واحد لكل لوحة)
          <select value={rules.bonus} onChange={(e) => set({ bonus: e.target.value })}>
            {BONUS_OPTIONS.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {[["ownBoards", "لكل فريق أسئلته الخاصة"], ["halfSteal", "السرقة بنصف النقاط"]].map(([k, label]) => (
        <label key={k} className="chk">
          <input type="checkbox" checked={rules[k]} onChange={(e) => set({ [k]: e.target.checked })} />
          {label}
        </label>
      ))}
      <button className="link" onClick={() => set(DEFAULT_RULES)}>
        استرجاع القواعد الافتراضية
      </button>
    </details>
  );
}
