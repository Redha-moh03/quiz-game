import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { flagUrl } from "./api.js";
import MediaView from "./components/MediaView.jsx";
import ReportBox from "./components/ReportBox.jsx";
import { fitSize } from "./game/fit.js";

// stop the button keeping focus, so keyboard shortcuts keep working after a click
const click = (fn) => (e) => {
  e.currentTarget.blur();
  fn();
};

// bonus tile "wager": the team on turn bets points before it sees the question
function WagerStep({ name, score, onWager }) {
  const max = Math.max(600, score);
  const [amount, setAmount] = useState(200);
  const value = Math.min(max, Math.max(100, Math.round(Number(amount) || 100)));
  const presets = [...new Set([100, 200, 400, 600, max])].filter((n) => n <= max);
  return (
    <div className="wager">
      <h2>🎲 رهان!</h2>
      <p className="hint">
        {name} — رصيدكم {score}. اختاروا مبلغ الرهان (من 100 إلى {max}). الإجابة الصحيحة تربح المبلغ، والخاطئة تخسره.
      </p>
      <div className="row">
        {presets.map((n) => (
          <button key={n} className={"btn sm" + (n === value ? "" : " alt")} onClick={click(() => setAmount(n))}>
            {n === max && max > 600 ? `الكل (${n})` : n}
          </button>
        ))}
        <input type="number" min={100} max={max} step={50} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="row">
        <button className="btn" onClick={click(() => onWager(value))}>
          ثبّت الرهان ({value})
        </button>
      </div>
    </div>
  );
}

