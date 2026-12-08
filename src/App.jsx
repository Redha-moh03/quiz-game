import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, LEVELS } from "./data/categories.js";
import { QUESTIONS } from "./data/questions.js";

const pick = (cat, pts, used) => {
  const pool = QUESTIONS[cat]?.[pts] || [];
  if (!pool.length) return ["لا توجد أسئلة هنا بعد", "—"];
  const fresh = pool.filter((_, i) => !used.has(`${cat}-${pts}-${i}`));
  const src = fresh.length ? fresh : pool;
  const q = src[Math.floor(Math.random() * src.length)];
  used.add(`${cat}-${pts}-${pool.indexOf(q)}`);
  return q;
};

export default function App() {
  const [phase, setPhase] = useState("setup");
  const [names, setNames] = useState(["الفريق الأول", "الفريق الثاني"]);
  const [chosen, setChosen] = useState([]);
  const [scores, setScores] = useState([0, 0]);
  const [turn, setTurn] = useState(0);
  const [done, setDone] = useState(new Set());
  const [cur, setCur] = useState(null); // {cat, level, q, a, showAns, left}
  const used = useMemo(() => new Set(), []);

  const toggle = (id) =>
    setChosen((c) =>
      c.includes(id)
        ? c.filter((x) => x !== id)
        : c.length < 6
          ? [...c, id]
          : c,
    );
  const randomSix = () => {
    const ids = CATEGORIES.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setChosen(ids.slice(0, 6));
  };
  const start = () => {
    setNames((n) =>
      n.map((x, i) => x.trim() || ["الفريق الأول", "الفريق الثاني"][i]),
    );
    setScores([0, 0]);
    setDone(new Set());
    setTurn(0);
    setPhase("board");
  };

  useEffect(() => {
    if (!cur || cur.showAns || cur.left <= 0) return;
    if (cur.cat === "yesno" && !cur.started) return;
    const t = setTimeout(
      () => setCur((c) => ({ ...c, left: c.left - 1 })),
      1000,
    );
    return () => clearTimeout(t);
  }, [cur]);

  const open = (cat, level) => {
    const [q, a, img] = pick(cat, level.points, used);
    setCur({ cat, level, q, a, img, showAns: false, left: level.seconds });
  };
  const award = (team) => {
    if (team !== null)
      setScores((s) =>
        s.map((v, i) => (i === team ? v + cur.level.points : v)),
      );
    const nd = new Set(done).add(`${cur.cat}-${cur.level.points}`);
    setDone(nd);
    setCur(null);
    setTurn((t) => 1 - t);
    if (nd.size === chosen.length * 3) setPhase("end");
  };

  if (phase === "setup")
    return (
      <div className="wrap">
        <h1>🏆 تحدي الفرق</h1>
        <div className="teams">
          {names.map((n, i) => (
            <input
              key={i}
              value={n}
              onChange={(e) =>
                setNames(names.map((x, j) => (j === i ? e.target.value : x)))
              }
            />
          ))}
        </div>
        <p className="hint">اختر 6 فئات ({chosen.length}/6)</p>
        <div className="cats">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={"cat" + (chosen.includes(c.id) ? " on" : "")}
              onClick={() => toggle(c.id)}
            >
              <span>{c.icon}</span>
              {c.name}
            </button>
          ))}
        </div>
        <div className="row">
          <button className="btn alt" onClick={randomSix}>
            اختيار عشوائي
          </button>
          <button
            className="btn"
            disabled={chosen.length !== 6}
            onClick={start}
          >
            ابدأ اللعبة
          </button>
        </div>
      </div>
    );

  if (phase === "end") {
    const w =
      scores[0] === scores[1]
        ? "تعادل!"
        : `الفائز: ${names[scores[0] > scores[1] ? 0 : 1]}`;
    return (
      <div className="wrap center">
        <h1>{w}</h1>
        {names.map((n, i) => (
          <p key={i} className="big">
            {n}: {scores[i]}
          </p>
        ))}
        <button className="btn" onClick={() => setPhase("setup")}>
          لعبة جديدة
        </button>
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="score">
        {names.map((n, i) => (
          <div key={i} className={"team" + (turn === i ? " turn" : "")}>
            <b>{n}</b>
            <span>{scores[i]}</span>
          </div>
        ))}
      </div>
      <p className="hint">الدور على: {names[turn]}</p>
      <div className="board">
        {chosen.map((id) => {
          const c = CATEGORIES.find((x) => x.id === id);
          return (
            <div key={id} className="col">
              <div className="head">
                {c.icon} {c.name}
              </div>
              {LEVELS.map((l) => {
                const d = done.has(`${id}-${l.points}`);
                return (
                  <button
                    key={l.points}
                    className="tile"
                    disabled={d}
                    onClick={() => open(id, l)}
                  >
                    {d ? "" : l.points}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <button className="btn alt" onClick={() => setPhase("end")}>
        إنهاء اللعبة
      </button>

      {cur && (
        <div className="modal">
          <div className="card">
            <div className="meta">
              {CATEGORIES.find((x) => x.id === cur.cat).name} —{" "}
              {cur.level.points} نقطة
            </div>
            <div className={"timer" + (cur.left <= 5 ? " low" : "")}>
              {cur.left}
            </div>
            {cur.cat === "yesno" && !cur.showAns ? (
              <>
                <h2>{cur.showWord ? cur.q : "🙈 الكلمة مخفية"}</h2>
                <div className="row">
                  <button
                    className="btn alt"
                    onClick={() =>
                      setCur({ ...cur, showWord: !cur.showWord, started: true })
                    }
                  >
                    {cur.showWord ? "إخفاء الكلمة" : "👁️ أظهر الكلمة"}
                  </button>
                </div>
              </>
            ) : (
              <h2>{cur.q}</h2>
            )}
            {cur.img && (
              <img
                className="flag"
                src={`${import.meta.env.BASE_URL}flags/${cur.img}.svg`}
                alt=""
              />
            )}
            {!cur.showAns ? (
              <button
                className="btn"
                onClick={() => setCur({ ...cur, showAns: true })}
              >
                أظهر الإجابة
              </button>
            ) : (
              <>
                <div className="ans">{cur.a}</div>
                <p className="hint">من أجاب بشكل صحيح؟ (يمكن السرقة)</p>
                <div className="row">
                  <button className="btn" onClick={() => award(0)}>
                    {names[0]}
                  </button>
                  <button className="btn" onClick={() => award(1)}>
                    {names[1]}
                  </button>
                  <button className="btn alt" onClick={() => award(null)}>
                    لا أحد
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
