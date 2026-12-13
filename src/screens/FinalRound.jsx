import { useState } from "react";
import { api, flagUrl } from "../api.js";
import MediaView from "../components/MediaView.jsx";
import { pickQuestion } from "../game/picks.js";

// after the board: one betting round for everyone, and sudden death while the top score is tied
export default function FinalRound({ game, dispatch, used }) {
  const { names, scores, chosen, finalDone } = game;
  const top = Math.max(...scores);
  const tied = names.map((_, i) => i).filter((i) => scores[i] === top);
  const [r, setR] = useState(null); // { final, teams, q, bets, right, step }
  const [error, setError] = useState("");

  const start = async (final) => {
    setError("");
    try {
      const all = await api.questions(chosen);
      const pool = Object.values(all).flatMap((c) => c[600]).filter((x) => !x.secret);
      const { item } = pickQuestion(pool, used.exclude());
      if (!item) return setError("لا يوجد سؤال مناسب");
      used.commit(item.id);
      const teams = final ? names.map((_, i) => i) : tied;
      setR({ final, teams, q: item, bets: {}, right: [], step: final ? "bet" : "question" });
    } catch (e) {
      setError(e.message);
    }
  };

  const max = (i) => Math.max(200, scores[i]);
  const bet = (i) => (r.final ? Math.min(max(i), Math.max(0, Math.round(Number(r.bets[i]) || 0))) : 100);
  const done = () => {
    const deltas = names.map((_, i) => (!r.teams.includes(i) ? 0 : r.right.includes(i) ? bet(i) : r.final ? -bet(i) : 0));
    dispatch({ type: "FINAL", deltas, final: r.final });
    setR(null);
  };
  const mark = (i) =>
    setR({ ...r, right: r.right.includes(i) ? r.right.filter((x) => x !== i) : r.final ? [...r.right, i] : [i] });

  if (!r)
    return (
      <>
        {error && <div className="err">{error}</div>}
        <div className="row">
          {!finalDone && <button className="btn" onClick={() => start(true)}>🎯 الجولة الأخيرة (رهان)</button>}
          {tied.length > 1 && <button className="btn" onClick={() => start(false)}>⚡ سؤال كسر التعادل</button>}
        </div>
      </>
    );

  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="card">
        {r.step === "bet" ? (
          <>
            <h2>🎯 ضعوا رهاناتكم قبل ظهور السؤال</h2>
            {r.teams.map((i) => (
              <label key={i} className="row">
                {names[i]} (حتى {max(i)})
                <input type="number" min={0} max={max(i)} step={50} value={r.bets[i] ?? ""} onChange={(e) => setR({ ...r, bets: { ...r.bets, [i]: e.target.value } })} />
              </label>
            ))}
            <button className="btn" onClick={() => setR({ ...r, step: "question" })}>أظهر السؤال</button>
          </>
        ) : (
          <>
            <h2>{r.q.q}</h2>
            {r.q.media && <MediaView id={r.q.media} className="qimg" />}
            {r.q.img && <img className="flag" src={flagUrl(r.q.img)} alt="" />}
            {r.step === "question" ? (
              <button className="btn" onClick={() => setR({ ...r, step: "answer" })}>أظهر الإجابة</button>
            ) : (
              <>
                <div className="ans">{r.q.a}</div>
                <p className="hint">{r.final ? "اختاروا كل فريق أجاب صح" : "اختاروا أسرع فريق أجاب صح"}</p>
                <div className="row">
                  {r.teams.map((i) => (
                    <button key={i} className={"btn " + (r.right.includes(i) ? "ok" : "alt")} onClick={() => mark(i)}>
                      {names[i]} ({bet(i)})
                    </button>
                  ))}
                </div>
                <button className="btn" onClick={done}>اعتماد النتيجة</button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
