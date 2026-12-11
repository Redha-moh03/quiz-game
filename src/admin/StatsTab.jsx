import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

const pct = (r) => (r == null ? "—" : `${Math.round(r * 100)}%`);

// How the questions performed in real games, and which ones sit on the wrong level.
export default function StatsTab({ cats, say, onChanged }) {
  const [minAsked, setMinAsked] = useState(3);
  const [data, setData] = useState(null);
  const name = (id) => {
    const c = cats.find((x) => x.id === id);
    return c ? `${c.icon} ${c.name}` : id;
  };

  const load = useCallback(async () => {
    try {
      setData(await api.statsOverview(minAsked));
    } catch (e) {
      say(e.message, true);
    }
  }, [minAsked, say]);
  useEffect(() => {
    load();
  }, [load]);

  const move = async (s) => {
    try {
      await api.updateQuestion(s.id, { points: s.suggest });
      say(`تم نقل السؤال إلى ${s.suggest} ✓`);
      await load();
      onChanged();
    } catch (e) {
      say(e.message, true);
    }
  };
  const reset = async () => {
    if (!window.confirm("تصفير إحصائيات كل الأسئلة؟")) return;
    try {
      await api.resetStats();
      say("تم التصفير");
      await load();
    } catch (e) {
      say(e.message, true);
    }
  };

  if (!data) return <p className="hint">جاري التحميل…</p>;
  return (
    <>
      <h3>إحصائيات الأسئلة</h3>
      <p className="hint">
        يُسجَّل كل سؤال يُغلق في اللعبة (صح أو لا أحد). تم لعب <b>{data.totalAsked}</b> سؤال حتى الآن.
      </p>
      {data.totalAsked === 0 ? (
        <p className="hint">لا توجد بيانات بعد — العبوا بضع جولات وسترون النتائج هنا.</p>
      ) : (
        <>
          <table className="tbl">
            <thead>
              <tr>
                <th>المستوى</th>
                <th>الأسئلة الملعوبة</th>
                <th>نسبة الصواب</th>
                <th>المتوقع</th>
              </tr>
            </thead>
            <tbody>
              {data.levels.map((l) => (
                <tr key={l.points}>
                  <td>{l.points}</td>
                  <td>{l.asked}</td>
                  <td>
                    <div className="bar" title={pct(l.rate)}>
                      <i style={{ width: `${Math.round((l.rate || 0) * 100)}%` }} />
                    </div>
                    {pct(l.rate)}
                  </td>
                  <td>≈ {pct(data.targets[l.points])}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>الفئات (الأصعب أولاً)</h3>
          <table className="tbl">
            <tbody>
              {data.categories.map((c) => (
                <tr key={c.id}>
                  <td>{name(c.id)}</td>
                  <td>{c.asked} سؤال</td>
                  <td>{pct(c.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>أسئلة تحتاج إعادة توزيع</h3>
          <div className="row">
            <label>
              الحد الأدنى للمرات التي لُعب فيها السؤال:{" "}
              <input type="number" min={1} max={50} value={minAsked} onChange={(e) => setMinAsked(Math.max(1, Number(e.target.value) || 1))} style={{ width: 70 }} />
            </label>
          </div>
          {data.suggestions.length === 0 && <p className="hint">كل الأسئلة تبدو في مستوياتها المناسبة ✓</p>}
          {data.suggestions.map((s) => (
            <div key={s.id} className="arow stat-row">
              <div>
                <div>{s.q}</div>
                <small className="hint">
                  {name(s.categoryKey)} · الإجابة: {s.a}
                </small>
              </div>
              <div>
                لُعب {s.asked} · صحيح {pct(s.rate)}
                <br />
                <small className="hint">
                  الآن {s.points} ← مقترح {s.suggest}
                </small>
              </div>
              <button className="btn sm" onClick={() => move(s)}>
                نقل إلى {s.suggest}
              </button>
            </div>
          ))}
          <div className="row">
            <button className="btn alt danger sm" onClick={reset}>
              تصفير الإحصائيات
            </button>
          </div>
        </>
      )}
    </>
  );
}
