import { useState } from "react";
import { api } from "../api.js";
import { REPORT_REASONS } from "../constants.js";

// "🚩 report this question" button of the question window; the host flags a bad question for later review
export default function ReportBox({ questionId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0][0]);
  const [note, setNote] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | sent | error

  const send = async () => {
    setState("sending");
    try {
      await api.report({ questionId, reason, note });
      setState("sent");
    } catch {
      setState("error");
    }
  };

  if (state === "sent") return <p className="hint small">✅ تم إرسال البلاغ، شكراً</p>;
  if (!open)
    return (
      <button className="link" onClick={(e) => (e.currentTarget.blur(), setOpen(true))}>
        🚩 إبلاغ عن هذا السؤال
      </button>
    );
  return (
    <div className="report">
      <select value={reason} onChange={(e) => setReason(e.target.value)}>
        {REPORT_REASONS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
      <input value={note} maxLength={300} placeholder="ملاحظة (اختياري)" onChange={(e) => setNote(e.target.value)} />
      <button className="btn sm" disabled={state === "sending"} onClick={send}>
        إرسال
      </button>
      <button className="btn alt sm" onClick={() => setOpen(false)}>
        إلغاء
      </button>
      {state === "error" && <span className="hint small">تعذّر الإرسال، حاول مرة أخرى</span>}
    </div>
  );
}
