import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { REPORT_REASONS } from "../constants.js";

const REASON = Object.fromEntries(REPORT_REASONS);

// Questions flagged from the game ("🚩 report this question").
export default function ReportsTab({ cats, say, onChanged, onEdit }) {
  const [status, setStatus] = useState("open");
  const [rows, setRows] = useState(null);
  const name = (id) => {
    const c = cats.find((x) => x.id === id);
    return c ? `${c.icon} ${c.name}` : id;
  };

  const load = useCallback(async () => {
    try {
      setRows(await api.reports(status));
    } catch (e) {
      say(e.message, true);
    }
  }, [status, say]);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn, okText) => {
    try {
      await fn();
      if (okText) say(okText);
      await load();
      onChanged();
    } catch (e) {
      say(e.message, true);
    }
  };

  return (
    <>
      <h3>بلاغات الأسئلة</h3>
      <div className="row">
        {[
          ["open", "مفتوحة"],
          ["resolved", "تم حلها"],
        ].map(([id, label]) => (
          <button key={id} className={"btn sm" + (status === id ? "" : " alt")} onClick={() => setStatus(id)}>
            {label}
          </button>
        ))}
      </div>
      {!rows && <p className="hint">جاري التحميل…</p>}
      {rows?.length === 0 && <p className="hint">لا توجد بلاغات 🎉</p>}
      {rows?.map((r) => (
        <div key={r.id} className="arow rep">
          <div>
            <b>{REASON[r.reason] || r.reason}</b>
            {r.count > 1 && <span className="badge"> × {r.count}</span>}
            <div>{r.snapshot?.q}</div>
            <small className="hint">
              الإجابة: {r.snapshot?.a} · {name(r.snapshot?.categoryKey)} · {r.snapshot?.points}
            </small>
            {r.note && <p className="hint">«{r.note}»</p>}
            {!r.questionExists && <p className="hint">⚠️ السؤال محذوف</p>}
          </div>
          <div className="arow-side">
            {r.questionExists && (
              <button className="btn sm" onClick={() => onEdit(r.snapshot?.q)}>
                تعديل السؤال
              </button>
            )}
            {r.status === "open" ? (
              <button className="btn alt sm" onClick={() => act(() => api.updateReport(r.id, { status: "resolved" }), "تم ✓")}>
                تم الحل
              </button>
            ) : (
              <button className="btn alt sm" onClick={() => act(() => api.updateReport(r.id, { status: "open" }))}>
                إعادة فتح
              </button>
            )}
            {r.questionExists && (
              <button
                className="btn alt danger sm"
                onClick={() => window.confirm("حذف السؤال نهائياً؟") && act(() => api.deleteQuestion(r.questionId), "تم حذف السؤال")}
              >
                حذف السؤال
              </button>
            )}
            <button className="link" onClick={() => act(() => api.deleteReport(r.id))}>
              حذف البلاغ
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