export default function QuestionModal({ q, cat, names, penaltyPct, qrUrl, qrIsLocal }) {
  const { cur, left, scores } = q;
  const answer = cur.phase === "answer";
  const wagering = cur.phase === "wager";
  const running = cur.phase === "running";
  const hidden = cur.secret && !answer && !wagering; // the secret word is only on the player's phone
  const canReveal = (running || cur.phase === "waiting") && !(cur.secret && !cur.token);
  const teams = cur.bonus === "wager" ? [cur.turn] : names.map((_, i) => i); // who may answer
  const lossOf = cur.bonus === "wager" ? cur.value : Math.round(((cur.value ?? 0) * penaltyPct) / 100);

  // keyboard: Space/Enter = reveal, Esc = back, P = pause, 1..4 = correct, Shift+1..4 = wrong, 0 = nobody
  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement;
      if (el && el !== document.body) return;
      if (e.key === "Escape" && !answer) return q.close();
      if (wagering) return;
      if (!answer) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (canReveal) q.reveal();
        } else if (e.key === "p" || e.key === "P") q.pause();
        return;
      }
      if (e.key === "0") return q.nobody();
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (!m) return;
      const i = Number(m[1]) - 1;
      if (!teams.includes(i) || cur.missed.includes(i)) return;
      if (e.shiftKey) q.wrong(i);
      else q.correct(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="card">
        <div className="meta">
          {cat?.icon} {cat?.name} — {cur.value ?? cur.level.points} نقطة
          {cur.bonus === "double" && <span className="badge">🔥 نقاط مضاعفة</span>}
          {cur.bonus === "wager" && <span className="badge">🎲 رهان</span>}
        </div>
        <p className="hint small">الدور على: {names[cur.turn]}</p>

        {(running || answer) && <div className={"timer" + (left <= 5 ? " low" : "")}>{left}</div>}
        {running && left === 0 && <p className="timeup">انتهى الوقت ⏰</p>}
        {running && left > 0 && (
          <div className="tctl">
            <button className="btn alt sm" onClick={click(q.pause)}>
              {cur.paused ? "▶ استئناف" : "⏸ إيقاف"}
            </button>
            <button className="btn alt sm" onClick={click(q.addTime)}>
              +10 ث
            </button>
          </div>
        )}

        {!answer && !wagering && q.canSwap && (
          <button className="btn alt sm" onClick={click(q.swap)}>🔄 تبديل السؤال (مرة لكل فريق)</button>
        )}

        {!answer && !wagering && q.canDouble && (
          <button className="btn alt sm" onClick={click(q.double)}>✨ ضعف النقاط (مرة لكل فريق)</button>
        )}
        {!answer && !wagering && q.canFifty && (
          <button className="btn alt sm" onClick={click(q.fifty)}>½ 50/50 (مرة لكل فريق)</button>
        )}
        {!answer && cur.choices && <p className="big">{cur.choices.join("  أو  ")}</p>}
        {cur.doubled && <p className="badge">✨ نقاط {names[cur.turn]} مضاعفة</p>}

        {wagering ? (
          <WagerStep name={names[cur.turn]} score={scores[cur.turn]} onWager={q.setWager} />
        ) : hidden ? (
          <>
            <h2>🙈 الكلمة سرّية</h2>
            <p className="hint">
              اللي بيجاوب يمسح الرمز بجواله ويضغط «أظهر الكلمة» — لا تُرِ الشاشة لأحد.
              <br />
              يبدأ الوقت لما يظهر الكلمة.
            </p>
            {cur.error && <div className="err">{cur.error}</div>}
            {cur.error && !qrUrl ? (
              <button className="btn" onClick={click(q.retry)}>حاول مرة ثانية</button>
            ) : qrUrl ? (
              <>
                <div className="qrbox">
                  <QRCodeSVG value={qrUrl} size={220} marginSize={4} />
                </div>
                <p className="hint small" dir="ltr">
                  {qrUrl}
                </p>
                <p className="status">{running ? "✅ تم فتح الكلمة" : "⏳ بانتظار مسح الرمز…"}</p>
                {cur.phase === "waiting" && (
                  <button className="btn alt sm" onClick={click(q.startNow)}>
                    ابدأ الوقت الآن
                  </button>
                )}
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
            <h2 style={{ fontSize: fitSize(cur.q) }}>{cur.q}</h2>
            {cur.media && <MediaView key={cur.media} id={cur.media} className="qimg" />}
            {cur.img && <img className="flag" src={flagUrl(cur.img)} alt="" />}
          </>
        )}

        {!wagering &&
          (!answer ? (
            <div className="row">
              <button className="btn" disabled={!canReveal} onClick={click(q.reveal)}>
                أظهر الإجابة
              </button>
              <button className="btn alt" onClick={click(q.close)}>
                رجوع
              </button>
            </div>
          ) : (
            <>
              <div className="ans" style={{ fontSize: fitSize(cur.a, 1.15) }}>
                {cur.a}
              </div>
              <p className="hint">
                {cur.bonus === "wager" ? "هل أجاب الفريق صح؟" : "من أجاب بشكل صحيح؟ (يمكن السرقة)"}
                {lossOf > 0 && ` — الخطأ يخصم ${lossOf}`}
              </p>
              <div className="tgrid">
                {teams.map((i) => {
                  const missed = cur.missed.includes(i);
                  return (
                    <div key={i} className={"tteam" + (missed ? " missed" : "")}>
                      <b>{names[i]}</b>
                      <div className="row tight">
                        <button className="btn ok sm" disabled={missed} onClick={click(() => q.correct(i))}>
                          ✓ صح
                        </button>
                        <button className="btn bad sm" disabled={missed} onClick={click(() => q.wrong(i))}>
                          ✗ خطأ{lossOf > 0 ? ` (−${lossOf})` : ""}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="row">
                <button className="btn alt" onClick={click(q.nobody)}>
                  لا أحد
                </button>
              </div>
              {cur.id && <ReportBox questionId={cur.id} />}
              <p className="hint small keys">Space إظهار · P إيقاف · 1-4 صح · Shift+1-4 خطأ · 0 لا أحد · Esc رجوع</p>
            </>
          ))}
      </div>
    </div>
  );
}
