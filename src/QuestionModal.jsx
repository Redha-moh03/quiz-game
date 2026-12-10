import { useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import { flagUrl } from "./api.js";

// stop the button keeping focus, so keyboard shortcuts keep working after a click
const click = (fn) => (e) => {
  e.currentTarget.blur();
  fn();
};

export default function QuestionModal({
  cur,
  cat,
  names,
  qrUrl,
  qrIsLocal,
  onReveal,
  onAward,
  onClose,
  onPause,
  onAddTime,
}) {
  const waiting = cur.secret && !cur.showAns; // secret question that is still hidden
  const canReveal = !(cur.secret && !cur.token); // need the token to fetch the answer
  const timerOn = cur.started && !cur.showAns;

  // keyboard: Space/Enter = reveal, Esc = back, P = pause, 1..4 = award team, 0 = nobody
  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement;
      if (el && el !== document.body) return;
      if (!cur.showAns) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (canReveal) onReveal();
        } else if (e.key === "Escape") onClose();
        else if (e.key === "p" || e.key === "P") onPause();
      } else if (e.key === "0") onAward(null);
      else {
        const n = Number(e.key);
        if (n >= 1 && n <= names.length) onAward(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="card">
        <div className="meta">
          {cat?.icon} {cat?.name} — {cur.level.points} نقطة
        </div>

        {(cur.started || !cur.secret) && (
          <div className={"timer" + (cur.left <= 5 ? " low" : "")}>{cur.left}</div>
        )}
        {timerOn && cur.left === 0 && <p className="timeup">انتهى الوقت ⏰</p>}
        {timerOn && cur.left > 0 && (
          <div className="tctl">
            <button className="btn alt sm" onClick={click(onPause)}>
              {cur.paused ? "▶ استئناف" : "⏸ إيقاف"}
            </button>
            <button className="btn alt sm" onClick={click(onAddTime)}>
              +10 ث
            </button>
          </div>
        )}

        {waiting ? (
          <>
            <h2>🙈 الكلمة سرّية</h2>
            <p className="hint">
              اللي بيجاوب يمسح الرمز بجواله ويضغط «أظهر الكلمة» — لا تُرِ الشاشة لأحد.
              <br />
              يبدأ الوقت لما يظهر الكلمة.
            </p>
            {cur.error ? (
              <div className="err">{cur.error}</div>
            ) : qrUrl ? (
              <>
                <div className="qrbox">
                  <QRCodeSVG value={qrUrl} size={220} marginSize={0} />
                </div>
                <p className="hint small" dir="ltr">
                  {qrUrl}
                </p>
                <p className="status">{cur.started ? "✅ تم فتح الكلمة" : "⏳ بانتظار مسح الرمز…"}</p>
                {qrIsLocal && (
                  <div className="err">
                    العنوان يبدأ بـ localhost فلن يفتح من الجوال. افتح اللعبة من عنوان الشبكة (مثل
                    http://192.168.x.x:5173) أو اضبط PUBLIC_URL في server/.env
                  </div>
                )}
              </>
            ) : (
              <p className="hint">جاري تجهيز الرمز…</p>
            )}
          </>
        ) : (
          <>
            <h2>{cur.q}</h2>
            {cur.img && <img className="flag" src={flagUrl(cur.img)} alt="" />}
          </>
        )}

        {!cur.showAns ? (
          <div className="row">
            <button className="btn" disabled={!canReveal} onClick={click(onReveal)}>
              أظهر الإجابة
            </button>
            <button className="btn alt" onClick={click(onClose)}>
              رجوع
            </button>
          </div>
        ) : (
          <>
            <div className="ans">{cur.a}</div>
            <p className="hint">من أجاب بشكل صحيح؟ (يمكن السرقة)</p>
            <div className="row">
              {names.map((n, i) => (
                <button key={i} className="btn" onClick={click(() => onAward(i))}>
                  {n}
                </button>
              ))}
              <button className="btn alt" onClick={click(() => onAward(null))}>
                لا أحد
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
