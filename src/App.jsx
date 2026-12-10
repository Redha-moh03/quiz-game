import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import { LEVELS } from "./constants.js";
import { sound } from "./sound.js";
import { store } from "./storage.js";
import CategoryPicker, { isReady } from "./CategoryPicker.jsx";
import QuestionModal from "./QuestionModal.jsx";

const DEFAULT_NAMES = ["الفريق الأول", "الفريق الثاني", "الفريق الثالث", "الفريق الرابع"];
const MAX_CATS = 6;
const SAVE_KEY = "qg_game_v2"; // the running game (survives a page refresh)
const USED_KEY = "qg_used_v2"; // ids of questions already asked (so they don't repeat between games)

const isLocalUrl = (u) => {
  try {
    return /^(localhost|127\.|\[::1\])/.test(new URL(u).hostname);
  } catch {
    return false;
  }
};

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default function App() {
  const [phase, setPhase] = useState("loading"); // loading | error | setup | board | end
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);

  const [config, setConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [groups, setGroups] = useState([]);
  const [questions, setQuestions] = useState({});

  const [names, setNames] = useState(DEFAULT_NAMES.slice(0, 2));
  const [chosen, setChosen] = useState([]);
  const [scores, setScores] = useState([0, 0]);
  const [turn, setTurn] = useState(0);
  const [done, setDone] = useState(new Set());
  const [log, setLog] = useState([]); // [{key, team, pts, turnBefore}] -> used by "undo"
  const [cur, setCur] = useState(null);
  const [muted, setMuted] = useState(sound.isMuted());

  const seq = useRef(0); // guards async work that finishes after the question was closed
  const usedRef = useRef(null);
  if (!usedRef.current) usedRef.current = new Set(store.get(USED_KEY, []));

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // ---------- load everything from the API (and resume a saved game) ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setPhase("loading");
        const [cfg, cats, grps] = await Promise.all([api.config(), api.categories(), api.groups()]);
        if (!alive) return;
        setConfig(cfg);
        setCategories(cats);
        setGroups(grps);

        const s = store.get(SAVE_KEY);
        const valid =
          s &&
          (s.phase === "board" || s.phase === "end") &&
          Array.isArray(s.chosen) &&
          s.chosen.length === MAX_CATS &&
          s.chosen.every((id) => cats.some((c) => c.id === id)) &&
          Array.isArray(s.names) &&
          Array.isArray(s.scores) &&
          s.names.length === s.scores.length;

        if (valid) {
          const qs = s.phase === "board" ? await api.questions(s.chosen) : {};
          if (!alive) return;
          setQuestions(qs);
          setNames(s.names);
          setChosen(s.chosen);
          setScores(s.scores);
          setTurn(s.turn || 0);
          setDone(new Set(s.done || []));
          setLog(s.log || []);
          setPhase(s.phase);
        } else {
          store.del(SAVE_KEY);
          setPhase("setup");
        }
      } catch (e) {
        if (!alive) return;
        setError(e.message);
        setPhase("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [retry]);

  // ---------- save the running game ----------
  useEffect(() => {
    if (phase !== "board" && phase !== "end") return;
    store.set(SAVE_KEY, { phase, names, chosen, scores, turn, done: [...done], log });
  }, [phase, names, chosen, scores, turn, done, log]);

  // ---------- setup ----------
  const toggle = (id) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < MAX_CATS ? [...c, id] : c));

  // random six, spread over as many different groups as possible
  const randomSix = () => {
    const lists = new Map();
    for (const c of shuffle(categories.filter(isReady))) {
      const g = c.groupKey || "_other";
      if (!lists.has(g)) lists.set(g, []);
      lists.get(g).push(c.id);
    }
    const cols = shuffle([...lists.values()]);
    const picks = [];
    for (let round = 0; picks.length < MAX_CATS && cols.some((l) => l.length > round); round++)
      for (const l of cols) if (l[round] && picks.length < MAX_CATS) picks.push(l[round]);
    setChosen(picks);
  };

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const qs = await api.questions(chosen);
      const finalNames = names.map((n, i) => n.trim() || DEFAULT_NAMES[i]);
      setQuestions(qs);
      setNames(finalNames);
      setScores(finalNames.map(() => 0));
      setDone(new Set());
      setLog([]);
      setTurn(0);
      setCur(null);
      setPhase("board");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const resetUsed = () => {
    usedRef.current = new Set();
    store.del(USED_KEY);
    setError("");
  };

  const newGame = () => {
    store.del(SAVE_KEY);
    setChosen([]);
    setCur(null);
    setDone(new Set());
    setLog([]);
    setTurn(0);
    setScores(names.map(() => 0));
    setPhase("setup");
    api.categories().then(setCategories).catch(() => {}); // pick up edits made in the admin page
  };

  // ---------- playing ----------
  const pick = (cat, pts) => {
    const pool = questions[cat]?.[pts] || [];
    if (!pool.length) return null;
    const used = usedRef.current;
    let fresh = pool.filter((x) => !used.has(x.id));
    if (!fresh.length) {
      pool.forEach((x) => used.delete(x.id)); // everything was asked: start this pool over
      fresh = pool;
    }
    const item = fresh[Math.floor(Math.random() * fresh.length)];
    used.add(item.id);
    store.set(USED_KEY, [...used].slice(-5000));
    return item;
  };

  const closeCur = useCallback(() => {
    seq.current++;
    setCur(null);
  }, []);

  const open = async (catId, level) => {
    const item = pick(catId, level.points) || { id: null, q: "لا توجد أسئلة هنا بعد", a: "—" };
    const mine = ++seq.current;
    const base = { cat: catId, level, id: item.id, left: level.seconds, showAns: false, paused: false };

    if (!item.secret) {
      setCur({ ...base, q: item.q, a: item.a, img: item.img, started: true });
      return;
    }
    // secret word (yes/no): show a QR code, the word only appears on the player's phone
    setCur({ ...base, secret: true, started: false, token: null, error: "" });
    try {
      const { token } = await api.createReveal(item.id);
      if (seq.current === mine) setCur((c) => c && { ...c, token });
    } catch (e) {
      if (seq.current === mine) setCur((c) => c && { ...c, error: e.message });
    }
  };

  const reveal = async () => {
    if (!cur) return;
    if (cur.secret && cur.a === undefined) {
      const mine = seq.current;
      try {
        const r = await api.revealAnswer(cur.token);
        if (seq.current === mine) setCur((c) => c && { ...c, q: r.q, a: r.a, img: r.img, showAns: true });
      } catch (e) {
        if (seq.current === mine) setCur((c) => c && { ...c, error: e.message });
      }
      return;
    }
    setCur((c) => c && { ...c, showAns: true });
  };

  const togglePause = () => setCur((c) => (c && c.started && !c.showAns ? { ...c, paused: !c.paused } : c));
  const addTime = () => setCur((c) => (c && !c.showAns ? { ...c, left: c.left + 10 } : c));

  const award = (team) => {
    if (!cur) return;
    const key = `${cur.cat}-${cur.level.points}`;
    if (team !== null) setScores((s) => s.map((v, i) => (i === team ? v + cur.level.points : v)));
    setLog((l) => [...l, { key, team, pts: cur.level.points, turnBefore: turn }]);
    const nd = new Set(done).add(key);
    setDone(nd);
    closeCur();
    setTurn((t) => (t + 1) % names.length);
    if (nd.size >= chosen.length * LEVELS.length) setPhase("end");
  };

  const undo = () => {
    const last = log[log.length - 1];
    if (!last) return;
    setLog((l) => l.slice(0, -1));
    setDone((d) => {
      const n = new Set(d);
      n.delete(last.key);
      return n;
    });
    if (last.team !== null) setScores((s) => s.map((v, i) => (i === last.team ? v - last.pts : v)));
    setTurn(last.turnBefore);
    setPhase("board");
    // the "end" screen doesn't keep questions in memory when it was restored after a refresh
    if (!Object.keys(questions).length) api.questions(chosen).then(setQuestions).catch(() => {});
  };

  const adjust = (i, delta) => setScores((s) => s.map((v, j) => (j === i ? v + delta : v)));
  const endGame = () => {
    if (window.confirm("إنهاء اللعبة الآن؟")) {
      closeCur();
      setPhase("end");
    }
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.();
  };
  const toggleMute = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  // ---------- timer ----------
  const ticking = !!cur && cur.started && !cur.paused && !cur.showAns && cur.left > 0;
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setCur((c) => (c ? { ...c, left: Math.max(0, c.left - 1) } : c)), 1000);
    return () => clearInterval(t);
  }, [ticking]);

  const left = cur?.left;
  const timing = !!cur && cur.started && !cur.showAns;
  useEffect(() => {
    if (!timing) return;
    if (left === 0) sound.end();
    else if (left <= 5) sound.tick();
  }, [left, timing]);

  // ---------- secret word: wait until the phone has opened it ----------
  const token = cur?.token;
  const watching = !!token && !cur.started && !cur.showAns;
  useEffect(() => {
    if (!watching) return;
    let stop = false;
    const t = setInterval(async () => {
      try {
        const s = await api.revealStatus(token);
        if (!stop && s.viewed) setCur((c) => (c && c.token === token ? { ...c, started: true } : c));
      } catch {
        /* keep trying */
      }
    }, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [watching, token]);

  // ---------- screens ----------
  if (phase === "loading")
    return (
      <div className="wrap center">
        <h1>🏆 تحدي الفرق</h1>
        <p className="hint">جاري التحميل…</p>
      </div>
    );

  if (phase === "error")
    return (
      <div className="wrap center">
        <h1>🏆 تحدي الفرق</h1>
        <div className="err">{error}</div>
        <p className="hint">تأكد أن الخادم يعمل (npm run dev داخل مجلد server)</p>
        <button className="btn" onClick={() => setRetry((n) => n + 1)}>
          إعادة المحاولة
        </button>
      </div>
    );

  if (phase === "setup")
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
          {names.length < 4 && (
            <button className="btn alt sm" onClick={() => setNames([...names, DEFAULT_NAMES[names.length]])}>
              ＋ فريق
            </button>
          )}
        </div>
        <p className="hint">
          اختر {MAX_CATS} فئات ({chosen.length}/{MAX_CATS})
        </p>
        <CategoryPicker categories={categories} groups={groups} chosen={chosen} toggle={toggle} />
        <div className="row">
          <button className="btn alt" onClick={randomSix}>
            اختيار عشوائي
          </button>
          <button className="btn alt" disabled={!chosen.length} onClick={() => setChosen([])}>
            مسح الاختيار
          </button>
          <button className="btn" disabled={chosen.length !== MAX_CATS || busy} onClick={start}>
            {busy ? "جاري التحميل…" : "ابدأ اللعبة"}
          </button>
        </div>
        <p className="hint small">
          <a href="#/admin">⚙️ إدارة الأسئلة والفئات</a> ·{" "}
          <button className="link" onClick={resetUsed}>
            إعادة ضبط الأسئلة المستخدمة
          </button>
        </p>
      </div>
    );

  if (phase === "end") {
    const max = Math.max(...scores);
    const winners = names.filter((_, i) => scores[i] === max);
    const title = winners.length > 1 ? "تعادل!" : `الفائز: ${winners[0]}`;
    const ranking = names.map((n, i) => ({ n, s: scores[i] })).sort((a, b) => b.s - a.s);
    return (
      <div className="wrap center">
        <h1>🏆 {title}</h1>
        {ranking.map((r, i) => (
          <p key={i} className="big">
            {r.n}: {r.s}
          </p>
        ))}
        <div className="row">
          <button className="btn" onClick={newGame}>
            لعبة جديدة
          </button>
          {log.length > 0 && (
            <button className="btn alt" onClick={undo}>
              ↩ تراجع عن آخر سؤال
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- board ----------
  const qrRoot = (config?.publicUrl || window.location.origin) + import.meta.env.BASE_URL;
  const qrUrl = cur?.token ? `${qrRoot}#/w/${cur.token}` : null;
  const qrIsLocal = isLocalUrl(qrRoot);

  return (
    <div className="wrap">
      <div className="score">
        {names.map((n, i) => (
          <div key={i} className={"team" + (turn === i ? " turn" : "")}>
            <b>{n}</b>
            <span>{scores[i]}</span>
            <div className="adj">
              <button title="خصم 100" onClick={() => adjust(i, -100)}>
                −
              </button>
              <button title="إضافة 100" onClick={() => adjust(i, 100)}>
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="hint">الدور على: {names[turn]}</p>

      <div className="board">
        {chosen.map((id) => {
          const c = catMap.get(id);
          return (
            <div key={id} className="col">
              <div className="head">
                {c?.icon} {c?.name}
              </div>
              {LEVELS.map((l) => {
                const d = done.has(`${id}-${l.points}`);
                return (
                  <button key={l.points} className="tile" disabled={d} onClick={() => open(id, l)}>
                    {d ? "" : l.points}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="row">
        <button className="btn alt" disabled={!log.length} onClick={undo}>
          ↩ تراجع
        </button>
        <button className="btn alt" onClick={toggleMute} title="الصوت">
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="btn alt" onClick={fullscreen} title="ملء الشاشة">
          ⛶
        </button>
        <button className="btn alt" onClick={endGame}>
          إنهاء اللعبة
        </button>
      </div>

      {cur && (
        <QuestionModal
          cur={cur}
          cat={catMap.get(cur.cat)}
          names={names}
          qrUrl={qrUrl}
          qrIsLocal={qrIsLocal}
          onReveal={reveal}
          onAward={award}
          onClose={closeCur}
          onPause={togglePause}
          onAddTime={addTime}
        />
      )}
    </div>
  );
}
